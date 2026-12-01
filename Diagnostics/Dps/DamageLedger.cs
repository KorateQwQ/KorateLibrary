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
    private enum Encounter { None, Active, Finished }
    private Encounter encounter;
    private bool manuallyPaused = true;
    internal bool AwaitingEncounter => !manuallyPaused && encounter != Encounter.Active;
    public DamageLedger All { get; } = new();
    public DamageLedger Bosses { get; } = new();
    public bool Recording
    {
        get => !manuallyPaused && encounter != Encounter.Finished;
        set
        {
            manuallyPaused = !value;
            if (value && encounter == Encounter.Finished) encounter = Encounter.None;
        }
    }
    public bool BossOnly { get; set; } = true;
    public long Tick { get; private set; }
    public DamageLedger Selected => BossOnly ? Bosses : All;

    public void BeginEncounter()
    {
        if (manuallyPaused || encounter == Encounter.Active) return;
        Clear();
        encounter = Encounter.Active;
    }

    public void EndTick(bool bossPresent)
    {
        if (bossPresent) BeginEncounter();
        else if (encounter == Encounter.Active) encounter = Encounter.Finished;
        if (Recording) Tick++;
    }

    public void Record(DamageSource source, int damage, bool boss, bool localOwner)
    {
        if (!localOwner || damage <= 0 || manuallyPaused) return;
        // A newly spawned boss can die before the first world scan. Its OnHit still belongs to the new fight.
        if (boss) BeginEncounter();
        if (!Recording) return;
        All.Record(source, damage, Tick);
        if (boss) Bosses.Record(source, damage, Tick);
    }

    public void Clear()
    {
        All.Clear();
        Bosses.Clear();
        Tick = 0;
    }
}
#endif
