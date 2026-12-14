using System.Collections.Generic;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Terraria;
using Terraria.DataStructures;
using Terraria.GameContent;
using Terraria.ModLoader;

namespace KL.Drawing.PlayerPoses;

public sealed class PlayerPoseSystem : ModSystem
{
    private static readonly Dictionary<int, LayeredPlayerPose> poses = new();
    private static readonly Dictionary<int, PlayerPoseProfile> arms = new();

    internal static void Register(LayeredPlayerPose pose)
    {
        RegisterArmProfile(pose.BodySlot, pose.Profile);
        poses.Add(pose.BodySlot, pose);
    }

    /// <summary>旧装备可单独使用复合臂校准。</summary>
    public static void RegisterArmProfile(int bodySlot, PlayerPoseProfile profile) => arms.Add(bodySlot, profile);
    public static bool TryGetPose(Player player, out LayeredPlayerPose pose) => poses.TryGetValue(player.body, out pose);
    public static float SeatShift(in PlayerDrawSet draw) => !draw.headOnlyRender && LayeredPlayerPose.IsSeated(draw) &&
        TryGetPose(draw.drawPlayer, out var pose) ? pose.Profile.SeatOffsetY * draw.drawPlayer.gravDir : 0f;

    public override void Load()
    {
        if (Main.dedServ) return;
        On_PlayerDrawLayers.DrawCompositeArmorPiece += CompositePart;
        On_PlayerDrawLayers.DrawPlayer_21_Head += SeatedHead;
        On_PlayerDrawLayers.DrawPlayer_28_ArmOverItem += FrontArmOverItem;
        On_PlayerDrawLayers.DrawPlayer_28_ArmOverItemComposite += CompositeFront;
        On_PlayerDrawLayers.DrawPlayer_12_SkinComposite_BackArmShirt += CompositeBack;
    }

    public override void PostSetupContent()
    {
        if (!Main.dedServ) foreach (var pose in poses.Values) pose.SetEquipmentFlags();
    }

    public override void Unload()
    {
        On_PlayerDrawLayers.DrawCompositeArmorPiece -= CompositePart;
        On_PlayerDrawLayers.DrawPlayer_21_Head -= SeatedHead;
        On_PlayerDrawLayers.DrawPlayer_28_ArmOverItem -= FrontArmOverItem;
        On_PlayerDrawLayers.DrawPlayer_28_ArmOverItemComposite -= CompositeFront;
        On_PlayerDrawLayers.DrawPlayer_12_SkinComposite_BackArmShirt -= CompositeBack;
        poses.Clear();
        arms.Clear();
    }

    private static void SeatedHead(On_PlayerDrawLayers.orig_DrawPlayer_21_Head orig, ref PlayerDrawSet draw)
    {
        Player player = draw.drawPlayer;
        if (draw.headOnlyRender || !TryGetPose(player, out _) || !LayeredPlayerPose.IsSeated(draw))
        {
            orig(ref draw);
            return;
        }
        int savedY = player.bodyFrame.Y;
        player.bodyFrame.Y = LayeredPlayerPose.SeatRow * LayeredPlayerPose.Height;
        try { orig(ref draw); }
        finally { player.bodyFrame.Y = savedY; }
    }

    private static void CompositePart(On_PlayerDrawLayers.orig_DrawCompositeArmorPiece orig,
        ref PlayerDrawSet draw, CompositePlayerDrawContext context, DrawData data)
    {
        if (TryGetPose(draw.drawPlayer, out var pose))
        {
            int row = LayeredPlayerPose.Row(draw);
            if ((context is CompositePlayerDrawContext.FrontArm or CompositePlayerDrawContext.BackArm) &&
                data.texture == TextureAssets.ArmorBodyComposite[pose.BodySlot].Value &&
                pose.PaintedArmRow(draw, row, context == CompositePlayerDrawContext.FrontArm).HasValue) return;
            if (row == LayeredPlayerPose.SeatRow) data.position.Y += pose.Profile.SeatOffsetY * draw.drawPlayer.gravDir;
        }
        orig(ref draw, context, data);
    }

    private static Vector2 Flip(Vector2 offset, SpriteEffects effects) => new(
        (effects & SpriteEffects.FlipHorizontally) != 0 ? -offset.X : offset.X,
        (effects & SpriteEffects.FlipVertically) != 0 ? -offset.Y : offset.Y);

    private static void FrontArmOverItem(On_PlayerDrawLayers.orig_DrawPlayer_28_ArmOverItem orig, ref PlayerDrawSet draw)
    {
        Player p = draw.drawPlayer;
        if (p.compositeFrontArm.enabled || !arms.TryGetValue(p.body, out var profile)) { orig(ref draw); return; }
        Vector2 body = p.bodyPosition, origin = draw.bodyVect;
        Vector2 pivot = Flip(profile.FrontPivotOffset, draw.playerEffect);
        p.bodyPosition += Flip(profile.ArmDrawOffset(p, true), draw.playerEffect) + pivot;
        draw.bodyVect += pivot;
        try { orig(ref draw); }
        finally { p.bodyPosition = body; draw.bodyVect = origin; }
    }

    private static void CompositeFront(On_PlayerDrawLayers.orig_DrawPlayer_28_ArmOverItemComposite orig, ref PlayerDrawSet draw)
    {
        int start = draw.DrawDataCache.Count;
        orig(ref draw);
        if (draw.drawPlayer.compositeFrontArm.enabled) AdjustArm(ref draw, start, true);
    }

    private static void CompositeBack(On_PlayerDrawLayers.orig_DrawPlayer_12_SkinComposite_BackArmShirt orig, ref PlayerDrawSet draw)
    {
        int start = draw.DrawDataCache.Count;
        orig(ref draw);
        if (draw.drawPlayer.compositeBackArm.enabled) AdjustArm(ref draw, start, false);
    }

    private static void AdjustArm(ref PlayerDrawSet draw, int start, bool front)
    {
        Player p = draw.drawPlayer;
        if (!arms.TryGetValue(p.body, out var profile)) return;
        Rectangle source = front ? draw.compFrontArmFrame : draw.compBackArmFrame;
        Vector2 pivot = Flip(front ? profile.FrontPivotOffset : profile.BackPivotOffset, draw.playerEffect);
        Vector2 offset = Flip(profile.ArmDrawOffset(p, front), draw.playerEffect) + pivot;
        for (int i = start; i < draw.DrawDataCache.Count; i++)
        {
            var data = draw.DrawDataCache[i];
            if (data.sourceRect != source) continue;
            data.position += offset;
            data.origin += pivot;
            draw.DrawDataCache[i] = data;
        }
    }
}

public abstract class PlayerPoseLayer : PlayerDrawLayer
{
    protected abstract bool BehindSkin { get; }
    public override Position GetDefaultPosition() => BehindSkin ? new BeforeParent(PlayerDrawLayers.Skin) : new AfterParent(PlayerDrawLayers.Skin);
    public override bool GetDefaultVisibility(PlayerDrawSet draw) => !draw.headOnlyRender && !draw.drawPlayer.invis &&
        PlayerPoseSystem.TryGetPose(draw.drawPlayer, out _);
    protected override void Draw(ref PlayerDrawSet draw)
    {
        if (PlayerPoseSystem.TryGetPose(draw.drawPlayer, out var pose)) pose.DrawParts(ref draw, BehindSkin);
    }
}

public sealed class PlayerPoseBackLayer : PlayerPoseLayer { protected override bool BehindSkin => true; }
public sealed class PlayerPoseFrontLayer : PlayerPoseLayer { protected override bool BehindSkin => false; }

public sealed class PlayerPoseAlignment : ModPlayer
{
    public override void ModifyDrawInfo(ref PlayerDrawSet draw)
    {
        float shift = PlayerPoseSystem.SeatShift(draw);
        draw.helmetOffset.Y += shift;
        draw.ItemLocation.Y += shift;
    }
}
