namespace KL.RoguelikeSystem.RunePlaques;

// 对应 RunePlaqueParticles.png 从左到右的方格。
internal enum RuneParticle { Shard, Star, Ember, Glow, Dot, Leaf, Snowflake, Bubble, Feather }

internal readonly record struct RunePlaqueStyle(RuneParticle Shape, Color Aura, Color Bright, Color Mid, Color Dark)
{
    internal static RunePlaqueStyle Corruption => new(RuneParticle.Shard,
        new(216, 155, 255), new(241, 202, 255), new(173, 112, 226), new(116, 67, 168));
    internal static RunePlaqueStyle Hallow => new(RuneParticle.Star,
        new(145, 231, 241), new(255, 244, 185), new(229, 200, 117), new(154, 131, 209));
    internal static RunePlaqueStyle Crimson => new(RuneParticle.Ember,
        new(255, 115, 116), new(255, 211, 165), new(236, 97, 105), new(154, 51, 77));
    internal static RunePlaqueStyle Jungle => new(RuneParticle.Leaf,
        new(135, 255, 118), new(255, 171, 191), new(255, 213, 116), new(53, 176, 108));
    internal static RunePlaqueStyle Blizzard => new(RuneParticle.Snowflake,
        new(142, 181, 255), new(224, 251, 255), new(130, 227, 255), new(101, 123, 202));
    internal static RunePlaqueStyle Sandstorm => new(RuneParticle.Shard,
        new(255, 182, 68), new(255, 235, 147), new(236, 168, 81), new(208, 116, 51));
    internal static RunePlaqueStyle Underworld => new(RuneParticle.Ember,
        new(255, 84, 27), new(255, 240, 131), new(255, 156, 29), new(201, 40, 41));
    internal static RunePlaqueStyle Ocean => new(RuneParticle.Bubble,
        new(68, 213, 206), new(200, 255, 247), new(23, 201, 213), new(19, 122, 187));
    internal static RunePlaqueStyle Dungeon => new(RuneParticle.Star,
        new(36, 201, 159), new(255, 240, 211), new(154, 147, 175), new(70, 103, 112));
    internal static RunePlaqueStyle Sky => new(RuneParticle.Feather,
        new(89, 190, 255), new(239, 255, 255), new(144, 245, 255), new(35, 123, 181));
    internal static RunePlaqueStyle Formless => new RunePlaqueStyle(RuneParticle.Star,
        new(133, 151, 169), new(205, 219, 230), new(162, 183, 203), new(105, 125, 146)) { SilverStars = true };
    internal static RunePlaqueStyle Prismatic => new RunePlaqueStyle(RuneParticle.Star,
        new(185, 182, 214), new(255, 251, 255), new(255, 241, 204), new(98, 93, 125)) { RainbowStars = true };
    internal bool SilverStars { get; private init; }
    internal bool RainbowStars { get; private init; }
}

internal static class RunePlaqueVisual
{
    internal static string AssetDirectory => "RoguelikeSystem/RunePlaques/Assets";
    internal static string ParticleAtlas => $"{AssetDirectory}/RunePlaqueParticles";

    private readonly record struct Orbit(float RadiusX, float RadiusY, float Rotation, float Tilt,
        int Count, float Speed, float Phase, int Specks);

    private static Orbit Outer => new(1.76f, 0.32f, -0.12f, 0.70f, 9, 0.89f, -0.50f, 32);
    private static Orbit Inner => new(1.30f, 0.27f, 0.24f, 0.61f, 7, -1.17f, 1.05f, 25);
    private static float BobAmplitude => 2f;
    private static float BobSpeed => 2.2f;
    private static float SelfIllumination => 0.84f;
    private static float AuraSize => 1.9f;
    private static float AuraStrength => 0.32f;
    private static float FadeInSeconds => 0.37f;
    private static float TrailStep => 0.14f;
    private static float SpeckSize => 1.25f;
    private static float SpeckOpacity => 0.16f;
    private static float TailSize => 1.6f;
    private static float TailOpacity => 0.34f;
    private static float TrailSize => 2.4f;
    private static float TrailOpacity => 0.66f;
    private static float HeadSize => 3.2f;
    private static float LargeHeadSize => 4.4f;
    private static float GlowSize => 3.5f;
    private static float GlowStrength => 0.48f;
    private static float ShardRotation => 0.55f;
    private static float FlutterSize => 1.2f;
    private static float FlutterSway => 0.48f;
    private static float FlutterSpeed => 3.8f;
    private static Color Highlight => new(255, 249, 232);
    private static Orbit Stars => new(1.42f, 0.39f, -0.18f, 0f, 7, 1.08f, -0.35f, 0);
    private static Orbit SilverOrbit => new(1.09f, 0.34f, -0.12f, 0f, 5, 0.81f, -0.35f, 0);
    private static float SilverSize => 3.35f;
    private static float SilverOpacity => 0.82f;
    private static float StarSize => 5.2f;
    private static int StarTailSteps => 10;
    private static float StarTailArc => 0.56f;
    private static float StarTailWidth => 5.6f;
    private static float StarTailOpacity => 0.72f;
    private static Color StarColor(int index) => index switch
    {
        0 => new(255, 93, 139),
        1 => new(255, 155, 69),
        2 => new(255, 227, 97),
        3 => new(93, 244, 151),
        4 => new(75, 225, 255),
        5 => new(106, 145, 255),
        _ => new(205, 119, 255),
    };

    internal static void Draw(SpriteBatch batch, Texture2D plaque, Texture2D atlas, RunePlaqueStyle style,
        Vector2 center, float seconds, float rotation, float scale, Color alphaColor, int screenWidth, int screenHeight)
    {
        float size = plaque.Width * scale;
        float margin = style.RainbowStars ? size * Stars.RadiusX + StarSize * GlowSize * scale
            : size * MathF.Max(Outer.RadiusX, Inner.RadiusX) + LargeHeadSize * GlowSize * scale;
        if (alphaColor.A == 0 || center.X < -margin || center.Y < -margin ||
            center.X > screenWidth + margin || center.Y > screenHeight + margin)
            return;

        // 上下起伏只偏移绘制中心，不干预原版的抛出、吸取、碰撞和同步。
        center.Y -= (1f + MathF.Sin(seconds * BobSpeed)) * BobAmplitude * scale;
        float opacity = alphaColor.A / 255f;
        float fade = opacity * MathHelper.Clamp(seconds / FadeInSeconds, 0f, 1f);
        int cell = atlas.Height;
        Rectangle glow = new((int)RuneParticle.Glow * cell, 0, cell, cell);
        Rectangle dot = new((int)RuneParticle.Dot * cell + cell / 2, cell / 2, 1, 1);
        Vector2 origin = new(cell * 0.5f);

        Vector2 snapped = new(MathF.Round(center.X), MathF.Round(center.Y));
        DrawGlow(center, style.Aura, size * AuraSize, AuraStrength * opacity);
        DrawLayer(false);
        batch.Draw(plaque, snapped, null, Color.Lerp(alphaColor, Color.White * opacity, SelfIllumination),
            rotation, new Vector2(plaque.Width, plaque.Height) * 0.5f, scale, SpriteEffects.None, 0f);
        DrawLayer(true);

        void DrawGlow(Vector2 position, Color color, float diameter, float strength)
        {
            // 预乘 AlphaBlend 下用零 Alpha 染色叠光，无需打断世界 SpriteBatch。
            color.A = 0;
            batch.Draw(atlas, position, glow, color * strength, 0f, origin, diameter / cell, SpriteEffects.None, 0f);
        }

        void DrawLayer(bool front)
        {
            if (style.SilverStars)
            {
                DrawOrbit(SilverOrbit, style.Mid, style.Dark, front);
                return;
            }
            if (style.RainbowStars)
            {
                DrawOrbit(Stars, style.Bright, style.Mid, front);
                return;
            }
            DrawOrbit(Outer, style.Aura, style.Dark, front);
            DrawOrbit(Inner, style.Bright, style.Mid, front);
        }

        void DrawOrbit(Orbit orbit, Color tint, Color trail, bool front)
        {
            float phase = orbit.Phase + seconds * orbit.Speed;
            float step = MathF.CopySign(TrailStep, orbit.Speed);
            var (sin, cos) = MathF.SinCos(orbit.Rotation);
            Vector2 xAxis = new Vector2(cos, sin) * (size * orbit.RadiusX);
            Vector2 yAxis = new Vector2(-sin, cos) * (size * orbit.RadiusY);

            for (int i = 0; i < orbit.Specks; i++)
            {
                float angle = phase + i * MathHelper.TwoPi / orbit.Specks;
                Particle(angle, SpeckSize, style.Aura, SpeckOpacity, RuneParticle.Dot);
            }
            for (int i = 0; i < orbit.Count; i++)
            {
                float angle = phase + i * MathHelper.TwoPi / orbit.Count;
                if (style.SilverStars)
                {
                    Particle(angle - step, TailSize, trail, TailOpacity, RuneParticle.Dot);
                    Particle(angle, SilverSize, i % 2 == 0 ? style.Bright : tint, SilverOpacity, style.Shape);
                    continue;
                }
                if (style.RainbowStars)
                {
                    Color color = StarColor(i);
                    // 沿每颗星走过的弧线逐段拉伸柔光，保留星间空隙。
                    float delta = MathF.CopySign(StarTailArc / StarTailSteps, orbit.Speed);
                    for (int j = StarTailSteps; j > 0; j--)
                    {
                        float t = angle - (j - 0.5f) * delta;
                        var (y, x) = MathF.SinCos(t);
                        if ((y > 0f) != front) continue;
                        Vector2 tangent = (yAxis * x - xAxis * y) * delta;
                        float weight = 1f - (j - 0.5f) / StarTailSteps;
                        float width = StarTailWidth * scale * MathF.Sqrt(weight);
                        Vector2 extent = new(tangent.Length() * 3f + width, width);
                        batch.Draw(atlas, center + xAxis * x + yAxis * y, glow,
                            color * (fade * StarTailOpacity * weight), MathF.Atan2(tangent.Y, tangent.X),
                            origin, extent / cell, SpriteEffects.None, 0f);
                    }
                    Particle(angle, StarSize, color, 1f, style.Shape);
                    continue;
                }
                Particle(angle - 2f * step, TailSize, trail, TailOpacity, RuneParticle.Dot);
                Particle(angle - step, TrailSize, tint, TrailOpacity, style.Shape);
                Particle(angle, i % 3 == 0 ? LargeHeadSize : HeadSize, i % 4 == 0 ? style.Bright : tint, 1f, style.Shape);
            }

            void Particle(float angle, float width, Color color, float alpha, RuneParticle kind)
            {
                // 拖尾跨过牌面时也按每个点自己的深度分层。
                if ((MathF.Sin(angle + orbit.Tilt) > 0f) != front)
                    return;

                var (y, x) = MathF.SinCos(angle);
                Vector2 position = center + xAxis * x + yAxis * y;
                float diameter = width * scale;
                float strength = alpha * fade;
                if (kind == RuneParticle.Dot)
                {
                    batch.Draw(atlas, position, dot, color * strength, 0f, new Vector2(0.5f), diameter, SpriteEffects.None, 0f);
                    return;
                }

                DrawGlow(position, color, diameter * GlowSize, strength * GlowStrength);
                float turn = kind is RuneParticle.Star or RuneParticle.Bubble ? 0f : angle + (kind == RuneParticle.Shard ? ShardRotation : 0f);
                if (kind is RuneParticle.Leaf or RuneParticle.Feather)
                {
                    // 叶片和飞羽沿椭圆切线前进，内外环旋向相反。
                    Vector2 tangent = (yAxis * x - xAxis * y) * orbit.Speed;
                    turn = MathF.Atan2(tangent.Y, tangent.X) + FlutterSway * MathF.Sin(seconds * FlutterSpeed + angle);
                    diameter *= FlutterSize;
                }
                Rectangle shape = new((int)kind * cell, 0, cell, cell);
                batch.Draw(atlas, position, shape, color * strength, turn, origin, diameter * 2f / cell, SpriteEffects.None, 0f);
                if (width >= HeadSize && kind != RuneParticle.Bubble)
                    batch.Draw(atlas, position, dot, Highlight * strength, 0f, new Vector2(0.5f), scale, SpriteEffects.None, 0f);
            }
        }
    }
}
