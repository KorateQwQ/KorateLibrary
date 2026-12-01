#if DEBUG
using SilkyUIFramework;
using Terraria;
using Terraria.GameInput;
using Terraria.ModLoader;

namespace KL.Diagnostics.Dps;

[Autoload(Side = ModSide.Client)]
public sealed class DpsSystem : ModSystem
{
    internal static DamageCapture Capture { get; private set; } = new();
    internal static ModKeybind ToggleKey { get; private set; }

    public override void Load()
    {
        ToggleKey = KeybindLoader.RegisterKeybind(Mod, "DebugDps", "F8");
    }

    public override void OnWorldLoad()
    {
        Capture = new() { Recording = true };
        BossTargets.ImportChecklist();
    }
    public override void OnWorldUnload() => Capture = new();

    public override void Unload()
    {
        ToggleKey = null;
        BossTargets.Clear();
        Capture = new();
    }

    public override void PostUpdateEverything()
    {
        if (!Main.gameMenu && !Main.gamePaused) Capture.EndTick(BossTargets.AnyLivingBoss());
    }

    internal static void Toggle()
    {
        if (Main.dedServ || Main.gameMenu || SilkyUISystem.ServiceProvider == null) return;
        if (!SilkyUIRenderSystem.Instance.TryGetInstance<DpsPanel>(out var panel)) return;
        panel.Enabled = !panel.Enabled;
    }
}

[Autoload(Side = ModSide.Client)]
public sealed class DpsPlayer : ModPlayer
{
    public override void ProcessTriggers(TriggersSet triggersSet)
    {
        if (Player.whoAmI == Main.myPlayer && !Main.drawingPlayerChat && !Main.editSign && !Main.editChest &&
            !PlayerInput.WritingText && DpsSystem.ToggleKey?.JustPressed == true)
            DpsSystem.Toggle();
    }

    public override void OnHitNPCWithProj(Projectile proj, NPC target, NPC.HitInfo hit, int damageDone)
    {
        if (proj.owner == Main.myPlayer) RecordHit(new(true, proj.type), target, damageDone);
    }

    public override void OnHitNPCWithItem(Item item, NPC target, NPC.HitInfo hit, int damageDone)
        => RecordHit(new(false, item.type), target, damageDone);

    private void RecordHit(DamageSource source, NPC target, int damageDone)
    {
        if (Main.dedServ || Player.whoAmI != Main.myPlayer || damageDone <= 0 || target.friendly) return;
        var capture = DpsSystem.Capture;
        bool boss = BossTargets.IsBoss(target);
        // An add may take the first hit of a newly spawned encounter before the end-of-tick scan.
        if (!boss && capture.AwaitingEncounter && BossTargets.AnyLivingBoss()) capture.BeginEncounter();
        capture.Record(source, damageDone, boss, true);
    }
}
#endif
