using System;

namespace KL.RoguelikeSystem.RunePlaques;

/// <summary>孵化时的原生虫群。蜂巢增员沿用单只伤害，禁书残页只累计实付魔力。</summary>
public readonly record struct ManaSwarmBatch(float Cost, int Count, float RoundDamage)
{
    /// <summary>每只噬魂虫一次扑咬的基础召唤伤害。</summary>
    public float BiteDamage => Count == 0 ? 0f : RoundDamage / Count;
}

/// <summary>噬魔虫群的魔力收益与原版消耗规则。</summary>
public static class ManaSwarmRules
{
    /// <summary>达到当前基质每轮上限所需的扣费前魔力。</summary>
    public static int ManaCap => 400;
    /// <summary>每批消耗当前原版魔力的百分比。</summary>
    public static int VanillaPercent => 20;
    /// <summary>每批最多消耗的原版魔力。</summary>
    public static int VanillaCostCap => ManaCap * VanillaPercent / 100;
    private static int ThirdWorm => 150;
    private static int FourthWorm => 200;
    private static int ManaStep => 5;

    /// <summary>按当前原版魔力计算一次孵化的费用。</summary>
    public static int VanillaCost(int current) => current <= 0 ? 0 :
        Math.Max(1, Math.Min(current, ManaCap) * VanillaPercent / 100);

    /// <summary>current 为扣费前余量。roundCap 已含基质共鸣和品质，尚未乘召唤增伤。</summary>
    public static ManaSwarmBatch Preview(float current, float cost, float roundCap)
    {
        if (!float.IsFinite(current)) throw new ArgumentOutOfRangeException(nameof(current));
        if (!float.IsFinite(cost) || cost < 0) throw new ArgumentOutOfRangeException(nameof(cost));
        if (!float.IsFinite(roundCap) || roundCap < 0) throw new ArgumentOutOfRangeException(nameof(roundCap));
        if (cost <= 0 || current < cost) return default;

        int count = current < ThirdWorm ? 2 : current < FourthWorm ? 3 : 4;
        // 保留原版每 5 点一档和低魔保底。特殊资源的实付量不参与分档。
        int mana = Math.Max(ManaStep, (int)Math.Min(current, ManaCap) / ManaStep * ManaStep);
        int weight = mana + Math.Min(mana, FourthWorm);
        return new(cost, count, roundCap * weight / (ManaCap + FourthWorm));
    }
}
