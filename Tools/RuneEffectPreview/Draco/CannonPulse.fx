// CannonBeam 每次绑定 JetFlow 的周期 RGB 场与 T_VFX_Trail_1 的丝带红通道，均为 LinearWrap。
sampler2D Field : register(s0);
sampler2D Silk : register(s1);
float3 Shot;  // C# 每次传入开炮后的帧数、这一炮的固定相位和截面半径上限
float3 Pearl = float3(.95,1.08,1.17);
float3 Rose = float3(1,.59,.94);
float3 Sky = float3(.11,.91,1.15);
float3 Azure = float3(.10,.17,.95);
float3 Indigo = float3(.055,.012,.46);
float3 Violet = float3(.40,.036,1.02);
float Slip = 22.2;
float Pitch = 735;

float band(float x,float width)
{
    return saturate(1-abs(x)/width);
}

float4 PulsePS(float2 p : TEXCOORD0, float4 data : COLOR0) : COLOR0
{
    // 光路、膨胀及收束由网格决定。整段色带与外晕都使用该截面的覆盖率。
    float r = max(.25,data.r*Shot.z);
    float phase = 2*data.g-1;
    float x = p.x, v = p.y/r, d = abs(v);
    float body = smoothstep(3,32,r);
    float surge = data.b;
    float flow = (x-Slip*Shot.x)/Pitch + Shot.y;
    float3 roll = tex2D(Field,float2(flow*.14, .17 + .031*v + Shot.y)).rgb * 2-1;

    // 贴着曲面前冲的薄层。两侧取不同的纹路，亮面向内卷，外缘留出深蓝的背面。
    float bias = .042*roll.g + .024*roll.r;
    float y = v + body*bias;
    float side = abs(y);
    float2 sheet = float2(flow-.21*side*side,.5+.36*y+.04*roll.b);
    float satin = tex2D(Silk,sheet).r;
    float arc = tex2D(Silk,float2(sheet.x*.79+.38+Shot.x*.0078,1.03-sheet.y+.1*roll.r)).r;
    float lens = phase - .32*side*side;
    float wave = band(lens,.22);
    float bevel = (satin-.21)*body;
    float edge = 1 + body*(.048*roll.r+.094*arc+.056*wave) - side;
    float aa = max(.55/r,.004);
    float shell = smoothstep(-aa,aa,edge);

    // 白热点留在颌前，远端保留粉紫透光。越过峰值后，内芯先收，露出更深的蓝壳。
    float core = .405 + .197*surge + .136*saturate(-phase) + .088*bevel;
    float inner = core - d;
    float2 focus = float2((x-62)/331,d*1.73);
    float hot = 1-smoothstep(.19,1.1,dot(focus,focus)+.06*roll.b);
    float3 heart = lerp(Rose,Pearl,hot);
    heart += float3(.025,.28,.14)*saturate(.62*satin+.4*arc+band(d,.22)*.36);
    float3 rim = lerp(Indigo,Violet,saturate(.16+.44*roll.b+.49*y));
    float3 film = lerp(rim,Azure,smoothstep(.01,.23,edge));
    float shine = .12+inner+.23*bevel+.112*arc;
    float pool = smoothstep(-.03,.041,shine) * smoothstep(0,.12,edge);
    film = lerp(film,Sky,saturate(pool*.91+.32*arc));
    film = lerp(film,Violet,smoothstep(-.049,.0,inner));
    film += (Sky*.56+Pearl*.41)*satin*body;
    float3 rgb = lerp(film,heart,smoothstep(-aa,aa,inner));
    float caustic = band(lens,.033) * smoothstep(.25,.89,side);
    rgb += (Sky*.54+Pearl*.49)*(caustic+wave*wave*.12)*body;
    rgb += Violet*band(edge,.021)*body*(.31+.71*arc);

    // 侧面两片弧形的折射光跟随膨胀峰，掠过外轮廓后切回蓝壳。
    float turn = phase + .08*y + .061*roll.g;
    float vane = 1.155+.29*turn-1.03*turn*turn-side;
    float flare = (1-smoothstep(.18,.71,abs(turn)))*body;
    float width = .056*flare;
    float fin = (1-smoothstep(width-aa,width+aa,abs(vane))) * flare;
    float3 glint = lerp(Azure,Pearl,smoothstep(-width,.037,vane+.013));

    float3 glow = lerp(Violet,Azure,saturate(.56-y*.46));
    float halo = exp2(-max(0,-edge)*10) * (1-smoothstep(1.35,1.6,d));
    float3 spill = glow*(halo*(.35+.18*surge)+.56*flare*band(vane,.14));
    float4 beam = float4(lerp(spill,rgb,shell),shell);
    return lerp(beam,float4(glint,1),fin)*data.a;
}

technique Pulse
{
    pass Body { PixelShader = compile ps_3_0 PulsePS(); }
}
