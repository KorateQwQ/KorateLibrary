#if DEBUG
using System;
using System.Collections.Generic;
using KL.Utils;
using Terraria;
using Terraria.ID;
using Terraria.ModLoader;

namespace KL.Diagnostics.Dps;

/// <summary>Debug DPS target classification. Register unusual mod boss parts in PostSetupContent.</summary>
public static class BossTargets
{
    private static readonly HashSet<int> ExtraParts = new();
    private static readonly HashSet<int> ChecklistParts = new();

    /// <summary>For boss parts which use neither NPC.boss nor a realLife link. Cleared on unload.</summary>
    public static void RegisterPart(int npcType)
    {
        if (npcType <= 0 || npcType >= NPCLoader.NPCCount)
            throw new ArgumentOutOfRangeException(nameof(npcType));
        ExtraParts.Add(npcType);
    }

    internal static void ImportChecklist()
    {
        ChecklistParts.Clear();
        // KL has already obtained the optional Boss Checklist metadata by the time a world opens.
        // Only explicit boss entries count; event/miniboss entries and arbitrary spawn ancestry do not.
        foreach (var boss in KLGameStateManager.GetBossInfos().Values)
            if (boss.isBoss && !boss.isMiniboss && !boss.isEvent)
                foreach (int type in boss.npcIDs)
                    ChecklistParts.Add(type);
    }

    internal static void Clear()
    {
        ExtraParts.Clear();
        ChecklistParts.Clear();
    }

    internal static bool AnyLivingBoss()
    {
        for (int i = 0; i < Main.maxNPCs; i++)
            if (Main.npc[i] is { active: true, friendly: false, life: > 0 } npc && IsBoss(npc, livingOnly: true))
                return true;
        return false;
    }

    internal static bool IsBoss(NPC target, bool livingOnly = false)
    {
        // OnHit runs after checkDead: do not reject an inactive target/root and lose the killing blow.
        // Bound traversal even for malformed realLife cycles. Index zero is a valid boss root.
        for (int hops = 0; target != null && hops < Main.maxNPCs; hops++)
        {
            if (livingOnly && (!target.active || target.life <= 0)) return false;
            if (target.boss ||
                (target.type >= 0 && target.type < NPCID.Sets.ShouldBeCountedAsBoss.Length &&
                 NPCID.Sets.ShouldBeCountedAsBoss[target.type]) ||
                IsVanillaPart(target.type) || ExtraParts.Contains(target.type) || ChecklistParts.Contains(target.type))
                return true;

            int root = target.realLife;
            if (root < 0 || root >= Main.maxNPCs || root == target.whoAmI) return false;
            target = Main.npc[root];
        }
        return false;
    }

    private static bool IsVanillaPart(int type) => type is
        NPCID.EaterofWorldsHead or NPCID.EaterofWorldsBody or NPCID.EaterofWorldsTail or
        NPCID.TheDestroyerBody or NPCID.TheDestroyerTail or
        NPCID.SkeletronHand or NPCID.PrimeCannon or NPCID.PrimeSaw or NPCID.PrimeVice or NPCID.PrimeLaser or
        NPCID.WallofFleshEye or NPCID.GolemHead or NPCID.GolemHeadFree or
        NPCID.GolemFistLeft or NPCID.GolemFistRight or NPCID.MoonLordHead or NPCID.MoonLordHand;
}
#endif
