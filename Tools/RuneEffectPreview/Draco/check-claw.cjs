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
  await page.keyboard.press('Shift+ArrowRight');
  await wait('outward',42);
  async function seekFrame(id,t,z,bg){
    await page.evaluate(([id,t,z,bg])=>{
      if(id!==enemy.id) selectEnemy(effect.enemies.find(e=>e.id===id));
      setBackground(bg);setView(z);seek(t);
    },[id,t,z,bg]);
    await wait(id,t);
  }
  async function probe(t,side){
    await seekFrame('fishron',t,1,'深色');
    return page.evaluate(side=>{
      const {data,width}=ctx.getImageData(480,256,960,512);
      // 按命中帧固定取景，dx 朝收势手为正，dy 向下。亮芯阈值排除刃间的橙色薄焰。
      const center=602,origin=side>0 ? 194 : 226;
      const gold=(r,g,b)=>r>132 && g>68 && r>b+25;
      const edge=dy=>{
        for(let dx=-110;dx<0;dx++) {
          const i=((origin+dy)*width+center-dx*side)*4;
          if(data[i]>=240 && data[i+1]>=205) return dx;
        }
        return null;
      };
      const cut=(dx,top,bottom,thin=false)=>{
        const spans=[];
        let run=0;
        for(let dy=top;dy<=bottom;dy++) {
          const i=((origin+dy)*width+center-dx*side)*4;
          if(thin ? gold(data[i],data[i+1],data[i+2]) : data[i]>240 && data[i+1]>211) run++;
          else {
            if(run>=(thin ? 1 : 5)) spans.push(run);
            run=0;
          }
        }
        return spans;
      };
      let raised=0,landed=0,cuff=0,tail=0,head=0,bend=0;
      for(let dy=-145;dy<235;dy++) for(let dx=-175;dx<315;dx++) {
        const i=((origin+dy)*width+center-dx*side)*4,r=data[i],g=data[i+1],b=data[i+2];
        if(b>105 && b>r+40 && b>g+10) {
          if(dx>155 && dy>105) raised++;
          if(dx>75 && dx<285 && dy>-65 && dy<95) landed++;
          if(dx>150 && dx<200 && dy>-45 && dy<45) cuff++;
        }
        if(!gold(r,g,b)) continue;
        if(dx>35 && dx<170 && dy>100) tail++;
        if(dx>52 && dx<165 && dy>-75 && dy<63 && r>185) head++;
        if(dx< -46 && dy>58 && dy<130) bend++;
      }
      const outward=cut(75,77,207,true),returning=cut(160,-75,75),hand=cut(180,-75,75);
      return {raised,landed,cuff,tail,head,bend,outward,returning,hand,curve:[70,94,118].map(edge)};
    },side);
  }
  for(const [t,side] of [[42,1],[89,-1]]) {
    const ready=await probe(t-1,side),hit=await probe(t,side),peak=await probe(t+3,side);
    const shrink=await probe(t+7,side),clear=await probe(t+19,side);
    console.log('F'+t+' 抬手、折返、掌前、收刀、清场',ready,hit,peak,shrink,clear);
    const [above,middle,below]=hit.curve;
    assert(hit.curve.every(Number.isFinite) && Math.min(above,below)-middle>=3 &&
      Math.max(above,below)-middle<=9,'外爪白边在转弯处变平或出现折角');
    assert(ready.raised>2000 && ready.cuff===0 && ready.head===0,'抬腕阶段提前出刃或失去爪形');
    assert(hit.raised===0 && hit.landed>800 && shrink.landed>3000 && shrink.cuff>300,'落爪时手掌或腕甲位置异常');
    assert(hit.outward.length===3 && hit.bend>850 && peak.head>1800,'缺少三道去程、外侧转弯或回勾');
    const blades=peak.hand.filter(n=>n>=12);
    assert(blades.length===3 && Math.min(...blades)>3*Math.max(...hit.outward),'三道近刃未加宽盖住掌前');
    assert(shrink.returning.length===3 && Math.max(...shrink.returning)<Math.min(...blades),'回扫收细时缺刃或没有收窄');
    assert(hit.tail>450 && peak.tail<hit.tail*.2 && peak.bend<hit.bend*.2 && shrink.tail<hit.tail*.1,
      '折返段没有先于近刃退场');
    assert(clear.head===0 && clear.bend===0 && !clear.outward.length && !clear.returning.length && !clear.hand.length,
      '收刀后仍有热刃残留');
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
  for(const id of ['fishron','pass','group','outward']) {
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
