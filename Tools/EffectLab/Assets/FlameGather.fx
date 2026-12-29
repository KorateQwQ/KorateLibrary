// JetFlow.png: three independent, seamless 32-cell fields. LinearWrap at s0 for both draw paths.
sampler2D Noise : register(s0);
float4 Clock;       // C#: seconds, envelope, charge, ignition flash
float4 Funnel;      // C#: flight time, azimuthal delay, winding, ribbon width
float4 View;        // C#: cos/sin of yaw, perspective strength, angular travel
float4 Anchor;      // C#: screen origin and projected unit axis in pixels
float2 PixelToClip; // C#: viewport conversion, including Y inversion
float Lifetime;     // C#: packet duration in units of flight time
float Side;         // C#: ribbon depth sign or capsule layer (1 = dark, 2 = light, 3 = smoke)
float3 Capsule;     // C#: oriented reference radius and current ball scale
float4 Shape;       // C#: length, base and end radii, flow speed for the active shell
float3 Iris = float3(.32,.092,.94);
float3 Sky = float3(.055,.76,1.06);
float3 Lilac = float3(.84,.54,1.12);
float3 Deep = float3(.075,.03,.66);
float3 Field(float2 p) { return tex2D(Noise,p/32).rgb*2-1; }
float Fall(float x) { return exp2(-x*x); }

struct Surface
{
    float4 pos : POSITION0;
    float4 sheet : TEXCOORD0;
    float3 facing : TEXCOORD1;
};

// A family of swept strips in different orbital planes around a common point.
Surface Wind(float3 parameter : POSITION0, float2 uv : TEXCOORD0)
{
    float x = uv.x, v = uv.y*2-1, seed = parameter.y;
    float azimuth = parameter.x + .49*(seed-.5);
    float start = seed*Funnel.y;
    float age = Funnel.x-start;
    float angle = azimuth + View.w - .63 - Funnel.z*x*(.23+.72*x)*(.51+.84*seed);
    float tilt = .98*sin(2*azimuth+1.7*x+.47*age);
    float roll = azimuth*2.1 + x*3.7 + age*.69;
    float radius = (.028+x*(.57+.22*cos(azimuth*3.2))) * (1-.14*smoothstep(1.3,2.7,age));
    float breadth = Funnel.w*x*(.42+.78*x)*(v+.057*sin(14*x+4*age+seed*16));
    float across = breadth*(cos(roll)+.24*v);
    float2 radial = float2(cos(angle),sin(angle));
    float2 plane = radial*(radius*cos(tilt)) + float2(-radial.y,radial.x)*across;
    float z = radius*sin(tilt)+breadth*sin(roll);
    float lateral = plane.x*View.x - z*View.y;
    float distance = plane.x*View.y + z*View.x;
    float y = plane.y;
    float2 screen = Anchor.xy + (lateral*Anchor.zw+y*float2(-Anchor.w,Anchor.z))/(1-View.z*distance);
    Surface o;
    o.pos = float4(screen*PixelToClip+float2(-1,1),.5,1);
    o.sheet = float4(x,v,age,seed);
    o.facing = float3(distance,.55*(cos(roll)*View.x+sin(angle)*sin(roll)*View.y), z);
    return o;
}

float4 SilkPS(float4 sheet : TEXCOORD0, float3 facing : TEXCOORD1) : COLOR0
{
    float x=sheet.x, v=sheet.y, age=sheet.z, seed=sheet.w;
    // The front travels from the open end to the throat, not from the emitter outwards.
    float arrival = age + x - 1;
    float flow = x + .82*age;
    float3 warp = Field(float2(flow*5+seed*21, v*1.3+seed*9));
    float3 grain = Field(float2(flow*13+.25*warp.x,v*3+seed*13));
    float h = v + .17*warp.x + .032*grain.z;
    float wave = smoothstep(-.09,.23,arrival+.11*warp.y) * (1-smoothstep(.63,Lifetime,arrival));
    float fade = smoothstep(0,.083,x)*(1-smoothstep(.69,1,x));
    float visibility = smoothstep(-.003,.003,Side*facing.x);
    float rim = Fall(facing.y*2.25);
    // At a projected fold several texels can hit the same pixel. Keep a soft fringe there.
    float footprint = fwidth(v);
    float density = (.23+.69*rim) * (.82+.20*seed+.39*facing.z)/(1+5*footprint);
    float haze = Fall(h*1.55) * (.79+.4*warp.b+.17*grain.y);
    float satin = Fall((h+.2*warp.y)*3.4);
    float edge = Fall((v-.37-.082*warp.x-.014*grain.z)*37) + .71*Fall((h+.51)*48);
    float caustic = Fall((arrival-.27+.22*warp.x)*2.85);
    float3 pigment = lerp(Iris,Sky,caustic);
    float3 color = pigment*(.54*haze+.32*satin) + Lilac*(.55*edge*(.38+.62*rim)+.26*satin);
    color += Sky * Fall((h+.48)*5)*saturate(.31+warp.y+.29*grain.g)*.85;
    color += Sky * Fall((h-.2*warp.z)*2.4)*smoothstep(.34,.92,warp.x+.17*grain.b)*.49;
    color += float3(.44,.04,.44)*Fall((h-.39)*2.7)*saturate(warp.z+.43);
    float flutter = Field(float2(flow*310,v*58+seed*19)).x;
    color += Lilac*smoothstep(.74,.95,flutter)*smoothstep(.37,.85,grain.g)*.83*saturate(1-9*footprint);
    return float4(color*(density*wave*fade*visibility*(1-smoothstep(.72,1,abs(v)))),0);
}

float4 MeteorPS(float2 uv : TEXCOORD0, float4 data : COLOR0) : COLOR0
{
    float x=uv.x, y=abs(uv.y-.5)*2;
    float taper = 4*x*(1-x);
    float3 tint = lerp(float3(1.24,.035,.14),float3(1,.64,.87),smoothstep(.12,.42,x));
    tint = lerp(tint,float3(.045,.32,1.29),smoothstep(.48,.84,x));
    float3 ray = tint*Fall(y*8/(.32+.68*taper))*1.72 + lerp(Iris,Deep,x)*(.46*Fall(y*2.5)+.14*Fall(y*1.45));
    float r=length(float2(2*x-1,y));
    float3 spark = lerp(Iris,Sky,data.r)*(.41*Fall(2*r)+1.22*Fall(5*r));
    float3 c = lerp(ray*taper,spark,data.g);
    return float4(c*data.a*(.41+.63*data.b),0);
}

float4 HeartPS(float2 uv : TEXCOORD0) : COLOR0
{
    float2 p=(uv-.5)*7;
    float r=length(p);
    float ball=1-smoothstep(.79,.95,r);
    float3 col=Deep*.53*Fall(r*.65)+float3(.018,.22,.77)*ball;
    col+=Sky*.75*Fall(r*1.55)+float3(.44,.54,.65)*Fall(r*2.8);
    return float4(col*Clock.y*(1-smoothstep(2.6,3.5,r)),ball*Clock.y);
}

// Open at negative X. The meridian runs along the cylinder then over its hemispherical end.
// Keep arc length for the UV: a patch crosses the join at the same speed on both sides.
Surface CapVS(float2 uv : TEXCOORD0)
{
    float s = lerp(-Shape.x,1.5707963,uv.x);
    float a = uv.y*6.2831853;
    float bend = max(s,0);
    float trail = saturate(-s/Shape.x);
    float radius = lerp(Shape.y*Capsule.z,Shape.z,smoothstep(0,1,trail));
    float3 n = float3(sin(bend),cos(bend)*cos(a),cos(bend)*sin(a));
    float3 p = n*radius+float3(min(s,0),0,0);
    p.y += trail*(.21*sin(2.7*s+Clock.x*Shape.w*2.7+a+.83*Side)-.48*trail);
    float2 projected = float2(p.x*View.x-p.z*View.y,p.y);
    float2 screen = Anchor.xy+Capsule.xy*projected.x+float2(-Capsule.y,Capsule.x)*projected.y;
    Surface o;
    o.pos=float4(screen*PixelToClip+float2(-1,1),.5,1);
    o.sheet=float4(s,n.yz,bend);
    o.facing=float3(n.x*View.y+n.z*View.x,uv.x,uv.y);
    return o;
}

float4 CapPS(float4 sheet : TEXCOORD0, float3 facing : TEXCOORD1) : COLOR0
{
    float s=sheet.x;
    float shadow=1-step(1.5,Side), smoke=step(2.5,Side);
    float distance=max(0,-s), trail=distance/Shape.x;
    float along = s+Clock.x*Shape.w;
    float across=sheet.y+.23*sheet.z;
    float2 q=float2(along*(.86-.19*smoke),across*3.85)+Side*float2(4.3,2.7);
    float3 bend=Field(q*float2(.86,.64)+float2(.17*Clock.x,.46*sheet.z));
    float3 eddy=Field(q*float2(1.6,1.3)+bend.xy*.27);
    float3 fine=Field(q*float2(3.2,2.2)+eddy.xy*.33);
    float cloud=.59*bend.r+.27*eddy.g+.14*fine.z;
    float edge=smoothstep(.01,.49+smoke*.41,facing.x);
    edge*=smoothstep(.02,.62,facing.x+.22*cloud+.12*eddy.z+sheet.w*.35);
    // The returning plume must first travel out of the core. Its far end fragments before the mesh ends.
    float arrival=smoothstep(-.16,.36,along-.27*smoke+.21*cloud);
    float mouth=(1-smoothstep(.68,1,trail))*(1-smoothstep(.42,1,trail-.23*cloud));
    float gate=edge*mouth*arrival*Clock.y;
    float veil=smoothstep(-.22,.39,cloud+.24*eddy.x);
    float band=sin(8.3*across+1.72*bend.r+.77*eddy.g+.63*along);
    float outside=smoothstep(.38,1.53,distance);
    float strand=band*.28+cloud+.27*eddy.x+.1*bend.z;
    float light=smoothstep(-.38,.27,strand);
    light=lerp(light,smoothstep(.095,.38,strand-.19*trail+.13*fine.y),outside);
    float3 blue=float3(.024,.076,.44)+float3(.01,.16,.25)*veil;
    float3 cyan=lerp(float3(.025,.44,1),float3(.29,1.1,1.12),light);
    float4 dark=float4(lerp(blue,float3(.045,.024,.21),outside),.88)*(.22+.74*veil)*(1-.75*Clock.w);
    dark*=lerp(1,smoothstep(.03,.42,cloud+.34*eddy.b),outside);
    float4 hot=float4(cyan,.23+.24*outside)*light*(.74+.32*veil+.31*Clock.w);
    float mist=smoothstep(-.09,.48,cloud+.27*eddy.x+.22*fine.x+.13*sheet.z-.17*trail);
    float opacity=mist*(.18+.43*smoothstep(-.17,.52,eddy.g))*(1-.46*light);
    float4 vapor=float4(.038,.024,.112,.87)*opacity*smoothstep(.14,1.53,distance);
    vapor.rgb+=float3(.028,.018,.18)*mist*(1-.84*trail);
    return lerp(lerp(hot,dark,shadow),vapor,smoke)*gate;
}

float4 PetalPS(float2 uv : TEXCOORD0, float4 data : COLOR0) : COLOR0
{
    float x=uv.x, age=data.g;
    float2 q=float2(x-age*1.32,uv.y-.5);
    float3 n=Field(q*float2(5,3)+data.r*19);
    float3 f=Field(q*float2(10,6)+.42*n.xy+data.r*23);
    float y=q.y+.14*n.x+.042*f.y+.19*x*(1-x)*(2*data.r-1);
    float w=x*(1-x)*(.91+.46*n.z+.36*f.x);
    float fire = 1-smoothstep(-.061,.084,abs(y)+.31*age-w);
    float3 col=lerp(Deep,Sky,smoothstep(.13,.7,fire))*(.88*fire+.4*Fall(y*4));
    col+=Sky*Fall((abs(y)-w)*25)*saturate(n.y+f.z)*.78;
    col+=float3(.72,1,1)*fire*Fall(y*13)*saturate(.62+n.x);
    return float4(col*data.a*smoothstep(0,.3,x)*(1-smoothstep(.68,1,x)),0);
}

float4 FlashPS(float2 uv : TEXCOORD0) : COLOR0
{
    float x=(uv.x-.5)*2, y=(uv.y-.5)*2;
    float3 pink=float3(1,.045,.44)*Fall(x*2.5)*(.53*Fall(y*2.1)+.73*Fall(y*12));
    return float4((pink+Sky*Fall(x*6)*Fall(y*4))*Clock.w,0);
}

// This effect also binds a mesh VS. Explicitly select the screen-space path for SpriteBatch.
struct Billboard
{
    float4 pos : POSITION0;
    float2 uv : TEXCOORD0;
    float4 data : COLOR0;
};
Billboard Sprite(float3 pos : POSITION0, float4 data : COLOR0, float2 uv : TEXCOORD0)
{
    Billboard o;
    o.pos=float4(pos.xy*PixelToClip+float2(-1,1),.5,1);
    o.uv=uv;
    o.data=data;
    return o;
}
technique Silk { pass Body { VertexShader = compile vs_3_0 Wind(); PixelShader = compile ps_3_0 SilkPS(); } }
technique Shell { pass Body { VertexShader = compile vs_3_0 CapVS(); PixelShader = compile ps_3_0 CapPS(); } }
technique Meteor { pass Body { VertexShader = compile vs_3_0 Sprite(); PixelShader = compile ps_3_0 MeteorPS(); } }
technique Heart { pass Body { VertexShader = compile vs_3_0 Sprite(); PixelShader = compile ps_3_0 HeartPS(); } }
technique Petal { pass Body { VertexShader = compile vs_3_0 Sprite(); PixelShader = compile ps_3_0 PetalPS(); } }
technique Flash { pass Body { VertexShader = compile vs_3_0 Sprite(); PixelShader = compile ps_3_0 FlashPS(); } }
