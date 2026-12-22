using KL.Utils.Chests;
using Terraria.ModLoader.IO;

namespace KL.RoguelikeSystem.RunePlaques;

/// <summary>建图时记录宝箱来源，首次有空位的开箱按来源独立判定无相铭牌。</summary>
public sealed class RunePlaqueChestLoot : ModSystem
{
    private static int Ordinary => 5;
    private static int Rare => 15;
    private static int LivingWood => 25;

    // 调整某个箱型只改右侧档位。0 表示预留，不参与无相判定。
    private static int FormlessChancePercent(Source source) => source switch
    {
        Source.木箱 => Ordinary,
        Source.普通金箱 => Ordinary,
        Source.乌木箱 => Ordinary,
        Source.红木箱 => Ordinary,
        Source.暗影木箱 => Ordinary,
        Source.常春藤箱 => Ordinary,
        Source.冰雪箱 => Ordinary,
        Source.水中箱 => Ordinary,
        Source.沙岩箱 => Ordinary,

        Source.蛛网箱 => Rare,
        Source.蘑菇箱 => Rare,
        Source.花岗岩箱 => Rare,
        Source.大理石箱 => Rare,
        Source.生命木箱 => LivingWood,

        Source.天域箱 => 0,
        Source.金字塔金箱 => 0,
        Source.上锁金箱 => 0,
        Source.暗影箱 => 0,
        Source.机关箱 => 0,
        _ => 0
    };

    // 显式编号写入世界存档，不随档位或列表顺序变化。
    private enum Source : byte
    {
        其他 = 0, 木箱 = 1, 普通金箱 = 2, 乌木箱 = 3, 红木箱 = 4, 暗影木箱 = 5,
        常春藤箱 = 6, 冰雪箱 = 7, 水中箱 = 8, 沙岩箱 = 9, 蛛网箱 = 10, 蘑菇箱 = 11,
        花岗岩箱 = 12, 大理石箱 = 13, 生命木箱 = 14, 天域箱 = 15, 金字塔金箱 = 16,
        上锁金箱 = 17, 暗影箱 = 18, 机关箱 = 19
    }

    private readonly NaturalChestRegistry<Source> pending = new();

    /// <inheritdoc/>
    public override void Load() => ChestOpeningSystem.Opening += PrepareOpening;
    /// <inheritdoc/>
    public override void Unload() => ChestOpeningSystem.Opening -= PrepareOpening;
    /// <inheritdoc/>
    public override void ClearWorld() => pending.Clear();

    /// <inheritdoc/>
    public override void PostWorldGen()
    {
        pending.Clear();
        foreach (var chest in Main.chest)
        {
            if (chest == null || !WorldGen.InWorld(chest.x, chest.y, 0)) continue;
            var tile = Main.tile[chest.x, chest.y];
            if (!tile.HasTile) continue;
            var treasure = Array.Find(chest.item, item => item is { IsAir: false });
            if (treasure == null) continue;
            var source = Identify(tile, treasure.type);
            if (source != Source.其他) pending.Register(chest, source);
        }
    }

    /// <inheritdoc/>
    public override void SaveWorldData(TagCompound tag) =>
        tag["PendingPlaquesV1"] = pending.Save(source => new TagCompound { ["Source"] = (byte)source });

    /// <inheritdoc/>
    public override void LoadWorldData(TagCompound tag) =>
        pending.Load(tag.GetList<TagCompound>("PendingPlaquesV1"), entry => (Source)entry.GetByte("Source"));

    private void PrepareOpening(Player player, int index)
    {
        var chest = Main.chest[index];
        if (!pending.TryGet(chest, out var source)) return;
        int chance = FormlessChancePercent(source);
        int slot = Array.FindIndex(chest.item, item => item == null || item.IsAir);
        if (chance > 0 && slot < 0) return;

        pending.Remove(chest);
        if (chance > 0 && Main.rand.Next(100) < chance)
            chest.item[slot] = new Item(ModContent.ItemType<无相铭牌>());
    }

    // 只在建图时识别来源，避免开锁、取走主物品或更换内容后改变归类。
    private static Source Identify(Tile tile, int mainItem) => (tile.TileType, tile.TileFrameX / 36) switch
    {
        (TileID.Containers, 0) => Source.木箱,
        (TileID.Containers, 1) when mainItem is ItemID.PharaohsMask or ItemID.SandstorminaBottle or ItemID.FlyingCarpet
            => Source.金字塔金箱,
        (TileID.Containers, 1) => Source.普通金箱,
        (TileID.Containers, 2) => Source.上锁金箱,
        (TileID.Containers, 3 or 4) => Source.暗影箱,
        (TileID.Containers, 7) => Source.乌木箱,
        (TileID.Containers, 8) => Source.红木箱,
        (TileID.Containers, 10) => Source.常春藤箱,
        (TileID.Containers, 11) => Source.冰雪箱,
        (TileID.Containers, 12) => Source.生命木箱,
        (TileID.Containers, 13 or 43) or (TileID.Containers2, 3) => Source.天域箱,
        (TileID.Containers, 14) => Source.暗影木箱,
        (TileID.Containers, 15) => Source.蛛网箱,
        (TileID.Containers, 17) => Source.水中箱,
        (TileID.Containers, 32) => Source.蘑菇箱,
        (TileID.Containers, 50) => Source.花岗岩箱,
        (TileID.Containers, 51) => Source.大理石箱,
        (TileID.Containers2, 4) => Source.机关箱,
        (TileID.Containers2, 10) => Source.沙岩箱,
        _ => Source.其他
    };
}
