using KL.Buffs.ElementalDebuff;
using KL.Drawing.Snippets;
using KL.Extensions;
using KL.Utils;

namespace KL.DamageSystem;

/// <summary>
/// 元素积蓄系统生命周期管理。
/// </summary>
public class ElementBuildUpSystem : ModSystem
{
    /// <summary>冻结条统一容量；命中点数属于各攻击来源，不在这里决定命中次数。</summary>
    public const float FreezeCapacity = 100f;
    public const float FreezeDamageFraction = .5f;
    /// <summary>冻结条积满后的冻结时长（tick）。</summary>
    public const int FreezeDuration = 240;
    /// <summary>富文本中冻结专有名词使用的 klicon 图标路径。</summary>
    public const string FreezeTermIcon = "KL/Drawing/Snippets/Icons/IceIcon";
    /// <summary>权威端实际施加冻结后通知，参数为元素锚点及本次命中的玩家；未知来源为 -1。</summary>
    public static event System.Action<NPC, int> FreezeTriggered;

    /// <summary>权威端按元素主体通知实际施加或主动清除的异常，续时与自然到期不触发。</summary>
    public static event System.Action<int, ElementType, bool> AfflictionChanged;

    internal static void NotifyAffliction(int player, ElementType element, bool applied) =>
        AfflictionChanged?.Invoke(player, element, applied);

    internal static void NotifyFreezeTriggered(NPC anchor, int sourcePlayer) => FreezeTriggered?.Invoke(anchor, sourcePlayer);
    /// <summary>
    /// 加载元素积蓄系统。
    /// </summary>
    public override void Load()
    {
        ElementBuildupBuffRegistry.Register(ElementType.Fire, ModContent.BuffType<ElementalAffliction_Fire>(), FireBurnNPC.DurationTicks, CommonPredict);
        ElementBuildupBuffRegistry.Register(ElementType.Ice, ModContent.BuffType<ElementalAffliction_Freeze>(), FreezeDuration, FreezePredict, routeToAnchor: true);
        ElementBuildupBuffRegistry.Register(ElementType.Lightning, ModContent.BuffType<ElementalAffliction_Electrocuted>(), 600, CommonPredict);
        ElementBuildupBuffRegistry.Register(ElementType.Water, ModContent.BuffType<ElementalAffliction_Wet>(), WaterExposureNPC.DurationTicks, CommonPredict);

        KLTerms.Register(new KLTerm(FreezeTermIcon, new Color(143, 227, 255),
            () => Language.GetTextValue("Mods.KL.Terms.Freeze.Name"),
            () => Language.GetTextValue("Mods.KL.Terms.Freeze.Description", FreezeCapacity, ElementalStatusRules.ReplacementBuildupMultiplier * 100f),
            () =>
            [
                (Language.GetTextValue("Mods.KL.Terms.Freeze.Duration"), (FreezeDuration / 60f).ToString("0.##"), Language.GetTextValue("Mods.KL.Terms.Seconds")),
                (Language.GetTextValue("Mods.KL.Terms.Freeze.Cooldown"), (ElementalGlobalNPC.FreezeCooldownDuration / 60f).ToString("0.##"), Language.GetTextValue("Mods.KL.Terms.Seconds")),
            ],
            () => Language.GetTextValue("Mods.KL.Terms.Categories.ElementalAffliction")));

        KLTerms.Register(new KLTerm("KL/Drawing/Snippets/Icons/WaterIcon", new Color(102, 195, 232),
            () => Language.GetTextValue("Mods.KL.Terms.Wet.Name"),
            () => Language.GetTextValue("Mods.KL.Terms.Wet.Description", WaterExposureNPC.Capacity, ElementalStatusRules.ReplacementBuildupMultiplier * 100f, ElementalStatusRules.WetToFreezeBuildupMultiplier),
            () => [(Language.GetTextValue("Mods.KL.Terms.Wet.Duration"), (WaterExposureNPC.DurationTicks / 60f).ToString("0.##"), Language.GetTextValue("Mods.KL.Terms.Seconds"))],
            () => Language.GetTextValue("Mods.KL.Terms.Categories.ElementalAffliction")));

        KLTerms.Register(new KLTerm("KL/Drawing/Snippets/Icons/FireIcon", new Color(255, 143, 90),
            () => Language.GetTextValue("Mods.KL.Terms.Burning.Name"),
            () => Language.GetTextValue("Mods.KL.Terms.Burning.Description", FireBurnNPC.Capacity, ElementalStatusRules.ReplacementBuildupMultiplier * 100f),
            () => [(Language.GetTextValue("Mods.KL.Terms.Burning.Duration"), (FireBurnNPC.DurationTicks / 60f).ToString("0.##"), Language.GetTextValue("Mods.KL.Terms.Seconds"))],
            () => Language.GetTextValue("Mods.KL.Terms.Categories.ElementalAffliction")));

        KLTerms.Register(new KLTerm("KL/Drawing/Snippets/Icons/WindIcon", new Color(124, 225, 194),
            () => Language.GetTextValue("Mods.KL.Terms.Diffusion.Name"),
            () => Language.GetTextValue("Mods.KL.Terms.Diffusion.Description"),
            Category: () => Language.GetTextValue("Mods.KL.Terms.Categories.ElementalAffliction")));

        base.Load();
    }

    /// <summary>
    /// 通用预测函数，如果NPC已处于元素异常状态，则不积累元素
    /// </summary>
    /// <param name="context"></param>
    /// <returns></returns>
    bool CommonPredict(ElementBuildupContext context)
    {
        ElementalGlobalNPC npc = context.Target.GetGlobalNPC<ElementalGlobalNPC>();

        return !npc.GetAffliction(context.Element);
    }

    /// <summary>
    /// 冻结的积累条件：冻结 CD 已经归零，且当前不处于冻结中。
    /// 仅用 <see cref="CommonPredict"/> 是不够的——冻结 buff 消失的那一刻就满足“未处于异常”，
    /// 但此时 CD 才刚开始计时，直接放行会导致刚解冻就立刻重新冻结。
    /// </summary>
    bool FreezePredict(ElementBuildupContext context)
    {
        // TryApply 已经把目标收敛到锚点，这里直接问锚点即可。
        return context.Target.IsFreezeAccumulating();
    }

    public override void Unload()
    {
        FreezeTriggered = null;
        AfflictionChanged = null;
        ElementBuildupBuffRegistry.Clear();
        base.Unload();
    }
}
