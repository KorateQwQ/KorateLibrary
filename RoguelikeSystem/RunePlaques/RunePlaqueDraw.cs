using Terraria.Utilities;

namespace KL.RoguelikeSystem.RunePlaques;

public enum RuneEnvironment
{
    Corruption, Hallow, Crimson, Jungle, Blizzard, Sandstorm, Underworld, Ocean, Dungeon, Sky
}

/// <summary>同一套效果池供环境、无相和棱彩铭牌使用。由调用方提供本次可用的效果和解锁记录。</summary>
public static class RunePlaqueDraw
{
    /// <summary>普通奖励按怪物的环境归属取牌，未归类时取无相铭牌。</summary>
    public static int RewardType(RuneEnvironment? environment) => environment switch
    {
        null => ModContent.ItemType<无相铭牌>(),
        RuneEnvironment.Corruption => ModContent.ItemType<腐化铭牌>(),
        RuneEnvironment.Hallow => ModContent.ItemType<神圣铭牌>(),
        RuneEnvironment.Crimson => ModContent.ItemType<猩红铭牌>(),
        RuneEnvironment.Jungle => ModContent.ItemType<丛林铭牌>(),
        RuneEnvironment.Blizzard => ModContent.ItemType<暴风雪铭牌>(),
        RuneEnvironment.Sandstorm => ModContent.ItemType<沙尘暴铭牌>(),
        RuneEnvironment.Underworld => ModContent.ItemType<地狱铭牌>(),
        RuneEnvironment.Ocean => ModContent.ItemType<海洋铭牌>(),
        RuneEnvironment.Dungeon => ModContent.ItemType<地牢铭牌>(),
        RuneEnvironment.Sky => ModContent.ItemType<高空铭牌>(),
        _ => throw new ArgumentOutOfRangeException(nameof(environment))
    };

    /// <summary>返回环境和抽中的效果。未选定棱彩环境或无可用效果时返回空，调用方应保留铭牌。</summary>
    public static (RuneEnvironment Environment, T Effect)? Roll<T>(this RunePlaque plaque,
        IReadOnlyDictionary<RuneEnvironment, IReadOnlyList<T>> pools, IReadOnlySet<RuneEnvironment> unlocked,
        UnifiedRandom random, RuneEnvironment? choice = null)
    {
        RuneEnvironment? target = plaque.Environment;
        if (plaque is 棱彩铭牌)
            target = choice;
        else if (plaque is 无相铭牌)
        {
            // 每个解锁且非空的环境占一个候选位，避免效果较多的环境更容易被抽中。
            var candidates = new List<RuneEnvironment>();
            foreach (var (environment, effects) in pools)
                if (effects.Count > 0 && unlocked.Contains(environment) && Enum.IsDefined(environment))
                    candidates.Add(environment);
            if (candidates.Count == 0) return null;
            target = candidates[random.Next(candidates.Count)];
        }

        if (target is not { } selected || !Enum.IsDefined(selected) ||
            !pools.TryGetValue(selected, out var pool) || pool.Count == 0)
            return null;
        return (selected, pool[random.Next(pool.Count)]);
    }
}
