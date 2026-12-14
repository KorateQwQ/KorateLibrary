using System;
using KL.Configs;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using ReLogic.Content;
using Terraria;
using Terraria.ID;
using Terraria.ModLoader;

namespace KL.Drawing.PlayerPoses;

/// <summary>从上到下八行，朝右、腰点位于每格正中。</summary>
public enum DeathPoseFrame { Rise, Apex, Fall1, Fall2, Fall3, Impact, Landed, Rest }

/// <summary>一次死亡的独立演出。腰点跟随抛物线，只有触地时才改用地面作为锚点。</summary>
public class PlayerDeathPose
{
    public const int Cell = 64;
    private readonly Asset<Texture2D> strip;
    private int fallTicks, groundTicks;
    private float slideSpeed;
    private Vector2 waist, velocity;
    private Point size;
    private Vector2 offset;

    public int Direction { get; }
    public int Age { get; private set; }
    public DeathPoseFrame Frame { get; private set; }
    public Vector2 Waist => waist;
    public Vector2 Velocity => velocity;
    public bool Grounded => Frame >= DeathPoseFrame.Impact;
    internal Vector2 TopLeft => waist + offset;
    internal Point Size => size;

    private static float LaunchSpeed => 5.4f;
    private static float BackSpeed => 2.7f;
    private static float Gravity => .3f;
    private static float MaxFallSpeed => 10f;
    private static float AirDrag => .987f;
    private static float ApexSpeed => 1.65f;
    private static float LeanAngle => MathHelper.ToRadians(52f);
    private static int FallFrameMs => 160;
    private static int LegsDownTicks => 5;
    private static int RestTicks => 12;
    private static int SlideDelay => 3;
    private static int SlideTicks => 12;
    private static float SlideDistance => 10f;

    // 相对朝右的腰点。捂腹时支撑到脚底，蜷身和横躺以头、躯干和大腿为主。
    // 三张坠落图共用同一矩形，发梢、衣摆和抬起的小腿不改变支撑面。
    private static Rectangle RiseBounds => new(-8, -20, 18, 42);
    private static Rectangle FallBounds => new(-14, -16, 26, 24);
    private static Rectangle ReclinedBounds => new(-18, -9, 30, 17);

    internal static Rectangle Bounds(DeathPoseFrame frame) => frame switch
    {
        DeathPoseFrame.Rise => RiseBounds,
        DeathPoseFrame.Fall1 or DeathPoseFrame.Fall2 or DeathPoseFrame.Fall3 => FallBounds,
        DeathPoseFrame.Apex or DeathPoseFrame.Impact or DeathPoseFrame.Landed or DeathPoseFrame.Rest => ReclinedBounds,
        _ => throw new ArgumentOutOfRangeException(nameof(frame))
    };

    public PlayerDeathPose(Player player, Asset<Texture2D> strip)
    {
        this.strip = strip;
        Direction = player.direction;
        waist = player.Bottom - Vector2.UnitY * Bounds(DeathPoseFrame.Rise).Bottom;
        velocity = new(-Direction * BackSpeed, -LaunchSpeed);
    }

    /// <summary>角色可覆写个别帧的宽高，其余帧仍采用 KL 客户端配置。</summary>
    protected virtual Point HitboxSize(DeathPoseFrame frame) =>
        ModContent.GetInstance<DeathPoseConfig>().SizeFor(frame).ToPoint();

    internal void Start() => SetFrame(DeathPoseFrame.Rise);

    private void SetFrame(DeathPoseFrame frame)
    {
        var next = HitboxSize(frame);
        if (next.X <= 0 || next.Y <= 0) throw new ArgumentOutOfRangeException(nameof(frame));
        if (frame == Frame && next == size) return;

        var bounds = Bounds(frame);
        float left = (Direction > 0 ? bounds.Left : -bounds.Right) + (bounds.Width - next.X) * .5f;
        offset = new Vector2(left, bounds.Bottom - next.Y);
        Frame = frame;
        size = next;

        // 竖姿变横姿时不能把新边缘直接放进墙里。只在本格覆盖的范围内找最近的空位。
        Vector2 origin = TopLeft;
        if (!OverlapsBlock(origin, next)) return;
        for (int i = 1; i <= Math.Max(next.X, next.Y); i++)
        {
            if (i <= next.X / 2 && (TryShift(Direction * i, 0) || TryShift(-Direction * i, 0))) return;
            if (i <= next.Y && (TryShift(0, -i) || (!Grounded && TryShift(0, i)))) return;
        }

        bool TryShift(int x, int y)
        {
            Vector2 shift = new(x, y);
            if (OverlapsBlock(origin + shift, next)) return false;
            waist += shift;
            return true;
        }
    }

    // SolidCollision 会把整个坡格当成实心，导致横姿一换帧就被抬离坡面。
    // 这里只排除矩形障碍，坡面由 Move 中原版的 SlopeCollision 处理。
    private static bool OverlapsBlock(Vector2 topLeft, Point size)
    {
        Vector2 end = topLeft + size.ToVector2();
        for (int x = Math.Max(0, (int)topLeft.X / 16); x < Main.maxTilesX && x * 16 < end.X; x++)
        for (int y = Math.Max(0, (int)topLeft.Y / 16); y < Main.maxTilesY && y * 16 < end.Y; y++)
        {
            var tile = Main.tile[x, y];
            if (tile.HasUnactuatedTile && tile.Slope == SlopeType.Solid && Main.tileSolid[tile.TileType] &&
                !Main.tileSolidTop[tile.TileType] && (!tile.IsHalfBlock || y * 16 + 8 < end.Y)) return true;
        }
        return false;
    }

    internal void Update()
    {
        Age++;
        float stepDown = 0;
        if (Grounded)
        {
            groundTicks++;
            float oldLeft = offset.X, oldRight = offset.X + size.X;
            SetFrame(groundTicks < LegsDownTicks ? DeathPoseFrame.Impact :
                groundTicks < RestTicks ? DeathPoseFrame.Landed : DeathPoseFrame.Rest);
            int tick = groundTicks - SlideDelay;
            velocity.X = tick > 0 && tick <= SlideTicks ? slideSpeed * (1f - (tick - .5f) / SlideTicks) : 0;
            velocity.Y = Gravity; // 滑出平台或脚下方块被移除时恢复下落。
            // 泰拉斜坡是 45°，接触边缩进多少像素，支撑点就可能相应下降多少。
            stepDown = Math.Abs(velocity.X) + Math.Max(0, Math.Max(offset.X - oldLeft, oldRight - offset.X - size.X));
        }
        else
        {
            velocity.Y = Math.Min(velocity.Y + Gravity, MaxFallSpeed);
            if (velocity.Y < -ApexSpeed) SetFrame(DeathPoseFrame.Rise);
            else if (velocity.Y <= Gravity * .5f) SetFrame(DeathPoseFrame.Apex);
            else SetFallFrame();
        }

        bool onFloor = Move(ref waist, ref velocity, offset, size);
        if (!onFloor && stepDown > 0)
        {
            var probe = waist;
            var down = new Vector2(0, Math.Min(stepDown, MaxFallSpeed));
            if (Move(ref probe, ref down, offset, size))
            {
                waist = probe;
                velocity.Y = 0;
                onFloor = true;
            }
        }
        if (onFloor && !Grounded)
        {
            float floor = TopLeft.Y + size.Y;
            groundTicks = fallTicks = 0;
            slideSpeed = Math.Sign(velocity.X) * 2f * SlideDistance / SlideTicks;
            waist.Y = floor - Bounds(DeathPoseFrame.Impact).Bottom;
            SetFrame(DeathPoseFrame.Impact);
        }
        else if (!onFloor && Grounded) SetFallFrame();
        else if (!onFloor && velocity.Y == 0f) SetFrame(DeathPoseFrame.Apex); // 撞顶不是落地。

        if (velocity.X == 0 && Grounded && groundTicks > SlideDelay) slideSpeed = 0;
        velocity.X *= AirDrag;
        UpdateAccessories();
    }

    private void SetFallFrame()
    {
        int row = fallTicks++ * 1000 / (60 * FallFrameMs) % 3;
        SetFrame(DeathPoseFrame.Fall1 + row);
    }

    /// <summary>独立运动物体与实体、平台、半砖和斜坡的碰撞。只把向下的阻挡当作落地。</summary>
    protected static bool Move(ref Vector2 anchor, ref Vector2 speed, Vector2 offset, Point size)
    {
        Vector2 from = anchor + offset;
        Vector2 allowed = Collision.TileCollision(from, speed, size.X, size.Y);
        Vector2 next = from + allowed;
        Vector4 slope = Collision.SlopeCollision(next, allowed, size.X, size.Y);
        bool blockedY = speed.Y != allowed.Y || slope.Y != next.Y;
        bool landed = speed.Y > 0 && (allowed.Y < speed.Y || slope.Y < next.Y);
        if (speed.X != allowed.X || slope.X != next.X) speed.X = 0;
        if (blockedY) speed.Y = 0;
        anchor = new Vector2(slope.X, slope.Y) - offset;
        return landed;
    }

    protected virtual void UpdateAccessories() { }
    protected virtual void DrawAccessories(SpriteBatch batch, Vector2 screen) { }

    internal void Draw(SpriteBatch batch, Vector2 screen)
    {
        DrawAccessories(batch, screen);
        DrawBody(batch, screen);
    }

    /// <summary>在同一 PointClamp 批次内绘制身体。演出结束后可以停止提交，保留死亡计时和镜头跟随。</summary>
    protected virtual void DrawBody(SpriteBatch batch, Vector2 screen)
    {
        float lean = Frame == DeathPoseFrame.Apex ? Math.Clamp(-velocity.Y / ApexSpeed, 0f, 1f) : 0f;
        var source = new Rectangle(0, (int)Frame * Cell, Cell, Cell);
        batch.Draw(strip.Value, Terraria.Utils.Round(waist - screen), source, Lighting.GetColor(waist.ToTileCoordinates()),
            Direction * LeanAngle * lean * lean, new Vector2(Cell / 2f), 1f,
            Direction < 0 ? SpriteEffects.FlipHorizontally : SpriteEffects.None, 0f);
    }

    /// <summary>身体批次提交后绘制自定义几何。transform 将相对 screen 的像素转换到裁剪空间。</summary>
    public virtual void DrawOverlay(GraphicsDevice device, Vector2 screen, Matrix transform) { }
}
