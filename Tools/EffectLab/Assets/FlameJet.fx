// The host sets these values on every draw. SpriteBatch binds the periodic RGB field at s0, LinearWrap.
sampler2D Noise : register(s0);
float3 Flow;       // seconds, fixed shot phase, slope of the cone
float2 Fronts;     // lance reach, flame front
float2 Shutdown;   // radial scale and stationary erosion clock
float OpeningWidth; // C# supplies the contracting half-width in beam lengths
float NozzleGlow = 1.0; // Both passes: lab emitter glow. C# disables it for the dragon's mouth.
float3 Ice = float3(.14,.94,1.10);
float3 Iris = float3(.20,.026,.82);
float3 Ink = float3(.027,.012,.225);
float CoreSpeed = 1.64;
float MantleSpeed = .94;

// Linear coverage for painted edges; reserve cubic easing for the motion curves.
#define Ramp(a,b,x) saturate(((x)-(a))*(1.0/((b)-(a))))

// Coordinates in lattice cells. Each channel is independent; all three tile at 32.
float3 Field(float x, float y)
{
    return tex2D(Noise, float2(x,y) / 32 + Flow.y).rgb * 2 - 1;
}

float Fracture(float x)
{
    float life = .48 * Field(9*x, 1.5).r + .32 * Field(28*x, 2.5).g + .20 * Field(91*x, 3.5).b;
    return smoothstep(0,.21, .22 + .78 * saturate(.47 + .81*life) - Shutdown.y);
}

float4 JetPS(float2 uv : TEXCOORD0) : COLOR0
{
    float2 p = (uv - float2(.0625,.5)) * float2(1.125,.62);
    float x = max(0,p.x), t = Flow.x;
    float cover = Fracture(x);
    float scale = .019 + .981 * Shutdown.x;
    float plume = smoothstep(-.10,.19,Fronts.y - x);
    float grow = saturate(p.x * 80 + .32 - abs(p.y)*32);
    float width = .008 + Flow.z * x;
    float radius = max(.00065, width * scale * lerp(.5,1,sqrt(cover)));
    float v = p.y / radius;

    // A broad asymmetric bend, then faster, sheared folds. No resampling the shape per frame.
    float slow = (x-MantleSpeed*t);
    float fast = (x-CoreSpeed*t);
    float3 bend = Field(slow*4.1, 7.3 + .67*t);
    float3 roll = Field(fast*6.9, 12.6 - .92*t);
    v -= (.22*bend.r + .115*roll.g) * Ramp(0,.19,x);
    float3 hull = Field(slow*4.7 - .42*abs(v), 2.35*v + .42*bend.g + .51*t);
    float warp = v + .14*hull.r + .084*roll.r;
    float3 current = Field(fast*5.3 - .85*abs(warp), warp*3.6 - .48*t);
    float3 cuts = Field((x-1.23*t)*8.1 - abs(v)*1.25, 6.8*warp + .48*current.g + .73*t);
    float3 detail = Field(fast*13.4 - abs(v)*2.7, 11.4*warp + .7*cuts.b - .7*t);
    float d = abs(v);
    float turbulence = Ramp(.0,.18,x);
    float edge = 1.02 - d + turbulence * (.45*hull.g + .22*current.b + .09*cuts.r + .042*detail.b);
    // Upper trailing mantle and islands of flame separate at the free end. No contact sprite.
    edge += .18 * saturate(-v) * turbulence;
    float tip = .875 - x - .092*d + .115*hull.b + .068*current.r + .055*cuts.g;
    edge = min(edge,tip*7);
    float outer = Ramp(-.05,.05,edge);
    float soft = Ramp(-.33,.22,edge);
    float heat = .64 - abs(warp + .105*current.b) + turbulence *
        (.28*current.r + .19*cuts.b + .08*detail.g - .25*hull.g);
    float split = Ramp(.24,.58, .64*cuts.g + .47*current.g + .12*detail.b);
    heat -= split * .42 * turbulence;
    float shadow = Ramp(.33,.56, hull.r + .22*cuts.b) * Ramp(.20,.82,d);
    float3 cool = lerp(Iris, Ink, saturate(.17 + .55*x + .23*hull.b + shadow));
    float3 color = lerp(cool,float3(.27,.39,1),Ramp(-.12,.33,heat));
    color = lerp(color,Ice,Ramp(.29,.42,heat));
    // Pale pink underlight close to the source and intermittent tongues along the fringe.
    float root = 1 - smoothstep(.025,.46,x+.10*roll.b);
    float pearl = Ramp(-.15,.22,heat) * root;
    color = lerp(color,float3(.94,.62,1),pearl*.76);
    float lick = Ramp(.52,.66, .54*hull.b + .61*cuts.r + .14*detail.r) * Ramp(.46,.76,d);
    color = lerp(color,Ice,lick*.95);
    color = lerp(color,Ink,shadow*.76);
    float white = Ramp(.35,.65,heat+.09*current.b) * saturate(root*1.6);
    color += white * float3(.83,.73,.51);
    float fade = 1-smoothstep(.92,1.015,x);
    float mask = (.75*outer+.25*soft) * fade;
    float4 flame = float4(color*mask, mask);
    flame.rgb += float3(.056,.048,.28) * soft * fade * saturate(1-d*.55);
    flame *= grow;
    float glow = saturate(1 - length(p * float2(23,28)));
    flame.rgb += Ice * glow*glow * scale * NozzleGlow;
    return flame * (cover * plume);
}

float4 OpeningPS(float2 uv : TEXCOORD0) : COLOR0
{
    float2 p = (uv - float2(.0625,.5)) * float2(1.125,.62);
    float x = max(0,p.x), reach = Fronts.x;
    float u = saturate(x / max(.0001,reach));
    // No screen-space shockwave here. Every cross section is centered on the same axis.
    float y = abs(p.y);
    float thread = 1-smoothstep(.003,.052,OpeningWidth);
    // Short rounded droplet -> long spindle -> a full length, lightly tapered thread.
    float bulb = sqrt(saturate(4*u*(1-u))) * (1.28-.68*u);
    float filament = (1.24-.72*u) * saturate((1-u)*12) * sqrt(saturate(u*60));
    float radius = OpeningWidth * lerp(bulb,filament,thread);
    float edge = radius-y;
    float ends = min(p.x,reach-p.x);
    float mask = saturate(.5 + edge / max(.00001,fwidth(edge))) * saturate(.5 + ends/fwidth(p.x));
    // Round, source-biased white hot spot. The far half stays solid pale pink even on the last frames.
    float2 inner = float2((u-.165)*2.47, y/max(.0001,OpeningWidth));
    float hot = 1-smoothstep(.34,1.23,dot(inner,inner));
    hot = lerp(hot,1-smoothstep(.31,.56,u),thread);
    float3 pink = lerp(float3(1,.765,.982),float3(1,.625,.932),u);
    float3 core = lerp(pink,float3(.955,1.08,1.16),hot);

    // Violet spill is additive OUTSIDE the silhouette; only subpixel edge coverage blends with the flame.
    float size = .004 + .34*OpeningWidth;
    float outside = length(max(0,-float2(edge,ends)));
    float halo = exp2(-outside * 2.8 / size) * saturate(OpeningWidth*180);
    halo *= smoothstep(0,.06,u) * (1-smoothstep(.91,1,u));
    float3 violet = lerp(float3(.02,.34,.95),float3(.31,.032,.85),saturate(u*2.1));
    float3 spill = violet * halo * (.65+.35*u);
    float nozzle = saturate(1 - length(p*float2(16,13)));
    spill += Ice * nozzle*nozzle * saturate(OpeningWidth*65) * NozzleGlow;
    return float4(lerp(spill,core,mask),mask);
}

float4 LipPS(float2 uv : TEXCOORD0, float4 data : COLOR0) : COLOR0
{
    float u = uv.x;
    float3 fold = Field(3*u + data.r*17, data.r*9 + Flow.x*1.7);
    float arch = 4*u*(1-u);
    float ridge = (.13 + .12*fold.r) * arch - .32*u + .1;
    float width = arch * (.37 - .27*u + .13*fold.b);
    float shape = width - abs(uv.y - .5 - ridge);
    float opacity = Ramp(-.085,.04,shape) * Ramp(0,.32,u) * Ramp(1,.89,u) * data.a;
    float3 lip = lerp(Iris,Ice,Ramp(-.055,.11,shape + .12*fold.g));
    return float4(lerp(lip,Ink,data.g),1) * opacity;
}

technique FlameJet
{
    pass Body { PixelShader = compile ps_3_0 JetPS(); }
}

technique OpeningFlash
{
    pass Body { PixelShader = compile ps_3_0 OpeningPS(); }
}

technique Lips
{
    pass Body { PixelShader = compile ps_3_0 LipPS(); }
}
