const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const output = path.resolve(__dirname,'../../.vissandbox/effect-lab/tail');
fs.mkdirSync(output,{recursive:true});

// 关闭 Bloom 后按八邻域分离亮芯。面积除以较长边估计粗细，斜向细芒也能识别。
function emberShapes() {
  const w=view.width, lit=new Uint8Array(pixels.length), stack=[];
  let dots=0, streaks=0, thick=0;
  for(let i=0;i<pixels.length;i++) lit[i]=(pixels[i]>>>8&255)>90;
  for(let i=0;i<lit.length;i++) if(lit[i]) {
    let left=w, right=0, top=view.height, bottom=0, area=0;
    stack.push(i); lit[i]=0;
    while(stack.length) {
      const k=stack.pop(), x=k%w, y=Math.floor(k/w);
      left=Math.min(left,x); right=Math.max(right,x);
      top=Math.min(top,y); bottom=Math.max(bottom,y); area++;
      for(let dy=-1;dy<=1;dy++) for(let dx=-1;dx<=1;dx++) {
        const n=k+dy*w+dx;
        if(lit[n]) {lit[n]=0; stack.push(n);}
      }
    }
    const span=Math.max(right-left,bottom-top)+1;
    if(span<=4 && area>=2) dots++;
    if(span>=8 && area/span<=3) streaks++;
    if(area/span>4) thick++;
  }
  return {dots,streaks,thick};
}

// 在 FNA 本体上数互不相连的亮片，排除抗锯齿留下的孤立像素。
function impactPixels() {
  const w=view.width, h=view.height, core=new Uint8Array(pixels.length);
  let left=w, right=0, top=h, bottom=0, red=0, blue=0, white=0, lit=0, pieces=0;
  for (let i=0;i<pixels.length;i++) {
    const r=pixels[i]&255, g=pixels[i]>>8&255, b=pixels[i]>>16&255;
    if (!(r||g||b)) continue;
    lit++;
    if (Math.max(r,g,b)<90) continue;
    const x=i%w, y=Math.floor(i/w);
    left=Math.min(left,x); right=Math.max(right,x); top=Math.min(top,y); bottom=Math.max(bottom,y);
    if (Math.min(r,g,b)>192) {core[i]=1; white++;}
    if (r>b+90) red++;
    if (b>r+90) blue++;
  }
  const stack=[];
  for (let i=0;i<core.length;i++) if (core[i]) {
    let count=0;
    stack.push(i);
    while (stack.length) {
      const k=stack.pop();
      if (!core[k]) continue;
      count++; core[k]=0; stack.push(k-1,k+1,k-w,k+w);
    }
    if (count>50) pieces++;
  }
  return {left,right,top,bottom,red,blue,white,lit,pieces};
}

(async()=>{
  const browser = await chromium.launch({channel:'chrome',headless:true});
  const page = await browser.newPage({viewport:{width:1920,height:1080}});
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(6000);
  const url = 'http://127.0.0.1:53175/';
  const ready = () => page.waitForFunction(()=>current===target() && !queue.length);
  const frame = async f => {
    await page.evaluate(f=>jump(Math.round(f*info.samples)),f); await ready();
  };
  const save = async name => {
    const png = await page.evaluate(()=>view.toDataURL().split(',')[1]);
    fs.writeFileSync(path.join(output,name+'.png'),Buffer.from(png,'base64'));
  };
  const click = async id=>{await page.locator('#'+id).click();await ready();};
  const stats = () => page.evaluate(()=>{
    let total=0, run=0, spans=[];
    for (let x=0;x<view.width;x++) {
      let light=false;
      for (let y=0;y<view.height;y++) {
        const g = (pixels[y*view.width+x]>>>8)&255;
        total+=g; if(g>48) light=true;
      }
      if(light) run++;
      else if(run) {if(run>=4) spans.push(run);run=0;}
    }
    return {total,spans};
  });
  await page.goto(url);
  await page.waitForFunction(()=>current>=0);
  const {swingCount,forwardCount,flameSwingCount,flameForwardCount,flameMaxStartDistance,particleCount} = await page.evaluate(()=>info);
  console.log('摇曳粒子', {swingCount,forwardCount,flameSwingCount,flameForwardCount,flameMaxStartDistance,particleCount});
  assert(Math.max(swingCount,flameSwingCount) < particleCount*.1, '粒子不应频繁反向扭动');
  assert.equal(forwardCount,particleCount,'受击后每颗轻屑都应沿自己的出射方向继续前进');
  assert.equal(flameForwardCount,particleCount,'火焰余烬应从起步就朝右上方飘移');
  assert(flameMaxStartDistance < 3,'火焰余烬出生后 5 帧内应留在火源附近');
  const cycle = await page.evaluate(async()=>{
    const starts=[], start=performance.now();
    let prev=current;
    while(starts.length<3) {
      await new Promise(requestAnimationFrame);
      if (current<prev) starts.push(performance.now());
      prev=current;
      if (performance.now()-start>7500) throw Error('正常播放未按期循环');
    }
    return (starts[2]-starts[0])/2;
  });
  console.log('1× 实际循环 ms',cycle);
  assert(cycle>1900 && cycle<2170);
  await page.keyboard.press('Space'); await ready();
  await frame(15); const snapshot = await stats();
  await page.keyboard.press('ArrowRight'); await ready();
  assert.equal(await page.evaluate(()=>current/info.samples),15.25);
  await page.keyboard.press('ArrowLeft'); await ready();
  assert.deepEqual(await stats(),snapshot);
  for (const [width,height] of [[1920,1080],[1366,768],[390,844]]) {
    await page.setViewportSize({width,height});
    await page.screenshot({path:path.join(output,`${width}.png`)});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth && $('player').getBoundingClientRect().bottom<=innerHeight));
  }
  await page.setViewportSize({width:1440,height:900});
  await click('line');
  // F130 已停供，关闭 KL 合成后只剩原 Spectrum 横截面。
  const coverage = () => page.evaluate(()=>{
    let lit=0, outer=0;
    for(let i=0;i<pixels.length;i++) if((pixels[i]>>>8)&255) {
      lit++;
      const y = Math.floor(i/view.width), axis = 124.8 + (i%view.width)*.339572;
      if(Math.abs(y-axis)>6) outer++;
    }
    return {lit,outer};
  });
  const beamOn=await coverage(); await click('bloom'); const beamOff=await coverage();
  assert(beamOn.outer>1000 && beamOff.outer===0 && beamOff.lit>0);
  await click('hit');
  assert.equal(await page.locator('#hit').innerText(),'摇曳粒子');
  await frame(0); assert.equal((await stats()).total,0);
  await frame(1);
  const spread = () => page.evaluate(()=>{
    let extent = 0;
    for (let i=0;i<pixels.length;i++) if ((pixels[i]>>>8&255)>10) {
      extent=Math.max(extent,Math.hypot(i%view.width-view.width*.5,Math.floor(i/view.width)-view.height*.54));
    }
    return extent;
  });
  const start=await spread(); await frame(24); const later=await spread();
  console.log('命中点最远距离',start,later);
  assert(start>0 && start<60 && later>200, '摇曳粒子应从一个接触点向外散开');
  const sway = async mode=>{
    await page.locator('#swaySettings [value='+mode+']').click(); await ready();
    assert.equal(new URL(page.url()).searchParams.get('mode'),mode);
  };
  // 同一时刻，受击轻屑覆盖四个象限，火焰余烬聚集在一束上升气流中。
  const quadrants = () => page.evaluate(()=>{
    const counts=[0,0,0,0];
    for(let i=0;i<pixels.length;i++) if((pixels[i]>>>8&255)>48) {
      const x=i%view.width-view.width*.5, y=Math.floor(i/view.width)-view.height*.54;
      if(Math.abs(x)>25 && Math.abs(y)>25) counts[Number(x>0)+2*Number(y>0)]++;
    }
    return counts;
  });
  await frame(48.25); const burst=await stats();
  assert((await quadrants()).every(n=>n>10));
  await sway('flame');
  assert.deepEqual(await page.evaluate(()=>[current/info.samples,playing]),[48.25,false]);
  const flame=await stats(); assert(flame.total>0); assert.notDeepEqual(flame,burst);
  for (const f of [0,24,48,72,96,120]) {
    await frame(f);
    const {dots,streaks,thick}=await page.evaluate(emberShapes);
    assert(dots>=16 && streaks>=8 && thick<=1,
      `火焰 F${f} 应同时看见细芒和星点，当前星点 ${dots}、细芒 ${streaks}、粗块 ${thick}`);
  }
  // 跨循环与正常播放都只前进 0.25 帧，比较原生像素，防止整批清空或重排。
  await frame(122); assert((await stats()).total>0);
  await page.evaluate(()=>{window.previousEmbers=pixels.slice();});
  const stepDifference = async f=>{
    await frame(f);
    return page.evaluate(()=>{
      let diff=0;
      for(let i=0;i<pixels.length;i++) diff+=Math.abs((pixels[i]>>>8&255)-(previousEmbers[i]>>>8&255));
      previousEmbers.set(pixels);
      return diff;
    });
  };
  const wrap=await stepDifference(0), next=await stepDifference(.25);
  console.log('火焰余烬 · 跨循环与相邻帧差异',wrap,next);
  assert(wrap>0 && wrap<next*1.5 && wrap>next*.5,'火焰循环处应保持连续漂移');
  await frame(48.25); await sway('burst'); assert.deepEqual(await stats(),burst);
  await frame(43); const sparkOff=await coverage();
  await click('bloom'); const sparkOn=await coverage();
  assert(sparkOff.lit>0 && sparkOff.lit<6000 && sparkOn.lit>5*sparkOff.lit);
  console.log({beamOn,beamOff,sparkOn,sparkOff});
  await click('line');
  // 与虹冕回归截取同一段光路。实验室导出黑底，蓝通道阈值相应降低。
  const release = async f => {
    await frame(f);
    return page.evaluate(()=>{
      const {data,width,height}=ctx.getImageData(586,310,440,182);
      let mask='',lit=0;
      for (let x=0;x<width;x++) {
        let span=0;
        for (let y=0;y<height;y++) if (data[(y*width+x)*4+2]>74) span++;
        mask+=span?'1':'0'; lit+=span;
      }
      const columns=mask.replaceAll('0','').length;
      return {mask,columns,thickness:lit/columns};
    });
  };
  const samples=[];
  for (const f of [129,130,131,132,135,138]) samples.push(await release(f));
  console.log('虹冕单挂亮列',samples.map(s=>s.columns));
  assert(samples[1].thickness<samples[0].thickness && /1{100,}0+1{4,40}0+1{100,}/.test(samples[1].mask));
  assert([440,419,363,309,180,68].every((n,i)=>Math.abs(samples[i].columns-n)<=3));
  assert.deepEqual(await release(130),samples[1]);
  assert.notDeepEqual(await release(130.25),samples[1]);
  await frame(145); assert.equal((await stats()).total,0);
  await click('hit'); await click('bloom');
  // 叠加实际粒子层，检查质心的弯折。仅用于诊断，不作为页面贴图。
  await page.evaluate(()=>{window.traces = document.createElement('canvas');traces.width=view.width; traces.height=view.height;});
  for(let f=1;f<=94;f++) {
    await frame(f);
    await page.evaluate(()=>{
      const c=traces.getContext('2d'); c.globalCompositeOperation='lighten'; c.drawImage(view,0,0);
    });
  }
  fs.writeFileSync(path.join(output,'traces.png'),Buffer.from(await page.evaluate(()=>traces.toDataURL().split(',')[1]),'base64'));
  await click('bloom');
  await frame(122); assert.equal((await stats()).total,0);
  await click('strike'); await save('strike');
  const hot=await stats(); assert(hot.total>0);
  await click('bloom'); assert((await stats()).total<hot.total);
  await click('bloom'); await frame(14); assert((await stats()).total>0);
  await frame(19); await save('follow'); assert((await stats()).total>0);
  await frame(53); assert.equal((await stats()).total,0);
  await click('impact');
  const impact = async f=>{await frame(f);return page.evaluate(impactPixels);};
  const pulse=await impact(5); await save('impact');
  assert(pulse.red>1000 && pulse.white>10000 && pulse.left<620 && pulse.right<925);
  for (const [width,height] of [[1920,1080],[1366,768],[390,844]]) {
    await page.setViewportSize({width,height});
    await page.screenshot({path:path.join(output,`impact-${width}.png`)});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth && $('player').getBoundingClientRect().bottom<=innerHeight));
  }
  await page.setViewportSize({width:1440,height:900});
  const mode=async id=>{await page.locator(`#directions [value=${id}]`).click(); await ready();};
  await mode('lightning'); const bolt=await page.evaluate(impactPixels);
  assert(bolt.top<275 && bolt.bottom<580 && bolt.right-bolt.left>400);
  await mode('muzzle'); const muzzle=await page.evaluate(impactPixels);
  assert(muzzle.right>870 && muzzle.left>470 && muzzle.bottom-muzzle.top<230);
  await mode('hit'); assert.deepEqual(await page.evaluate(impactPixels),pulse);
  await click('single'); const singleGlow=await page.evaluate(impactPixels);
  await click('bloom'); assert((await page.evaluate(impactPixels)).lit < singleGlow.lit);
  const texture=async value=>{await page.selectOption('#texture',value); await ready();};
  const fork=await impact(5), cut=await impact(12), tip=await impact(19);
  assert(fork.left>cut.left && cut.left>tip.left && cut.right<fork.right-85 && tip.right<cut.right-90);
  assert(cut.white>tip.white*3 && tip.white>0);
  await frame(12); await click('compare');
  const compare=()=>page.evaluate(()=>{
    let marker=0, heat=0, gray=0;
    for(let i=0;i<pixels.length;i++) {
      const r=pixels[i]&255, g=pixels[i]>>8&255, b=pixels[i]>>16&255;
      if (i%view.width<view.width/2) {if (g>r+55) marker++; gray+=r;}
      else if (r>b+90) heat++;
    }
    return {marker,heat,gray};
  });
  const map=await compare(); assert(map.marker>50 && map.heat>500);
  await click('bloom'); assert.equal((await compare()).gray,map.gray,'灰度图不应进入 Bloom');
  await save('impact-map'); await click('single'); await click('bloom');
  const variants=[];
  for (const name of ['08b','08g','08_05g','520g']) {
    await texture(name); variants.push((await impact(5)).white);
  }
  assert.equal(new Set(variants).size,4,'锁定的四个轮廓必须不同');
  assert.equal(variants[0],fork.white,'固定种子首击主刺应为 08.B');
  await texture('original');
  const startTip=await impact(1), solid=await impact(5), torn=await impact(12), tail=await impact(19);
  console.log('打击粒子 · 单颗尖端 / 根部 / 分离白片', [startTip,solid,torn,tail].map(s=>[s.left,s.right,s.pieces]));
  assert(startTip.left>760 && solid.left<620 && torn.left<solid.left && tail.left<torn.left);
  assert(solid.pieces===1 && torn.pieces>=3 && torn.right<solid.right-90 && tail.right<torn.right-150);
  assert(tail.bottom-tail.top<20 && tail.right-tail.left<60, '残尖外出现了虚线轮廓');
  assert.deepEqual(await impact(5),solid);
  const repeat=await page.evaluate(()=>info.repeatTick);
  assert.notDeepEqual(await impact(repeat+5),solid);
  await texture('mix'); await click('group'); await click('bloom');
  assert.equal((await impact(0)).lit,0);
  assert.equal((await impact(await page.evaluate(()=>clip.last))).lit,0);
  const timing = await page.evaluate(async()=>{
    const t=performance.now(); let first, last, gap=0, shown=0, loops=0, prev=-1;
    $('restart').click();
    while (loops<2) {
      await new Promise(requestAnimationFrame);
      const now=performance.now();
      if (now-t>3500) throw Error('打击粒子未按期循环');
      if (current<0 || current===prev) continue;
      first??=now-t; gap=Math.max(gap,now-(last??now)); last=now;
      if (prev>current) loops++;
      prev=current; shown++;
    }
    $('toggle').click();
    return {firstMs:Math.round(first),frames:shown,maxGapMs:Math.round(gap),twoLoopsMs:Math.round(last-t)};
  });
  console.log('打击粒子 · 1×',timing); assert(timing.frames>20);
  await page.evaluate(()=>{for(const id of ['strike','impact','line','impact','hit']) $(id).click();});
  await ready(); assert.deepEqual(await stats(),snapshot);
  await page.goto(url+'?effect=impact&frame=5&mode=lightning&color=009aff'); await ready();
  const cold=await page.evaluate(impactPixels);
  assert(cold.blue>1000 && cold.red===0 && cold.white>10000 && cold.bottom<580);
  await page.locator('#shell').fill(await page.evaluate(()=>info.impactColor)); await ready();
  assert.deepEqual(await page.evaluate(impactPixels),bolt);
  await mode('hit');
  await page.goto(url+'?effect=hit&mode=flame&frame=48.25'); await ready();
  assert.equal(await page.locator('#swaySettings [aria-pressed=true]').innerText(),'火焰余烬');
  await click('bloom'); assert.deepEqual(await stats(),flame);
  await click('bloom'); await sway('burst');
  if (process.argv.includes('--export')) {
    for (const id of ['hit','flame','strike','line','impact']) {
      if (id==='flame') await sway('flame'); else await click(id);
      const {first,last,rate} = await page.evaluate(()=>clip);
      for(let i=0;first+i*rate/60<=last;i++) {await frame(first+i*rate/60); await save(`${id}-${i}`);}
    }
    for (const [name,options] of [['single','view=single'],['compare','view=compare'],['lightning','mode=lightning&color=009aff'],['muzzle','mode=muzzle&color=ff6708']]) {
      await page.goto(url+'?effect=impact&frame=0&'+options); await ready();
      for (let i=0;i<repeat;i++) {await frame(i); await save(`${name}-${i}`);}
    }
  }
  await page.goto(url+'?effect=strike&frame=9'); await ready();
  assert.deepEqual(await stats(),hot);
  await page.goto(url+'?frame=129'); await ready();
  assert.deepEqual(await page.evaluate(()=>[current/info.samples,playing]),[129,false]);
  await page.goto('about:blank');
  for (const scale of [1.25,2]) {
    const viewport = scale===2 ? {width:1920,height:1080} : {width:1536,height:864};
    const tab = await browser.newPage({viewport,deviceScaleFactor:scale});
    await tab.goto(url+'?frame=136');
    await tab.waitForFunction(()=>current>=0);
    assert(await tab.evaluate(()=>document.documentElement.scrollWidth<=innerWidth && $('player').getBoundingClientRect().bottom<=innerHeight));
    await tab.screenshot({path:path.join(output,`scale-${scale}.png`)});
    await tab.locator('#next').click(); await tab.waitForFunction(()=>current/info.samples===136.25);
    await tab.locator('#impact').click(); await tab.waitForFunction(()=>current/info.samples===5);
    await tab.locator('#single').click(); await tab.waitForFunction(()=>current>=0);
    assert.deepEqual(await tab.evaluate(impactPixels),singleGlow);
    assert(await tab.evaluate(()=>document.documentElement.scrollWidth<=innerWidth && $('player').getBoundingClientRect().bottom<=innerHeight));
    await tab.screenshot({path:path.join(output,`impact-scale-${scale}.png`)});
    await tab.goto('about:blank'); await tab.close();
  }
  await browser.close(); assert.deepEqual(errors,[]);
  console.log('EffectLab OK');
})();
