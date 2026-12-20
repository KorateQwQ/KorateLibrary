using Terraria.DataStructures;
using Terraria.Graphics;

namespace KL.Drawing;

[Flags]
public enum WorldDrawMask
{
    None = 0,
    Backdrop = 1, // 天空、背景和背景水
    Terrain = 2,  // 墙、物块、瀑布及物块实体
    SurfaceWater = 4,
    Rain = 8,
    Environment = Backdrop | Terrain | SurfaceWater | Rain,
    NPCs = 16,
    Projectiles = 32,
    Players = 64,
    Items = 128,
    Dust = 256,
    Gore = 512,
    Entities = NPCs | Projectiles | Players | Items | Dust | Gore,
    AllWorld = Environment | Entities | 1024
}

/// <summary>世界坐标锚点、它在屏幕上的归一化位置、相对玩家设置的倍率。</summary>
public readonly record struct SceneCamera(Vector2 Focus, Vector2 Anchor, float Zoom);

/// <summary>弹幕提供逐帧快照。独立场景独占机位和合成；普通遮挡可用 HideLayers 叠加。</summary>
public interface IWorldScene
{
    bool VisibleTo(Player viewer);
    int Priority => 0;
    WorldDrawMask Hidden { get; }
    SceneCamera? Camera => null;
    Color MinimumLight => Color.Black;
    bool SuspendEnvironmentCache => false;
    bool ComposesRadialBlur => false;
    void DrawBackdrop(SpriteBatch batch) { }
    void DrawTerrain(SpriteBatch batch) { }
    // 三个入口均无开启的批次。合成入口接收当前场景，返回时须重新绑定它。
    void Composite(SpriteBatch batch, RenderTarget2D scene) { }
}

[Autoload(Side = ModSide.Client)]
public sealed partial class WorldScene : ModSystem
{
    public static event Func<WorldDrawMask> HideLayers;
    public static IWorldScene Current { get; private set; }
    public static WorldDrawMask Hidden { get; private set; }
    public static Vector2 NormalZoom { get; private set; } = Vector2.One;
    private static RenderTarget2D directTarget;
    private static bool direct, inWorld;
    private static SceneCamera? camera;
    private static Color floor;
    internal static bool CompositeBlur => inWorld && Current?.ComposesRadialBlur == true;

    public override void Load()
    {
        Main.OnPreDraw += ResetFrame;
        IL_Main.DoDraw += PatchWorld;
        IL_Main.DoDraw_WallsTilesNPCs += PatchTerrain;
        On_Main.DrawPlayers_BehindNPCs += BehindPlayers;
        On_Main.DrawNPCs += DrawNPCs;
        On_Main.DrawCachedNPCs += CachedNPCs;
        On_Main.DrawSuperSpecialProjectiles += SpecialProjectiles;
        On_Main.DrawItems += Items;
        On_Main.DrawGore += Gore;
        On_Main.DrawGoreBehind += BackGore;
    }

    public override void Unload()
    {
        Main.OnPreDraw -= ResetFrame;
        IL_Main.DoDraw -= PatchWorld;
        IL_Main.DoDraw_WallsTilesNPCs -= PatchTerrain;
        On_Main.DrawPlayers_BehindNPCs -= BehindPlayers;
        On_Main.DrawNPCs -= DrawNPCs;
        On_Main.DrawCachedNPCs -= CachedNPCs;
        On_Main.DrawSuperSpecialProjectiles -= SpecialProjectiles;
        On_Main.DrawItems -= Items;
        On_Main.DrawGore -= Gore;
        On_Main.DrawGoreBehind -= BackGore;
        HideLayers = null;
        OnWorldUnload();
    }

    private static void ResetFrame(GameTime time)
    {
        // 菜单路径不调用 ModifyScreenPosition，全屏地图也可能从绘制中途直接返回。
        inWorld = false;
        if (Main.gameMenu || Main.mapFullscreen || !Main.LocalPlayer.active)
        {
            Hidden = default;
            Current = null;
            camera = null;
        }
    }

    public override void OnWorldUnload()
    {
        Current = null;
        Hidden = default;
        inWorld = direct = false;
        camera = null;
        NormalZoom = Vector2.One;
        var old = directTarget;
        directTarget = null;
        if (old != null) Main.QueueMainThreadAction(old.Dispose);
    }

    private static void Select()
    {
        var previous = Current;
        Current = null;
        Hidden = default;
        camera = null;
        floor = Color.Black;
        if (Main.gameMenu || Main.mapFullscreen || !Main.LocalPlayer.active) return;
        foreach (var p in Main.ActiveProjectiles)
        {
            if (p.ModProjectile is not IWorldScene s || !s.VisibleTo(Main.LocalPlayer)) continue;
            if (Current == null || s.Priority > Current.Priority || s.Priority == Current.Priority && s == previous)
                Current = s;
        }
        if (Current != null)
        {
            Hidden = Current.Hidden;
            camera = Current.Camera;
            floor = Current.MinimumLight;
        }
        if (HideLayers != null)
            foreach (Func<WorldDrawMask> request in HideLayers.GetInvocationList()) Hidden |= request();
    }

    public override void ModifyScreenPosition()
    {
        Select();
        // 替换整个环境时，原版缓存始终针对观众自己的机位预热。仅在提交实体前套用演出镜头。
        if (!Has(WorldDrawMask.Environment) && camera is { } c)
            Main.screenPosition = Position(c, NormalZoom * c.Zoom);
    }

    private static Vector2 Position(SceneCamera c, Vector2 zoom)
    {
        Vector2 size = new(Main.screenWidth, Main.screenHeight);
        var anchor = c.Anchor - new Vector2(.5f);
        if (Main.LocalPlayer.gravDir < 0) anchor.Y *= -1;
        return c.Focus - size * .5f - anchor * size / zoom;
    }

    public override void ModifyTransformMatrix(ref SpriteViewMatrix transform)
    {
        NormalZoom = transform.Zoom;
        if (camera is not { } c || Main.gameMenu || Main.mapFullscreen) return;
        // 原版 DrawNPCs 每侧仅多检查 800 世界像素，不让远景露出裁剪边缘。
        float min = Main.screenWidth / (Main.screenWidth + 1600f);
        min = Math.Max(min, Main.screenHeight / (Main.screenHeight + 1600f));
        transform.Zoom = Vector2.Max(new Vector2(min), NormalZoom * c.Zoom);
        // 只有完全替换环境时才允许镜头越过地图边沿。
        if (Has(WorldDrawMask.Environment)) Main.screenPosition = Position(c, transform.Zoom);
    }

    private static bool Has(WorldDrawMask mask) => (Hidden & mask) == mask;
    internal static bool Skips(WorldDrawMask layer) => inWorld && Has(layer);
    private static void BehindPlayers(On_Main.orig_DrawPlayers_BehindNPCs orig, Main self)
    {
        if (!Skips(WorldDrawMask.Players)) orig(self);
    }
    private static void DrawNPCs(On_Main.orig_DrawNPCs orig, Main self, bool behind)
    {
        if (!Skips(WorldDrawMask.NPCs)) orig(self, behind);
    }
    private static void CachedNPCs(On_Main.orig_DrawCachedNPCs orig, Main self, List<int> cache, bool behind)
    {
        if (!Skips(WorldDrawMask.NPCs)) orig(self, cache, behind);
    }
    private static void SpecialProjectiles(On_Main.orig_DrawSuperSpecialProjectiles orig, Main self, List<int> cache, bool start)
    {
        if (!Skips(WorldDrawMask.Projectiles)) orig(self, cache, start);
    }
    private static void Items(On_Main.orig_DrawItems orig, Main self)
    {
        if (!Skips(WorldDrawMask.Items)) orig(self);
    }
    private static void Gore(On_Main.orig_DrawGore orig, Main self)
    {
        if (!Skips(WorldDrawMask.Gore)) orig(self);
    }
    private static void BackGore(On_Main.orig_DrawGoreBehind orig, Main self)
    {
        if (!Skips(WorldDrawMask.Gore)) orig(self);
    }
    private static bool Suspend() => Has(WorldDrawMask.Environment) && Current?.SuspendEnvironmentCache == true;

    private static bool BeginWorld()
    {
        inWorld = true;
        if (Current == null && directTarget != null)
        {
            directTarget.Dispose();
            directTarget = null;
        }
        if (Current != null)
        {
            var device = Main.instance.GraphicsDevice;
            // Retro、直绘等没有可读屏幕的路径，只在演出时临时接管。
            direct = device.GetRenderTargets().Length == 0;
            if (direct)
            {
                if (directTarget == null || directTarget.IsDisposed || directTarget.Width != Main.screenWidth || directTarget.Height != Main.screenHeight)
                {
                    directTarget?.Dispose();
                    directTarget = new RenderTarget2D(device, Main.screenWidth, Main.screenHeight);
                }
                device.SetRenderTarget(directTarget);
                device.Clear(Color.Black);
            }
        }
        if (!Has(WorldDrawMask.AllWorld)) return false;
        DrawSystem.ClearWorldRequests();
        DrawSystem.GlassDrawRequests.Clear();
        Main.instance.GraphicsDevice.Clear(Color.Black);
        Current?.DrawBackdrop(Main.spriteBatch);
        return true;
    }

    private static bool ReplaceBackdrop()
    {
        if (!Has(WorldDrawMask.Backdrop)) return false;
        Current?.DrawBackdrop(Main.spriteBatch);
        Main.spriteBatch.Begin(SpriteSortMode.Deferred, BlendState.AlphaBlend, SamplerState.LinearClamp,
            DepthStencilState.None, Main.Rasterizer, null, Main.GameViewMatrix.TransformationMatrix);
        return true;
    }

    private static void FinishWorld()
    {
        if (Current != null)
        {
            var device = Main.instance.GraphicsDevice;
            Current.Composite(Main.spriteBatch, (RenderTarget2D)device.GetRenderTargets()[0].RenderTarget);
            if (direct)
            {
                device.SetRenderTarget(null);
                Main.spriteBatch.Begin(SpriteSortMode.Deferred, BlendState.Opaque, SamplerState.PointClamp, DepthStencilState.None, RasterizerState.CullNone);
                Main.spriteBatch.Draw(directTarget, Vector2.Zero, Color.White);
                Main.spriteBatch.End();
                direct = false;
            }
        }
        inWorld = false;
    }

    internal static void Illuminate(ref Color color)
    {
        if (!inWorld || floor == Color.Black) return;
        color.R = Math.Max(color.R, floor.R);
        color.G = Math.Max(color.G, floor.G);
        color.B = Math.Max(color.B, floor.B);
    }
}

public sealed class SceneNPC : GlobalNPC
{
    public override void DrawEffects(NPC npc, ref Color drawColor) => WorldScene.Illuminate(ref drawColor);
}

public sealed class ScenePlayer : ModPlayer
{
    public override void ModifyDrawInfo(ref PlayerDrawSet info)
    {
        WorldScene.Illuminate(ref info.colorArmorHead);
        WorldScene.Illuminate(ref info.colorArmorBody);
        WorldScene.Illuminate(ref info.colorArmorLegs);
        WorldScene.Illuminate(ref info.colorHead);
        WorldScene.Illuminate(ref info.colorBodySkin);
        WorldScene.Illuminate(ref info.colorLegs);
    }
}
