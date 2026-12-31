// 用实时页和 FNA 像素核对合并入口、贯穿、膨胀峰的行进、交叉齐射与原光路断裂。
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const dir=path.resolve(__dirname,'../../../.vissandbox/draco/cannon');
const url='http://127.0.0.1:'+Number(process.argv[2]||53174)+'/';
fs.mkdirSync(dir,{recursive:true});

(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  const page=await browser.newPage({viewport:{width:1366,height:768},reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(/\.webp|\/frames\//.test(r.url())) errors.push(r.url());});
  const wait=(t,key='dracoCannon/idle')=>page.waitForFunction(frame=>
    typeof previousFrame!=='undefined' && previousFrame===frame,key+'/'+t);
  const button=(id,name)=>page.locator('#'+id).getByRole('button',{name,exact:true});
  const click=(id,name)=>button(id,name).click();
  const menu=page.locator('#effect');
  await page.goto(url+'#dracoCannon');
  await wait(0);
  assert.equal(await menu.inputValue(),'draco');
  assert.deepEqual(await menu.locator('option').allTextContents().then(list=>list.filter(s=>s.includes('天龙座'))),['棱彩 · 天龙座']);
  assert.deepEqual(await page.locator('#acts button').allTextContents(),['飞行','转向','裂空龙爪','星辰龙炎','星骸龙炮']);
  assert.deepEqual(await page.evaluate(()=>[zoom,background,end(),activeMarks()]),[1,'深色',360,[48,142,166,190,288]]);
  await click('shots','连射');
  await wait(100);
  await page.keyboard.press('Shift+ArrowRight');
  await wait(142);
  await click('acts','星辰龙炎');
  await wait(0,'dracoFlame/fishron');
  await click('targets','猪鲨穿身');
  await wait(0,'dracoFlame/pass');
  await click('shots','喷吐');
  await wait(56,'dracoFlame/pass');
  await click('acts','转向');
  await wait(0,'dracoTurn/idle');
  assert.deepEqual(await page.evaluate(()=>[zoom,activeMarks(),$('enemies').hidden]),[1,[],true]);
  await click('zoom','2×');
  await click('acts','飞行');
  await wait(0,'draco/idle');
  assert.equal(await page.evaluate(()=>zoom),2);
  assert.equal(await button('zoom','2×').getAttribute('aria-pressed'),'true');
  await click('acts','星辰龙炎');
  await wait(0,'dracoFlame/pass');
  for(const [width,height] of [[1366,768],[820,920],[390,840]]) {
    await page.setViewportSize({width,height});
    for(const name of ['星辰龙炎','星骸龙炮']) {
      await click('acts',name);
      await wait(0,name==='星辰龙炎'?'dracoFlame/pass':'dracoCannon/idle');
      const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth ||
        [...document.querySelectorAll('aside .choices button')].some(b=>b.offsetWidth && b.scrollWidth>b.clientWidth+1));
      assert(!overflow,name+' 控件溢出 '+width);
    }
  }
  await page.setViewportSize({width:1600,height:940});
  await menu.selectOption('plaque');
  await wait(0,'plaque/idle');
  assert(await page.locator('#performances').isHidden());
  await menu.selectOption('draco');
  await wait(0,'draco/idle');
  await page.evaluate(()=>{for(const b of $('acts').children) b.click();});
  await wait(0);
  assert.equal(await button('acts','星骸龙炮').getAttribute('aria-pressed'),'true');
  assert.deepEqual(await page.evaluate(()=>[zoom,start(),end(),$('enemies').hidden]),[2,0,360,true]);

  async function seekFrame(t,z=2,bg='深色') {
    await page.evaluate(([t,z,bg])=>{setBackground(bg);setView(z);seek(t);},[t,z,bg]);
    await wait(t);
  }
  // 单发额心附近的四个方向先亮起十字，星光收起后，后掠双角在光轴两侧显形。
  async function arrival(t) {
    await seekFrame(t,1);
    return page.evaluate(()=>{
      const {data,width}=ctx.getImageData(787-104,397-70,209,141);
      const horns=[0,0];
      let cos=0,sin=0,arms=0;
      const silhouette=new Set();
      for(let i=0;i<data.length;i+=4) {
        const dx=i/4%width-104,dy=Math.floor(i/4/width)-70;
        const [r,g,b]=data.subarray(i,i+3);
        // 四支星芒相隔 90°，将方向乘四再平均，排除中心亮核与下方坐骑。
        const radius=Math.hypot(dx,dy);
        if(b>192 && g>145 && radius>=44 && radius<=69) {
          const phase=4*Math.atan2(dy,dx);
          cos+=Math.cos(phase);sin+=Math.sin(phase);arms++;
        }
        // 单发 F25 沿鼻梁投影，左右角按光轴分开统计，排除旋转对水平包围盒的影响。
        const x=dx-17,y=dy-6,u=.93*x+.37*y,v=.93*y-.37*x;
        if(u< -10 && r>205 && r-b>50) horns[v>0?0:1]++;
        if(Math.max(r,g,b)>165) silhouette.add(Math.round(u));
      }
      // 从鼻梁向两端量，允许描边暗格，跳过与脸不相连的前景粒子。
      function extent(sign) {
        let end=0;
        for(let i=1;i-end<=3;i++) if(silhouette.has(sign*i)) end=i;
        return end;
      }
      return {arms,angle:Math.atan2(sin,cos)/4,horns,length:extent(1)+extent(-1)};
    });
  }
  const dark=await arrival(6),rise=await arrival(8),flash=await arrival(11),fall=await arrival(16),head=await arrival(25);
  const sweep=[rise,flash,fall];
  console.log('星芒 F8 / F11 / F16 朝向与亮区',sweep.map(s=>[s.angle.toFixed(2),s.arms]));
  assert(!dark.arms && rise.arms>20 && fall.arms>30 && flash.arms>2*Math.max(rise.arms,fall.arms),'星芒缺少展开或回缩');
  assert(flash.angle-rise.angle>.32 && fall.angle-flash.angle>.32 &&
    (flash.angle-rise.angle)/3>(fall.angle-flash.angle)/5,'十字星未减速旋转');
  assert(flash.horns.every(n=>!n) && head.horns.every(n=>n>300),'星闪与俯视双角的显形次序异常');
  assert(head.length>78 && head.length<94,'龙首偏离坐骑本体的原画长度 '+head.length);
  console.log('单发 F25 俯视龙首投影长度',head.length.toFixed(1),'左右金角亮区',head.horns);

  // 右下方单条蓝线飞近炮口。按长轴分三段量覆盖面积，在等长的两段时间里量质心位移。
  const trail=[];
  for(const t of [22,25,28]) {
    await seekFrame(t,1);
    const mote=await page.evaluate(()=>{
      const {data,width}=ctx.getImageData(841,411,88,60);
      let x=0,y=0,n=0;const points=[];
      for(let i=0;i<data.length;i+=4) {
        if(data[i+2]<=148) continue;
        const px=i/4%width,py=Math.floor(i/4/width);
        x+=px;y+=py;n++;points.push([px,py]);
      }
      if(!n) return {n};
      x/=n;y/=n;
      const slices=[0,0,0];let length=0,halo=0;
      for(const [px,py] of points) {
        const u=(px-x)*.84+(py-y)*.54;
        slices[u< -4?0:u>4?2:1]++;
        length=Math.max(length,2*Math.abs(u));
      }
      for(let i=0;i<data.length;i+=4) {
        const dx=i/4%width-x,dy=Math.floor(i/4/width)-y;
        const u=Math.abs(dx*.84+dy*.54),v=Math.abs(dy*.84-dx*.54);
        if(u<10 && v>2 && v<5 && data[i+2]>58) halo++;
      }
      return {x,y,n,slices,length,halo};
    });
    assert(mote.n>36 && mote.n<59 && mote.length>22 && mote.length<26 && mote.halo>55 && Math.max(...mote.slices)-Math.min(...mote.slices)<=5,
      '凝聚线缺失、聚成一团或首尾不等宽 F'+t+' '+JSON.stringify(mote));
    trail.push(mote);
  }
  const steps=trail.slice(1).map((m,i)=>Math.hypot(m.x-trail[i].x,m.y-trail[i].y));
  assert(steps.every(x=>x>19 && x<25) && Math.abs(steps[0]-steps[1])<2,'凝聚突然加速 '+steps);
  console.log('凝聚线三段面积及每三帧位移',trail.map(m=>m.slices),steps);

  // 炮口光刺在白芯上相加，交叠处不应出现蓝色描边。束外尖端仍须亮起并按时消退。
  async function burstLight(t) {
    await seekFrame(t,1);
    return page.evaluate(()=>{
      const core=ctx.getImageData(854,413,62,38).data;
      const tip=ctx.getImageData(875,331,58,40).data;
      let white=0,lit=0;
      for(let i=0;i<core.length;i+=4)
        if(Math.min(core[i],core[i+1],core[i+2])>250) white++;
      for(let i=0;i<tip.length;i+=4)
        if(tip[i+1]>160 && tip[i+2]>230) lit++;
      return {white,lit};
    });
  }
  const burst=await burstLight(50),peak=await burstLight(52),clear=await burstLight(56);
  assert(burst.white>2200 && peak.white>2200,'光刺叠加时压暗了炮束白芯');
  assert(burst.lit>150 && peak.lit>700 && clear.lit<peak.lit*.1,'束外光刺缺失或没有消退');
  console.log('炮口白芯与束外光刺面积 F50 / F52 / F56',burst,peak,clear);

  // 锁定和击发的朝向与炮位相同。检查上半脸在最终合成中没有随张口缩短或平移。
  async function face(t) {
    await seekFrame(t,1);
    return page.evaluate(()=>Array.from(ctx.getImageData(804-68,403-68,136,136).data));
  }
  const before=await face(38),after=await face(48);
  const horns=[0,0];let shifted=0,changed=0;
  for(let i=0;i<before.length;i+=4) {
    const x=i/4%136-68,y=Math.floor(i/4/136)-68,u=.94*x+.34*y,v=.94*y-.34*x;
    const delta=Math.max(...[0,1,2].map(k=>Math.abs(before[i+k]-after[i+k])));
    // F38 的长光线经过上方角根和分叉，沿鼻梁投影只比较两侧角尖。
    if(u< -44 && before[i]>205 && before[i]-before[i+2]>50) {
      horns[v>0?0:1]++;
      if(delta>3) shifted++;
    }
    if(u>10 && u<26 && Math.abs(v)<14 && delta>55) changed++;
  }
  assert(horns.every(n=>n>=36) && shifted===0,'锁向至击发期间龙角跟着嘴部变形或移动');
  assert(changed>150,'击发时吻部缺少变化');
  console.log('F38 与 F48 金角采样数、变化数、吻部变化数',horns,shifted,changed);

  // F45 蓄势回缩约 8 px。沿光轴检查吻下白芯、两侧蓝晕及遮住球体的鼻尖轮廓。
  async function mouth(t) {
    await seekFrame(t,1);
    return page.evaluate(t=>{
      const {data,width}=ctx.getImageData(804-48,403-48,97,97);
      const light=[0,0],plates=[0,0];let core=0,rim=0;
      for(let i=0;i<data.length;i+=4) {
        const dx=i/4%width-48,dy=Math.floor(i/4/width)-48;
        const u=.94*dx+.34*dy+(t===45?8:0),v=.94*dy-.34*dx;
        const [r,g,b]=data.subarray(i,i+3);
        if(u>13 && u<31 && Math.abs(v)>21 && Math.abs(v)<32 && r>135 && g>140 && b>190) plates[v>0?0:1]++;
        if(u>21 && u<40 && Math.abs(v)<16 && g>165 && b>220 && b-r>55) light[v>0?0:1]++;
        if(u>23 && u<36 && Math.abs(v)<8 && g>225 && b>235 && r>205) core++;
        if(u>12 && u<22 && Math.abs(v)<10 && r<80 && g<80 && b<140) rim++;
      }
      return {light,plates,core,rim};
    },t);
  }
  const rest=await mouth(25),locked=await mouth(38),lifted=await mouth(45),charged=await mouth(47),fire=await mouth(48);
  assert(rest.light.every(n=>n<30) && locked.light.every(n=>n>75),'锁向前后聚光变化不足');
  for(const m of [lifted,charged]) {
    assert(m.plates.every(n=>n<10),'吻侧出现外翻的独立颌片');
    assert(m.light.every((n,i)=>n>locked.light[i]+25) && m.core>95,'星核未从吻下露出或太小');
    assert(m.rim>10,'蓄力光盖住鼻尖');
  }
  assert(fire.core>charged.core && fire.rim>10,'星核没有从吻下延伸为束根');
  console.log('显形、锁向、张口、蓄满、击发的吻下白芯面积',[rest,locked,lifted,charged,fire].map(m=>m.core));

  // 1× 全景，固定在目标前、目标后和画面最右侧。按亮起的像素数计算截面厚度。
  async function profile(t) {
    await seekFrame(t,1);
    return page.evaluate(()=>{
      const start=970, width=canvas.width-start;
      const pixels=ctx.getImageData(start,0,width,canvas.height).data;
      const bars=[970,1270,1590,1890];
      const thick=bars.map(()=>0);
      let pink=0,blue=0,upper=0,lower=0;
      const columns=[];
      for(let x=0;x<width;x++) {
        const bar=bars.findIndex(b=>x+start>=b && x+start<b+16);
        let lit=false;
        for(let y=0;y<canvas.height;y++) {
          const i=(width*y+x)*4;
          const r=pixels[i],g=pixels[i+1],b=pixels[i+2];
          if(b<=135) continue;
          lit=true;
          if(bar>=0) thick[bar]++;
          if(x+start<1320) continue;
          if(b>210 && r>235 && r-g>28) pink++;
          if(b>200 && r<123) blue++;
          if(g>118 && b>211) {if(y<512) upper++; else lower++;}
        }
        if(lit && x+start>=1320) columns.push(x);
      }
      return {thick:thick.map(n=>Math.round(n/16)),pink,blue,upper,lower,columns};
    });
  }
  const rows=[];
  for(let t=47;t<=82;t++) rows[t]=await profile(t);
  assert(rows[47].thick.every(n=>n===0),'锁向时提前起射');
  assert(rows[48].thick[1]>24 && rows[48].thick[3]===0,'击发第一帧应穿过目标，前缘仍在推进');
  for(let t=50;t<68;t++) assert.equal(rows[t].columns.length,600,'全景远端中途截停 F'+t);
  const peaks=[];
  for(let i=0;i<4;i++) {
    const widths=rows.slice(48,68).map(row=>row.thick[i]);
    const crest=Math.max(...widths), at=widths.indexOf(crest);
    assert(crest>200 && crest>widths[2]*1.6 && widths.at(-1)<crest*.12,'截面没有明显膨胀再收缩 '+i);
    assert(widths.every((n,k)=>!k || (k<=at?n>=widths[k-1]-3:n<=widths[k-1]+3)),'同一截面重复脉动 '+i);
    peaks.push(48+at);
  }
  assert(peaks.every((t,i)=>!i || t>peaks[i-1]),'最宽处没有沿光轴推进');
  assert(rows[58].pink>25000 && rows[58].blue>18000,'远端缺少粉白内芯或蓝色外层');
  for(let t=68;t<=82;t++) {
    const prev=new Set(rows[t-1].columns);
    assert(rows[t].columns.every(x=>prev.has(x)),'断口重新点亮 F'+t);
  }
  assert(rows[72].columns.length>0 && rows[72].columns.length<570,'远端没有局部断开');
  assert.equal(rows[82].columns.length,0);
  const cross=await profile(296);
  assert(cross.upper>35000 && cross.lower>35000,'交叉缺少一束');
  assert.equal((await profile(336)).columns.length,0);
  console.log('从近到远的膨胀峰值帧',peaks,'远端收束及断光的可见列数',rows.slice(65).map(row=>row.columns.length));
  const samples=[[11,2,'深色'],[15,4,'深色'],[25,4,'深色'],[38,2,'浅色'],[45,4,'深色'],[47,4,'浅色'],[48,4,'深色'],
    [53,4,'深色'],[58,1,'深色'],[69,2,'浅色'],[74,1,'深色'],
    [147,4,'腐化'],[170,2,'深色'],[196,1,'浅色'],[294,2,'腐化'],[315,2,'深色']];
  const images=new Map();
  for(const shot of [...samples,...samples.slice().reverse()]) {
    await seekFrame(...shot);
    const image=Buffer.from((await page.evaluate(()=>canvas.toDataURL())).split(',')[1],'base64');
    if(images.has(shot)) assert(image.equals(images.get(shot)),'逆序定位不一致 F'+shot[0]);
    else {
      images.set(shot,image);
      fs.writeFileSync(path.join(dir,'F'+shot[0]+'.png'),image);
      if(shot[0]===294) await page.screenshot({path:path.join(dir,'preview.png')});
    }
  }
  await seekFrame(0);
  for(let pass=0;pass<2;pass++) {
    const stats=await page.evaluate(()=>new Promise(resolve=>{
      const begin=performance.now(),frames=new Set();
      let lastTime=begin,gap=0;
      setLoop(false); restart();
      function measure() {
        const now=performance.now();
        if(previousFrame && !frames.has(previousFrame)) {
          gap=Math.max(gap,now-lastTime);lastTime=now;frames.add(previousFrame);
        }
        if((!playing && previousFrame===sceneKey()+359) || now-begin>9500)
          resolve([frames.size,Math.round(now-begin),Math.round(gap),previousFrame]);
        else requestAnimationFrame(measure);
      }
      requestAnimationFrame(measure);
    }));
    console.log('原速显示帧数、耗时与最长间隔（毫秒）、末帧',stats);
    assert(stats[0]>150 && stats[1]<7800 && stats[3]==='dracoCannon/idle/359');
  }
  assert.deepEqual(errors,[]);
  await browser.close();
})();
