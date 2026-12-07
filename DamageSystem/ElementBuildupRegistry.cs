using System;
using System.Collections.Generic;
using KL.Extensions;
using KL.Utils;
using Terraria.DataStructures;

namespace KL.DamageSystem;

internal sealed class ElementBuildupContext
{
    public ElementBuildupContext(NPC target, ElementType element, NPC.HitInfo hit, int sourcePlayer = -1, float? hitCountGain = null, FireBurnHit statusAtHit = default, bool diffusion = false)
    {
        Target = target;
        Element = element;
        Hit = hit;
        SourcePlayer = sourcePlayer;
        HitCountGain = hitCountGain;
        StatusAtHit = statusAtHit;
        Diffusion = diffusion;
    }

    // 目标 NPC
    public NPC Target { get; set; }
    

    // 本次更新对应的元素类型
    public ElementType Element { get; set; }

    // 本次命中的信息（用于 onHit / predicate / modify 使用）
    public NPC.HitInfo Hit { get; set; }
    public int SourcePlayer { get; }
    public FireBurnHit StatusAtHit { get; }
    public bool Diffusion { get; }
    public float? HitCountGain { get; }
}

internal static class ElementBuildupBuffRegistry
{
    /// <summary>
    /// 用于存储元素积蓄信息,拥有字段：BuffId, Duration, ForcedAddBuff, ApplyDebuff, ResetProgress
    /// </summary>
    internal struct BuildUpApplyInfo
    {
        public int BuffId;
        public int Duration;
        public bool ForcedAddBuff;

        // 是否执行默认“施加 debuff”逻辑
        public bool ApplyDebuff;

        // 是否重置积蓄条
        public bool ResetProgress;
    }

    internal delegate void ModifyBuildUpDelegate(ElementBuildupContext context, ref BuildUpApplyInfo applyInfo);

    internal readonly record struct Entry(int BuffId, int BuffDuration, Func<ElementBuildupContext, bool> Predicate, bool RouteToAnchor);

    // 默认 15 秒无有效积蓄后清空
    public const int DefaultIdleResetTime = 900;


    // 每种元素对应一条规则
    static readonly Dictionary<ElementType, Entry> EntriesByElement = new();

    // buffId <-> element 的双向映射
    static readonly Dictionary<int, ElementType> ElementByBuffId = new();
    static readonly Dictionary<ElementType, int> BuffIdByElement = new();

    public static bool TryGetElementByBuffId(int buffId, out ElementType element)
        => ElementByBuffId.TryGetValue(buffId, out element);

    public static bool TryGetBuffIdByElement(ElementType element, out int buffId)
        => BuffIdByElement.TryGetValue(element, out buffId);

    // 清空注册表，用于热重载或卸载时避免重复注册
    public static void Clear()
    {
        EntriesByElement.Clear();
        ElementByBuffId.Clear();
        BuffIdByElement.Clear();
    }

    // 注册一条元素积蓄触发 Buff 的规则
    public static void Register(ElementType element, int buffId, int buffDuration, Func<ElementBuildupContext, bool> predicate, bool routeToAnchor = false)
    {
        var entry = new Entry(buffId, buffDuration, predicate, routeToAnchor);
        EntriesByElement[element] = entry;

        if (buffId > 0)
        {
            BuffIdByElement[element] = buffId;

            if (ElementByBuffId.TryGetValue(buffId, out var oldElement) && oldElement != element)
                Log($"ElementBuildupBuffRegistry: buffId {buffId} was already mapped to {oldElement}, overriding to {element}");

            ElementByBuffId[buffId] = element;
        }
    }

    /// <summary>
    /// 在扣血前记录目标能否接受本元素附着。
    /// </summary>
    internal static bool CanAttachAtHit(NPC anchor, ElementType element) => element switch
    {
        ElementType.Fire => true,
        ElementType.Water => !ElementalStatusRules.IsFrozen(anchor),
        _ => EntriesByElement.TryGetValue(element, out var entry) && entry.Predicate(new(anchor, element, default))
    };

    public static bool TryApply(in ElementBuildupContext context)
    {
        if (Main.netMode == NetmodeID.MultiplayerClient || context.HitCountGain is not > 0
            || !EntriesByElement.TryGetValue(context.Element, out var entry)) return false;
        var g = context.Target.GetGlobalNPC<ElementalGlobalNPC>();


        float maxBuildUpValue = ElementalStatusRules.Capacity;
        float newBuildUpValue = context.HitCountGain.Value;
        if (context.Element == ElementType.Ice && !context.Diffusion)
        {
            float damageGain = context.Hit.Damage / (context.Target.lifeMax * ElementBuildUpSystem.FreezeDamageFraction) * maxBuildUpValue;
            newBuildUpValue = Math.Max(newBuildUpValue, damageGain) * ElementalStatusRules.BuildupMultiplier(context.Element, context.StatusAtHit);
        }

        // 阈值非法时视为该规则未配置完成，直接跳过，避免出现除零或瞬间满额。
        if (maxBuildUpValue <= 0f || !float.IsFinite(newBuildUpValue) || newBuildUpValue <= 0f)
            return false;

        if (!g.ElementAccumulation.TryGetValue(context.Element, out ElementalGlobalNPC.BuildUpProgressContext progress))
        {
            progress = new ElementalGlobalNPC.BuildUpProgressContext();
            g.ElementAccumulation[context.Element] = progress;
        }

        progress.Max = maxBuildUpValue;
        progress.IdleResetTime = DefaultIdleResetTime;

        if (context.Diffusion && context.StatusAtHit.WasFrozen && context.Element == ElementType.Ice)
        {
            progress.Current = Math.Min(maxBuildUpValue, progress.Current + newBuildUpValue);
        }
        else if (progress.Current + newBuildUpValue >= maxBuildUpValue)
        {
            var applyInfo = new BuildUpApplyInfo
            {
                BuffId = entry.BuffId,
                Duration = entry.BuffDuration,
                ForcedAddBuff = true,
                ApplyDebuff = entry.BuffId > 0 && entry.BuffDuration > 0,
                ResetProgress = true,
            };


            
            progress.MaxDuration = applyInfo.Duration;
            
            if (applyInfo.ResetProgress)
                progress.Current = 0;

            if (applyInfo.ApplyDebuff && applyInfo.BuffId > 0 && applyInfo.Duration > 0)
            {
                if(Main.netMode != NetmodeID.MultiplayerClient)
                {
                    bool hadBuff = context.Target.HasBuff(applyInfo.BuffId);
                    if (entry.RouteToAnchor)
                        context.Target.AddBuffToAnchorParts(applyInfo.BuffId, applyInfo.Duration, forcedAddBuff: applyInfo.ForcedAddBuff);
                    else
                        context.Target.AddBuffToSelfAndChildren(applyInfo.BuffId, applyInfo.Duration, forcedAddBuff: applyInfo.ForcedAddBuff);

                    if (context.Element == ElementType.Ice && context.Target.HasBuff(applyInfo.BuffId))
                    {
                        ElementalStatusRules.OnFrozen(context.Target, context.SourcePlayer);
                        context.Target.GetGlobalNPC<ElementalGlobalNPC>().SetAffliction(ElementType.Ice, true);
                        ElementBuildUpSystem.NotifyFreezeTriggered(context.Target, context.SourcePlayer);
                    }
                    if (!hadBuff && context.Target.HasBuff(applyInfo.BuffId))
                        ElementBuildUpSystem.NotifyAffliction(context.SourcePlayer, context.Element, true);
                }
                //PrintText($"Applying buff {applyInfo.BuffId} to {context.Target.FullName} for {applyInfo.Duration} ticks");
            }
        }
        else
        {
            progress.Current += newBuildUpValue;
        }

        progress.IdleTime = 0;
        progress.VisualTime = 120;
        return true;
    }
}
