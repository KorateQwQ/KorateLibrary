using EffectLab;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using SDL2;

using var game = new Preview(args[0], args[1]);
game.RunOneFrame();
if (!game.Exported) throw new InvalidOperationException("火花导帧未完成。");

sealed class Preview : Game
{
    private static int Width => 632;
    private static int Height => 564;
    private static Color Dark => new(32, 38, 52);
    private static Color Light => new(178, 167, 158);
    private static Vector2 Origin => new(66, 213);
    private static float Heading => -.11f;
    private static int Seed => 10;
    private static int FollowTick => 14;
    private static Vector2 FollowOrigin => new(148, 284);
    private static float FollowHeading => -.28f;
    private static int FollowSeed => 14;
    private static float FollowScale => .74f;
    private readonly string root, output;
    public bool Exported { get; private set; }

    public Preview(string root, string output)
    {
        this.root = root;
        this.output = output;
        _ = new GraphicsDeviceManager(this) { PreferredBackBufferWidth = Width, PreferredBackBufferHeight = Height,
            GraphicsProfile = GraphicsProfile.HiDef, SynchronizeWithVerticalRetrace = false };
        IsFixedTimeStep = false;
        SDL.SDL_HideWindow(Window.Handle);
        CheckHidden();
    }

    private void CheckHidden()
    {
        var flags = (SDL.SDL_WindowFlags)SDL.SDL_GetWindowFlags(Window.Handle);
        if (!flags.HasFlag(SDL.SDL_WindowFlags.SDL_WINDOW_HIDDEN) || flags.HasFlag(SDL.SDL_WindowFlags.SDL_WINDOW_SHOWN))
            throw new InvalidOperationException($"离线窗口意外显示：{flags}");
    }

    protected override void LoadContent() => CheckHidden();

    protected override void Draw(GameTime gameTime)
    {
        CheckHidden();
        using var stream = File.OpenRead(Path.Combine(root, "Tools/EffectLab/Assets/StrikeSparks.png"));
        using var atlas = Texture2D.FromStream(GraphicsDevice, stream);
        using var batch = new SpriteBatch(GraphicsDevice);
        using var target = new RenderTarget2D(GraphicsDevice, Width, Height);
        var hit = new StrikeSparks(Origin, Heading, Seed, 1f);
        var follow = new StrikeSparks(FollowOrigin, FollowHeading, FollowSeed, FollowScale);
        Directory.CreateDirectory(output);

        void Render(StrikeSparks burst, Vector2 camera, float tick, Color background, bool doubleHit = false)
        {
            CheckHidden();
            GraphicsDevice.SetRenderTarget(target);
            GraphicsDevice.Clear(background);
            batch.Begin(SpriteSortMode.Deferred, BlendState.AlphaBlend, SamplerState.LinearClamp,
                DepthStencilState.None, RasterizerState.CullNone);
            burst.Draw(batch, atlas, camera, tick);
            if (doubleHit) follow.Draw(batch, atlas, camera, tick - FollowTick);
            batch.End();
            GraphicsDevice.SetRenderTarget(null);
        }

        Color[] Pixels()
        {
            Color[] pixels = new Color[Width * Height];
            target.GetData(pixels);
            return pixels;
        }

        foreach (int t in new[] { -1, 0, hit.LifetimeTicks })
        {
            Render(hit, Vector2.Zero, t, Dark);
            if (Pixels().Any(c => c != Dark)) throw new InvalidOperationException($"第 {t} 帧存在残光。");
        }
        Render(hit, Vector2.Zero, 7, Dark);
        Color[] reference = Pixels();
        if (!reference.Any(c => c.B > 180)) throw new InvalidOperationException("缺少亮芯。");
        Render(hit, Vector2.Zero, 21, Dark);
        Render(hit, Vector2.Zero, 7, Dark);
        if (!Pixels().SequenceEqual(reference)) throw new InvalidOperationException("回看同一帧结果不一致。");
        Vector2 offset = new(96, 64);
        Render(new StrikeSparks(Origin + offset, Heading, Seed, 1f), offset, 7, Dark);
        if (Pixels().Zip(reference).Any(p => Math.Abs(p.First.R - p.Second.R) > 2))
            throw new InvalidOperationException("同种子相机平移后不一致。");

        Render(follow, Vector2.Zero, 3, Dark);
        Color[] newOnly = Pixels();
        Render(hit, Vector2.Zero, FollowTick + 3, Dark, true);
        if (Pixels().SequenceEqual(newOnly)) throw new InvalidOperationException("接招时清空了旧火星。");

        int end = Math.Max(hit.LifetimeTicks, FollowTick + follow.LifetimeTicks);
        foreach (var (name, background) in new[] { ("dark", Dark), ("light", Light), ("double", Dark) })
        for (int t = 0; t <= (name == "double" ? end : hit.LifetimeTicks); t++)
        {
            Render(hit, Vector2.Zero, t, background, name == "double");
            using var file = File.Create(Path.Combine(output, $"{name}-{t:D2}.png"));
            target.SaveAsPng(file, Width, Height);
        }
        File.WriteAllText(Path.Combine(output, "ticks.txt"), $"{hit.LifetimeTicks} {FollowTick} {end}");
        CheckHidden();
        Exported = true;
        Console.WriteLine($"FNA: 0..{hit.LifetimeTicks}, double 0..{end}, dark + light, hidden, replay OK.");
    }
}
