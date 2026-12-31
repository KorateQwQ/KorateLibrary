// 直接验收实时页的 FNA 像素。首击前后两帧之间不允许出现半程爪，收刀时起点要先让出背景。
const assert=require('node:assert/strict');
const {mkdirSync,writeFileSync}=require('node:fs');
const {join,resolve}=require('node:path');
const {chromium}=require('playwright');
const dir=resolve(__dirname,'../../../.vissandbox/draco/claw');
const url='http://127.0.0.1:'+Number(process.argv[2]||53174)+'/#dracoClaw';
mkdirSync(dir,{recursive:true});

(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  const page=await browser.newPage({viewport:{width:1366,height:768},reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(/\.webp|\/frames\//.test(r.url())) errors.push(r.url());});
  await page.goto(url);
  const wait=(id,t)=>page.waitForFunction(key=>typeof previousFrame!=='undefined' && previousFrame===key,
    `dracoClaw/${id}/${t}`);
  await wait('outward',0);
  assert.deepEqual(await page.evaluate(()=>[zoom,end(),activeMarks()]),
    [1,600,[42,89,136,183,230,277,342,389,436,483,530,577]]);
  assert.equal(await page.evaluate(()=>enemy.id),'outward');
  assert.deepEqual(await page.evaluate(()=>effect.enemies.map(e=>e.id)),['outward']);
  await page.keyboard.press('Shift+ArrowRight');
  await wait('outward',42);
  async function seekFrame(id,t,z,bg){
    await page.evaluate(([id,t,z,bg])=>{
      previousFrame='';
      if(id!==enemy.id) selectEnemy(effect.enemies.find(e=>e.id===id));
      setBackground(bg);setView(z);seek(t);
    },[id,t,z,bg]);
    await wait(id,t);
  }
  // 出屏版上缘跨过弧顶后应向爪尖回落。避开靶心向上的斜长芒，三处各看 5 列。
  for(const [t,side] of [[42,1],[89,-1]]) {
    await seekFrame('outward',t,1,'腐化');
    const arc=await page.evaluate(side=>{
      const {data,width}=ctx.getImageData(480,256,960,512);
      const origin=side>0 ? 194 : 226;
      return [0,65,109].map(dx=>{
        for(let dy=170;dy>=90;dy--) for(let offset=-2;offset<=2;offset++) {
          const i=((origin-dy)*width+602-(dx+offset)*side)*4;
          if(data[i]>161 && data[i+1]>115 && data[i]>data[i+2]+14) return dy;
        }
        return null;
      });
    },side);
    console.log('F'+t+' 出屏上缘',arc);
    const [start,crest,tip]=arc;
    assert(arc.every(Number.isFinite) && crest-start>=6 && crest-tip>=3,
      '出屏爪痕上缘过平，或细尾未回落');
    await seekFrame('outward',t+7,1,'深色');
    const hand=await page.evaluate(side=>{
      // 分别量腕甲和最外侧指背的蓝色上缘，避开中间横穿掌背的刀光。
      const {data,width}=ctx.getImageData(480,256,1120,512);
      const origin=side>0 ? 194 : 226;
      const top=Array(width).fill(Infinity);
      let left=Infinity,right=-Infinity;
      for(let dy=-180;dy<0;dy++) for(let dx=230;dx<=500;dx++) {
        const i=((origin+dy)*width+602-dx*side)*4,r=data[i],g=data[i+1],b=data[i+2];
        if(b<=105 || b<=r+40 || b<=g+10) continue;
        left=Math.min(left,dx);right=Math.max(right,dx);top[dx]=Math.min(top[dx],dy);
      }
      const cuff=Math.min(...top.slice(left,left+36)),finger=Math.min(...top.slice(right-35,right+1));
      return {span:right-left+1,tilt:finger-cuff};
    },side);
    console.log('F'+(t+7)+' 出屏收势',hand);
    assert(hand.span>=115 && hand.span<=145,'出屏收势手掌尺寸异常');
    assert(Math.abs(hand.tilt)<=12,'出屏收势掌背过斜或指背位置异常');
  }
  for(const id of ['outward']) {
    const samples=[[41,2,'深色'],[42,2,'深色'],[43,2,'腐化'],[48,4,'浅色'],[51,4,'深色'],
      [88,4,'深色'],[89,4,'深色'],[135,2,'腐化'],[136,2,'腐化'],[183,1,'深色'],[342,2,'浅色'],[577,2,'深色']];
    const images=new Map();
    for(const shot of [...samples,...samples.slice().reverse()]) {
      await seekFrame(id,...shot);
      const image=Buffer.from((await page.evaluate(()=>canvas.toDataURL())).split(',')[1],'base64');
      if(images.has(shot)) assert(image.equals(images.get(shot)),id+' 倒序跳转不一致 F'+shot[0]);
      else {
        images.set(shot,image);
        writeFileSync(join(dir,`${id}-F${shot[0]}-x${shot[1]}.png`),image);
      }
    }
  }
  await seekFrame('outward',0,2,'腐化');
  const stats=await page.evaluate(()=>new Promise(resolve=>{
    const began=performance.now(),frames=new Set();
    let lastTime=began,maxGap=0;
    setLoop(false);restart();
    function record(){
      const now=performance.now();
      if(previousFrame && !frames.has(previousFrame)) {
        maxGap=Math.max(maxGap,now-lastTime);lastTime=now;frames.add(previousFrame);
      }
      if((!playing && previousFrame===sceneKey()+599) || now-began>14000)
        resolve([frames.size,Math.round(now-began),Math.round(maxGap),previousFrame]);
      else requestAnimationFrame(record);
    }
    requestAnimationFrame(record);
  }));
  await browser.close();
  console.log('原速显示帧数、耗时与最长间隔（毫秒）、末帧',stats);
  assert(stats[0]>200 && stats[1]<12500 && stats[3]==='dracoClaw/outward/599');
  assert.deepEqual(errors,[]);
})();
