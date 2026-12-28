// SpriteBatch s0 / LinearClamp: R = signed distance, GB = two local death times.
// Vertex color carries (erosion progress, clock mix, radiance) for each spike.
sampler2D Spikes : register(s0);
float3 ShellTint = float3(1, .105, .055); // Overridden by the host before each batch.
float ShellGain = 2.10;
float RimWidth = 1.10;

float2 Fields(float2 uv, float4 particle, out float life)
{
    float3 mask = tex2D(Spikes, uv).rgb;
    life = lerp(mask.g, mask.b, particle.g);
    // The same cut bites through both the white core and its colored rim.
    float edge = (mask.r - .5) * 24;
    float cut = (life - lerp(-.045, 1.045, particle.r)) * 110;
    return float2(edge, cut);
}

float4 ImpactPS(float2 uv : TEXCOORD0, float4 particle : COLOR0) : COLOR0
{
    float life;
    float2 field = Fields(uv, particle, life);
    // Never let the clock gradient widen the silhouette, even on subpixel shards.
    float2 pixel = max(.25, fwidth(field));
    float2 outside = field / pixel;
    float2 inside = (field - RimWidth) / pixel;
    float cover = saturate(.5 + min(outside.x, outside.y));
    float core = saturate(.5 + min(inside.x, inside.y));
    float fringe = saturate(1 - abs(min(field.x, field.y)) / 8);
    float3 fire = ShellTint * (ShellGain * cover + .65 * fringe * fringe);
    return float4(core + fire, core) * particle.b;
}

// Same UV, shape and threshold as Body. The diagnostic must not enter Bloom.
float4 ClockPS(float2 uv : TEXCOORD0, float4 particle : COLOR0) : COLOR0
{
    float life;
    float2 field = Fields(uv, particle, life);
    float2 px = field / max(.25, fwidth(field));
    float3 shade = (.09 + .86 * life).xxx;
    float marker = saturate(1.5 - abs(px.y));
    return float4(lerp(shade, float3(.04, 1, .74), marker), 1) * saturate(.5 + px.x);
}

technique ImpactSpikes
{
    pass Body { PixelShader = compile ps_3_0 ImpactPS(); }
}

technique Clock
{
    pass Threshold { PixelShader = compile ps_3_0 ClockPS(); }
}
