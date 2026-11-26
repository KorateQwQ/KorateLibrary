#if DEBUG
using System;
using System.Collections.Generic;

namespace KL.Diagnostics.Dps;

internal readonly record struct DamageSource(bool IsProjectile, int Type);
internal readonly record struct DamageEntry(DamageSource Source, long Damage, long Hits);

// Game ticks measure combat time. UI redraw frequency and wall-clock stalls cannot advance this clock.
internal sealed class DamageLedger
{
    private readonly Dictionary<DamageSource, DamageEntry> entries = new();
    private readonly List<DamageEntry> sorted = new();
    private bool dirty;
    private long firstTick = -1;
    public long TotalDamage { get; private set; }
    public long TotalHits { get; private set; }

    public void Record(DamageSource source, int damage, long tick)
    {
        if (damage <= 0) return;
        if (firstTick < 0) firstTick = tick;
        entries.TryGetValue(source, out var previous);
        entries[source] = new(source, previous.Damage + damage, previous.Hits + 1);
        TotalDamage += damage;
        TotalHits++;
        dirty = true;
    }

    public double Seconds(long tick) => firstTick < 0 ? 0 : Math.Max(1, tick - firstTick + 1) / 60d;
    public double Dps(long tick) => TotalDamage / Math.Max(1d / 60, Seconds(tick));

    public IReadOnlyList<DamageEntry> SortedEntries
    {
        get
        {
            if (!dirty) return sorted;
            sorted.Clear();
            sorted.AddRange(entries.Values);
            sorted.Sort((a, b) =>
            {
                int damage = b.Damage.CompareTo(a.Damage);
                if (damage != 0) return damage;
                int kind = a.Source.IsProjectile.CompareTo(b.Source.IsProjectile);
                return kind != 0 ? kind : a.Source.Type.CompareTo(b.Source.Type);
            });
            dirty = false;
            return sorted;
        }
    }

    public void Clear()
    {
        entries.Clear();
        sorted.Clear();
        TotalDamage = TotalHits = 0;
        firstTick = -1;
        dirty = false;
    }
}

internal sealed class DamageCapture
{
    private bool pauseAfterHits;
    public DamageLedger All { get; } = new();
    public DamageLedger Bosses { get; } = new();
    public bool Recording { get; set; }
    public bool BossOnly { get; set; } = true;
    public long Tick { get; private set; }
    public DamageLedger Selected => BossOnly ? Bosses : All;

    // NPCLoot (and OnBossLoot) runs inside StrikeNPC, before the final OnHit callback.
    // Defer the pause until PostUpdateEverything so that hit is included, without adding an idle tick.
    public void PauseAfterCurrentHits()
    {
        if (Recording) pauseAfterHits = true;
    }

    public void Advance()
    {
        if (pauseAfterHits)
        {
            Recording = false;
            pauseAfterHits = false;
        }
        if (Recording) Tick++;
    }

    public void Record(DamageSource source, int damage, bool boss, bool localOwner)
    {
        if (!Recording || !localOwner) return;
        All.Record(source, damage, Tick);
        if (boss) Bosses.Record(source, damage, Tick);
    }

    public void Clear()
    {
        All.Clear();
        Bosses.Clear();
        Tick = 0;
        pauseAfterHits = false;
    }
}
#endif
