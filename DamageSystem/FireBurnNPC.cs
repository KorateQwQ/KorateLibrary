using System;
using System.IO;
using KL.Buffs.ElementalDebuff;
using KL.Extensions;
using KL.Utils;
using Terraria.ModLoader.IO;

namespace KL.DamageSystem;

/// <summary>命中前捕获身份，允许命中后处理致死伤害，同时拒绝已复用的 NPC 槽位。</summary>
public readonly record struct FireBurnHit(int TargetIndex, int TargetGeneration, int AnchorIndex, int AnchorGeneration, bool WasBurning, bool WasWet = false, bool WasFrozen = false);

/// <summary>燃烧状态属于统一元素主体；体节命中、续燃、首次奖励与 DOT 都归到同一主体。</summary>
public sealed class FireBurnNPC : GlobalNPC
{
    public const int ExposureTicks = 180;
    public const double DamageIgnitionFraction = .5;
    public const int DurationTicks = 900;
    public const float Capacity = ElementalStatusRules.Capacity;
    // 保留射线按付费间隔传入的时间预算；三秒附着换算为标准 100 点。
    public static float BuildupFromTicks(int ticks) => ticks * Capacity / ExposureTicks;
    /// <summary>与冻结共用无新增积蓄时的清空期限；每次有效积累重新计时。</summary>
    public const int ExposureIdleResetTicks = ElementBuildupBuffRegistry.DefaultIdleResetTime;
    private static int nextInstance;
    // 主体共用一条积蓄：多名玩家的有效附着相加，任意一次有效积累都重新计时。
    private double exposure;
    private uint lastExposureHit;
    private bool rewarded;
    private bool managesProgress;
    private int damageClock;
    private uint lastDamageTick = uint.MaxValue;
    public int InstanceId { get; private set; }
    public int SourcePlayer { get; private set; } = -1;
    public int DamagePerTick { get; private set; } = 1;
    public override bool InstancePerEntity => true;

    public override void SetDefaults(NPC npc)
    {
        InstanceId = Main.netMode == NetmodeID.MultiplayerClient ? 0 : ++nextInstance;
        exposure = 0;
        lastExposureHit = 0;
        rewarded = false;
        managesProgress = false;
        SourcePlayer = -1;
        DamagePerTick = 1;
        damageClock = 0;
        lastDamageTick = uint.MaxValue;
    }

    internal static NPC GetBurnAnchor(NPC npc)
    {
        if (npc is not { active: true } || npc.life <= 0) return null;
        // 已失去共享血量主体的残留体节不能退回为新的独立点燃目标。
        if (npc.realLife >= 0 && npc.realLife != npc.whoAmI
            && (npc.realLife >= Main.npc.Length || Main.npc[npc.realLife] is not { active: true, life: > 0 })) return null;
        return npc.GetElementAnchorNPC();
    }

    public static bool IsBurning(NPC npc) => GetBurnAnchor(npc) is { active: true } anchor
        && anchor.HasBuff<ElementalAffliction_Fire>();

    public static FireBurnHit? CaptureHit(NPC target)
    {
        if (target is not { active: true } || target.life <= 0 || target.friendly || target.immortal || target.dontTakeDamage)
            return null;
        NPC anchor = GetBurnAnchor(target);
        if (anchor is not { active: true } || anchor.life <= 0 || anchor.lifeMax <= 0) return null;
        return new(target.whoAmI, target.GetGlobalNPC<FireBurnNPC>().InstanceId,
            anchor.whoAmI, anchor.GetGlobalNPC<FireBurnNPC>().InstanceId, IsBurning(target), WaterExposureNPC.IsWet(anchor), ElementalStatusRules.IsFrozen(anchor));
    }

    /// <summary>
    /// 手动提交的多部位命中应共用该次攻击的积蓄记录。
    /// </summary>
    public static bool ApplyBeamHit(FireBurnHit hit, int player, int ticks, int dotDamage, int damageDone) =>
        ApplyPoints(hit, player, BuildupFromTicks(ticks), dotDamage, damageDone);

    public static bool ApplyPoints(FireBurnHit hit, int player, float points, int dotDamage, int damageDone)
        => ApplyPoints(hit, player, points, dotDamage, damageDone, null);

    public static bool ApplyPoints(FireBurnHit hit, int player, float points, int dotDamage, int damageDone, ElementBuildupBatch attack)
    {
        if (Main.netMode == NetmodeID.MultiplayerClient || player < 0 || player >= Main.maxPlayers
            || !Main.player[player].active || Main.player[player].dead || damageDone <= 0 || !(points > 0 && points <= Capacity)
            || hit.TargetIndex < 0 || hit.TargetIndex >= Main.maxNPCs
            || hit.AnchorIndex < 0 || hit.AnchorIndex >= Main.maxNPCs) return false;
        NPC target = Main.npc[hit.TargetIndex], anchor = Main.npc[hit.AnchorIndex];
        if (target == null || anchor == null || !target.TryGetGlobalNPC<FireBurnNPC>(out var targetState)
            || !anchor.TryGetGlobalNPC<FireBurnNPC>(out var anchorState)
            || targetState.InstanceId != hit.TargetGeneration || anchorState.InstanceId != hit.AnchorGeneration
            || anchor.lifeMax <= 0 || target.friendly || target.immortal
            || (!target.active && target.life > 0) || (!anchor.active && anchor.life > 0)) return false;
        if (attack?.TryClaim(hit, ElementType.Fire) == false) return false;
        // damageDone 为实际命中结算值；以主体最大生命为分母，50% 对应整条 100 点积蓄（180 tick 附着预算）。
        double damagePoints = damageDone * (Capacity / DamageIgnitionFraction) / anchor.lifeMax;
        return anchorState.ApplyToAnchor(anchor, player, points, dotDamage, hit, damagePoints: damagePoints, allowDefeated: true);
    }

    public bool ApplyExposure(NPC npc, int player, int ticks, int damage, bool ignite = false)
        => ApplyExposure(npc, player, ticks, damage, ignite, null);

    public bool ApplyExposure(NPC npc, int player, int ticks, int damage, bool ignite, ElementBuildupBatch attack)
    {
        if (Main.netMode == NetmodeID.MultiplayerClient || !npc.active || npc.life <= 0
            || npc.friendly || npc.dontTakeDamage || npc.immortal || player < 0 || player >= Main.maxPlayers
            || !Main.player[player].active || Main.player[player].dead || ticks <= 0) return false;
        if (CaptureHit(npc) is not { } hit || attack?.TryClaim(hit, ElementType.Fire) == false) return false;
        NPC anchor = Main.npc[hit.AnchorIndex];
        return anchor.GetGlobalNPC<FireBurnNPC>().ApplyToAnchor(anchor, player, BuildupFromTicks(ticks), damage, hit, ignite);
    }

    internal bool ApplyToAnchor(NPC npc, int player, float points, int damage, FireBurnHit hit, bool ignite = false,
        double damagePoints = 0, bool allowDefeated = false, bool diffusion = false)
    {
        // 时间保底与伤害补偿取较大值，不相加；体节合并由发起端按主体只提交一次保证。
        double gain = diffusion ? points : Math.Min(Capacity, Math.Max(points, damagePoints) * ElementalStatusRules.BuildupMultiplier(ElementType.Fire, hit));
        int buff = ModContent.BuffType<ElementalAffliction_Fire>();
        managesProgress = true;
        if (!ignite && (!hit.WasBurning || diffusion))
        {
            // 使用与冻结相同的闲置期限。
            double accumulated = Main.GameUpdateCount - lastExposureHit >= ExposureIdleResetTicks ? 0 : exposure;
            accumulated = Math.Min(Capacity, accumulated + gain);
            exposure = accumulated;
            lastExposureHit = Main.GameUpdateCount;
            if (npc.active && npc.life > 0) RefreshProgress(npc);
            if (diffusion && hit.WasBurning) return false;
            if (accumulated + 1e-5 < Capacity)
            {
                npc.GetGlobalNPC<ElementalGlobalNPC>().ReduceFreezeCooldown(npc, (float)gain * ElementalStatusRules.FrostSecondsPerFirePoint);
                return false;
            }
        }
        bool wasBurning = npc.HasBuff(buff) || hit.WasBurning;
        if (!npc.active || npc.life <= 0)
        {
            if (!allowDefeated) return false;
            exposure = 0;
            NotifyFirstIgnition(npc, player, wasBurning);
            return true;
        }
        if (!npc.HasBuff(buff)) ElementalStatusRules.OnIgnited(npc, player);
        npc.GetGlobalNPC<ElementalGlobalNPC>().ReduceFreezeCooldown(npc, (float)gain * ElementalStatusRules.FrostSecondsPerFirePoint);
        npc.AddBuffToAnchorParts(buff, DurationTicks, forcedAddBuff: true);
        if (!npc.HasBuff(buff)) return false;
        SourcePlayer = player;
        DamagePerTick = Math.Clamp(damage, 1, 1000);
        if (!wasBurning) damageClock = 0;
        exposure = 0;
        RefreshProgress(npc);
        npc.netUpdate = true;
        NotifyFirstIgnition(npc, player, wasBurning);
        return true;
    }

    private void NotifyFirstIgnition(NPC npc, int player, bool wasBurning)
    {
        if (!wasBurning) ElementBuildUpSystem.NotifyAffliction(player, ElementType.Fire, true);
        if (!rewarded)
        {
            rewarded = true;
            if (!wasBurning) FireBurnSystem.NotifyIgnited(npc, player);
        }
    }

    public override void PostAI(NPC npc)
    {
        if (managesProgress && Main.netMode != NetmodeID.MultiplayerClient && GetBurnAnchor(npc) == npc)
            RefreshProgress(npc);
    }

    internal void ClearExposure(NPC npc)
    {
        exposure = 0;
        RefreshProgress(npc);
    }

    internal void RefreshProgress(NPC npc)
    {
        int buffIndex = npc.FindBuffIndex(ModContent.BuffType<ElementalAffliction_Fire>());
        bool burning = buffIndex >= 0;
        double current = 0;
        if (Main.GameUpdateCount - lastExposureHit < ExposureIdleResetTicks) current = exposure;
        if (current == 0) exposure = 0;

        var progress = npc.GetGlobalNPC<ElementalGlobalNPC>().GetOrCreateAccumulation(ElementType.Fire);
        float visible = current > 0 || burning ? 120f : 0f;
        float shownProgress = (float)Math.Min(current, Capacity);
        if (progress.Current != shownProgress || progress.InAffliction != burning || progress.VisualTime != visible)
            npc.netUpdate = true;
        progress.Current = shownProgress;
        progress.Max = Capacity;
        progress.InAffliction = burning;
        progress.Duration = burning ? npc.buffTime[buffIndex] : 0;
        progress.MaxDuration = DurationTicks;
        progress.VisualTime = visible;
        // 本类按最后一次有效积累清除过期积蓄，禁止另一套通用闲置计时提前清空或延后清空显示。
        progress.IdleResetTime = 0;
        progress.IdleTime = 0;
    }

    public void UpdateDamage(NPC npc)
    {
        NPC anchor = GetBurnAnchor(npc);
        if (anchor is not { active: true } || !anchor.HasBuff<ElementalAffliction_Fire>()) return;
        if (anchor != npc)
        {
            anchor.GetGlobalNPC<FireBurnNPC>().UpdateDamage(anchor);
            return;
        }
        if (Main.netMode == NetmodeID.MultiplayerClient || lastDamageTick == Main.GameUpdateCount) return;
        lastDamageTick = Main.GameUpdateCount;
        if (++damageClock < 30) return;
        damageClock = 0;
        if (!npc.active || npc.life <= 0 || npc.dontTakeDamage || npc.immortal) return;
        if (SourcePlayer >= 0 && SourcePlayer < Main.maxPlayers && Main.player[SourcePlayer].active)
            npc.PlayerInteraction(SourcePlayer);
        // 固定小额 DOT，不经玩家增伤、暴击或元素积蓄；仍走原版受击、死亡、掉落和网络结算。
        var hit = new NPC.HitInfo { Damage = DamagePerTick, SourceDamage = DamagePerTick,
            DamageType = DamageClass.Default, HitDirection = 0 };
        ElementStrikeSystem.StrikeAffliction(npc, hit, ElementType.Fire);
    }

    public override void SendExtraAI(NPC npc, BitWriter bitWriter, BinaryWriter writer)
    {
        writer.Write(InstanceId);
        writer.Write(SourcePlayer);
        writer.Write(DamagePerTick);
    }

    public override void ReceiveExtraAI(NPC npc, BitReader bitReader, BinaryReader reader)
    {
        InstanceId = reader.ReadInt32();
        SourcePlayer = reader.ReadInt32();
        DamagePerTick = reader.ReadInt32();
    }
}

public sealed class FireBurnSystem : ModSystem
{
    public static event Action<NPC, int> Ignited;
    internal static void NotifyIgnited(NPC npc, int player) => Ignited?.Invoke(npc, player);
    public override void Unload() => Ignited = null;
}
