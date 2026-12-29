const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const dir = path.resolve(__dirname,'../../.vissandbox/effect-lab/breath');
fs.mkdirSync(dir,{recursive:true});

(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  const page=await browser.newPage({viewport:{width:1920,height:1080}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(12000);
  const ready=()=>page.waitForFunction(()=>current===target() && !queue.length);
  const seek=async f=>{await page.evaluate(f=>jump(f*info.samples),f);await ready()};
  const image=async()=>Buffer.from(await page.evaluate(()=>view.toDataURL().split(',')[1]),'base64');
  await page.goto('http://127.0.0.1:53175/?effect=breath');
  await page.waitForFunction(()=>current>=0);
  const {last,fire,end,wrap,release,rate}=await page.evaluate(()=>({...clip,...info.gather,...info.jet}));
  assert.equal(await page.evaluate(()=>studies[study]),'breath');
  assert.deepEqual([fire+release,last],[338,375]);
  assert.deepEqual(await page.locator('#markers button').allTextContents(),['凝聚','聚闪','凝核','起射','收束']);
  const timing=await page.evaluate(async()=>{
    let prev=current, count=0, start=performance.now(), stamp=start, gap=0;
    do {
      await new Promise(requestAnimationFrame);
      const now=performance.now();
      if(now-start>11000) throw Error('完整演出没有循环');
      if(current===prev) continue;
      gap=Math.max(gap,now-stamp); stamp=now; count++;
      if(current<prev) break;
      prev=current;
    } while(true);
    return {count,gap,elapsed:stamp-start};
  });
  console.log('完整演出',timing);
  await seek(wrap);
  const gathering=await image();
  const toggle=async id=>{await page.locator('#'+id).click(); await ready()};
  await toggle('gather'); await seek(wrap); assert.deepEqual(await image(),gathering);
  await toggle('jet'); await toggle('whole'); await seek(fire+2);
  const shot=await image();
  await toggle('backdrop'); assert.notDeepEqual(await image(),shot);
  await toggle('backdrop'); await toggle('bloom'); assert.notDeepEqual(await image(),shot);
  await toggle('bloom'); await seek(fire+release); await seek(fire+2); assert.deepEqual(await image(),shot);
  for(const [width,height] of [[1920,1080],[1366,768]]) {
    await page.setViewportSize({width,height});
    await page.screenshot({path:path.join(dir,`lab${width}.png`)});
  }
  const stats=()=>page.evaluate(()=>{
    let lit=0,base=0,far=0,edge=0;
    for(let i=0;i<pixels.length;i++) {
      const b=pixels[i]>>16&255;
      if(!b) continue;
      const x=i%view.width,y=Math.floor(i/view.width);
      lit++;
      if(b>145 && Math.abs(x-316)<24 && Math.abs(y-224)<24) base++;
      if(b>130 && x>1000) far++;
      if(x===0 || x===view.width-1 || !y || y===view.height-1) edge=Math.max(b,edge);
    }
    return {lit,base,far,edge};
  });
  for(let t=fire-1;t<=end+1;t+=.25){
    await seek(t);
    const {base,far}=await stats();
    assert(base>70,`F${t} 喷口断开：${base}`);
    if(t<=fire) assert.equal(far,0);
    if(t>=fire+3) assert(far>100,`F${t} 远端缺失：${far}`);
  }
  const frames=process.argv.includes('--export') ? Array.from({length:last+1},(_,i)=>i) :
    [0,wrap,fire-2,fire,fire+1,fire+2,fire+5,fire+10,end,end+6,146,322,328,334,fire+release,fire+release+10,last];
  for(const f of frames){
    await seek(f);
    const {lit,edge,base}=await stats();
    if(f>=end && f<=fire+release) assert(base>70,`F${f} 喷口偏移：${base}`);
    if(!f || f===last) assert.equal(lit,0);
    else if(f<=fire+release) assert(lit>0);
    if(f>=fire) assert(edge<15,`F${f} 边界亮度 ${edge}`);
    fs.writeFileSync(path.join(dir,`f${String(f).padStart(3,'0')}.png`),await image());
  }
  await browser.close(); assert.deepEqual(errors,[]);
  console.log('凝聚与喷射衔接检查通过',{fire,end,last,rate,frames:frames.length});
})();
