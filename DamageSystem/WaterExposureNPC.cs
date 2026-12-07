using System;
using KL.Buffs.ElementalDebuff;
using KL.Extensions;
using KL.Utils;

namespace KL.DamageSystem;

/// <summary>水附着取付费脉冲的固定积蓄与实际伤害补偿中的较大值，每个元素主体共用一条积蓄。
/// 同一脉冲或水球通过该次攻击的记录对每个主体只提交一次。</summary>
public sealed class WaterExposureNPC : GlobalNPC
{
    public const int ExposureTicks = 180;
    public const int DurationTicks = 1800;
    public const float Capacity = ElementalStatusRules.Capacity;
    public static float BuildupFromTicks(int ticks) => ticks * Capacity / ExposureTicks;
    // 主体共用一条积蓄：多名玩家的有效附着相加，任意一次有效积累都重新计时。
    private double exposure;
    private uint lastExposureHit;
    private bool managesProgress;
    public override bool InstancePerEntity => true;

    public override void SetDefaults(NPC npc)
    {
        exposure = 0;
        lastExposureHit = 0;
        managesProgress = false;
    }

    public static bool IsWet(NPC npc) => FireBurnNPC.GetBurnAnchor(npc) is { } anchor
        && anchor.HasBuff<ElementalAffliction_Wet>();

    public static bool ApplyHit(FireBurnHit hit, int player, int ticks, int damageDone = 0) =>
        ApplyPoints(hit, player, BuildupFromTicks(ticks), damageDone);

    internal static bool ApplyPoints(FireBurnHit hit, int player, float points, int damageDone = 0, ElementBuildupBatch attack = null, bool diffusion = false)
    {
        if (Main.netMode == NetmodeID.MultiplayerClient || hit.WasFrozen || player < 0 || player >= Main.maxPlayers
            || !Main.player[player].active || Main.player[player].dead || !(points > 0 && points <= Capacity)
            || hit.TargetIndex < 0 || hit.TargetIndex >= Main.maxNPCs
            || hit.AnchorIndex < 0 || hit.AnchorIndex >= Main.maxNPCs) return false;
        NPC target = Main.npc[hit.TargetIndex], anchor = Main.npc[hit.AnchorIndex];
        if (target == null || anchor is not { active: true, life: > 0 } || target.friendly || anchor.friendly
            || target.immortal || anchor.immortal
            || target.GetGlobalNPC<FireBurnNPC>().InstanceId != hit.TargetGeneration
            || anchor.GetGlobalNPC<FireBurnNPC>().InstanceId != hit.AnchorGeneration) return false;
        var state = anchor.GetGlobalNPC<WaterExposureNPC>();
        if (attack?.TryClaim(hit, ElementType.Water) == false) return false;
        state.managesProgress = true;
        int wet = ModContent.BuffType<ElementalAffliction_Wet>();
        if (hit.WasWet && !diffusion)
        {
            // 有效附着补回持续上限，不累计超过上限的时间。
            anchor.AddBuffToAnchorParts(wet, DurationTicks, forcedAddBuff: true);
        }
        else
        {
            double accumulated = Main.GameUpdateCount - state.lastExposureHit >= ElementBuildupBuffRegistry.DefaultIdleResetTime ? 0 : state.exposure;
            double fixedGain = points;
            double damageGain = anchor.lifeMax > 0
                ? Math.Max(0, damageDone) * (double)Capacity / (anchor.lifeMax * FireBurnNPC.DamageIgnitionFraction) : 0;
            double gain = diffusion ? points : Math.Max(fixedGain, damageGain) * ElementalStatusRules.BuildupMultiplier(ElementType.Water, hit);
            accumulated = Math.Min(Capacity, accumulated + gain);
            state.exposure = accumulated;
            state.lastExposureHit = Main.GameUpdateCount;
            if (!hit.WasWet && accumulated + 1e-5 >= Capacity)
            {
                bool wasWet = anchor.HasBuff(wet);
                ElementalStatusRules.OnWet(anchor, player);
                anchor.AddBuffToAnchorParts(wet, DurationTicks, forcedAddBuff: true);
                if (!wasWet && anchor.HasBuff(wet))
                    ElementBuildUpSystem.NotifyAffliction(player, ElementType.Water, true);
                state.exposure = 0;
            }
        }
        state.RefreshProgress(anchor);
        anchor.netUpdate = true;
        return true;
    }

    internal static void ConsumeStatus(NPC anchor, int buff, int ticks, int player)
    {
        int index = anchor.FindBuffIndex(buff);
        if (index < 0) return;
        int remaining = Math.Max(0, anchor.buffTime[index] - ticks);
        foreach (NPC part in Main.ActiveNPCs)
        {
            if (part != anchor && part.GetElementAnchorNPC()?.whoAmI != anchor.whoAmI) continue;
            int partIndex = part.FindBuffIndex(buff);
            if (partIndex < 0) continue;
            if (remaining == 0)
            {
                part.DelBuff(partIndex);
                if (ElementBuildupBuffRegistry.TryGetElementByBuffId(buff, out var element))
                {
                    var global = part.GetGlobalNPC<ElementalGlobalNPC>();
                    global.SetAffliction(element, false);
                    global.SetDuration(element, 0);
                }
            }
            else part.buffTime[partIndex] = remaining;
            part.netUpdate = true;
            if (Main.netMode == NetmodeID.Server) NetMessage.SendData(54, -1, -1, null, part.whoAmI);
        }
        if (remaining == 0 && ElementBuildupBuffRegistry.TryGetElementByBuffId(buff, out var removed))
            ElementBuildUpSystem.NotifyAffliction(player, removed, false);
    }

    internal void ClearExposure(NPC npc)
    {
        exposure = 0;
        RefreshProgress(npc);
    }

    private void RefreshProgress(NPC npc)
    {
        int index = npc.FindBuffIndex(ModContent.BuffType<ElementalAffliction_Wet>());
        double current = 0;
        if (Main.GameUpdateCount - lastExposureHit < ElementBuildupBuffRegistry.DefaultIdleResetTime)
            current = exposure;
        if (current == 0) exposure = 0;
        var progress = npc.GetGlobalNPC<ElementalGlobalNPC>().GetOrCreateAccumulation(ElementType.Water);
        float visible = current > 0 || index >= 0 ? 120f : 0f;
        if (progress.Current != current || progress.InAffliction != (index >= 0) || progress.VisualTime != visible)
            npc.netUpdate = true;
        progress.Current = (float)current;
        progress.Max = Capacity;
        progress.InAffliction = index >= 0;
        progress.Duration = index >= 0 ? Math.Min(DurationTicks, npc.buffTime[index]) : 0;
        progress.MaxDuration = DurationTicks;
        progress.VisualTime = visible;
        progress.IdleResetTime = progress.IdleTime = 0;
    }

    public override void PostAI(NPC npc)
    {
        if (!managesProgress || Main.netMode == NetmodeID.MultiplayerClient || FireBurnNPC.GetBurnAnchor(npc) != npc) return;
        RefreshProgress(npc);
    }
}
