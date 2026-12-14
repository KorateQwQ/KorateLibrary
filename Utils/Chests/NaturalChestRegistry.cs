using Terraria.ModLoader.IO;

namespace KL.Utils.Chests;

/// <summary>每种奖励独立持有一份。建图登记，存档按坐标恢复，运行时还要匹配原宝箱实例。</summary>
public sealed class NaturalChestRegistry<T>
{
    private readonly Dictionary<Point, (Chest Chest, T State)> entries = [];

    /// <summary>切换世界或重新建图前清空本奖励的所有记录。</summary>
    public void Clear() => entries.Clear();

    /// <summary>由调用方在建图时登记天然箱，或更新同一箱子的奖励状态。</summary>
    public void Register(Chest chest, T state) => entries[new(chest.x, chest.y)] = (chest, state);

    /// <summary>传入当前世界的宝箱；只有坐标和实例都匹配才返回状态。</summary>
    public bool TryGet(Chest chest, out T state)
    {
        if (entries.TryGetValue(new(chest.x, chest.y), out var entry) && ReferenceEquals(entry.Chest, chest))
        {
            state = entry.State;
            return true;
        }
        state = default;
        return false;
    }

    /// <summary>结算一次性奖励后移除记录，不影响其他奖励的登记表。</summary>
    public void Remove(Chest chest)
    {
        if (TryGet(chest, out _)) entries.Remove(new(chest.x, chest.y));
    }

    /// <summary>只保存仍在世界里的原箱。拆除、换箱、复用索引都不会继承资格。</summary>
    public List<TagCompound> Save(Func<T, TagCompound> serialize)
    {
        List<TagCompound> saved = [];
        foreach (var chest in Main.chest)
        {
            if (chest == null || !TryGet(chest, out var state)) continue;
            var entry = serialize(state);
            entry["X"] = chest.x;
            entry["Y"] = chest.y;
            saved.Add(entry);
        }
        return saved;
    }

    /// <summary>只恢复已存的记录；没有记录的旧世界不扫描补发。</summary>
    public void Load(IEnumerable<TagCompound> saved, Func<TagCompound, T> deserialize)
    {
        Clear();
        foreach (var entry in saved)
        {
            int x = entry.GetInt("X"), y = entry.GetInt("Y");
            if (!WorldGen.InWorld(x, y, 0)) continue;
            int index = Chest.FindChest(x, y);
            if (index >= 0) Register(Main.chest[index], deserialize(entry));
        }
    }
}
