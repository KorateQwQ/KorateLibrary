using System.Buffers.Binary;
using Terraria.Localization;

namespace KL.Utils.Chests;

/// <summary>原版开箱入口。奖励逻辑订阅 Opening，不要在客户端请求或逐帧更新时结算。</summary>
public sealed class ChestOpeningSystem : ModSystem
{
    /// <summary>本地单机开箱或客户端发送请求前，可用于提交角色状态；不保证请求会成功。</summary>
    public static event Action<Player> BeforeLocalRequest;

    /// <summary>单机或服务端确认开箱后、展示或同步第一格之前触发。参数为开启者和宝箱索引。</summary>
    public static event Action<Player, int> Opening;

    [ThreadStatic] private static (int Player, int X, int Y)? request;

    /// <inheritdoc/>
    public override void Load()
    {
        On_Player.OpenChest += OpenLocalChest;
        On_MessageBuffer.GetData += ReceiveRequest;
        On_NetMessage.SendData += SendRequest;
        On_NetMessage.TrySendData += SendContents;
    }

    /// <inheritdoc/>
    public override void Unload()
    {
        On_Player.OpenChest -= OpenLocalChest;
        On_MessageBuffer.GetData -= ReceiveRequest;
        On_NetMessage.SendData -= SendRequest;
        On_NetMessage.TrySendData -= SendContents;
        BeforeLocalRequest = null;
        Opening = null;
        request = null;
    }

    private static void OpenLocalChest(On_Player.orig_OpenChest orig, Player player, int x, int y, int index)
    {
        if (Main.netMode == NetmodeID.SinglePlayer && index >= 0 && player.chest != index)
        {
            BeforeLocalRequest?.Invoke(player);
            NotifyOpening(player, index, x, y);
        }
        orig(player, x, y, index);
    }

    private static void SendRequest(On_NetMessage.orig_SendData orig, int msg, int remote, int ignore, NetworkText text,
        int number, float n2, float n3, float n4, int n5, int n6, int n7)
    {
        if (Main.netMode == NetmodeID.MultiplayerClient && msg == MessageID.RequestChestOpen)
            BeforeLocalRequest?.Invoke(Main.LocalPlayer);
        orig(msg, remote, ignore, text, number, n2, n3, n4, n5, n6, n7);
    }

    private static void ReceiveRequest(On_MessageBuffer.orig_GetData orig, MessageBuffer buffer,
        int start, int length, out int messageType)
    {
        // 请求本身不算开箱。只在原版处理本次请求的调用栈内匹配首格回包。
        var previous = request;
        request = null;
        if (Main.netMode == NetmodeID.Server && length >= 5 && start >= 0 && start <= buffer.readBuffer.Length - 5
            && buffer.readBuffer[start] == MessageID.RequestChestOpen && (uint)buffer.whoAmI < Main.maxPlayers)
        {
            var coords = buffer.readBuffer.AsSpan(start + 1, 4);
            request = (buffer.whoAmI, BinaryPrimitives.ReadInt16LittleEndian(coords),
                BinaryPrimitives.ReadInt16LittleEndian(coords[2..]));
        }
        try { orig(buffer, start, length, out messageType); }
        finally { request = previous; }
    }

    private static bool SendContents(On_NetMessage.orig_TrySendData orig, int msg, int remote, int ignore, NetworkText text,
        int number, float n2, float n3, float n4, int n5, int n6, int n7)
    {
        // 在原版 TrySendData 的异常处理范围之外执行订阅者，避免奖励异常被当成发送失败。
        if (msg == MessageID.SyncChestItem && n2 == 0 && request is { } pending && remote == pending.Player
            && (uint)number < Main.chest.Length && Main.chest[number] is { } chest
            && chest.x == pending.X && chest.y == pending.Y)
        {
            request = null;
            NotifyOpening(Main.player[remote], number, pending.X, pending.Y);
        }
        return orig(msg, remote, ignore, text, number, n2, n3, n4, n5, n6, n7);
    }

    private static void NotifyOpening(Player player, int index, int x, int y)
    {
        if (player is not { active: true, dead: false } || (uint)index >= Main.chest.Length
            || Main.chest[index] is not { } chest || chest.x != x || chest.y != y
            || !WorldGen.InWorld(x, y, 0) || !Main.tile[x, y].HasTile || Chest.IsLocked(x, y)) return;
        Opening?.Invoke(player, index);
    }
}
