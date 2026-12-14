using System;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using ReLogic.Content;
using Terraria;
using Terraria.DataStructures;
using Terraria.ID;
using Terraria.ModLoader;

namespace KL.Drawing.PlayerPoses;

/// <summary>40×56 角色的绘制约定。支点是相对于原版复合臂旋转中心、面朝右时的像素偏移。</summary>
public class PlayerPoseProfile
{
    public static PlayerPoseProfile Default { get; } = new();
    public virtual Vector2 FrontPivotOffset => new(1, -2);
    public virtual Vector2 BackPivotOffset => new(-1, -2);
    // 返回坐姿空闲手的来源行，null 交给原版装备层。
    public virtual int? SeatArmRow(bool front) => LayeredPlayerPose.SeatRow;
    public virtual bool HasFrontOverlay => false;
    public virtual float SeatOffsetY => 0f;

    public virtual Vector2 ArmDrawOffset(Player player, bool front)
    {
        int row = player.bodyFrame.Y / player.bodyFrame.Height;
        if (row is < 7 or > 19) return Vector2.Zero;
        float bob = row is 10 or 13 or 16 or 19 ? -1 : 0;
        return new Vector2(3, 2 + bob) - Main.OffsetsPlayerHeadgear[row];
    }

    public Vector2 TotalArmOffset(Player player, bool front)
    {
        Vector2 offset = ArmDrawOffset(player, front) + (front ? FrontPivotOffset : BackPivotOffset);
        return offset * new Vector2(player.direction, player.gravDir);
    }
}

/// <summary>按原版装备帧和两只手的实际动作选图。素材由提供角色的模组打包。</summary>
public sealed class LayeredPlayerPose
{
    public const int Width = 40, Height = 56, AirborneRow = 5, SeatRow = 6;
    internal enum Part { BehindBackArm, BackArm, BetweenArms, FrontArm, FrontOverlay }
    public PlayerPoseProfile Profile { get; }
    public int HeadSlot { get; }
    public int PortraitSlot { get; }
    public int BodySlot { get; }
    public int LegsSlot { get; }
    internal Asset<Texture2D> Atlas { get; }

    internal LayeredPlayerPose(PlayerPoseProfile profile, Asset<Texture2D> atlas, int head, int portrait, int body, int legs)
    {
        Profile = profile;
        Atlas = atlas;
        (HeadSlot, PortraitSlot, BodySlot, LegsSlot) = (head, portrait, body, legs);
    }

    /// <summary>从 Mod.Load 注册。文件夹内为 Pose、Head、Portrait、Arms、Legs 五张 PNG。</summary>
    public static LayeredPlayerPose Register(Mod mod, string name, string folder, PlayerPoseProfile profile = null)
    {
        string root = $"{mod.Name}/{folder}/";
        var pose = new LayeredPlayerPose(profile ?? PlayerPoseProfile.Default,
            Main.dedServ ? null : mod.Assets.Request<Texture2D>(folder + "/Pose"),
            EquipLoader.AddEquipTexture(mod, root + "Head", EquipType.Head, name: name),
            EquipLoader.AddEquipTexture(mod, root + "Portrait", EquipType.Head, name: name + "Portrait"),
            EquipLoader.AddEquipTexture(mod, root + "Arms", EquipType.Body, name: name),
            EquipLoader.AddEquipTexture(mod, root + "Legs", EquipType.Legs, name: name));
        PlayerPoseSystem.Register(pose);
        return pose;
    }

    internal void SetEquipmentFlags()
    {
        ArmorIDs.Head.Sets.DrawHead[HeadSlot] = ArmorIDs.Head.Sets.DrawHead[PortraitSlot] = false;
        ArmorIDs.Body.Sets.HidesTopSkin[BodySlot] = ArmorIDs.Body.Sets.HidesArms[BodySlot] = true;
        ArmorIDs.Legs.Sets.HidesBottomSkin[LegsSlot] = true;
    }

    public PoseEquipmentScope EquipForDrawing(Player player, bool headOnly) =>
        new(player, headOnly ? PortraitSlot : HeadSlot, BodySlot, LegsSlot, restoreBodyFrame: !headOnly);

    public static bool IsSeated(in PlayerDrawSet draw) => draw.isSitting ||
        (draw.drawPlayer.mount.Active && draw.drawPlayer.legFrame.Y == SeatRow * Height);

    public static (Vector2 Position, float Rotation, SpriteEffects Effects) FrameTransform(in PlayerDrawSet draw, bool seated)
    {
        Player p = draw.drawPlayer;
        Vector2 position = draw.Position.Floor() - Main.screenPosition + new Vector2(10, 18);
        position.Y += p.HeightOffsetVisual + p.HeightOffsetHitboxCenter;
        if (seated && p.sitting.isSitting) position.Y += draw.seatYOffset;
        float rotation = p.bodyRotation;
        SpriteEffects effects = p.direction < 0 ? SpriteEffects.FlipHorizontally : SpriteEffects.None;
        if (p.gravDir < 0)
        {
            position.Y += 6;
            effects = p.direction == 1 ? SpriteEffects.FlipVertically : SpriteEffects.None;
            if (p.direction != 1) rotation += 3.14f;
        }
        return (position.Floor(), rotation, effects);
    }

    internal static int Row(in PlayerDrawSet draw)
    {
        if (IsSeated(draw)) return SeatRow;
        int row = draw.drawPlayer.legFrame.Y / Height;
        return row is AirborneRow or (>= 7 and <= 19) ? row : 0;
    }

    internal int? PaintedArmRow(in PlayerDrawSet draw, int row, bool front)
    {
        int? source = row == SeatRow ? Profile.SeatArmRow(front) : row;
        Player p = draw.drawPlayer;
        if (!front)
        {
            bool relaxedBack = draw.compBackArmFrame.X == 2 * Width && draw.compBackArmFrame.Y == 2 * Height;
            return !p.compositeBackArm.enabled && (row >= SeatRow || relaxedBack) ? source : null;
        }
        if (p.compositeFrontArm.enabled) return null;
        Rectangle frame = draw.compFrontArmFrame;
        bool relaxed = frame.X == 2 * Width && frame.Y == 0;
        bool walking = frame.Y == Height && frame.X >= 3 * Width && frame.X <= 6 * Width;
        return (relaxed && p.itemAnimation <= 0) || (row >= SeatRow && walking) ? source : null;
    }

    internal void DrawParts(ref PlayerDrawSet draw, bool behindSkin)
    {
        int row = Row(draw);
        bool seated = row == SeatRow;
        var (position, rotation, effects) = FrameTransform(draw, seated);
        if (seated) position.Y += Profile.SeatOffsetY * draw.drawPlayer.gravDir;
        var parts = draw.DrawDataCache;
        Color color = draw.colorArmorBody;
        int dye = draw.cBody;
        void Add(Part part, int sourceRow) => parts.Add(new DrawData(Atlas.Value, position,
            new Rectangle((int)part * Width, sourceRow * Height, Width, Height), color, rotation,
            new Vector2(Width / 2, Height / 2), 1f, effects) { shader = dye });

        if (behindSkin)
        {
            Add(Part.BehindBackArm, row);
            if (PaintedArmRow(draw, row, front: false) is int armRow) Add(Part.BackArm, armRow);
        }
        else
        {
            if (!seated) draw.drawPlayer.bodyFrame.Y = draw.drawPlayer.legFrame.Y;
            Add(Part.BetweenArms, row);
            if (PaintedArmRow(draw, row, front: true) is int armRow) Add(Part.FrontArm, armRow);
            if (Profile.HasFrontOverlay) Add(Part.FrontOverlay, row);
        }
    }
}

/// <summary>在原版准备装备派生状态之前进入作用域，退出时恢复原装备与物品动作帧。</summary>
public readonly struct PoseEquipmentScope : IDisposable
{
    private readonly Player player;
    private readonly int head, body, legs, skin;
    private readonly bool robe;
    private readonly int? frameY;

    public PoseEquipmentScope(Player player, int head, int body, int legs, bool restoreBodyFrame = false)
    {
        this.player = player;
        (this.head, this.body, this.legs, skin, robe) = (player.head, player.body, player.legs, player.skinVariant, player.wearsRobe);
        frameY = restoreBodyFrame ? player.bodyFrame.Y : null;
        (player.head, player.body, player.legs) = (head, body, legs);
        player.Male = false;
        player.wearsRobe = true;
    }

    public void Dispose()
    {
        if (player == null) return;
        (player.head, player.body, player.legs, player.skinVariant, player.wearsRobe) = (head, body, legs, skin, robe);
        if (frameY is int y) player.bodyFrame.Y = y;
    }
}
