namespace KL.RoguelikeSystem.RunePlaques;

/// <summary>角色的 ModPlayer 可按玩家状态接管噬魔虫群。余额不足仍须保持接管，避免改扣原版魔力。</summary>
public interface IManaSwarmResource
{
    /// <summary>当前玩家是否正使用该资源，与余额是否足够无关。</summary>
    bool SwarmResourceActive { get; }
    /// <summary>付完触发技能消耗、本批孵化之前的资源余量。</summary>
    float SwarmCurrent { get; }
    /// <summary>孵化整批所需的资源量。读取时不扣费。</summary>
    float SwarmCost { get; }
    /// <summary>按当前语言提供的完整消耗说明，含资源名称、比例和上限。</summary>
    string SwarmCostText { get; }
    /// <summary>成功时足额支付一次，失败时不修改资源。</summary>
    bool TryPaySwarmCost(float cost);
}

/// <summary>为噬魔虫群选择当前生效的资源，统一卡面试算与孵化扣费。</summary>
public static class ManaSwarmResource
{
    private static IManaSwarmResource Resolve(Player player)
    {
        foreach (var modPlayer in player.ModPlayers)
            if (modPlayer is IManaSwarmResource { SwarmResourceActive: true } resource)
                return resource;
        return null;
    }

    /// <summary>卡面每次刷新时读取当前角色的消耗说明。</summary>
    public static string CostText(Player player) => Resolve(player)?.SwarmCostText ??
        Language.GetTextValue("Mods.KL.ManaSwarmCost", ManaSwarmRules.VanillaPercent, ManaSwarmRules.VanillaCostCap);

    private static ManaSwarmBatch Quote(Player player, IManaSwarmResource resource, float roundCap) =>
        resource == null
            ? ManaSwarmRules.Preview(player.statMana, ManaSwarmRules.VanillaCost(player.statMana), roundCap)
            : ManaSwarmRules.Preview(resource.SwarmCurrent, resource.SwarmCost, roundCap);

    /// <summary>只读试算当前资源可孵化的批次，roundCap 为当前基质和品质下的每轮上限。</summary>
    public static ManaSwarmBatch Preview(Player player, float roundCap) => Quote(player, Resolve(player), roundCap);

    /// <summary>仅在确认本批可孵化后由结算端调用一次。返回空批次表示未支付。</summary>
    public static ManaSwarmBatch PayForBatch(Player player, float roundCap)
    {
        if (player.dead) return default;
        var resource = Resolve(player);
        var batch = Quote(player, resource, roundCap);
        if (batch.Count == 0) return default;
        if (resource != null) return resource.TryPaySwarmCost(batch.Cost) ? batch : default;
        player.statMana -= (int)batch.Cost;
        return batch;
    }
}
