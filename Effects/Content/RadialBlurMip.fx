// RadialBlurPass：s0 是刚解绑的场景 mip 链，LinearClamp；所有常量逐次绑定。
sampler scene : register(s0);
float4 ray;          // xy：归一化中心，z：有符号步长，w：实际采样数
float2 filterPixels; // 源纹理像素尺寸 × 采样覆盖系数

float4 Blur(float2 uv : TEXCOORD0) : COLOR0
{
    float2 delta = (uv - ray.xy) * ray.z;
    // 近中心和衰减尾段保持原像素；远处按相邻采样间距预过滤，减轻离散重影。
    float lod = log2(max(1.0, length(delta * filterPixels)));
    // 起点保留原像素，避免锐利的碎片、火丝连同拖影一起被低分辨率层抹掉。
    float4 sum = tex2Dlod(scene, float4(uv, 0, 0));
    [loop] for (int i = 1; i < (int)ray.w; ++i)
        sum += tex2Dlod(scene, float4(uv - i * delta, 0, lod));
    return sum / ray.w;
}

technique RadialBlurMip
{
    pass Apply { PixelShader = compile ps_3_0 Blur(); }
}
