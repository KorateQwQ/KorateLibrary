sampler uImage0 : register(s0);
sampler uImage1 : register(s1);

float2 ImageSize;
float strength;
float strength2;
int iteration;
float scale;

float gauss[3][3] =
{
    0.075, 0.124, 0.075,
    0.124, 0.204, 0.124,
    0.075, 0.124, 0.075
};

float gauss2[5][5] =
{
     0.0030, 0.0133, 0.0219, 0.0133, 0.0030 ,
     0.0133, 0.0596, 0.0983, 0.0596, 0.0133 ,
     0.0219, 0.0983, 0.1621, 0.0983, 0.0219 ,
     0.0133, 0.0596, 0.0983, 0.0596, 0.0133 ,
     0.0030, 0.0133, 0.0219, 0.0133, 0.0030 
};
float Luminance(float3 color)
{
    return dot(color, float3(0.3, 0.59, 0.11));
}

float OverLay(float A, float B)
{
    if (B <= 0.5f)
    {
        return 2 * A * B;

    }
    return 1 - 2 * (1 - A) * (1 - B);
}
float HardLight(float B, float A)
{
    if (B <= 0.5f)
    {
        return 2 * A * B;

    }
    return 1 - 2 * (1 - A) * (1 - B);

}

// ACES 将颜色空间从线性空间转换为ACES颜色空间
float3 ACESFilmic(float3 x)
{
    float a = 2.51;
    float b = 0.03;
    float c = 2.43;
    float d = 0.59;
    float e = 0.14;
    return saturate((x * (a * x + b)) / (x * (c * x + d) + e));
}

float4 Gaussianblur(float2 coords : TEXCOORD0, float4 inputColor : COLOR0) : COLOR0
{
    float2 texelSize = float2(1 / ImageSize.x, 1 / ImageSize.y);
    
    float4 blurResult = float4(0, 0, 0, 0);    
    for (int y = -2; y <= 2; y++)
    {
        for (int x = -2; x <= 2; x++)
        {
            // �����������ƫ��
            float2 offset = float2(x, y) * texelSize;
            
            // ��������Ӧ�ø�˹Ȩ��
            float weight = gauss2[y + 2][x + 2];
            float2 uv = coords + offset;
            uv.x = clamp(uv.x, 0, 1);
            uv.y = clamp(uv.y, 0, 1);
            blurResult += tex2D(uImage0, uv) * weight;
        }
    }
    return blurResult * inputColor * strength;

}

float4 GaussianblurTwice(float2 coords : TEXCOORD0, float4 inputColor : COLOR0) : COLOR0
{
    float4 blurResult = float4(0, 0, 0, 0);
    
    float4 LastblurResult = tex2D(uImage1, coords)*strength;
    
    float2 move = coords - float2(0.5, 0.5);
    float finalScale = scale;
    if (finalScale != 0)
        finalScale = 1 / finalScale;
    float2 finalCoords = float2(0.5, 0.5) + move * finalScale;
    
    if (finalCoords.x < 0 || finalCoords.x > 1 || finalCoords.y < 0 || finalCoords.y > 1)
        LastblurResult = float4(0, 0, 0, 0);
    
    LastblurResult = tex2D(uImage1, finalCoords) * strength;
    

    float2 texelSize = float2(1 / ImageSize.x, 1 / ImageSize.y);
    
    for (int y = -2; y <= 2; y++)
    {
        for (int x = -2; x <= 2; x++)
        {
            float2 offset = float2(x, y) * texelSize;
            
            float weight = gauss2[y + 2][x + 2];
            
            float2 uv = coords + offset;
            uv.x = clamp(uv.x, 0, 1);
            uv.y = clamp(uv.y, 0, 1);
            blurResult += tex2D(uImage0, uv) * weight * strength2;

        }
    }
    
    return blurResult + LastblurResult;//float4(1, 1, 1, 1) - ((float4(1, 1, 1, 1) - blurResult) * (float4(1, 1, 1, 1) - LastblurResult));
    //blurResult + LastblurResult;

}

// Pair adjacent taps through LinearClamp. The rounded legacy 5x5 kernel is
// almost separable; these nine reads retain its total weight (0.9997).
// Keep the original passes for callers that use Point sampling or spaced texels.
float4 GaussianLinear(float2 uv)
{
    float2 texel = 1.0 / ImageSize;
    float2 axis = texel * (1.0 + 0.0219 / 0.1202);
    float2 corner = texel * (1.0 + 0.0133 / 0.0729);
    float4 value = tex2D(uImage0, uv) * 0.1621;
    value += (tex2D(uImage0, uv + float2(axis.x, 0))
            + tex2D(uImage0, uv - float2(axis.x, 0))
            + tex2D(uImage0, uv + float2(0, axis.y))
            + tex2D(uImage0, uv - float2(0, axis.y))) * 0.1202;
    value += (tex2D(uImage0, uv + corner) + tex2D(uImage0, uv - corner)
            + tex2D(uImage0, uv + float2(corner.x, -corner.y))
            + tex2D(uImage0, uv + float2(-corner.x, corner.y))) * 0.0892;
    return value;
}

float4 GaussianLinearDown(float2 coords : TEXCOORD0, float4 inputColor : COLOR0) : COLOR0
{
    return GaussianLinear(coords) * inputColor * strength;
}

float4 GaussianLinearUp(float2 coords : TEXCOORD0, float4 inputColor : COLOR0) : COLOR0
{
    float inverseScale = scale != 0 ? 1.0 / scale : 0;
    return GaussianLinear(coords) * strength2
        + tex2D(uImage1, 0.5 + (coords - 0.5) * inverseScale) * strength;
}

// RGB in the capture is already weighted by coverage. For a covered sample,
// max(alpha * rgb - alpha, 0) == alpha * max(rgb - 1, 0), channel by channel.
float4 DrawOverflowColor(float2 coords : TEXCOORD0, float4 inputColor : COLOR0) : COLOR0
{
    float4 color = tex2D(uImage0, coords);
    // Zero coverage with nonzero RGB is legacy additive radiance. Its alpha
    // denotes zero occlusion, so it cannot be used to recover a source color.
    float white = color.a > 0.0 ? color.a : 1.0;
    return float4(max(color.rgb - white, 0.0), 0.0);
}

//提取render中小于等于1的像素
float4 DrawUnderflowColor(float2 coords : TEXCOORD0, float4 inputColor : COLOR0) : COLOR0
{
    float4 originalColor = tex2D(uImage0, coords);
    
    // 计算感知亮度
    float brightness = Luminance(originalColor.rgb);

    if (brightness<=1)return originalColor;
    
    float3 sceneColor = originalColor.rgb/brightness;

    
    return float4(sceneColor,originalColor.a);

}



technique Technique1
{
    pass Apply
    {
        PixelShader = compile ps_3_0 Gaussianblur();
    }
    pass Apply1
    {
        PixelShader = compile ps_3_0 GaussianblurTwice();
    }

    pass Overflow
    {
        PixelShader = compile ps_3_0 DrawOverflowColor();
    }
    pass Underflow
    {
        PixelShader = compile ps_3_0 DrawUnderflowColor();
    }
    pass LinearDown
    {
        PixelShader = compile ps_3_0 GaussianLinearDown();
    }
    pass LinearUp
    {
        PixelShader = compile ps_3_0 GaussianLinearUp();
    }
}
