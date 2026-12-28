// s0 为半分辨率的线性热场，s1 为 KL PerlinX。两个通道均由 Starfire.Draw 在本次绘制前绑定。
sampler2D Heat : register(s0);
sampler2D Cloud : register(s1);
float4 Domain; // 全分辨率视口大小、世界相机原点，来自 C#
float4 Flow;   // 发射时钟、喷吐方向、扰动、亮度，来自 C#
float4 Throat; // 喷吐起点与局部轴，C# 每帧传入。停火之后轴为零。
float noise(float2 p) { return tex2D(Cloud,p).r-.41; }
float band(float v,float center,float w) { return saturate(1-abs(v-center)/w); }
float4 FirePS(float2 uv:TEXCOORD0) : COLOR0
{
    float2 base=tex2D(Heat,uv).rg;
    float age=saturate(base.g/(base.r+.0001));
    float2 p=uv*Domain.xy+Domain.zw;
    float t=Flow.x;
    // 两种速度的涡流随世界位置向前卷，在外焰咬出向后翻折的缺口。
    float2 a=float2(p.x*Flow.y-t*15.5,p.y+t*2.1);
    float2 b=float2(p.x*Flow.y-t*10.7,p.y-t*.83);
    float m=noise(a*float2(.00105,.0025));
    float n=noise(b*float2(.0015,.0036)+.29);
    float2 warp=float2(n,m)*float2(117*Flow.y,82);
    float2 f=a*float2(.0016,.0042)+float2(.105*m,.12*n);
    float f1=noise(f);
    float f2=noise(f*2.17+f1*.06+float2(t*.006,0));
    float fine=noise(b*float2(.006,.013)+float2(m+f1,n)*.27);
    float2 d=(warp+float2(20*f2*Flow.y,22*f1+4*f2))*(.07+.88*age)*Flow.z;
    float2 field=tex2D(Heat,uv+d/Domain.xy).rg;
    float cool=saturate(field.g/(field.r+.0001));
    // 还在供热的焰芯只留大尺度起伏，细节集中在冷却的外焰。
    float detail=smoothstep(.10,.62,cool)*(1-smoothstep(.45,1.25,field.r));
    float flame=field.r*(1.05+.76*f1+.46*n+(.26*f2+.13*fine)*detail);
    float h=max(0,flame)/(1+.55*cool);
    float cover=smoothstep(.045,.30,h);
    float3 col=lerp(float3(.085,.028,.27),float3(.30,.092,.86),smoothstep(.065,.35,h));
    col=lerp(col,float3(.06,.39,1.14),smoothstep(.34,.72,h));
    col=lerp(col,float3(.15,.85,1.23),smoothstep(.67,1.23,h));
    col=lerp(col,float3(1.20,.38,.105),smoothstep(1.05,1.46,h));
    col=lerp(col,float3(1.29,.94,.32),smoothstep(1.44,2.18,h));
    col=lerp(col,float3(1.42,1.33,1.17),smoothstep(2.14,3.27,h));
    float frost=band(h,.39,.09)*saturate(.48+2*m+f2);
    float edge=band(h,.17,.06)*saturate(.25+2*n+f1);
    col+=float3(.25,.68,.92)*frost*.53+float3(.49,.21,.87)*edge*.52;
    // 金线跟随大涡流，避免细噪声把线切成亮点。只在有火的区域显色。
    float gold=tex2D(Heat,uv+warp*(.055*age)/Domain.xy).b;
    float filament=smoothstep(.07,.78,gold)*smoothstep(.12,.42,h);
    col=lerp(col,float3(1.55,.91,.23),filament*.83)+float3(.63,.31,.045)*gold;
    float halo=saturate(base.r*.74)*.13;
    // 颌内只透出炽热的内焰，越过上下颌后才允许外焰卷开。
    float2 local=p-Throat.xy;
    float x=dot(local,Throat.zw);
    float y=abs(dot(local,float2(-Throat.w,Throat.z)));
    float gate=1;
    if (abs(Throat.z)>.1 && x<36) {
        float width=1.5+.31*max(0,x+11);
        float plume=smoothstep(-14,-6,x)*(1-smoothstep(width-1,width+1,y));
        float throat=1-smoothstep(4,36,x);
        gate=lerp(1,plume,throat);
        col=lerp(col,float3(1.29,.83,.30),throat*.79);
    }
    return float4((col*cover+float3(.20,.28,1)*halo)*Flow.w,cover*.91)*gate;
}
technique Starfire { pass Colorize { PixelShader=compile ps_3_0 FirePS(); } }
