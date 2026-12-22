'use strict';

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const timeline = document.getElementById('timeline');
const timeReadout = document.getElementById('timeReadout');
const scaleInput = document.getElementById('scale');
const scaleReadout = document.getElementById('scaleReadout');
const playButton = document.getElementById('playPause');
const DURATION = Number(timeline.max);
const W = canvas.width;
const H = canvas.height;
const FLOOR = 485;
const themes = {
  '腐化': { file:'../../RoguelikeSystem/RunePlaques/Assets/腐化铭牌.png', aura:'#d89bff', bright:'#f1caff', mid:'#ad70e2', dark:'#7443a8', particle:'shard' },
  '神圣': { file:'../../RoguelikeSystem/RunePlaques/Assets/神圣铭牌.png', aura:'#91e7f1', bright:'#fff4b9', mid:'#e5c875', dark:'#9a83d1', particle:'star' },
  '猩红': { file:'../../RoguelikeSystem/RunePlaques/Assets/猩红铭牌.png', aura:'#ff7374', bright:'#ffd3a5', mid:'#ec6169', dark:'#9a334d', particle:'ember' },
  '丛林': { file:'../../RoguelikeSystem/RunePlaques/Assets/丛林铭牌.png', aura:'#87ff76', bright:'#ffabbf', mid:'#ffd574', dark:'#35b06c', particle:'leaf' },
  '暴风雪': { file:'../../RoguelikeSystem/RunePlaques/Assets/暴风雪铭牌.png', aura:'#8eb5ff', bright:'#e0fbff', mid:'#82e3ff', dark:'#657bca', particle:'snowflake' },
  '沙尘暴': { file:'../../RoguelikeSystem/RunePlaques/Assets/沙尘暴铭牌.png', aura:'#ffb644', bright:'#ffeb93', mid:'#eca851', dark:'#d07433', particle:'shard' },
  '地狱': { file:'../../RoguelikeSystem/RunePlaques/Assets/地狱铭牌.png', aura:'#ff541b', bright:'#fff083', mid:'#ff9c1d', dark:'#c92829', particle:'ember' },
  '海洋': { file:'../../RoguelikeSystem/RunePlaques/Assets/海洋铭牌.png', aura:'#44d5ce', bright:'#c8fff7', mid:'#17c9d5', dark:'#137abb', particle:'bubble' },
  '地牢': { file:'../../RoguelikeSystem/RunePlaques/Assets/地牢铭牌.png', aura:'#24c99f', bright:'#fff0d3', mid:'#9a93af', dark:'#466770', particle:'star' },
  '高空': { file:'../../RoguelikeSystem/RunePlaques/Assets/高空铭牌.png', aura:'#59beff', bright:'#efffff', mid:'#90f5ff', dark:'#237bb5', particle:'feather' },
  '无相': { file:'../../RoguelikeSystem/RunePlaques/Assets/无相铭牌.png', aura:'#8597a9', bright:'#cddbe6', mid:'#a2b7cb', dark:'#697d92', particle:'star', silver:true },
  '棱彩': { file:'../../RoguelikeSystem/RunePlaques/Assets/棱彩铭牌.png', aura:'#b9b6d6', particle:'star',
    stars:['#ff5d8b','#ff9b45','#ffe361','#5df497','#4be1ff','#6a91ff','#cd77ff'] },
};
const starOrbit={rx:1.42,ry:.39,rotation:-.18,tilt:0,speed:1.08,phase:-.35};
const silverOrbit={rx:1.09,ry:.34,rotation:-.12,tilt:0,speed:.81,phase:-.35,count:5};
const feather = new Path2D('M-6.5 4.5 L-4 2 -3 -1 0 -3.8 5 -4.5 6 -5.5 5.3 -1.8 1 0 4 -.2 1.5 2 -3 2.7 -5.5 5.5 Z');
const leaf = new Path2D('M-6.5 2.5 L-4.5 .8 -3.5 -1.8 -1.2 -3.2 2 -3.4 6.5 -2.6 4.2 .8 2 2.8 -1 3.3 -4 2 -6.2 3.4 Z');
const ringSpecs = [
  {rx:1.76,ry:.32,rotation:-.12,tilt:.7,count:9,speed:.89,phase:-.5,direction:1,color:'aura',trail:'dark',specks:32},
  {rx:1.3,ry:.27,rotation:.24,tilt:.61,count:7,speed:-1.17,phase:1.05,direction:-1,color:'bright',trail:'mid',specks:25},
];
const images = Object.fromEntries(Object.entries(themes).map(([name,theme])=>{
  const image = new Image();
  image.addEventListener('error',()=>{const error=document.getElementById('assetError');error.hidden=false;error.textContent=`缺少${name}贴图：请确认 RoguelikeSystem/RunePlaques/Assets 下的 PNG 文件存在。`});
  image.src=theme.file;
  return [name,image];
}));
let selected = null;
let elapsed = Number(timeline.value);
let playing = true;
let speed = 1;
let zoom = Number(scaleInput.value);
let ringsOn = true;
let forestOn = true;
let lastTime = performance.now();

function noise(n){const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x)}
function drawTree(ctx,x,base,scale,kind){
  ctx.save();ctx.translate(Math.round(x),Math.round(base));ctx.scale(scale,scale);
  ctx.fillStyle=kind?'#302f32':'#393234';ctx.fillRect(-8,-68,16,69);
  ctx.fillStyle=kind?'#3b4741':'#46443e';
  const layers=kind?5:4;
  for(let i=0;i<layers;i++){
    const y=-70-i*19,w=(34-i*3)*(kind?1.12:1);
    ctx.fillRect(Math.round(-w/2),y,Math.ceil(w),17);
    ctx.fillRect(Math.round(-w/2+5),y-7,Math.ceil(w-10),7);
  }
  ctx.fillStyle='#5c5545';ctx.fillRect(-3,-74,6,2);
  ctx.restore();
}
function drawForestBase(){
  const sky=ctx.createLinearGradient(0,0,0,H);
  sky.addColorStop(0,'#101723');sky.addColorStop(.5,'#1b2330');sky.addColorStop(1,'#282630');
  ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
  const moon=ctx.createRadialGradient(W*.78,82,7,W*.78,82,145);
  moon.addColorStop(0,'rgba(218,225,208,.15)');moon.addColorStop(1,'rgba(218,225,208,0)');
  ctx.fillStyle=moon;ctx.fillRect(W*.58,0,W*.42,238);
  ctx.fillStyle='#dee3d7';ctx.globalAlpha=.82;ctx.beginPath();ctx.arc(W*.78,82,20,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
  for(let i=0;i<82;i++){
    const x=Math.floor(noise(i+1)*W),y=Math.floor(22+noise(i+101)*306),size=noise(i+211)>.91?2:1;
    ctx.fillStyle=i%5===0?'rgba(221,214,185,.7)':'rgba(211,220,223,.49)';ctx.fillRect(x,y,size,size);
  }
  if(forestOn){
    drawTree(ctx,70,FLOOR-4,1.45,1);drawTree(ctx,225,FLOOR+1,1.15,0);drawTree(ctx,385,FLOOR,1.55,1);
    drawTree(ctx,650,FLOOR+1,1.23,0);drawTree(ctx,820,FLOOR,1.5,1);drawTree(ctx,984,FLOOR-1,1.27,0);
  }
  ctx.fillStyle='#252932';ctx.fillRect(0,FLOOR,W,H-FLOOR);
  ctx.fillStyle='#34383a';ctx.fillRect(0,FLOOR+9,W,H-FLOOR-9);
  for(let row=0;row<3;row++)for(let col=-1;col<17;col++){
    const x=col*69+(row%2?30:-12),y=FLOOR+17+row*26;
    ctx.fillStyle=(col+row)%3?'#2d3135':'#303438';ctx.fillRect(x,y,68,25);
    ctx.fillStyle='#3a3d3d';ctx.fillRect(x+13+Math.floor(noise(row*50+col+801)*21),y+9,3,2);
    ctx.fillStyle='#272c31';ctx.fillRect(x+47+Math.floor(noise(row*50+col+901)*10),y+18,2,2);
  }
  for(let i=0;i<51;i++){
    const x=Math.floor(i*20+noise(i+501)*16),width=4+Math.floor(noise(i+601)*15),height=2+Math.floor(noise(i+701)*6);
    ctx.fillStyle='#53684b';ctx.fillRect(x,FLOOR-height,width,height);
    if(i%3===0){ctx.fillStyle='#768362';ctx.fillRect(x+2,FLOOR-height-2,2,2)}
  }
}
function drawPlainBase(){
  ctx.fillStyle='#34343b';ctx.fillRect(0,0,W,H);ctx.fillStyle='#414148';ctx.fillRect(0,FLOOR,W,H-FLOOR);
  ctx.fillStyle='#54535a';ctx.fillRect(0,FLOOR-2,W,2);
  ctx.fillStyle='#4c4b51';for(let x=0;x<W;x+=64)ctx.fillRect(x,FLOOR+20,62,42);
}
function ringPoint(spec,t,cx,cy,size){
  const x=size*spec.rx*Math.cos(t),y=size*spec.ry*Math.sin(t),c=Math.cos(spec.rotation),s=Math.sin(spec.rotation);
  return{x:cx+x*c-y*s,y:cy+x*s+y*c,z:Math.sin(t+spec.tilt)};
}
function collectParticles(time,cx,cy,size,theme,alpha){
  if(!ringsOn)return[];
  const result=[];
  if(theme.silver){
    const spec=silverOrbit;
    for(let i=0;i<spec.count;i++){
      const t=spec.phase+time*spec.speed+i*Math.PI*2/spec.count;
      result.push({...ringPoint(spec,t-.14,cx,cy,size),size:size/32*1.6,color:theme.dark,alpha:alpha*.34});
      result.push({...ringPoint(spec,t,cx,cy,size),size:size/32*4,color:i%2?theme.mid:theme.bright,alpha:alpha*.82,glow:true,shape:theme.particle});
    }
    return result;
  }
  if(theme.stars){
    const at=t=>ringPoint(starOrbit,t,cx,cy,size);
    theme.stars.forEach((color,i)=>{
      const t=starOrbit.phase+time*starOrbit.speed+i*Math.PI*2/theme.stars.length;
      for(let j=10;j>0;j--){
        const weight=1-(j-.5)/10,angle=t-(j-.5)*.056;
        result.push({...at(angle),end:at(angle+.056),size:size/32*2.2*Math.sqrt(weight),
          color,alpha:alpha*.72*weight,shape:'trail'});
      }
      result.push({...at(t),size:size/32*6.2,color,alpha,glow:true,shape:theme.particle});
    });
    return result;
  }
  for(const spec of ringSpecs){
    const phase=spec.phase+time*spec.speed;
    function turn(t,shape){
      if(shape!=='leaf'&&shape!=='feather')return t;
      const tangent=Math.atan2(spec.ry*Math.cos(t)*spec.direction,-spec.rx*Math.sin(t)*spec.direction);
      return spec.rotation+tangent+.48*Math.sin(time*3.8+t);
    }
    for(let i=0;i<spec.specks;i++){
      const t=phase+i*Math.PI*2/spec.specks,p=ringPoint(spec,t,cx,cy,size);
      result.push({...p,size:1.6,color:theme.aura,alpha:alpha*(.11+.1*(.5+.5*Math.sin(i*3))),glow:false});
    }
    for(let i=0;i<spec.count;i++){
      const shape=theme.particle;
      const t=phase+i*Math.PI*2/spec.count,step=spec.direction*.14;
      const tail=ringPoint(spec,t-step,cx,cy,size),tail2=ringPoint(spec,t-step*2,cx,cy,size),head=ringPoint(spec,t,cx,cy,size);
      result.push({...tail2,size:2.4,color:theme[spec.trail],alpha:alpha*.34,glow:false,shape});
      result.push({...tail,size:3.5,color:theme[spec.color],alpha:alpha*.66,glow:true,shape,angle:turn(t-step,shape)});
      result.push({...head,size:i%3===0?6:4.4,color:i%4===0?theme.bright:theme[spec.color],alpha,glow:true,shape,angle:turn(t,shape)});
    }
  }
  return result;
}
function drawParticles(particles,front){
  const sorted=particles.filter(p=>(p.z>0)===front).sort((a,b)=>a.z-b.z);
  for(const p of sorted){
    const x=Math.round(p.x),y=Math.round(p.y),n=Math.ceil(p.size);
    ctx.save();ctx.globalAlpha=p.alpha;
    if(p.glow){ctx.shadowColor=p.color;ctx.shadowBlur=p.size*1.45}
    ctx.fillStyle=p.color;
    if(p.shape==='trail'){
      ctx.strokeStyle=p.color;ctx.lineWidth=p.size;ctx.lineCap='round';
      ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.end.x,p.end.y);ctx.stroke();
    }else if(p.shape==='star'&&p.size>2.4){
      const r=p.size*.58,inner=r*.3;
      ctx.beginPath();
      for(let i=0;i<8;i++){
        const angle=-Math.PI/2+i*Math.PI/4,reach=i%2===0?r:inner;
        const px=x+Math.cos(angle)*reach,py=y+Math.sin(angle)*reach;
        if(i===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);
      }
      ctx.closePath();ctx.fill();
    }else if(p.shape==='shard'&&p.size>2.4){
      const length=p.size*.72,width=p.size*.27,angle=p.angle||0;
      ctx.save();ctx.translate(x,y);ctx.rotate(angle+.55);ctx.beginPath();ctx.moveTo(0,-length);ctx.lineTo(width,-width);ctx.lineTo(width*.55,length*.45);ctx.lineTo(0,length);ctx.lineTo(-width,length*.2);ctx.closePath();ctx.fill();ctx.restore();
    }else if(p.shape==='ember'&&p.size>2.4){
      ctx.beginPath();ctx.ellipse(x,y,p.size*.4,p.size*.57,p.angle||0,0,Math.PI*2);ctx.fill();
    }else if(p.shape==='bubble'&&p.size>2.4){
      const r=p.size*.65;
      ctx.strokeStyle=p.color;ctx.lineWidth=r*.35;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.stroke();
      ctx.fillRect(x-r*.6,y-r*.6,r*.5,r*.5);
    }else if(p.shape==='snowflake'&&p.size>2.4){
      ctx.strokeStyle=p.color;ctx.lineWidth=p.size*.25;ctx.beginPath();
      for(let i=0;i<3;i++){
        const a=p.angle+i*Math.PI/3,dx=p.size*.8*Math.cos(a),dy=p.size*.8*Math.sin(a);
        ctx.moveTo(x-dx,y-dy);ctx.lineTo(x+dx,y+dy);
      }
      ctx.stroke();
    }else if((p.shape==='leaf'||p.shape==='feather')&&p.size>2.4){
      const scale=p.size*1.2/8;
      ctx.save();ctx.translate(x,y);ctx.rotate(p.angle);ctx.scale(scale,scale);ctx.fill(p.shape==='leaf'?leaf:feather);ctx.restore();
    }else{
      ctx.fillRect(Math.round(x-p.size/2),Math.round(y-p.size/2),n,n);
    }
    if(p.size>4&&p.shape!=='bubble'&&p.shape!=='trail'){ctx.shadowBlur=0;ctx.globalAlpha=p.alpha*.9;ctx.fillStyle='#fff9e8';ctx.fillRect(x,y,1,1)}
    ctx.restore();
  }
}
function plaqueY(time,size){
  const drift=38*(1-Math.pow(.95,Math.min(59,time*60)));
  return FLOOR-95-(drift+2*(1+Math.sin(time*2.2)))*size/32;
}
function drawPlaque(name,cx,y,size,theme){
  const image=images[name];if(!image.complete||!image.naturalWidth)return;
  const x=Math.round(cx-size*.5),top=Math.round(y-size*.5),pixelSize=Math.round(size);
  ctx.save();ctx.globalAlpha=.22;ctx.shadowColor=theme.aura;ctx.shadowBlur=16;ctx.drawImage(image,x,top,pixelSize,pixelSize);ctx.restore();
  ctx.drawImage(image,x,top,pixelSize,pixelSize);
}
function drawFrame(){
  const dpr=Math.min(2,window.devicePixelRatio||1),bw=Math.round(W*dpr),bh=Math.round(H*dpr);
  if(canvas.width!==bw||canvas.height!==bh){canvas.width=bw;canvas.height=bh}
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.imageSmoothingEnabled=false;
  if(forestOn)drawForestBase();else drawPlainBase();
  const names=selected?[selected]:Object.keys(themes),count=names.length;
  const rows=Math.ceil(count/4);
  const size=32*zoom,now=Math.max(0,elapsed);
  for(let i=0;i<count;i++){
    const name=names[i],theme=themes[name],time=now;
    const row=Math.floor(i/4),column=i%4;
    const columns=Math.min(4,count-row*4);
    const cx=W*(column+.5)/columns;
    const y=plaqueY(time,size)-(rows-1-row)*H*.19;
    const particles=collectParticles(time,cx,y,size,theme,Math.min(1,time/.37));
    drawParticles(particles,false);
    drawPlaque(name,cx,y,size,theme);
    drawParticles(particles,true);
  }
  document.getElementById('frameReadout').textContent=String(Math.floor(now*60)).padStart(3,'0');
  timeline.value=String(now);timeReadout.textContent=`${now.toFixed(2)} / ${DURATION.toFixed(2)} s`;
}
function fitCanvas(){
  const compact=window.innerWidth>=981&&window.innerHeight<=820;
  if(!compact){canvas.style.width='100%';canvas.style.height='auto';return}
  const wrapper=canvas.parentElement;
  const scale=Math.min(1,(window.innerHeight-355)/H,wrapper.clientWidth/W);
  canvas.style.width=`${Math.round(W*scale)}px`;
  canvas.style.height=`${Math.round(H*scale)}px`;
}
// 只用于试抽，不向游戏注册效果或写入玩家进度。
const choice=document.getElementById('choice'),roll=document.getElementById('roll');
const rule=document.getElementById('rule'),result=document.getElementById('result');
for(const name of Object.keys(environmentPools.names))choice.add(new Option(name,name));
const trialTarget=()=>selected==='棱彩'?choice.value:selected;
function updateTrial(){
  choice.hidden=selected!=='棱彩';
  const name=trialTarget();
  const hasCandidates=!!name && (name==='无相' || environmentPools.names[name]?.length>0);
  roll.disabled=!hasCandidates;
  result.textContent='';
  rule.textContent=!selected?'选择一张铭牌试抽效果':!name?'指定环境，再随机抽取效果':
    !hasCandidates?`${name}池 · 暂无候选`:
      name==='无相'?`独立初级池 · ${formlessPool.names.length} 种效果`:`${name}池 · ${environmentPools.names[name].join('、')}`;
}
choice.addEventListener('change',updateTrial);
roll.addEventListener('click',()=>{
  const name=trialTarget();
  const pool=name==='无相'?formlessPool:environmentPools;
  const names=name==='无相'?pool.names:pool.names[name];
  if (!names?.length) return;
  const effect=names[Math.floor(Math.random()*names.length)];
  const {min,max}=pool.quality;
  const quality=min+Math.floor(Math.random()*(max-min+1));
  result.textContent=`${name} · ${effect} · 品质 ${quality}%`;
});
function updateTheme(){
  choice.value='';updateTrial();
  scaleInput.max=selected?'3.25':'2';
  zoom=Number(scaleInput.value);scaleReadout.textContent=`${zoom}×`;
  const buttons=document.querySelectorAll('[data-theme]');
  for(const button of buttons)button.setAttribute('aria-pressed',String(button.dataset.theme===selected));
  document.documentElement.style.setProperty('--accent',themes[selected||'腐化'].aura);
}
function resetDrop(){elapsed=0;playing=true;lastTime=performance.now();playButton.textContent='暂停';playButton.setAttribute('aria-pressed','true');drawFrame()}
for(const button of document.querySelectorAll('[data-theme]'))button.addEventListener('click',()=>{selected=selected===button.dataset.theme?null:button.dataset.theme;updateTheme();drawFrame()});
document.getElementById('dropAgain').addEventListener('click',resetDrop);
playButton.addEventListener('click',()=>{playing=!playing;lastTime=performance.now();playButton.textContent=playing?'暂停':'继续';playButton.setAttribute('aria-pressed',String(playing))});
timeline.addEventListener('input',()=>{elapsed=Number(timeline.value);playing=false;playButton.textContent='继续';playButton.setAttribute('aria-pressed','false');lastTime=performance.now();drawFrame()});
document.getElementById('speed').addEventListener('change',event=>{speed=Number(event.target.value)});
document.getElementById('orbitToggle').addEventListener('change',event=>{ringsOn=event.target.checked;drawFrame()});
document.getElementById('forestToggle').addEventListener('change',event=>{forestOn=event.target.checked;drawFrame()});
scaleInput.addEventListener('input',()=>{zoom=Number(scaleInput.value);scaleReadout.textContent=`${zoom}×`;drawFrame()});
function tick(now){const delta=Math.min(.05,Math.max(0,(now-lastTime)/1000));lastTime=now;if(playing){elapsed+=delta*speed;if(elapsed>DURATION)elapsed-=DURATION}drawFrame();requestAnimationFrame(tick)}
window.addEventListener('resize',()=>{fitCanvas();drawFrame()});
for(const image of Object.values(images))image.addEventListener('load',drawFrame);
fitCanvas();
updateTheme();drawFrame();requestAnimationFrame(tick);
