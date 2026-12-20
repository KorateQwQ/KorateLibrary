using System.IO;
using KL.Buffs.ElementalDebuff;
using Terraria.ModLoader.IO;

namespace KL.DamageSystem;

/// <summary>权威端在 PreUpdateNPCs 逐帧续持。共用锚点、无积蓄门槛，最后一份请求消失时交还正常霜裂。</summary>
public sealed class ForcedFreeze : GlobalNPC
{
    public override bool InstancePerEntity => true;
    private ulong requestTick;
    private int requested, remaining;
    private Vector2 position, velocity;
    private int direction, spriteDirection;
    private Rectangle frame;
    private float rotation;
    private double counter;
    public bool Active => remaining > 0;
    internal int Remaining => remaining;

    public override void SetDefaults(NPC npc) => requested = remaining = 0;

    public static void Request(NPC part, int ticksLeft, int player)
    {
        if (Main.netMode == NetmodeID.MultiplayerClient || ticksLeft <= 0) return;
        var anchor = part.GetElementAnchorNPC();
        var state = anchor.GetGlobalNPC<ForcedFreeze>();
        if (state.requestTick != Main.GameUpdateCount) state.requested = 0;
        if (!state.Active && state.requested == 0)
        {
            ElementalStatusRules.OnFrozen(anchor, player);
            WaterExposureNPC.ConsumeStatus(anchor, ModContent.BuffType<ElementalAffliction_Freeze>(), int.MaxValue, player);
            anchor.GetGlobalNPC<ElementalGlobalNPC>().SetCurrentAccumulation(ElementType.Ice, 0);
        }
        state.requestTick = Main.GameUpdateCount;
        state.requested = Math.Max(state.requested, ticksLeft);
    }

    public override void Load() => On_NPC.UpdateNPC += Update;
    public override void Unload() => On_NPC.UpdateNPC -= Update;

    private static void Update(On_NPC.orig_UpdateNPC orig, NPC npc, int index)
    {
        if (!npc.active || !npc.TryGetGlobalNPC(out ForcedFreeze state))
        {
            orig(npc, index);
            return;
        }
        if (Main.netMode == NetmodeID.MultiplayerClient)
        {
            // 同步包记录的是发包帧的剩余时间。下一次更新开始时再递减，不能在绘制前提前撤掉冻结判定。
            if (state.Active && --state.remaining == 0) npc.velocity = state.velocity;
        }
        else
        {
            var source = npc.GetElementAnchorNPC().GetGlobalNPC<ForcedFreeze>();
            int left = source.requestTick == Main.GameUpdateCount ? source.requested : 0;
            if (state.Active != (left > 0))
            {
                if (left > 0) state.Capture(npc);
                else npc.velocity = state.velocity;
                npc.netUpdate = true;
            }
            else if (left > 0 && left != state.remaining - 1) npc.netUpdate = true;
            state.remaining = left;
        }
        if (state.Active) state.Pin(npc);
        orig(npc, index);
        if (!npc.active || !state.Active) return;
        state.Pin(npc);
    }

    private void Capture(NPC npc)
    {
        position = npc.position;
        velocity = npc.velocity;
        counter = npc.frameCounter;
        direction = npc.direction;
        spriteDirection = npc.spriteDirection;
        frame = npc.frame;
        rotation = npc.rotation;
    }

    private void Pin(NPC npc)
    {
        npc.position = position;
        npc.netOffset = Vector2.Zero;
        npc.velocity = Vector2.Zero;
        npc.rotation = rotation;
        npc.direction = direction;
        npc.spriteDirection = spriteDirection;
        if (frame.Height > 0) npc.frame = frame;
        npc.frameCounter = counter;
    }

    public override bool PreAI(NPC npc) => !Active;
    public override void SendExtraAI(NPC npc, BitWriter bits, BinaryWriter writer)
    {
        bits.WriteBit(Active);
        if (!Active) return;
        writer.Write(remaining);
        writer.WriteVector2(position);
        writer.WriteVector2(velocity);
    }

    public override void ReceiveExtraAI(NPC npc, BitReader bits, BinaryReader reader)
    {
        bool wasActive = Active;
        remaining = bits.ReadBit() ? reader.ReadInt32() : 0;
        if (!Active) return;
        if (!wasActive) Capture(npc);
        position = reader.ReadVector2();
        velocity = reader.ReadVector2();
        Pin(npc);
    }
}
