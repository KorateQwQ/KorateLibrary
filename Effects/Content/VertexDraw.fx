sampler uImage0 : register(s0); //MainColor
sampler uImage1 : register(s1); //ClipNoise


float4x4 uTransform;
float uTime;

bool useTime;
float uTimex;
float uTimey;
float2 ImageScale;

//消融相关参数：
float threshold;
float edge;
float4 edgeColor;
float2 maskScale;
float2 maskTime;
bool shouldClip;

//绘制方法
bool useRforAlpha;

struct VSInput
{
    float2 Pos : POSITION0;
    float4 Color : COLOR0;
    float3 Texcoord : TEXCOORD0;
};

struct PSInput
{
    float4 Pos : SV_POSITION;
    float4 Color : COLOR0;
    float3 Texcoord : TEXCOORD0;
};

float3 hsv2rgb(float3 c)
{
    float4 K = float4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
    float3 p = abs((c.xxx + K.xyz - floor(c.xxx + K.xyz)) * 6.0 - K.www);
    
    return c.z * lerp(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
}

float4 PixelShaderFunction(PSInput input) : COLOR0
{
    float3 coord = input.Texcoord;
    float2 Toward = float2(coord.x,coord.y) - float2(0.5f, 0.5f);
    float2 FinalScale = ImageScale;
    FinalScale = 1 / FinalScale;

    float2 FinalCoord = float2(0.5, 0.5) + Toward * FinalScale;
    
    float4 c = tex2D(uImage0, float2(FinalCoord.x, FinalCoord.y));
    if (useTime)
        c = tex2D(uImage0, float2(FinalCoord.x+uTimex, FinalCoord.y+uTimey));
    
    if (!shouldClip)
    {
        // coord.z controls opacity only, matching the clipped branch below.
        if (useRforAlpha)
            return float4(input.Color.rgb, coord.z * c.r);
        return c * float4(input.Color.rgb, input.Color.a * coord.z);
    }
    
    float2 move = float2(coord.x, coord.y) - float2(0.5, 0.5);
    float2 finalScale = maskScale;
    finalScale = 1 / finalScale;
    
    float2 finalCoords = float2(0.5, 0.5) + move * finalScale;
    
    float4 noise = tex2D(uImage1, frac(finalCoords + maskTime));
    if (noise.r < threshold - edge)
        return float4(0, 0, 0, 0);
    else if (noise.r < threshold)
        return edgeColor;

    if (useRforAlpha)
        return float4(input.Color.rgb, c.r* coord.z);
    return c * float4(input.Color.rgb, input.Color.a * coord.z);
}

PSInput VertexShaderFunction(VSInput input)
{
    PSInput output;
    output.Color = input.Color;
    output.Texcoord = input.Texcoord;
    output.Pos = mul(float4(input.Pos, 0, 1), uTransform);
    return output;
}


// Carry the local signed cross distance and section width separately across each triangle.
struct RibbonInput {
    float2 Pos : POSITION0;
    float4 Color : COLOR0;
    float4 Texcoord : TEXCOORD0; // U, V, opacity, full section width
};
struct RibbonOutput {
    float4 Pos : SV_POSITION;
    float4 Color : COLOR0;
    float4 Texcoord : TEXCOORD0;
};
RibbonOutput RibbonVertex(RibbonInput input) {
    RibbonOutput output;
    output.Pos = mul(float4(input.Pos, 0, 1), uTransform);
    output.Color = input.Color;
    output.Texcoord = input.Texcoord;
    output.Texcoord.y = (input.Texcoord.y - .5) * input.Texcoord.w;
    return output;
}
float4 RibbonPixel(RibbonOutput ribbon) : COLOR0 {
    PSInput input;
    input.Pos = ribbon.Pos;
    input.Color = ribbon.Color;
    input.Texcoord = ribbon.Texcoord.xyz;
    input.Texcoord.y = .5 + ribbon.Texcoord.y / max(ribbon.Texcoord.w, .000001);
    return PixelShaderFunction(input);
}

technique Technique1
{
    pass ColorBar
    {
        VertexShader = compile vs_3_0 VertexShaderFunction();
        PixelShader = compile ps_3_0 PixelShaderFunction();
    }
    pass Ribbon
    {
        VertexShader = compile vs_3_0 RibbonVertex();
        PixelShader = compile ps_3_0 RibbonPixel();
    }
}
