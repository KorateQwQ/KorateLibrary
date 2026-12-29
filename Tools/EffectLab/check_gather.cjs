const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const dir = path.resolve(__dirname,'../../.vissandbox/effect-lab/gather');
fs.mkdirSync(dir,{recursive:true});

(async()=>{
  const browser = await chromium.launch({channel:'chrome',headless:true});
  const page = await browser.newPage({viewport:{width:1920,height:1080}});
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(10000);
  const ready = () => page.waitForFunction(()=>current===target() && !queue.length);
  const seek = async f => {await page.evaluate(f=>jump(f*info.samples),f); await ready()};
  const image = async()=>Buffer.from(await page.evaluate(()=>view.toDataURL().split(',')[1]),'base64');
  const start = Date.now();
  await page.goto('http://127.0.0.1:53175/?effect=gather');
  await page.waitForFunction(()=>current>=0);
  console.log('首帧 ms',Date.now()-start);
  const {first,last,rate,wrap,focus,lock,inhale} = await page.evaluate(()=>({...clip,...info.gather}));
  console.log('两轮播放',await page.evaluate(async()=>{
    let prev=current, loops=0, count=0, start=performance.now(), stamp=start, gap=0;
    while(loops<2){
      await new Promise(requestAnimationFrame);
      const now=performance.now();
      if(now-start>8000) throw Error('两轮播放超时');
      if(prev===current) continue;
      gap=Math.max(gap,now-stamp); stamp=now; count++;
      if(current<prev) loops++;
      prev=current;
    }
    return {count,gap,ms:stamp-start};
  }));
  await seek(wrap);
  const side=await image();
  const toggle=async id=>{await page.locator('#'+id).click();await ready()};
  await toggle('oblique'); assert.notDeepEqual(await image(),side);
  await toggle('bloom'); await toggle('oblique'); assert.notDeepEqual(await image(),side);
  await toggle('bloom'); assert.deepEqual(await image(),side);
  const changeLayer = async name=>{await page.selectOption('#gatherLayer',name); await ready()};
  await toggle('backdrop'); await seek(lock+12);
  let previous=side;
  for(const name of ['core','shadow','flame','smoke']) {
    await changeLayer(name);
    const next=await image();
    assert.notDeepEqual(next,previous);
    fs.writeFileSync(path.join(dir,name+'.png'),next);
    previous=next;
  }
  // At the held pose the smoke must travel beyond the cyan patches, not just tint the ball.
  // Match patches in both directions on a short interval rather than testing UV parameters.
  const drift = await page.evaluate(async f=>{
    const before=pixels.slice();
    jump((f+3)*info.samples);
    while(current!==target()) await new Promise(requestAnimationFrame);
    const result=[];
    for(const dark of [false,true]) {
      const read = dark ? c=>Math.max(0,128-(c&255)) : c=>Math.max(0,(c>>8&255)-177);
      const samples=[];
      for(let y=30;y<610;y++) for(let x=200;x<(dark?650:890);x++){
        const i=y*view.width+x;
        if(read(before[i])>25) samples.push(i);
      }
      let best=Infinity,dx=0;
      for(let offset=-48;offset<=48;offset+=2) {
        const delta=offset+Math.round(offset*.53)*view.width;
        let error=0;
        for(const i of samples) error+=Math.abs(read(before[i])-read(pixels[i+delta]));
        if(error<best){best=error;dx=offset}
      }
      result.push({dark,count:samples.length,dx});
    }
    return result;
  },lock+12);
  console.log('三帧后亮焰与远烟的水平位移',drift);
  for(const r of drift) assert(r.count>50 && r.dx < -6);
  await toggle('backdrop'); await seek(wrap);
  await changeLayer('full'); assert.deepEqual(await image(),side);
  await toggle('jet'); await toggle('gather'); await seek(wrap); assert.deepEqual(await image(),side);
  for(const [width,height] of [[1920,1080],[1366,768]]) {
    await page.setViewportSize({width,height});
    await page.screenshot({path:path.join(dir,`lab${width}.png`)});
  }
  const sample = [first,inhale,wrap-10,wrap-5,wrap,focus,focus+6,lock,last];
  const frames = process.argv.includes('--export') ? Array.from({length:last-first+1},(_,i)=>i+first) : sample;
  for (const angle of ['side','oblique']) {
    if(angle==='oblique') await toggle('oblique');
    for (const f of frames) {
      await seek(f);
      if(sample.includes(f)) {
        const values=await page.evaluate(()=>{
          let core=0,far=0,lit=0,quadrants=[0,0,0,0];
          for(let i=0;i<pixels.length;i++) {
            const b=pixels[i]>>16&255;
            if(!b) continue;
            const x=i%view.width,y=Math.floor(i/view.width);
            lit++;
            const dx=x-view.width/2,dy=y-view.height/2;
            if(b>150 && Math.abs(dx)<55 && Math.abs(dy)<55) core++;
            if(dx*dx+dy*dy>180*180 && b>28) {
              far++; quadrants[(dx>0?1:0)+(dy>0?2:0)]++;
            }
          }
          return {core,far,lit,quadrants};
        });
        console.log(angle,f,values);
        if(f===first || f===last) assert.equal(values.lit,0);
        else assert(values.core>150);
        if(f===wrap) assert(values.far>15000 && values.quadrants.every(v=>v>5000));
      }
      fs.writeFileSync(path.join(dir,`${angle}${String(f).padStart(3,'0')}.png`),await image());
    }
  }
  if(process.argv.includes('--export')) {
    await toggle('oblique'); await changeLayer('smoke'); await toggle('backdrop');
    for(const f of frames){
      await seek(f);
      fs.writeFileSync(path.join(dir,`close${String(f).padStart(3,'0')}.png`),await image());
    }
  }
  await browser.close(); assert.deepEqual(errors,[]);
  console.log('青焰凝聚回归通过',frames.length,'帧 ×',process.argv.includes('--export')?3:2,rate,'fps');
})();
