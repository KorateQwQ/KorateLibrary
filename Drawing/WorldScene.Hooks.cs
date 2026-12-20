using System.Linq;
using Mono.Cecil;
using Mono.Cecil.Cil;
using MonoMod.Cil;

namespace KL.Drawing;

public sealed partial class WorldScene
{
    private static bool Call(Instruction i, string method) =>
        i.Operand is MethodReference m && m.Name == method;

    // 以实际调用和字段定位；找不到锚点即在加载时报错，不留下半套钩子。
    private static void PatchWorld(ILContext il)
    {
        var c = new ILCursor(il);
        var code = il.Body.Instructions.ToArray();
        var falls = code.Single(i => Call(i, "FindWaterfalls"));
        var cacheGate = code.TakeWhile(i => i != falls).Last(i => i.MatchLdsfld<Main>("gameMenu"));
        c.Goto(cacheGate, MoveType.After);
        c.EmitDelegate<Func<bool, bool>>(menu => menu || Suspend());

        var capture = code.Single(i => Call(i, "CanCapture"));
        var begin = code.Single(i => Call(i, "BeginCapture")).Next;
        var end = code.Last(i => Call(i, "EndCapture"));
        var worldEnd = code.TakeWhile(i => i != end).Last(i => Call(i, "Draw")).Next;
        var terrain = code.Single(i => Call(i, "DoDraw_WallsTilesNPCs")).Previous;
        var water = code.TakeWhile(i => i != end).Last(i => Call(i, "DrawWaters"));
        var waterStart = code.TakeWhile(i => i != water).Last(i => i.MatchLdsfld<Main>("drawToScreen"));
        var waterEnd = code.SkipWhile(i => i != water).First(i => i.MatchLdsfld<Main>("shimmerAlpha"));
        var rain = code.Single(i => Call(i, "DrawRain"));
        var bubbles = code.Single(i => Call(i, "DrawPlayerChatBubbles")).Previous;
        var uiZoom = code.Single(i => Call(i, "DrawItemTextPopups")).Next;

        // 全接管时不把独立镜头送入世界滤镜；保留原版成对的捕获条件。
        c.Goto(capture, MoveType.After);
        c.EmitDelegate<Func<bool, bool>>(captureWorld => captureWorld && !Has(WorldDrawMask.AllWorld));
        c.Goto(worldEnd, MoveType.AfterLabel);
        var finish = c.MarkLabel();
        c.EmitDelegate<Action>(FinishWorld);
        c.Goto(begin, MoveType.AfterLabel);
        c.EmitDelegate<Func<bool>>(BeginWorld);
        c.Emit(OpCodes.Brtrue, finish);
        c.EmitDelegate<Func<bool>>(ReplaceBackdrop);
        c.Emit(OpCodes.Brtrue, terrain);
        c.Goto(waterStart, MoveType.AfterLabel);
        c.EmitDelegate<Func<bool>>(() => Has(WorldDrawMask.SurfaceWater));
        c.Emit(OpCodes.Brtrue, waterEnd);
        c.Goto(rain.Previous, MoveType.AfterLabel);
        c.EmitDelegate<Func<bool>>(() => Has(WorldDrawMask.Rain));
        c.Emit(OpCodes.Brtrue, rain.Next);
        // 这里原批次已开启；跳到 SetZoom_UI + End，仍绘制正常 HUD。
        c.Goto(bubbles, MoveType.AfterLabel);
        c.EmitDelegate<Func<bool>>(() => Has(WorldDrawMask.AllWorld));
        c.Emit(OpCodes.Brtrue, uiZoom);
    }

    private static void PatchTerrain(ILContext il)
    {
        var c = new ILCursor(il);
        var code = il.Body.Instructions.ToArray();
        foreach (string name in new[] { "DoDraw_WallsAndBlacks", "DoDraw_Tiles_NonSolid", "DoDraw_Waterfalls", "DoDraw_Tiles_Solid" })
        {
            var draw = code.Single(i => Call(i, name));
            c.Goto(draw.Previous, MoveType.AfterLabel);
            c.EmitDelegate<Func<bool>>(() => Has(WorldDrawMask.Terrain));
            c.Emit(OpCodes.Brtrue, draw.Next);
        }
        // 在探测药水的两个分支重新汇合后，才覆盖冰层；不重画 NPC 或修改 behindTiles。
        var players = code.Single(i => Call(i, "DrawPlayers_BehindNPCs"));
        c.Goto(players.Previous, MoveType.AfterLabel);
        c.EmitDelegate<Action>(() =>
        {
            if (Has(WorldDrawMask.Terrain)) Current?.DrawTerrain(Main.spriteBatch);
        });
    }
}
