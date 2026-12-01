namespace KL.DamageSystem;

public static partial class ElementalStatusRules
{
    public static float ReplacementBuildupMultiplier => .6f;
    public static float WetToFreezeBuildupMultiplier => 2f;

    // 风没有自己的异常条。这是一次风命中用于扩散的标准积蓄预算，单位为点。
    public static float WindBaseBuildup => 30f;
    public static float WindDiffusionBuildupRatio => .2f;
    public static float WindDiffusionPoints => WindBaseBuildup * WindDiffusionBuildupRatio;
    public static float WindDiffusionRadius => 160f;
    public static int WindPulseTicks => 10;
    public static int WindFreezeExtensionTicks => 6;
    public static int WindFreezeExtensionLimit => 60;
}
