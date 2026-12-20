using KL.Buffs.ElementalDebuff;
using KL.Utils;

namespace KL.DamageSystem;

/// <summary>水、火、冰的公共异常规则；附着与状态转换由权威端处理。</summary>
public static partial class ElementalStatusRules
{
    public const float Capacity = 100f;
    public const float FrostSecondsPerFirePoint = .05f;

    internal static ElementType ActiveElement(this FireBurnHit hit) => hit.WasFrozen ? ElementType.Ice
        : hit.WasWet ? ElementType.Water : hit.WasBurning ? ElementType.Fire : ElementType.None;

    internal static float BuildupMultiplier(ElementType incoming, FireBurnHit hit)
    {
        var active = hit.ActiveElement();
        if (active == ElementType.None || active == incoming) return 1f;
        if (incoming == ElementType.Ice && active == ElementType.Water) return WetToFreezeBuildupMultiplier;
        return ReplacementBuildupMultiplier;
    }

    /// <summary>索敌、增伤和元素反应共用的冻结判定。包含普通与强制冻结，不含解冻后的霜裂。</summary>
    public static bool IsFrozen(NPC npc) => npc.GetElementAnchorNPC() is { } anchor
        && (anchor.HasBuff<ElementalAffliction_Freeze>() || anchor.GetGlobalNPC<ForcedFreeze>().Active);

    public static bool IsFrozenOrFrostFractured(NPC npc) => IsFrozen(npc) || npc.GetFreezeCooldown() > 0;

    internal static void OnWet(NPC anchor, int player)
    {
        WaterExposureNPC.ConsumeStatus(anchor, ModContent.BuffType<ElementalAffliction_Fire>(), int.MaxValue, player);
        anchor.GetGlobalNPC<FireBurnNPC>().ClearExposure(anchor);
    }

    internal static void OnIgnited(NPC anchor, int player)
    {
        anchor.GetGlobalNPC<ElementalGlobalNPC>().ClearFreezeForIgnition(anchor, player);
        WaterExposureNPC.ConsumeStatus(anchor, ModContent.BuffType<ElementalAffliction_Wet>(), int.MaxValue, player);
        anchor.GetGlobalNPC<WaterExposureNPC>().ClearExposure(anchor);
    }

    internal static void OnFrozen(NPC anchor, int player)
    {
        WaterExposureNPC.ConsumeStatus(anchor, ModContent.BuffType<ElementalAffliction_Fire>(), int.MaxValue, player);
        anchor.GetGlobalNPC<FireBurnNPC>().ClearExposure(anchor);
        WaterExposureNPC.ConsumeStatus(anchor, ModContent.BuffType<ElementalAffliction_Wet>(), int.MaxValue, player);
        anchor.GetGlobalNPC<WaterExposureNPC>().ClearExposure(anchor);
    }
}
