using KL.Utils;
using Terraria.DataStructures;

namespace KL.DamageSystem;

public class DamageColorModifier : ModSystem
{
    public override void Load()
    {
        On_NPC.StrikeNPC_HitInfo_bool_bool += On_NPCOnStrikeNPC_HitInfo_bool_bool;
        base.Load();
    }

    private int On_NPCOnStrikeNPC_HitInfo_bool_bool(On_NPC.orig_StrikeNPC_HitInfo_bool_bool orig, NPC self, NPC.HitInfo hit, bool fromNet, bool noPlayerInteraction)
    {
        // 兼容：仍支持按 DamageClass 染色
        if (!hit.HideCombatText && DamageManager.GetDamageColor(hit.DamageType) is { } color)
        {
            double num = hit.Damage;
            bool crit = hit.Crit;
            hit.HideCombatText = true;

            string text = $"{(int)num}";
            if (crit) text += "!";

            CombatText.NewText(new Rectangle((int)self.position.X, (int)self.position.Y, self.width, self.height), color, text, crit);
        }

        return orig(self, hit, fromNet, noPlayerInteraction);
    }
}
