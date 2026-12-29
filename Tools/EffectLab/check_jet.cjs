const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const folder = path.resolve(__dirname,'../../.vissandbox/effect-lab/jet');
fs.mkdirSync(folder,{recursive:true});

(async()=>{
  const browser = await chromium.launch({channel:'chrome',headless:true});
  const page = await browser.newPage({viewport:{width:1920,height:1080}});
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(8000);
  const ready = () => page.waitForFunction(()=>current===target() && !queue.length);
  const seekTo = async f=>{
    await page.evaluate(f=>jump(f*info.samples),f);
    await ready();
  };
  const image = async()=>Buffer.from(await page.evaluate(()=>view.toDataURL().split(',')[1]),'base64');
  const started = Date.now();
  await page.goto('http://127.0.0.1:53175/?effect=jet');
  await page.waitForFunction(()=>current>=0);
  console.log('首帧 ms',Date.now()-started);
  const {first,last,rate} = await page.evaluate(()=>clip);
  assert.equal(await page.evaluate(()=>studies[study]),'jet');
  const timing = await page.evaluate(async()=>{
    let frames=0, cycles=0, prev=current, start=performance.now(), stamp=start, gap=0;
    while (cycles<2) {
      await new Promise(requestAnimationFrame);
      const now=performance.now();
      if (now-start>16000) throw Error('喷流未连续播放两个周期');
      if (current===prev) continue;
      frames++; gap=Math.max(gap,now-stamp); stamp=now;
      if (current<prev) cycles++;
      prev=current;
    }
    return {frames,gap,elapsed:stamp-start};
  });
  console.log('两轮播放',timing);
  const {sustain,release,lineEnd} = await page.evaluate(()=>info.jet);
  assert.equal(rate,60);
  assert.equal(sustain,11);
  assert.deepEqual([release,last],[234,271]);
  assert.deepEqual(await page.locator('#markers button').allTextContents(),['起射','喷流','收束']);
  const opening = async f=>{
    await seekTo(f);
    return page.evaluate(()=>{
      let front=0, cyan=0, white=0;
      for(let i=0;i<pixels.length;i++) {
        const r=pixels[i]&255,g=(pixels[i]>>>8)&255,b=(pixels[i]>>>16)&255;
        const x=i%view.width;
        if(r>220 && g>220 && b>220) white++;
        if(r>175 && b>175) front=Math.max(front,x);
        if(x>view.width*.45 && g>155 && b>200 && g>r+55) cyan++;
      }
      return {front,cyan,white};
    });
  };
  const start=await opening(2), reach=await opening(4), overlap=await opening(8), plume=await opening(sustain);
  console.log('起射 F2 / F4 / F8 / F11',start,reach,overlap,plume);
  assert(start.front>890 && start.front<1100 && reach.front>1200);
  assert(reach.white>overlap.white && overlap.white>plume.white && plume.cyan>1000);
  // Inspect the original material without Bloom. Test fixed straight-axis positions, not
  // the brightest pixel of each column, which could follow a warped or broken line.
  await page.locator('#bloom').click(); await ready();
  const widths=[];
  for (const f of [8,sustain,lineEnd-2,lineEnd-1,lineEnd]) {
    await seekTo(f);
    const row=await page.evaluate(()=>{
      const red=(x,y)=>pixels[y*view.width+x]&255;
      let solid=0,count=0,width=0;
      for(let x=200;x<=1190;x++) {
        const y=Math.round(158+(x-114)*Math.tan(.276));
        if(red(x,y)>228) solid++;
        count++;
        if(x===850 && red(x,y)>228) {
          let lo=y,hi=y;
          while(red(x,lo-1)>228) lo--;
          while(red(x,hi+1)>228) hi++;
          width=hi-lo+1;
        }
      }
      return {solid:solid/count,width};
    });
    console.log('无泛光直轴覆盖',f,row);
    if (f<lineEnd) assert(row.solid>.98 && row.width>0);
    else assert(row.solid<.6);
    widths.push(row.width);
  }
  assert(widths.every((w,i)=>!i || w<widths[i-1]));
  await page.locator('#bloom').click(); await ready();
  await seekTo(sustain);
  const original = await image();
  for (const id of ['impact','line','breath','jet','bloom']) await page.locator('#'+id).click();
  await ready(); assert.notDeepEqual(await image(),original);
  await page.locator('#bloom').click(); await ready(); assert.deepEqual(await image(),original);
  await seekTo(release+10); await seekTo(sustain); assert.deepEqual(await image(),original);
  await page.setViewportSize({width:1366,height:768});
  await page.screenshot({path:path.join(folder,'lab.png')});
  const exportAll=process.argv.includes('--export');
  const frames = exportAll ? Array.from({length:last-first+1},(_,i)=>first+i) :
    [0,2,4,6,8,10,sustain,12,14,16,20,36,94,95,96,171,218,224,230,release-1,release,release+5,release+10,release+15,release+23,last];
  for (const f of frames) {
    await seekTo(f);
    const {lit,border,base,cyan,magenta} = await page.evaluate(()=>{
      let lit=0,border=0,base=0,cyan=0,magenta=0;
      for(let i=0;i<pixels.length;i++) {
        const c=pixels[i]&0xffffff;
        if(!c) continue;
        lit++;
        const x=i%view.width,y=Math.floor(i/view.width),r=c&255,g=c>>8&255,b=c>>16;
        if(Math.abs(x-114)<16 && Math.abs(y-158)<16 && b>145) base++;
        if(x>view.width*.45 && g>155 && b>200 && g>r+55) cyan++;
        if(x>view.width*.45 && r>190 && b>145 && r>g+80) magenta++;
        if(i<view.width || i>=pixels.length-view.width || i%view.width===0 || i%view.width===view.width-1)
          border=Math.max(border,c&255,c>>8&255,c>>16);
      }
      return {lit,border,base,cyan,magenta};
    });
    if (f===0 || f===last) assert.equal(lit,0);
    if (f>0 && f<=release) assert(lit>0);
    if (f>=lineEnd && f<=release) {
      assert(base>70,`F${f} 喷口偏移：${base}`);
      assert(cyan>1000,`F${f} 青焰缺失：${cyan}`);
    }
    if (f>=lineEnd) assert(magenta<100,`F${f} 远端出现紫红焰：${magenta}`);
    assert(border<12,`F${f} 边缘过亮：${border}`);
    fs.writeFileSync(path.join(folder,`f${String(f).padStart(3,'0')}.png`),await image());
  }
  await browser.close(); assert.deepEqual(errors,[]);
  console.log('喷射回归通过',frames.length,'帧',rate,'fps');
})();
