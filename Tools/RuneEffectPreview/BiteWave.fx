// s0 由 SpriteBatch 绑定。烘焙时是原始帧图，播放时是同尺寸的灰度图。
sampler2D Sheet : register(s0);
float3 Luminance = float3(.2126, .7152, .0722);
float3 Shadow = float3(.012, .002, .036);
float3 Violet = float3(.32, .035, .83);
float3 Crest = float3(.84, .53, 1.37);
float2 DarkRange = float2(.24, .64);
float2 LightRange = float2(.68, 1.0);
// C# 每次撕咬绘制前提供当前帧的波峰增益。
float Gain;

// 直通色保存。保留原图的每个 Alpha 和帧内位移，灰度只作为着色强度。
float4 GrayPS(float2 uv : TEXCOORD0) : COLOR0
{
    float4 pixel = tex2D(Sheet, uv);
    float gray = dot(pixel.rgb, Luminance);
    return float4(gray, gray, gray, pixel.a);
}

float4 WavePS(float2 uv : TEXCOORD0, float4 tint : COLOR0) : COLOR0
{
    float4 pixel = tex2D(Sheet, uv);
    float body = smoothstep(DarkRange.x, DarkRange.y, pixel.r);
    float edge = smoothstep(LightRange.x, LightRange.y, pixel.r);
    float3 color = lerp(Shadow, Violet, body);
    color = lerp(color, Crest, edge) * Gain;
    return float4(color * pixel.a, pixel.a) * tint;
}

technique BiteWave
{
    pass Grayscale { PixelShader = compile ps_3_0 GrayPS(); }
    pass Impact { PixelShader = compile ps_3_0 WavePS(); }
}
