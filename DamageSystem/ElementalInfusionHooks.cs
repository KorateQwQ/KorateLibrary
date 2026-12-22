using KL.Utils;

namespace KL.DamageSystem;

/// <summary>一次攻击的元素和基础积蓄。只指定元素时只产生元素伤害。</summary>
public readonly record struct ElementInfusion
{
    public ElementType Element { get; }
    public float Buildup { get; }

    public ElementInfusion(ElementType element, float buildup = 0)
    {
        if (!Enum.IsDefined(element) || element == ElementType.None && buildup != 0)
            throw new ArgumentOutOfRangeException(nameof(element));
        if (!float.IsFinite(buildup) || buildup is < 0 or > 100)
            throw new ArgumentOutOfRangeException(nameof(buildup));
        Element = element;
        Buildup = buildup;
    }

    public static implicit operator ElementInfusion(ElementType element) => new(element);
}

public class ElementalInfusionPlayer : ModPlayer
{
    internal readonly ElementBuildupBatch MeleeAttack = new();
    private readonly Dictionary<ulong, WindDiffusionPulse> windPulses = new();
    private uint lastWindCleanup;

    internal WindDiffusionPulse GetWindPulse(ulong id)
    {
        uint now = Main.GameUpdateCount;
        if (now - lastWindCleanup >= 600) {
            foreach (var pair in windPulses)
                if (now - pair.Value.LastHitTick > 3600) windPulses.Remove(pair.Key);
            lastWindCleanup = now;
        }
        if (!windPulses.TryGetValue(id, out var pulse)) windPulses[id] = pulse = new();
        pulse.LastHitTick = now;
        return pulse;
    }
    internal ulong LastReceivedStrike;
    public ElementInfusion InfusionElement;
    public int BurnDamage = 1;
    public override void ResetEffects() { InfusionElement = default; BurnDamage = 1; }
}

/// <summary>一次攻击共用的积蓄记录。体节按主体和生成代次合并，各元素独立。</summary>
public sealed class ElementBuildupBatch
{
    private HashSet<(int Anchor, int Generation, ElementType Element)> claims;

    private static ulong nextWindId;
    private ulong windId;
    private uint windStart;
    internal ulong WindId(bool repeating)
    {
        if (windId == 0 || repeating && Main.GameUpdateCount - windStart >= ElementalStatusRules.WindPulseTicks) {
            windStart = Main.GameUpdateCount;
            windId = ++nextWindId;
        }
        return windId;
    }
    public void Reset() { claims?.Clear(); windId = 0; }
    internal bool TryClaim(FireBurnHit hit, ElementType element) =>
        (claims ??= new()).Add((hit.AnchorIndex, hit.AnchorGeneration, element));
    internal void Release(FireBurnHit hit, ElementType element) =>
        claims.Remove((hit.AnchorIndex, hit.AnchorGeneration, element));
}

public class ElementalGlobalProjectile : GlobalProjectile
{
    // 同一施法的多段命中可共享转换组；不同于逐脉冲重置的附着去重表。
    private static ulong nextGroup;
    public ulong ConversionGroup { get; set; }
    public void BeginConversionGroup() => ConversionGroup = ++nextGroup;

    public ElementInfusion InfusionElement;
    public override bool InstancePerEntity => true;
    private ElementBuildupBatch attack;
    public ElementBuildupBatch BuildupBatch => attack ??= new();
    /// <summary>一个弹幕默认算一次攻击。持续射线在每次付费脉冲开始时调用。</summary>
    public void BeginBuildupBatch() => attack?.Reset();

    internal static ElementInfusion Resolve(ElementInfusion own, int owner) => own.Element == ElementType.None && (uint)owner < Main.maxPlayers
        ? Main.player[owner].GetModPlayer<ElementalInfusionPlayer>().InfusionElement : own;
}

public class ElementalGlobalItem : GlobalItem
{
    public override void UseAnimation(Item item, Player player) => player.GetModPlayer<ElementalInfusionPlayer>().MeleeAttack.Reset();
    public ElementInfusion InfusionElement;
    public override bool InstancePerEntity => true;
}
