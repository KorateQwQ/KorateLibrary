namespace KL.RoguelikeSystem.RunePlaques;

public abstract class RunePlaque : ModItem
{
    private static Asset<Texture2D> particles;
    private static float LightStrength => 0.32f;
    internal abstract RunePlaqueStyle Style { get; }
    public override string Texture => $"{Mod.Name}/{RunePlaqueVisual.AssetDirectory}/{Name}";
    public virtual RuneEnvironment? Environment => null;

    public override void SetStaticDefaults()
    {
        ItemID.Sets.ItemNoGravity[Type] = true;
        if (Main.dedServ) return;
        particles ??= Mod.Assets.Request<Texture2D>(RunePlaqueVisual.ParticleAtlas, AssetRequestMode.ImmediateLoad);
    }

    public override void Unload() => particles = null;

    public override void SetDefaults()
    {
        // 32 × 32 贴图中牌面占 21 × 29 像素，透明边和粒子不计入拾取范围。
        Item.width = 22;
        Item.height = 30;
        Item.maxStack = 1;
        Item.rare = this is 棱彩铭牌 ? ItemRarityID.Pink : ItemRarityID.Blue;
    }

    public override void PostUpdate()
    {
        if (!Main.dedServ)
            Lighting.AddLight(Item.Center, Style.Aura.ToVector3() * LightStrength);
    }

    public override bool PreDrawInWorld(SpriteBatch spriteBatch, Color lightColor, Color alphaColor,
        ref float rotation, ref float scale, int whoAmI)
    {
        RunePlaqueVisual.Draw(spriteBatch, TextureAssets.Item[Type].Value, particles.Value, Style,
            Item.Center - Main.screenPosition, Item.timeSinceItemSpawned / 60f, rotation, scale, alphaColor,
            Main.screenWidth, Main.screenHeight);
        return false;
    }
}

public sealed class 腐化铭牌 : RunePlaque
{
    public override RuneEnvironment? Environment => RuneEnvironment.Corruption;
    internal override RunePlaqueStyle Style => RunePlaqueStyle.Corruption;
}

public sealed class 神圣铭牌 : RunePlaque
{
    public override RuneEnvironment? Environment => RuneEnvironment.Hallow;
    internal override RunePlaqueStyle Style => RunePlaqueStyle.Hallow;
}

public sealed class 猩红铭牌 : RunePlaque
{
    public override RuneEnvironment? Environment => RuneEnvironment.Crimson;
    internal override RunePlaqueStyle Style => RunePlaqueStyle.Crimson;
}

public sealed class 丛林铭牌 : RunePlaque
{
    public override RuneEnvironment? Environment => RuneEnvironment.Jungle;
    internal override RunePlaqueStyle Style => RunePlaqueStyle.Jungle;
}

public sealed class 暴风雪铭牌 : RunePlaque
{
    public override RuneEnvironment? Environment => RuneEnvironment.Blizzard;
    internal override RunePlaqueStyle Style => RunePlaqueStyle.Blizzard;
}

public sealed class 沙尘暴铭牌 : RunePlaque
{
    public override RuneEnvironment? Environment => RuneEnvironment.Sandstorm;
    internal override RunePlaqueStyle Style => RunePlaqueStyle.Sandstorm;
}

public sealed class 地狱铭牌 : RunePlaque
{
    public override RuneEnvironment? Environment => RuneEnvironment.Underworld;
    internal override RunePlaqueStyle Style => RunePlaqueStyle.Underworld;
}

public sealed class 海洋铭牌 : RunePlaque
{
    public override RuneEnvironment? Environment => RuneEnvironment.Ocean;
    internal override RunePlaqueStyle Style => RunePlaqueStyle.Ocean;
}

public sealed class 地牢铭牌 : RunePlaque
{
    public override RuneEnvironment? Environment => RuneEnvironment.Dungeon;
    internal override RunePlaqueStyle Style => RunePlaqueStyle.Dungeon;
}

public sealed class 高空铭牌 : RunePlaque
{
    public override RuneEnvironment? Environment => RuneEnvironment.Sky;
    internal override RunePlaqueStyle Style => RunePlaqueStyle.Sky;
}

public sealed class 无相铭牌 : RunePlaque
{
    internal override RunePlaqueStyle Style => RunePlaqueStyle.Formless;
}

public sealed class 棱彩铭牌 : RunePlaque
{
    internal override RunePlaqueStyle Style => RunePlaqueStyle.Prismatic;
}
