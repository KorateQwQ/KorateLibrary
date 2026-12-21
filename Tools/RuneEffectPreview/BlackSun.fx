// 黑日。SpriteBatch 在 s0 绑定 PerlinX，只有 Impact 改绑 KL 的放射爆发贴图。
// 在光轴坐标系内按世界像素计算边宽，RGB 为预乘色与 HDR 叠色之和。
sampler2D Cloud : register(s0);
sampler2D Spectrum : register(s1); // BlackSunSpectrum，循环色带，相邻颜色做线性插值
sampler2D Silk : register(s2);     // KL T_Trail73，翻卷的薄层，取红通道
sampler2D Ribbon : register(s3);   // KL T_VFX_Trail_1，交织流线，取红通道
sampler2D Halo : register(s4);     // KL T_Circle_03，旋转日晕，LinearClamp
float4 Plane;      // C# 每层传入局部矩形宽、高和左上角相对日心的偏移
float HalfWidth;   // C# 传入稳定照射时的半宽
float4 Frame;      // C# 传入秒数、展开比例、初闪、收束时的剩余量
float2 Shock;      // C# 传入冲击环展开进度、行进亮带距日心的距离
float Radius;      // C# 给出的日面半径
float3 Night = float3(.006, .003, .018);
float3 Pearl = float3(1.23, 1.14, 1.42);
float CoronaGain = 1.0;
float FilmGain = 1.0;
float StreamSpeed = 355.0;
float ThroatLength = 73.0;
float RingTravel = 86.0;
float RingAspect = 2.75;

float2 Local(float2 uv)
{
    return uv * Plane.xy + Plane.zw;
}
float field(float2 p) { return tex2D(Cloud,p).r - .41; }
float band(float d, float w) { return saturate(1 - abs(d)/w); }
float sq(float x) { return x*x; }

// 油膜反射以蓝紫和玫红为主。只在膜厚合适的地方露出短促的琥珀和青绿。
float3 prism(float h)
{
    return tex2D(Spectrum,float2(h*.15915494,.5)).rgb;
}

// 交叉衍射星芒，高光沿两个方向迅速收细。
float flare(float2 p, float2 span)
{
    float2 a = abs(p) / span;
    return sq(saturate(1 - a.x - a.y - 32*a.x*a.y));
}

// 日面遮住倾斜环的中段，外侧留下两片弦月。
float4 OrbitPS(float2 uv : TEXCOORD0) : COLOR0
{
    float2 p = Local(uv);
    float2 axis = float2(.84,-.5426);
    float2 q = float2(dot(p,axis), dot(p,float2(-axis.y,axis.x)));
    float thin = .29 + .068*cos(Frame.x*6.28318);
    float2 ring = q / float2(1,thin);
    float r = length(ring);
    float angle = atan2(ring.y,ring.x+.0001);
    float slide = angle*.15915494 + Frame.x*.5;
    float d = (r/Radius - 2.18)*Radius;
    float m = tex2D(Silk,float2(slide,.5+clamp(d*.018,-.46,.46))).r;
    float envelope = band(d,26);
    float shell = smoothstep(.08,.33,m) * envelope;
    float3 color = prism(2.9+angle+Frame.x*3.14159 + .048*d);
    float shine = .56+.42*sin(angle*3 + Frame.x*6.28318);
    float light = m*m*2 + band(d,2.45)*shine + band(d+8,1.8)*.5;
    float3 arc = (color+.13)*light * envelope;
    return float4(arc, shell*.93);
}

float4 CoronaPS(float2 uv : TEXCOORD0) : COLOR0
{
    float2 p = Local(uv);
    float t = Frame.x;
    float r = length(p);
    float d = r - Radius;
    float a = atan2(p.y, p.x + .0001);
    float turn = a * .15915494;
    float k = max(d,0);
    // 日珥沿日面剪切，越向外扭转越大。噪声沿角度只取整圈，避免负半轴接缝。
    float warp = field(float2(turn + t*.11, k*.002 - t*.12));
    float2 f = float2(turn + .21*t + k*.0018 + warp*.09, k*.004 - t*.29);
    float w = field(f);
    float fine = field(f*3.0 + w*.053);
    float gas = w*.7 + fine*.30;
    float arch = k - 9 - gas*38 - 9*warp - Frame.z*9;
    float tongue = saturate(.45 - arch*.09);
    float veil = saturate(1 - k/75 + gas*.78);
    float crest = band(arch, 2.8) * smoothstep(1,10,k);
    float rays = pow(saturate(.42 + field(float2(turn*3 + t*.08, warp*.08)) * 1.4), 4);
    float3 flame = prism(4.9 + 1.75*sin(a*2 - t*3.14159) + 1.6*warp + .065*k);
    float3 rim = prism(4.6 + 2.5*sin(a*2 + t*3.14159 + .5) + .9*gas);
    float light = .59 + .41*cos(a*3.0 - 6.28318*t + 1.1);
    float ring = band(d, 1.3 + light*1.15);
    float3 rgb = flame * (sq(veil)*(.11 + rays*1.45) + tongue*.37 + crest*.82);
    rgb += rim * (1.05*band(d, 6.0) + .85*band(d-3-gas*6, 2.3));
    rgb += Pearl*ring*(.75 + light*1.45 + Frame.z);
    // 外围的两段薄弧只在掠射方向亮起。
    float arc = band(d-13-warp*4, 1.25) * smoothstep(.1,.95,sin(a*3 + t*3.14159));
    rgb += (rim+.18)*arc;
    float eclipse = 1 - smoothstep(-1.0, 0.0, d);
    float shade = max(eclipse, saturate(.73*sq(veil) + .85*tongue + .5*ring));
    rgb *= (1 - smoothstep(62, 93, d)) * smoothstep(-3, -.2, d);
    return float4(Night*shade + rgb*CoronaGain, shade);
}

// 日缘处只露出椭圆顶端，长轴沿束身展开，末端与等宽部分相切。
float throat(float x)
{
    float u = saturate((x - Radius + 4) / ThroatLength);
    return sqrt(u*(2-u));
}

// 两侧仅有很小的起伏，关闭时沿噪声先后收缩。
float surface(float2 p)
{
    float t = Frame.x;
    float s = p.x - StreamSpeed*t;
    float side = sign(p.y);
    float n = field(float2(s*.00054, .37*side + t*.073));
    float wave = field(float2(s*.0022, .09*side + t*.14));
    float radius = throat(p.x) * (HalfWidth + 3.1*n + 1.2*wave);
    float collapse = saturate(Frame.w + (1-Frame.w)*n*1.7);
    return radius * Frame.y * lerp(1,collapse,1-Frame.w);
}

// 大片卷起的外层暗焰先画在束身背面，较远的流丝缓慢向前飘散。
float4 WingsPS(float2 uv : TEXCOORD0) : COLOR0
{
    float2 p = Local(uv);
    float x = p.x, t = Frame.x, side = sign(p.y);
    float scale = min(Frame.y,1.13);
    float u = x*.00285 - t*1.34;
    float v = (abs(p.y)-Frame.y*HalfWidth*throat(x)) / max(scale*34,1);
    float d = field(float2(u*.17,side*.26+v*.21));
    float f = tex2D(Silk,float2(u+side*.22, v + .24+d*.21)).r;
    float g = tex2D(Ribbon,float2(u*.77+side*.17, .94-v-d*.16)).r;
    float mask = saturate((v+.05)*7)*saturate((.87-v)*4) * saturate(2*Frame.y);
    mask *= smoothstep(Radius,Radius+ThroatLength,x) * saturate(.53 + 3.25*d + f*.51);
    float3 color = prism(4.1 + side*1.05 + u*2.2 + v*5 + d*2.0);
    float streak = g + .35*f + d*.59;
    float ink = smoothstep(.195,.39,streak);
    float edge = band(streak-.33,.10);
    float3 lit = color * ((g*g*.61+f*f*.58)*ink+edge*.22);
    return float4(lit + Night*ink, .92*ink) * mask;
}

float4 SheathPS(float2 uv : TEXCOORD0) : COLOR0
{
    float2 p = Local(uv);
    float t = Frame.x;
    float x = p.x, y = abs(p.y), side = sign(p.y);
    float s = x - StreamSpeed*t;
    float edge = y - surface(p);
    float amp = saturate(Frame.y * 1.8);
    float spread = .72 * amp * smoothstep(Radius-8,Radius+ThroatLength,x);
    float2 flow = float2(s*.00043, edge*.0048 + .21*side + .018*t);
    float a = field(flow + float2(-.045*t,0));
    float b = field(flow*float2(2.43,2.0) + a*.07);
    float c = field(flow*float2(6,3.8) - b*.05);
    // 黑色碎绸与裂口。亮色只附在翻折的薄边，外侧有稀薄而长的飞丝。
    float plume = (8 + 57*a + b*18 + c*6) * spread - edge;
    float ink = smoothstep(-.85,.85,plume);
    float under = 1 - smoothstep(-1, 1, edge);
    float breakUp = saturate(.44 + (b+.53*c)*3.14);
    float veil = saturate(1 - edge/(37*spread+1));
    float alpha = max(under, max(.69*sq(veil), ink*(1 - breakUp*.25)));
    float tint = 4.4 + 2.78*sin(.012*s + side*1.94 + a) + 1.9*b + .073*edge;
    float3 hue = prism(tint);
    float3 split = prism(tint + 1.5 + .5*side);
    float3 light = hue * (band(plume,1.8)*(.24+breakUp*.83) + sq(veil)*.12 + ink * (.065+a*.19));
    light += hue * (band(edge,2.0)*(.6+breakUp*.9) + .17*band(edge,6.3));
    light += split * band(edge - spread*(4.4 + 5*b),1.4) * (.24 + breakUp*.65);
    light += Pearl * (band(edge,1.12) * (.13 + .67*breakUp) + band(plume,1.05)*breakUp*.29);
    float sweep = .5 + .5*sin(.017*s + 2.5*side + t*2);
    float filament = (9 + sweep*26 + a*6) * spread;
    float strand = band(edge-filament, 1.3) * saturate(.44+3*(b-a*.8));
    light += (split+.15) * strand;
    float beam = smoothstep(Radius - 8, Radius - 4, x);
    float wave = sq(band(x-Shock.y,205)) * (1-Shock.x);
    light += (hue+.42) * (Frame.z*.79 + wave*1.3) * sq(band(edge,16));
    float3 color = Night*alpha + light*amp*(1 + Frame.z*.43) * smoothstep(-4,0,edge);
    return float4(color,alpha) * beam * saturate(Frame.w*6);
}

float4 FlarePS(float2 uv : TEXCOORD0) : COLOR0
{
    float2 p = Local(uv);
    float2 axis = float2(cos(Frame.x*3.14159),sin(Frame.x*3.14159));
    float2 q = float2(dot(p,axis),dot(p,float2(-axis.y,axis.x)));
    float orbit = tex2D(Halo, .5 + q/(Radius*4.4)).r;
    float3 glow = prism(4.4 + .04*q.y) * orbit * (.49 + Frame.z*.46);
    return float4(glow,0);
}

// 前后弧共用一个椭圆。沿局部短轴拆分，在上下顶点用互补权重接缝。
float shockTravel() { return 1 - sq(1-Shock.x); }
float shockSize(float travel) { return 17 + 86*travel; }

float3 shockArc(float2 p, float travel, float size, float nearSide)
{
    float2 q = float2((p.x - RingTravel*travel)*RingAspect,p.y);
    float r = length(q);
    float d = (r-size*.89) * max(1,r) / max(1,length(q*float2(RingAspect,1)));
    float front = smoothstep(-4,4,q.x);
    float weight = lerp(1-front,front,nearSide);
    float fade = smoothstep(0,.14,Shock.x)*(1-smoothstep(.28,1,Shock.x));
    float3 tint = prism(4.5 + 2*p.y/size + Shock.x*3);
    float3 glow = (tint+.18) * (band(d,2.7)*.95 + .56*sq(band(d,10)));
    glow += Pearl * band(d,1.25) * .85;
    return glow * weight * fade * lerp(.78,1.25,nearSide);
}

float4 NearArcPS(float2 uv : TEXCOORD0) : COLOR0
{
    float2 p = Local(uv) - float2(Radius,0);
    float travel = shockTravel();
    return float4(shockArc(p, travel, shockSize(travel), 1),0);
}

// 发射口、放射状冲击和远侧弧一起画在暗芯后方。
float4 ImpactPS(float2 uv : TEXCOORD0) : COLOR0
{
    float2 p = Local(uv) - float2(Radius,0);
    float phase = Shock.x;
    float travel = shockTravel();
    float size = shockSize(travel);
    float r = length(p);
    float2 q = p/size;
    float rim = tex2D(Halo,.5 + q*.32).r;
    float burst = tex2D(Cloud,saturate(.5 + q*.42)).r * saturate(5-4*length(q));
    float3 fire = prism(4.2 + q.y*2 + phase*3 + .025*r);
    float fade = (1 - phase) * smoothstep(0,.10,phase);
    float3 rgb = (fire+.16) * (burst*.98 + rim*1.14) * fade;
    float glow = sq(saturate(1-r/55));
    float cross = flare(p,float2(128,124)) + .62*flare(float2(p.x+p.y,p.x-p.y),float2(94,96));
    rgb += (Pearl*(2.3*glow+cross*4) + fire*band(p.y,12)*band(p.x,114)) * Frame.z;
    return float4(rgb * (1-smoothstep(115,127,r)) + shockArc(p, travel, size, 0),0);
}

float4 EclipsePS(float2 uv : TEXCOORD0) : COLOR0
{
    float2 p = Local(uv);
    float t = Frame.x;
    float r = length(p);
    float d = r-Radius;
    float disk = 1 - smoothstep(-5,-1.2,d);
    float source = length(p - float2(Radius,0));
    float3 eclipse = Night + float3(.024,.012,.063)*sq(saturate(r/Radius));
    eclipse += .29*prism(4.3 + p.y*.064 + t*3.14159)*band(d,7.3);
    eclipse += Pearl * sq(saturate(1-source/(12 + Frame.z*9))) * (1.25 + Frame.z*.32);
    return float4(eclipse*disk,disk);
}

float4 ObsidianPS(float2 uv : TEXCOORD0) : COLOR0
{
    float2 p = Local(uv);
    float t = Frame.x, x = p.x;
    float rad = surface(p);
    float y = p.y / max(rad, 3);
    float edge = rad-abs(p.y);
    float cover = smoothstep(1.2,3.5,edge)*smoothstep(Radius-3,Radius+6,x);
    // 两层现成的丝带贴图以不同速度穿过束身，只让缎面褶皱反光。
    float s = x - t*StreamSpeed*.76;
    float a = field(float2(s*.00037, y*.092 + t*.041));
    float w = y + .58*a;
    float2 flow = float2(s*.00235, .52 + .40*w);
    float f = tex2D(Ribbon, flow).r;
    float g = tex2D(Silk, float2(flow.x*1.19-t*.51, .5 - w*.49)).r;
    float cut = field(float2(s*.00062 - t*.056, w*.25));
    float3 hue = prism(4.5 + 2.35*sin(.012*s + w*2.2 - t*1.2) + 4.3*a + 2*g);
    float3 glint = prism(4.0 + .012*s + w*3.8 + 5*cut);
    float reflected = sq(saturate(abs(y))) * (.12 + .51*g);
    float3 col = Night + hue*(.014 + reflected + .93*f*f);
    col += glint * g*g*(1.05 + 1.5*cut);
    col += .25*glint*band(g-.32,.10) * smoothstep(-.07,.18,cut);
    col *= FilmGain * (1-.8*smoothstep(.09,.35,cut-f));
    // 最亮的一拍留出日面剪影，随后一道彩光掠过，露出深色的流纹。
    float wave = sq(band(x-Shock.y,205)) * (1-Shock.x);
    col += (hue*.5 + Pearl*.76) * (Frame.z*.86 + wave*.64) * (.46 + .54*sq(y));
    col += Pearl * Frame.z * 1.6 * sq(band(x-Radius,86));
    return float4(col*cover,cover);
}

technique BlackSun
{
    pass Orbit { PixelShader = compile ps_3_0 OrbitPS(); }
    pass Corona { PixelShader = compile ps_3_0 CoronaPS(); }
    pass Wings { PixelShader = compile ps_3_0 WingsPS(); }
    pass Sheath { PixelShader = compile ps_3_0 SheathPS(); }
    pass Flashes { PixelShader = compile ps_3_0 FlarePS(); }
    pass Impact { PixelShader = compile ps_3_0 ImpactPS(); }
    pass NearArc { PixelShader = compile ps_3_0 NearArcPS(); }
    pass Eclipse { PixelShader = compile ps_3_0 EclipsePS(); }
    pass Obsidian { PixelShader = compile ps_3_0 ObsidianPS(); }
}
