using System;
using System.Collections.Generic;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Terraria;
using Terraria.DataStructures;
using Terraria.Graphics;
using Terraria.Graphics.CameraModifiers;
using Terraria.Graphics.Renderers;
using Terraria.ModLoader;

namespace KL.Drawing.PlayerPoses;

/// <summary>只替换世界中的死亡演出。原版仍管理死亡位置、装备、幽灵和复活。</summary>
public sealed class DeathPosePlayer : ModPlayer
{
    private static readonly List<Func<Player, PlayerDeathPose>> providers = new();
    private PlayerDeathPose pending;
    internal PlayerDeathPose Active { get; private set; }

    /// <summary>消费模组在 Load 中注册；不属于自己的玩家返回 null。每次死亡重新选择外观。</summary>
    public static void Register(Func<Player, PlayerDeathPose> create) => providers.Add(create);

    public override void Load()
    {
        if (Main.dedServ) return;
        On_Player.UpdateDead += UpdateDeathPose;
        On_CameraModifierStack.ApplyTo += FollowLocalPose;
        On_LegacyPlayerRenderer.DrawPlayerFull += DrawWorldPlayer;
    }

    public override void Unload()
    {
        On_Player.UpdateDead -= UpdateDeathPose;
        On_CameraModifierStack.ApplyTo -= FollowLocalPose;
        On_LegacyPlayerRenderer.DrawPlayerFull -= DrawWorldPlayer;
        providers.Clear();
    }

    public override bool PreKill(double damage, int hitDirection, bool pvp, ref bool playSound, ref bool genDust,
        ref PlayerDeathReason damageSource)
    {
        // 原版会在 Kill 前卸坐骑、掉落装备；此时只取快照，别的模组仍可取消死亡。
        pending = null;
        if (Main.dedServ) return true;
        foreach (var create in providers)
        {
            pending = create(Player);
            if (pending == null) continue;
            pending.Start();
            genDust = false;
            break;
        }
        return true;
    }

    public override void Kill(double damage, int hitDirection, bool pvp, PlayerDeathReason damageSource)
    {
        Active = pending;
        pending = null;
        if (Active != null) StopBodyParts(Player);
    }

    private static void FollowLocalPose(On_CameraModifierStack.orig_ApplyTo orig, CameraModifierStack stack,
        ref Vector2 cameraPosition)
    {
        // 只替换本地世界镜头的基点，后续照常应用震屏、观战和世界边界。退出时相机栈不持有角色。
        if (!Main.gameMenu && stack == Main.instance.CameraModifiers &&
            Main.LocalPlayer is { active: true, dead: true, ghost: false } player &&
            player.GetModPlayer<DeathPosePlayer>().Active is { } pose)
            cameraPosition = Terraria.Utils.Round(pose.Waist) - new Vector2(Main.screenWidth / 2, Main.screenHeight / 2);

        orig(stack, ref cameraPosition);
    }

    public override void ResetEffects()
    {
        if (!Player.dead) Active = pending = null;
    }

    public override void OnRespawn() => Active = pending = null;
    public override void PlayerDisconnect() => Active = pending = null;
    public override void OnEnterWorld() => Active = pending = null;

    private static void StopBodyParts(Player player) =>
        player.headVelocity = player.bodyVelocity = player.legVelocity = Vector2.Zero;

    private static void UpdateDeathPose(On_Player.orig_UpdateDead orig, Player player)
    {
        orig(player);
        if (!player.dead || player.ghost || player.GetModPlayer<DeathPosePlayer>().Active is not { } pose) return;
        // 原版每 tick 会给三个部位重新施加重力；保留头像原点。碰撞更新在原版分发器外执行。
        StopBodyParts(player);
        var flags = (Collision.up, Collision.down, Collision.stair, Collision.stairFall, Collision.sloping);
        try { pose.Update(); }
        finally { (Collision.up, Collision.down, Collision.stair, Collision.stairFall, Collision.sloping) = flags; }
    }

    private static void DrawWorldPlayer(On_LegacyPlayerRenderer.orig_DrawPlayerFull orig,
        LegacyPlayerRenderer renderer, Camera camera, Player player)
    {
        if (!player.dead || player.ghost || Main.gameMenu || player.GetModPlayer<DeathPosePlayer>().Active is not { } pose)
        {
            orig(renderer, camera, player);
            return;
        }

        // DrawPlayerFull 自己拥有 Begin/End；不接管头像、角色选择或装备预览的 DrawPlayerInternal。
        var batch = camera.SpriteBatch;
        var view = camera.GameViewMatrix.TransformationMatrix;
        var screen = camera.UnscaledPosition;
        batch.Begin(SpriteSortMode.Deferred, BlendState.AlphaBlend, SamplerState.PointClamp,
            DepthStencilState.None, camera.Rasterizer, null, view);
        pose.Draw(batch, screen);
        batch.End();
        var device = batch.GraphicsDevice;
        var viewport = device.Viewport;
        pose.DrawOverlay(device, screen, view * Matrix.CreateOrthographicOffCenter(0, viewport.Width, viewport.Height, 0, 0, 1));
    }
}
