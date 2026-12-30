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
  await wait('fishron',0);
  assert.deepEqual(await page.evaluate(()=>[zoom,end(),activeMarks()]),
    [2,600,[42,89,136,183,230,277,342,389,436,483,530,577]]);
  await page.keyboard.press('Shift+ArrowRight');
  await wait('fishron',42);
  async function seekFrame(id,t,z,bg){
    await page.evaluate(([id,t,z,bg])=>{
      if(id!==enemy.id) selectEnemy(effect.enemies.find(e=>e.id===id));
      setBackground(bg);setView(z);seek(t);
    },[id,t,z,bg]);
    await wait(id,t);
  }
  async function probe(t){
    await seekFrame('fishron',t,1,'深色');
    return page.evaluate(()=>{
      // 以 960×512 中景的左上角为原点，采样三道刀光分开的截面和爪尖两端。
      const {data,width}=ctx.getImageData(480,256,960,512);
      let raised=0,landed=0,tail=0,head=0,wide=0,run=0;
      for(let y=70;y<430;y++) for(let x=220;x<840;x++) {
        const i=(y*width+x)*4,r=data[i],g=data[i+1],b=data[i+2];
        const gold=r>185 && g>90 && r>b+25;
        if(x===480) {
          if(gold) run++;
          else {if(run>=10) wide++;run=0;}
        }
        if(!gold) continue;
        if(x<460 && y<230) raised++;
        if(x>680 && y>275) landed++;
        if(x>=385 && x<=515 && y<300) tail++;
        if(x>620) head++;
      }
      return {raised,landed,tail,head,wide};
    });
  }
  const ready=await probe(41),hit=await probe(42),shrink=await probe(48),clear=await probe(61);
  assert(ready.raised>350 && ready.head===0 && ready.wide===0,'抬腕阶段提前出刃或失去爪形');
  assert(hit.wide===3 && hit.landed>800 && hit.tail>4000,'出击首帧不在终点或缺完整三刃');
  assert(shrink.tail<hit.tail*.1 && shrink.head>hit.head*.45,'刀光没有从起点向爪尖收回');
  assert(clear.head===0 && clear.wide===0,'收刀后仍有热刃残留');
  console.log('抬手、整刃、收刀、清场',ready,hit,shrink,clear);
  for(const id of ['fishron','pass','group']) {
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
  await seekFrame('pass',0,2,'腐化');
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
  assert(stats[0]>200 && stats[1]<12500 && stats[3]==='dracoClaw/pass/599');
  assert.deepEqual(errors,[]);
})();
