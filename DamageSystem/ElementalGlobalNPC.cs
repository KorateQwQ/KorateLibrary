using System.Collections.Generic;
using System.IO;
using KL.Buffs.ElementalDebuff;
using KL.Configs;
using KL.Drawing;
using KL.Dusts;
using KL.Dusts.Fire;
using KL.Dusts.Lightning;
using KL.Utils;
using KL.Utils.Net;
using Terraria.ModLoader.IO;

namespace KL.DamageSystem;

/// <summary>
/// 元素异常各种相关的异常积蓄，元素易伤，增伤等效果在此判定。异常条绘制也在此绘制。
/// </summary>
public class ElementalGlobalNPC : KLGlobalNpc
{
    public override bool InstancePerEntity => true;

    public override void SetDefaults(NPC npc)
    {
        freezeCooldown = 0;
        freezeWasActive = false;
        burningFrostTicks = 0;
        freezeReductionRemainder = 0;
        base.SetDefaults(npc);
    }

    /// <summary>
    /// 当前实体的蠕虫血条位置缓存。
    /// </summary>
    private Vector2 wormHealthBarAnchorCache;

    private bool hasWormHealthBarAnchorCache;
    
    // Vulnerable 易伤，所有元素异常造成的易伤效果都在此累计。
    public float Vuln = 0f;

    // 积蓄结算伤害，在任意异常触发前，积攒此异常的伤害总和。
    private Dictionary<ElementType, float> damageAccumulation = new Dictionary<ElementType, float>();

    public bool GetAffliction(ElementType type)
    {
        return ElementAccumulation != null
               && ElementAccumulation.TryGetValue(type, out BuildUpProgressContext ctx)
               && ctx != null
               && ctx.InAffliction;
    }

    // 设置是否进入或退出异常状态
    public void SetAffliction(ElementType type, bool value)
    {
        if (ElementAccumulation == null)
            return;

        if (!ElementAccumulation.TryGetValue(type, out BuildUpProgressContext ctx) || ctx == null)
        {
            if (!value)
                return;

            ctx = new BuildUpProgressContext();
            ElementAccumulation[type] = ctx;
        }

        ctx.InAffliction = value;
        if (value) ctx.VisualTime = 120;
    }
    
    //设置积蓄值
    public void SetCurrentAccumulation(ElementType type, float value)
    {
        if (ElementAccumulation == null)
            ElementAccumulation = new Dictionary<ElementType, BuildUpProgressContext>();
        
        if (!ElementAccumulation.TryGetValue(type, out BuildUpProgressContext ctx) || ctx == null)
        {
            ctx = new BuildUpProgressContext();
            ElementAccumulation[type] = ctx;
        }
        
        ctx.Current = value;
    }
    
    //获取当前积蓄值
    public float? GetCurrentAccumulation(ElementType type)
    {
        if (ElementAccumulation == null)
            return null;
        
        if (!ElementAccumulation.TryGetValue(type, out BuildUpProgressContext ctx) || ctx == null)
            return null;
        
        return ctx.Current;
    }
    
    //获取最大积蓄值
    public float? GetMaxAccumulation(ElementType type)
    {
        if (ElementAccumulation == null)
            return null;
        
        if (!ElementAccumulation.TryGetValue(type, out BuildUpProgressContext ctx) || ctx == null)
            return null;
        
        return ctx.Max;
    }

    //设置异常持续时间
    public void SetDuration(ElementType type, int value)
    {
        if (ElementAccumulation == null)
            return;
        
        if (!ElementAccumulation.TryGetValue(type, out BuildUpProgressContext ctx) || ctx == null)
            return;
        
        ctx.Duration = value;
    }
    
    //获取最大异常持续时间
    public float? GetMaxDuration(ElementType type)
    {
        if (ElementAccumulation == null)
            return null;

        if (!ElementAccumulation.TryGetValue(type, out BuildUpProgressContext ctx) || ctx == null)
            return null;

        return ctx.MaxDuration;
    }

    // 取该元素的积蓄上下文，不存在时补一个空壳（用于绘制冻结 CD 这类没有积蓄值也要显示的状态）
    internal BuildUpProgressContext GetOrCreateAccumulation(ElementType type)
    {
        if (ElementAccumulation == null)
            ElementAccumulation = new Dictionary<ElementType, BuildUpProgressContext>();

        if (!ElementAccumulation.TryGetValue(type, out BuildUpProgressContext ctx) || ctx == null)
        {
            ctx = new BuildUpProgressContext();
            ElementAccumulation[type] = ctx;
        }

        return ctx;
    }
    
    // 对于另一个npc的主体逻辑npc，如果其部件被冻结，其逻辑npc也会被视为冻结
    public bool IsLogicFrozen;
    
    private Rectangle frozenFrame;
    private double frozenFrameCounter;
    private static Texture2D frozenTex;

    #region 冻结冷却


    /// <summary>
    /// 基础冻结 CD（tick），30 秒。
    /// </summary>
    public const int FreezeCooldownDuration = 1800;

    // 距离可以再次积累冻结还需要多久，仅在冻结结束后开始计时。
    private int freezeCooldown;
    // 每两帧点燃多消耗一帧霜裂；余数不跨霜裂或熄火保留。
    private int burningFrostTicks;
    private double freezeReductionRemainder;

    // 上一帧是否处于冻结中，用于捕捉“冻结刚好结束”的那一帧。
    private bool freezeWasActive;

    /// <summary>
    /// 剩余的冻结 CD（tick）。多部位 Boss 上只有锚点持有关键状态，其余部位转读锚点。
    /// </summary>
    public int GetFreezeCooldown(NPC npc)
    {
        if (npc == null) return 0;

        NPC anchor = npc.GetElementAnchorNPC();
        if (anchor == null || anchor.whoAmI == npc.whoAmI) return freezeCooldown;

        return anchor.GetGlobalNPC<ElementalGlobalNPC>().GetFreezeCooldown(anchor);
    }

    /// <summary>
    /// 剩余冻结 CD 的秒数。
    /// </summary>
    public float GetFreezeCooldownSeconds(NPC npc) => GetFreezeCooldown(npc) / 60f;

    /// <summary>
    /// 当前是否可以开始积累冻结：冻结 CD 归零，且不处于冻结状态。
    /// </summary>
    public bool IsFreezeAccumulating(NPC npc)
    {
        if (npc == null) return false;

        NPC anchor = npc.GetElementAnchorNPC();
        if (anchor == null || anchor.whoAmI == npc.whoAmI)
            return freezeCooldown <= 0 && !freezeWasActive && !ElementalStatusRules.IsFrozen(npc) && !GetAffliction(ElementType.Ice);

        return anchor.GetGlobalNPC<ElementalGlobalNPC>().IsFreezeAccumulating(anchor);
    }

    /// <summary>
    /// 直接扣除剩余冻结 CD，最低减到 0（不储存负 CD）。
    /// </summary>
    /// <param name="npc">被命中的部位，内部会自动路由到元素锚点</param>
    /// <param name="seconds">要扣除的秒数</param>
    public void ReduceFreezeCooldown(NPC npc, float seconds)
    {
        if (npc == null) return;

        NPC anchor = npc.GetElementAnchorNPC();
        if (anchor == null || anchor.whoAmI == npc.whoAmI)
        {
            ReduceFreezeCooldownLocal(seconds);
            npc.netUpdate = true;
            return;
        }

        anchor.GetGlobalNPC<ElementalGlobalNPC>().ReduceFreezeCooldownLocal(seconds);
        anchor.netUpdate = true;
    }

    /// <summary>点燃立即清空冰积蓄并解冻；本帧尚未经过 NPC 更新的冻结也必须进入霜裂。</summary>
    internal void ClearFreezeForIgnition(NPC anchor, int player)
    {
        bool frozen = anchor.HasBuff<ElementalAffliction_Freeze>();
        WaterExposureNPC.ConsumeStatus(anchor, ModContent.BuffType<ElementalAffliction_Freeze>(), int.MaxValue, player);
        foreach (NPC part in Main.ActiveNPCs)
        {
            if (part != anchor && part.GetElementAnchorNPC() != anchor) continue;
            var state = part.GetGlobalNPC<ElementalGlobalNPC>();
            state.SetCurrentAccumulation(ElementType.Ice, 0);
            if (!part.GetGlobalNPC<ForcedFreeze>().Active) state.SetAffliction(ElementType.Ice, false);
            state.IsLogicFrozen = false;
            part.netUpdate = true;
        }
        if ((frozen || freezeWasActive) && !anchor.GetGlobalNPC<ForcedFreeze>().Active)
        {
            freezeCooldown = FreezeCooldownDuration;
            freezeWasActive = false;
            freezeReductionRemainder = 0;
            burningFrostTicks = 0;
        }
    }

    private void ReduceFreezeCooldownLocal(float seconds)
    {
        if (!float.IsFinite(seconds) || seconds <= 0f || freezeCooldown <= 0) return;
        double total = freezeReductionRemainder + seconds * 60d;
        int ticks = (int)Math.Min(freezeCooldown, Math.Floor(total + .0001));
        freezeReductionRemainder = Math.Max(0, total - ticks);
        freezeCooldown = Math.Max(0, freezeCooldown - ticks);
        if (freezeCooldown == 0) freezeReductionRemainder = 0;
    }

    private void UpdateFreezeCooldown(NPC npc)
    {
        if (npc == null) return;

        // 只有锚点维护冻结 CD，其余部位通过 GetFreezeCooldown 转读锚点，避免各部位状态分裂。
        NPC anchor = npc.GetElementAnchorNPC();
        if (anchor == null || anchor.whoAmI != npc.whoAmI)
            return;

        bool frozenNow = ElementalStatusRules.IsFrozen(npc) || GetAffliction(ElementType.Ice) || IsLogicFrozen;

        if (frozenNow)
        {
            // 冻结中：CD 不推进，并记下“曾处于冻结”。
            freezeWasActive = true;
            freezeCooldown = 0;
            burningFrostTicks = 0;
            freezeReductionRemainder = 0;
            return;
        }

        if (freezeWasActive)
        {
            // 冻结刚结束的这一帧，CD 从此刻开始计时。
            freezeWasActive = false;
            burningFrostTicks = 0;
            freezeCooldown = FreezeCooldownDuration;
            freezeReductionRemainder = 0;
            return;
        }

        if (freezeCooldown > 0)
        {
            freezeCooldown--;
            if (FireBurnNPC.IsBurning(npc))
            {
                if (++burningFrostTicks >= 2)
                {
                    freezeCooldown = Math.Max(0, freezeCooldown - 1);
                    burningFrostTicks = 0;
                }
            }
            else burningFrostTicks = 0;
        }
        else burningFrostTicks = 0;
    }

    #endregion

    public sealed class BuildUpProgressContext
    {
        private float current;
        private float max;
        // 附着可视时间，归零一定时间后不再显示异常条
        private float visualTime;
        //处于元素异常中   
        private bool inAffliction;
        
        private int updateCounter;

        private int duration = 1;

        private int maxDuration = 1;

        // 距上一次有效积蓄经过的时间
        private int idleTime;

        // 超过该时间没有有效积蓄则清空，<=0 表示不自动清空
        private int idleResetTime = ElementBuildupBuffRegistry.DefaultIdleResetTime;

        public float Current
        {
            get => current;
            set => current = value < 0f ? 0f : value;
        }

        public float Max
        {
            get => max;
            set => max = value < 1f ? 1f : value;
        }

        public float VisualTime
        {
            get => visualTime;
            set => visualTime = value < 0f ? 0f : value;
        }

        public bool InAffliction
        {
            get => inAffliction;
            set => inAffliction = value;
        }

        public int UpdateCounter
        {
            get => updateCounter;
            set => updateCounter = value;
        }

        public int Duration
        {
            get => duration;
            set => duration = value < 0 ? 0 : value;
        }
        public int MaxDuration
        {
            get => maxDuration;
            set => maxDuration = value < 1 ? 1 : value;
        }

        public int IdleTime
        {
            get => idleTime;
            set => idleTime = value < 0 ? 0 : value;
        }

        public int IdleResetTime
        {
            get => idleResetTime;
            set => idleResetTime = value;
        }
    }

    // 异常积蓄槽，元素异常的积蓄值在此累计。
    public Dictionary<ElementType, BuildUpProgressContext> ElementAccumulation = new Dictionary<ElementType, BuildUpProgressContext>();

    // 同步异常积蓄槽
    public override void SendExtraAI(NPC npc, BitWriter bitWriter, BinaryWriter binaryWriter)
    {
        int validCount = 0;
        if (ElementAccumulation != null)
        {
            foreach (var accumulationPair in ElementAccumulation)
            {
                if (accumulationPair.Value != null)
                    validCount++;
            }
        }

        binaryWriter.Write(validCount);

        if (ElementAccumulation != null)
        {
            foreach (var accumulationPair in ElementAccumulation)
            {
                BuildUpProgressContext context = accumulationPair.Value;
                if (context == null)
                    continue;

                binaryWriter.Write((byte)accumulationPair.Key);
                binaryWriter.Write(context.Current);
                binaryWriter.Write(context.Max);
                //binaryWriter.Write(context.VisualTime);
                binaryWriter.Write(context.InAffliction);
                binaryWriter.Write(context.UpdateCounter);
                binaryWriter.Write(context.Duration);
                binaryWriter.Write(context.MaxDuration);
                binaryWriter.Write(context.IdleTime);
                binaryWriter.Write(context.IdleResetTime);
            }
        }

        binaryWriter.Write(freezeCooldown);
        binaryWriter.Write(freezeWasActive);
        binaryWriter.Write(burningFrostTicks);
        binaryWriter.Write(freezeReductionRemainder);

        base.SendExtraAI(npc, bitWriter, binaryWriter);
    }

    public override void ReceiveExtraAI(NPC npc, BitReader bitReader, BinaryReader binaryReader)
    {
        Dictionary<ElementType, BuildUpProgressContext> oldElementAccumulation = ElementAccumulation;
        ElementAccumulation = new Dictionary<ElementType, BuildUpProgressContext>();

        int count = binaryReader.ReadInt32();
        for (int i = 0; i < count; i++)
        {
            ElementType type = (ElementType)binaryReader.ReadByte();
            float visualTime = 0f;
            if (oldElementAccumulation != null
                && oldElementAccumulation.TryGetValue(type, out BuildUpProgressContext oldContext)
                && oldContext != null)
            {
                visualTime = oldContext.VisualTime;
            }
            BuildUpProgressContext context = new BuildUpProgressContext
            {
                Current = binaryReader.ReadSingle(),
                Max = binaryReader.ReadSingle(),
                VisualTime = visualTime,
                InAffliction = binaryReader.ReadBoolean(),
                UpdateCounter = binaryReader.ReadInt32(),
                Duration = binaryReader.ReadInt32(),
                MaxDuration = binaryReader.ReadInt32(),
                IdleTime = binaryReader.ReadInt32(),
                IdleResetTime = binaryReader.ReadInt32(),
            };

            // 首次收到未满积蓄时没有旧 VisualTime，仍需立即显示进度圈。
            if (context.Current > 0 || context.InAffliction) context.VisualTime = 120f;
            // 新版火焰由独立照射计时负责清零，服务器确认中断后不保留空圈残影。
            else if (type is ElementType.Fire or ElementType.Water && context.IdleResetTime == 0) context.VisualTime = 0f;

            ElementAccumulation[type] = context;
        }

        freezeCooldown = binaryReader.ReadInt32();
        freezeWasActive = binaryReader.ReadBoolean();
        burningFrostTicks = binaryReader.ReadInt32();
        freezeReductionRemainder = binaryReader.ReadDouble();

        base.ReceiveExtraAI(npc, bitReader, binaryReader);
    }

    public override void Load()
    {
        frozenTex ??= ModContent.Request<Texture2D>("KL/Effects/Tex/FrozenTexture",AssetRequestMode.ImmediateLoad).Value;
        base.Load();
    }
    

    public override void ResetEffects(NPC npc)
    {
        //IsLogicFrozen = false;
        // 重置所有属性
        if (ElementAccumulation != null)
        {
            foreach (var acc in ElementAccumulation)
            {
                if (acc.Value != null)
                {
                    if (acc.Value.InAffliction)
                    {
                        acc.Value.UpdateCounter++;
                    }
                    else
                    {
                        acc.Value.UpdateCounter = 0;
                    }
                    acc.Value.InAffliction = false;
                }
            }
        }
        // 普通冻结由 Buff.Update 写入；强制冻结只替换计时来源，共用冰异常、冰霜材质和状态条。
        if (npc.GetGlobalNPC<ForcedFreeze>() is { Active: true } hold)
        {
            var ice = GetOrCreateAccumulation(ElementType.Ice);
            if (ice.UpdateCounter == 0 || hold.Remaining > ice.MaxDuration) ice.MaxDuration = hold.Remaining;
            ice.Duration = hold.Remaining;
            SetAffliction(ElementType.Ice, true);
        }
        base.ResetEffects(npc);
    }

    public override void HitEffect(NPC npc, NPC.HitInfo hit)
    {
        if (npc.life<=0&& npc.HasBuff<ElementalAffliction_Freeze>())
        {
            npc.DelBuff(npc.FindBuffIndex(ModContent.BuffType<ElementalAffliction_Freeze>()));
        }        
        base.HitEffect(npc, hit);
    }
    

    public override bool CheckDead(NPC npc)
    {
        return base.CheckDead(npc);
    }

    public override bool PreAI(NPC npc)
    {
        npc.buffImmune[ModContent.BuffType<ElementalAffliction_Fire>()] = false;
        if (GetAffliction(ElementType.Ice)||IsLogicFrozen)
        {
            npc.position -= npc.velocity;
            return false;
        }
        else
        {
            frozenFrame = npc.frame;
        }
        return base.PreAI(npc);
    }
    
    public override void AI(NPC npc)
    {
        //if(GetCurrentAccumulation(ElementType.Fire)>0)PrintText("GetCurrentAccumulation(ElementType.Fire) " + GetCurrentAccumulation(ElementType.Fire));
        //if (FireAffliction) ElementAccumulation[ElementType.Fire].InAffliction = true;
        //if (FreezeAffliction) ElementAccumulation[ElementType.Ice].InAffliction = true;
        //FireDustEffect(npc);
        //LightningDustEffect(npc);
        
        //KLBasicDust.SpawnDust(npc.Center+new Vector2(Main.rand.NextFloat(-npc.width/2f,npc.width/2f),Main.rand.NextFloat(-npc.height/2f,npc.height/2f)),
            //ModContent.DustType<LightningDust3>(),new Vector2(Main.rand.NextFloat(-10.5f,10.5f),-10),30,new Color(150,220,255,255)*0.7f,new Vector2(0.8f));
        base.AI(npc);
    }

    public override void PostAI(NPC npc)
    {
        // 冻结判定必须在 IsLogicFrozen 被清除之前读取，CD 的起算点也就落在这里。
        // 注意：PreAI 返回 false 时 NPCLoader 依然会调用 PostAI，所以冻结中的实体也能推进 CD 状态。
        UpdateFreezeCooldown(npc);

        int cooldown = GetFreezeCooldown(npc);

        IsLogicFrozen = false;

        if (Main.netMode != NetmodeID.MultiplayerClient)
        {
            // 无积蓄超时清零由服务端（或单机）决定，客户端直接读同步结果，避免两端计数漂移。
            foreach (var accPair in ElementAccumulation)
            {
                BuildUpProgressContext progress = accPair.Value;
                if (progress == null || progress.IdleResetTime <= 0) continue;

                if (progress.Current > 0f && !progress.InAffliction)
                {
                    progress.IdleTime++;

                    if (progress.IdleTime >= progress.IdleResetTime)
                    {
                        progress.Current = 0f;
                        progress.VisualTime = 0f;
                        progress.IdleTime = 0;
                    }
                }
                else
                {
                    progress.IdleTime = 0;
                }
            }
        }

        if (Main.netMode != NetmodeID.Server)
        {
            foreach (var accPair in ElementAccumulation)
            {
                BuildUpProgressContext progress = accPair.Value;
                if (progress == null) continue;

                // 冻结 CD 期间即便没有积蓄也要保持图标可见，这里先垫住可视时间。
                if (accPair.Key == ElementType.Ice && !progress.InAffliction && cooldown > 0
                    && progress.VisualTime < 120f)
                {
                    progress.VisualTime = 120f;
                }

                // 距超时最后 1 秒内跟着剩余时间一起淡出，使得清空那一刻进度条刚好消失。
                if (progress.Current > 0f && !progress.InAffliction && progress.IdleResetTime > 0)
                {
                    int remaining = progress.IdleResetTime - progress.IdleTime;
                    if (remaining < 60 && progress.VisualTime > remaining)
                        progress.VisualTime = remaining;
                }

                if(progress.VisualTime > 0&& progress.Current<=0 && cooldown <= 0) progress.VisualTime--;
                SetDuration(accPair.Key,progress.Duration-1);
                //SetAffliction(accPair.Key,false);
            }
        }

        base.PostAI(npc);
    }

    public override bool PreDraw(NPC npc, SpriteBatch spriteBatch, Vector2 screenPos, Color drawColor)
    {

        if (GetAffliction(ElementType.Ice))
        {
            // 强制冻结已在更新前后锁定姿态。中途入镜的 NPC 可能从未绘制过，不能套用旧绘制帧。
            if (!npc.GetGlobalNPC<ForcedFreeze>().Active)
            {
                npc.frame = frozenFrame;
                npc.frameCounter = frozenFrameCounter;
            }
            
            EndBeginDraw(0,1);
            Rectangle frame = npc.frame;
            Texture2D tex = TextureAssets.Npc[npc.type].Value; 
            
            Vector2 frostScale = Vector2.One/(frozenTex.Size()/npc.frame.Size());
            
            Vector2 uFrameUVMin = new Vector2(
                frame.X / (float)tex.Width,
                frame.Y / (float)tex.Height
            );

            Vector2 uFrameUVMax = new Vector2(
                (frame.X + frame.Width) / (float)tex.Width,
                (frame.Y + frame.Height) / (float)tex.Height
            );
            
            frozen.SetTexture(1,frozenTex);
            frozen.SetValue("uFrameUVMin",uFrameUVMin);
            frozen.SetValue("uFrameUVMax",uFrameUVMax);
            frozen.SetValue("uFrostScale",frostScale);
            frozen.SetValue("uFrostOffset",new Vector2(0));
            frozen.SetValue("uFrostStrength",0.6f);
            frozen.Apply();

        }
        else
        {
            if (IsLogicFrozen)
            {
                npc.frame = frozenFrame;
                npc.frameCounter = frozenFrameCounter;
            }
            else
            {
                frozenFrame = npc.frame;
                frozenFrameCounter = npc.frameCounter;
            }
        }
        return base.PreDraw(npc, spriteBatch, screenPos, drawColor);
    }

    public override void PostDraw(NPC npc, SpriteBatch spriteBatch, Vector2 screenPos, Color drawColor)
    {
        if (GetAffliction(ElementType.Ice))
        {
            EndBeginDraw();
        }
        
        base.PostDraw(npc, spriteBatch, screenPos, drawColor);
    }

    public override void OnHitByItem(NPC npc, Player player, Item item, NPC.HitInfo hit, int damageDone)
    {
        //OnHitByElement(npc, hit);
        base.OnHitByItem(npc, player, item, hit, damageDone);
    }

    public override bool PreKill(NPC npc)
    {
        return base.PreKill(npc);
    }

    public override void OnHitByProjectile(NPC npc, Projectile projectile, NPC.HitInfo hit, int damageDone)
    {
        base.OnHitByProjectile(npc, projectile, hit, damageDone);
    }

    // 处理元素命中并造造异常
    public void OnHitByElement(ElementType element, NPC npc, NPC.HitInfo hit) =>
        OnHitByElement(element, npc, hit, -1);

    public void OnHitByElement(ElementType element, NPC npc, NPC.HitInfo hit, int sourcePlayer)
        => OnHitByElement(element, npc, hit, sourcePlayer, null);

    public void OnHitByElement(ElementType element, NPC npc, NPC.HitInfo hit, int sourcePlayer, float? hitCountGain)
        => OnHitByElement(element, npc, hit, sourcePlayer, hitCountGain, null);

    public void OnHitByElement(ElementType element, NPC npc, NPC.HitInfo hit, int sourcePlayer, float? hitCountGain, ElementBuildupBatch attack)
    {
        if (Main.netMode == NetmodeID.MultiplayerClient || hitCountGain is not > 0 or > 100 || hit.Damage <= 0
            || FireBurnNPC.CaptureHit(npc) is not { } receipt) return;
        var anchor = Main.npc[receipt.AnchorIndex];
        if (!ElementBuildupBuffRegistry.CanAttachAtHit(anchor, element)) return;
        if (element == ElementType.Fire) FireBurnNPC.ApplyPoints(receipt, sourcePlayer, hitCountGain.Value, 1, hit.Damage, attack);
        else if (element == ElementType.Water) WaterExposureNPC.ApplyPoints(receipt, sourcePlayer, hitCountGain.Value, hit.Damage, attack);
        else if (attack?.TryClaim(receipt, element) != false)
            anchor.netUpdate |= ElementBuildupBuffRegistry.TryApply(new(anchor, element, hit, sourcePlayer, hitCountGain, receipt));
    }

    /// <summary>
    ///  应用异常dot伤害
    /// </summary>
    /// <param name="npc"></param>
    /// <param name="damage"></param>
    /// <param name="element"></param>
    public void ApplyAfflictionDamage(NPC target, int damage, ElementType element)
    {
        ApplyAfflictionDamageInternal(target, damage, (byte)element);
    }

    public void ApplyAfflictionDamageInternal(NPC target, int damage, byte element)
    {
        if (Main.netMode == NetmodeID.MultiplayerClient || target is not { active: true }
            || damage <= 0 || target.life <= 0 || target.dontTakeDamage || target.immortal) return;
        var hit = new NPC.HitInfo { Damage = damage, SourceDamage = damage, DamageType = DamageClass.Default };
        ElementStrikeSystem.StrikeAffliction(target, hit, (ElementType)element);
    }

    #region 异常条绘制
    private static readonly Vector4 FreezeCooldownRingColor = new Vector4(0.80f, 0.85f, 0.90f, 0.90f);

    private static Texture2D freezeCooldownIcon;

    // 冻结 CD 用的灰白冰图标。冰图标是纯青色（R=0），ReColor 的灰度 pass 会丢弃任一通道为 0 的像素，
    // 整个图标都会消失，所以这里在 CPU 上按亮度转一份灰度贴图缓存起来。
    private static Texture2D GetFreezeCooldownIcon(Texture2D source)
    {
        if (freezeCooldownIcon is { IsDisposed: false })
            return freezeCooldownIcon;

        Color[] data = new Color[source.Width * source.Height];
        source.GetData(data);
        for (int i = 0; i < data.Length; i++)
        {
            Color c = data[i];
            // 贴图是预乘 alpha，亮度是 RGB 的线性组合，转换后依然保持预乘
            byte l = (byte)Math.Clamp((int)MathF.Round(c.R * 0.3f + c.G * 0.59f + c.B * 0.11f), 0, 255);
            data[i] = new Color(l, l, l, c.A);
        }

        freezeCooldownIcon = new Texture2D(source.GraphicsDevice, source.Width, source.Height);
        freezeCooldownIcon.SetData(data);
        return freezeCooldownIcon;
    }

    public override void Unload()
    {
        Texture2D texture = freezeCooldownIcon;
        freezeCooldownIcon = null;
        if (texture != null)
            Main.QueueMainThreadAction(texture.Dispose);
        base.Unload();
    }

    // 绘制异常条
    public override bool? DrawHealthBar(NPC npc, byte hbPosition, ref float scale, ref Vector2 position)
    {
        // 实体血条在世界合成后的 UI 阶段绘制，此时 inWorld 已结束。返回 false 同时跳过原版小血条。
        if ((WorldScene.Hidden & WorldDrawMask.NPCs) != 0) return false;

        if (ElementAccumulation is null || !IsBeginDrawCalled()) return base.DrawHealthBar(npc, hbPosition, ref scale, ref position);

        // 冻结 CD 期间即便没有任何积蓄也要显示灰白图标，所以先把冰的条目补上再判断是否需要绘制。
        GetOrCreateAccumulation(ElementType.Ice);

        if (ElementAccumulation.Count == 0) return base.DrawHealthBar(npc, hbPosition, ref scale, ref position);

        if (npc.GetRealNpc() is {} realNpc && realNpc.whoAmI!=npc.whoAmI) return base.DrawHealthBar(npc, hbPosition, ref scale, ref position);

        bool wormRoot = npc.GetGlobalNPC<MainParentGlobalNpc>().IsWormMainParent;
        BuildUpProgressContext iceProgress = GetIceHealthBarProgress(npc);
        BuildUpProgressContext fireProgress = GetFireHealthBarProgress(npc);
        if (fireProgress != null) GetOrCreateAccumulation(ElementType.Fire);
        BuildUpProgressContext waterProgress = GetWaterHealthBarProgress(npc);
        if (waterProgress != null) GetOrCreateAccumulation(ElementType.Water);

        Vector2 anchor = position;

        // 多体节蠕虫：只让主体绘制一次，并让位置按毁灭者风格跟随离玩家最近且可见的体节。
        if (wormRoot)
        {
            if (TryGetWormHealthBarAnchor(npc, out Vector2 wormAnchor))
                anchor = wormAnchor;
        }

        EndBeginDraw(0, 1);
        Vector2 offset = new Vector2(0, 17 + 12.0f * scale);
        Vector2 barScale = new Vector2(2.0f);
        Vector2 iconScale = new Vector2(1);
        float xOffset = 35;

        // 冻结 CD 与积蓄条共用一套绘制，但冰冻在 CD 期间需要单独显示一个灰白图标，
        // 因此这里在遍历前把虚拟的冰条补进集合，避免绘制循环被拆散。
        GetOrCreateAccumulation(ElementType.Ice);

        // 多部位 Boss 上 CD 存在锚点里，这里转读一次，避免各部件显示不一致。
        int cooldown = GetFreezeCooldown(npc);

        //Todo: 改为反向绘制，避免最先出现的异常改变位置
        foreach (var accumulationPair in ElementAccumulation)
        {
            BuildUpProgressContext displayProgress = accumulationPair.Key == ElementType.Ice
                ? iceProgress : accumulationPair.Key == ElementType.Fire
                ? fireProgress ?? accumulationPair.Value : accumulationPair.Key == ElementType.Water
                    ? waterProgress ?? accumulationPair.Value : accumulationPair.Value;
            if(displayProgress.VisualTime<=0)continue;
            float alpha = KLMathF.ClampLerp(0, 1, displayProgress.VisualTime / 60f);
            //displayProgress.InAffliction
            Asset<Texture2D> icon = ElementTypeHelper.GetElementIconTexture(accumulationPair.Key);
            //rintText(displayProgress.Current);
            Vector4 progressColor = ElementTypeHelper.GetElementColor(accumulationPair.Key).ToVector4();
            float progress = displayProgress.Current/(float)displayProgress.Max;

            // 冻结 CD 中的冰：灰白图标 + 反向倒计时环
            bool freezeCooldownVisual = accumulationPair.Key == ElementType.Ice
                                        && !displayProgress.InAffliction
                                        && cooldown > 0;

            if (progress <= 0.001f&&!displayProgress.InAffliction)
            {
                progressColor = new Vector4(0.20f, 0.20f, 0.20f, 0.80f);
            }

            if (displayProgress.InAffliction)
            {
                progress = displayProgress.Duration/(float)displayProgress.MaxDuration;


                ProgressCircleEffect(1, ringWidth: 0.08f, progressColor: progressColor,bloomStrength:0.5f);
                int count = displayProgress.UpdateCounter;
                //根据count持续的做从3到1的渐变
                float extraScale = KLMathF.ClampLerp(1,1.8f, count%30/30f);
                float extraAlpha = KLMathF.ClampLerp(0, 1, 1-count%30/30f);
                //PrintText(extraScale);
                DrawInWorld(icon.Value, anchor+offset, Color.White*alpha*extraAlpha, barScale*extraScale);

            }

            // 圆环 shader 不采样贴图，只借图标的四边形出图，所以 Apply 之后必须紧跟这一次绘制。
            // 冻结 CD 中进度弧长度就是剩余 CD 占比，随时间变短，读起来就是倒计时。
            if (freezeCooldownVisual)
                ProgressCircleEffect(cooldown / (float)FreezeCooldownDuration, ringWidth: 0.08f, progressColor: FreezeCooldownRingColor);
            else
                ProgressCircleEffect(progress, ringWidth: 0.08f, progressColor: progressColor);
            DrawInWorld(icon.Value, anchor+offset, Color.White*alpha, barScale);

            offset.X += xOffset;
        }
        EndBeginDraw();

        offset = new Vector2(0, 17 + 12.0f * scale);
        foreach (var accumulationPair in ElementAccumulation)
        {
            BuildUpProgressContext displayProgress = accumulationPair.Key == ElementType.Ice
                ? iceProgress : accumulationPair.Key == ElementType.Fire
                ? fireProgress ?? accumulationPair.Value : accumulationPair.Key == ElementType.Water
                    ? waterProgress ?? accumulationPair.Value : accumulationPair.Value;
            if(displayProgress.VisualTime<=0)continue;
            float alpha = KLMathF.ClampLerp(0, 1, displayProgress.VisualTime / 60f);

            Asset<Texture2D> icon = ElementTypeHelper.GetElementIconTexture(accumulationPair.Key);
            bool freezeCooldownVisual = accumulationPair.Key == ElementType.Ice
                                        && !displayProgress.InAffliction
                                        && cooldown > 0;

            // 冻结 CD 中显示灰白图标，剩余时间由外圈进度弧表示
            Texture2D iconTexture = freezeCooldownVisual ? GetFreezeCooldownIcon(icon.Value) : icon.Value;
            DrawInWorld(iconTexture, anchor+offset, Color.White*alpha, iconScale);
            offset.X += xOffset;
        }

        return base.DrawHealthBar(npc, hbPosition, ref scale, ref position);
    }
    

    // 非蠕虫的每个部位各自绘制，但积蓄、冻结持续状态和可视时间统一读取元素主体。
    // 冷却也由同一主体持有；补齐空条目以覆盖只有霜裂冷却的状态。
    internal BuildUpProgressContext GetIceHealthBarProgress(NPC npc)
    {
        NPC anchor = npc.GetElementAnchorNPC();
        ElementalGlobalNPC owner = anchor == null || anchor == npc ? this : anchor.GetGlobalNPC<ElementalGlobalNPC>();
        return owner.GetOrCreateAccumulation(ElementType.Ice);
    }

    // 显示与实际点燃判定读取同一个元素主体，不再从独立体节中挑选进度。
    internal BuildUpProgressContext GetFireHealthBarProgress(NPC npc)
    {
        NPC anchor = FireBurnNPC.GetBurnAnchor(npc);
        if (anchor == null) return null;
        ElementalGlobalNPC owner = anchor == npc ? this : anchor.GetGlobalNPC<ElementalGlobalNPC>();
        owner.ElementAccumulation.TryGetValue(ElementType.Fire, out var progress);
        return progress;
    }

    internal BuildUpProgressContext GetWaterHealthBarProgress(NPC npc)
    {
        NPC anchor = FireBurnNPC.GetBurnAnchor(npc);
        if (anchor == null) return null;
        ElementalGlobalNPC owner = anchor == npc ? this : anchor.GetGlobalNPC<ElementalGlobalNPC>();
        owner.ElementAccumulation.TryGetValue(ElementType.Water, out var progress);
        return progress;
    }

    private bool TryGetWormHealthBarAnchor(NPC root, out Vector2 anchor)
    {
        anchor = default;

        if (root == null || !root.active)
        {
            hasWormHealthBarAnchorCache = false;
            wormHealthBarAnchorCache = default;
            return false;
        }

        int rootId = root.whoAmI;
        if (rootId < 0 || rootId >= Main.npc.Length)
        {
            hasWormHealthBarAnchorCache = false;
            wormHealthBarAnchorCache = default;
            return false;
        }

        Player p = Main.player[Main.myPlayer];
        float bestDist = 999999f;
        int bestIndex = -1;

        foreach (var n in Main.ActiveNPCs)
        {
            if (!n.active)
                continue;

            if (n.whoAmI != rootId && n.realLife != rootId)
                continue;

            Vector2 diff = p.Center - n.Center;
            float dist = diff.Length();
            if (dist >= bestDist)
                continue;

            if (!Collision.CanHit(p.Center, 1, 1, n.Center, 1, 1))
                continue;

            bestDist = dist;
            bestIndex = n.whoAmI;
        }

        if (bestIndex < 0 || bestDist >= Main.screenWidth)
        {
            hasWormHealthBarAnchorCache = false;
            wormHealthBarAnchorCache = default;
            return false;
        }

        NPC segment = Main.npc[bestIndex];
        Vector2 targetAnchorBase = segment.position;
        if (!hasWormHealthBarAnchorCache)
        {
            wormHealthBarAnchorCache = targetAnchorBase;
            hasWormHealthBarAnchorCache = true;
        }
        else
        {
            wormHealthBarAnchorCache = (wormHealthBarAnchorCache * 49f + targetAnchorBase) / 50f;
        }

        anchor = wormHealthBarAnchorCache + new Vector2(segment.width / 2f, segment.height / 2f);
        return true;
    }
    
    #endregion
}
