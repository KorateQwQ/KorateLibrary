#if DEBUG
using System.Collections.Generic;
using KL.Utils;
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
    private static bool opened;

    public override void Load()
    {
        ToggleKey = KeybindLoader.RegisterKeybind(Mod, "DebugDps", "F8");
        KLGameStateManager.OnBossLoot += OnBossLoot;
    }

    private static void OnBossLoot(NPC boss, List<int> killers, int realMaxHp)
    {
        if (killers.Contains(Main.myPlayer)) Capture.PauseAfterCurrentHits();
    }

    public override void OnWorldLoad()
    {
        Reset();
        BossTargets.ImportChecklist();
    }
    public override void OnWorldUnload() => Reset();

    private static void Reset()
    {
        Capture = new();
        opened = false;
    }

    public override void Unload()
    {
        KLGameStateManager.OnBossLoot -= OnBossLoot;
        ToggleKey = null;
        BossTargets.Clear();
        Reset();
    }

    public override void PostUpdateEverything()
    {
        if (!Main.gameMenu && !Main.gamePaused) Capture.Advance();
    }

    internal static void Toggle()
    {
        if (Main.dedServ || Main.gameMenu || SilkyUISystem.ServiceProvider == null) return;
        if (!SilkyUIRenderSystem.Instance.TryGetInstance<DpsPanel>(out var panel)) return;
        panel.Enabled = !panel.Enabled;
        if (panel.Enabled && !opened)
        {
            Capture.Recording = true;
            opened = true;
        }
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
        if (Main.dedServ || Player.whoAmI != Main.myPlayer || proj.owner != Main.myPlayer ||
            !DpsSystem.Capture.Recording || target.friendly) return;
        DpsSystem.Capture.Record(new(true, proj.type), damageDone, BossTargets.IsBoss(target), true);
    }

    public override void OnHitNPCWithItem(Item item, NPC target, NPC.HitInfo hit, int damageDone)
    {
        if (Main.dedServ || Player.whoAmI != Main.myPlayer || !DpsSystem.Capture.Recording || target.friendly) return;
        DpsSystem.Capture.Record(new(false, item.type), damageDone, BossTargets.IsBoss(target), true);
    }
}
#endif
