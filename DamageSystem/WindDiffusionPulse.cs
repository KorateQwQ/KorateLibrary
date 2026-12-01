using KL.Buffs.ElementalDebuff;
using KL.Utils;

namespace KL.DamageSystem;

/// <summary>权威端同一风脉冲中的直接命中源、范围接收者分别按元素主体去重。</summary>
internal sealed class WindDiffusionPulse
{
    private readonly ElementBuildupBatch sources = new();
    private readonly ElementBuildupBatch receivers = new();
    internal uint LastHitTick;

    internal void Spread(FireBurnHit source, Vector2 impact, Player caster)
    {
        var element = source.ActiveElement();
        if (!sources.TryClaim(source, element)) return;
        float radius = ElementalStatusRules.WindDiffusionRadius;
        float points = ElementalStatusRules.WindDiffusionPoints;
        if (points <= 0f) return;
        foreach (var part in Main.ActiveNPCs) {
            if (Vector2.DistanceSquared(impact, part.Hitbox.ClosestPointInRect(impact)) > radius * radius
                || FireBurnNPC.CaptureHit(part) is not { } hit) continue;
            var anchor = Main.npc[hit.AnchorIndex];
            if (anchor.friendly || anchor.immortal || !receivers.TryClaim(hit, element)) continue;
            if (element == ElementType.Ice && hit.WasFrozen) {
                ExtendFreeze(anchor);
                continue;
            }
            if (!ElementBuildupBuffRegistry.CanAttachAtHit(anchor, element)) continue;
            switch (element) {
                case ElementType.Fire:
                    var burn = anchor.GetGlobalNPC<FireBurnNPC>();
                    int owner = hit.WasBurning && burn.SourcePlayer >= 0 ? burn.SourcePlayer : caster.whoAmI;
                    int damage = hit.WasBurning ? burn.DamagePerTick : caster.GetModPlayer<ElementalInfusionPlayer>().BurnDamage;
                    burn.ApplyToAnchor(anchor, owner, points, damage, hit);
                    break;
                case ElementType.Water:
                    WaterExposureNPC.ApplyPoints(hit, caster.whoAmI, points);
                    break;
                case ElementType.Ice:
                    anchor.netUpdate |= ElementBuildupBuffRegistry.TryApply(new(anchor, element, default, caster.whoAmI, points, hit, diffusion: true));
                    break;
            }
            // 本脉冲刚扩散出的状态不能在后续直接命中时再成为扩散源。
            if (element != hit.ActiveElement() && FireBurnNPC.CaptureHit(part)?.ActiveElement() == element)
                sources.TryClaim(hit, element);
        }
    }

    private static void ExtendFreeze(NPC anchor)
    {
        var state = anchor.GetGlobalNPC<ElementalGlobalNPC>();
        int extra = Math.Min(ElementalStatusRules.WindFreezeExtensionTicks, ElementalStatusRules.WindFreezeExtensionLimit - state.WindFreezeExtension);
        if (extra <= 0) return;
        int buff = ModContent.BuffType<ElementalAffliction_Freeze>();
        int remaining = anchor.buffTime[anchor.FindBuffIndex(buff)];
        state.WindFreezeExtension += extra;
        anchor.AddBuffToAnchorParts(buff, remaining + extra, forcedAddBuff: true);
        anchor.netUpdate = true;
    }
}
