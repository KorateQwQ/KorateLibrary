using System;
using KL.Drawing.PlayerPoses;
using Microsoft.Xna.Framework;
using Terraria.ModLoader.Config;

namespace KL.Configs;

/// <summary>只参与死亡演出的地形碰撞，不改变玩家的实际受击范围。</summary>
public sealed class DeathPoseConfig : ModConfig
{
    public override ConfigScope Mode => ConfigScope.ClientSide;

    public DeathPoseSize Rise = new(DeathPoseFrame.Rise);
    public DeathPoseSize Apex = new(DeathPoseFrame.Apex);
    public DeathPoseSize Fall1 = new(DeathPoseFrame.Fall1);
    public DeathPoseSize Fall2 = new(DeathPoseFrame.Fall2);
    public DeathPoseSize Fall3 = new(DeathPoseFrame.Fall3);
    public DeathPoseSize Impact = new(DeathPoseFrame.Impact);
    public DeathPoseSize Landed = new(DeathPoseFrame.Landed);
    public DeathPoseSize Rest = new(DeathPoseFrame.Rest);

    public DeathPoseSize SizeFor(DeathPoseFrame frame) => frame switch
    {
        DeathPoseFrame.Rise => Rise,
        DeathPoseFrame.Apex => Apex,
        DeathPoseFrame.Fall1 => Fall1,
        DeathPoseFrame.Fall2 => Fall2,
        DeathPoseFrame.Fall3 => Fall3,
        DeathPoseFrame.Impact => Impact,
        DeathPoseFrame.Landed => Landed,
        DeathPoseFrame.Rest => Rest,
        _ => throw new ArgumentOutOfRangeException(nameof(frame))
    };
}

[Expand(false)]
public sealed class DeathPoseSize
{
    private readonly DeathPoseFrame frame;
    private int? width, height;

    public DeathPoseSize() { } // tML 反序列化玩家保存的宽、高。
    internal DeathPoseSize(DeathPoseFrame frame) => this.frame = frame;

    [Range(1, PlayerDeathPose.Cell)]
    public int Width
    {
        get => width ?? PlayerDeathPose.Bounds(frame).Width;
        set => width = Math.Clamp(value, 1, PlayerDeathPose.Cell);
    }

    [Range(1, PlayerDeathPose.Cell)]
    public int Height
    {
        get => height ?? PlayerDeathPose.Bounds(frame).Height;
        set => height = Math.Clamp(value, 1, PlayerDeathPose.Cell);
    }

    public Point ToPoint() => new(Width, Height);
    public override string ToString() => $"{Width} × {Height}";
    public override bool Equals(object obj) => obj is DeathPoseSize other && ToPoint() == other.ToPoint();
    public override int GetHashCode() => HashCode.Combine(Width, Height);
}
