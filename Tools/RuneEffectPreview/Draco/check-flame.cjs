// 使用本机实时渲染。切换目标和镜头后逆序跳转，检查火团世界坐标与锁向重放。
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const out=path.resolve(__dirname,'../../../.vissandbox/draco/starfire');
const url='http://127.0.0.1:'+Number(process.argv[2]||53174)+'/?target=pass#dracoFlame';
fs.mkdirSync(out,{recursive:true});
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  const page=await browser.newPage({viewport:{width:1600,height:940},reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(/\.webp|\/frames\//.test(r.url())) errors.push(r.url());});
  await page.goto(url);
  const wait=(name,t)=>page.waitForFunction(([name,t])=>typeof previousFrame!=='undefined'&&
    previousFrame==='dracoFlame/'+name+'/'+t,[name,t]);
  await wait('pass',0);
  assert.equal(await page.evaluate(()=>zoom),2);
  const draw=async (t,z,bg,name)=>{
    await page.evaluate(([t,z,bg,name])=>{
      if(enemy.id!==name) selectEnemy(effect.enemies.find(e=>e.id===name));
      setView(z); setBackground(bg); seek(t);
    },[t,z,bg,name]);
    await wait(name,t);
    const data=await page.evaluate(()=>canvas.toDataURL());
    return Buffer.from(data.split(',')[1],'base64');
  };
  // 穿身演示的 2× 深色画面。分别取起喷前方、上颌外侧和收火后的余星。
  const probe=async rect=>page.evaluate(rect=>{
    const pixels=ctx.getImageData(...rect).data;
    let amber=0,blue=0,white=0;
    for(let i=0;i<pixels.length;i+=4) {
      const r=pixels[i],g=pixels[i+1],b=pixels[i+2];
      if(r>220 && r>b+60 && g>80) amber++;
      if(b>200 && b>r+50) blue++;
      if(Math.min(r,g,b)>200) white++;
    }
    return {amber,blue,white};
  },rect);
  for(const id of ['group','fishron','pass']) {
    const frames=new Map();
    const shots=[[48,4,'浅色'],[60,4,'腐化'],[62,4,'腐化'],[66,2,'腐化'],[72,4,'深色'],
      [96,2,'深色'],[113,2,'腐化'],[132,2,'腐化'],[134,2,'深色'],[171,2,'腐化'],
      [205,4,'深色'],[209,2,'深色'],[220,2,'深色'],[250,2,'腐化'],[363,4,'腐化'],[424,1,'腐化'],[470,2,'深色']];
    if(id==='pass') shots.splice(1,0,[55,2,'深色'],[58,2,'深色'],[59,4,'浅色'],[68,4,'深色'],[358,4,'深色']);
    for(const [t,z,bg] of shots) {
      const data=await draw(t,z,bg,id);
      if(id==='pass') {
        if(t===55 || t===58) {
          const {amber,white}=await probe([1000,410,205,100]);
          assert(t===55 ? amber+white===0 : amber>500 && white>500,'520g 起喷时机或白芯金边异常');
        }
        if(t===96) {
          const {blue,white}=await probe([860,304,170,136]);
          assert(blue>8 && white>8 && blue+white<150,'龙口上方应只有零星青白反冲');
        }
        if(t===209 || t===220) {
          const {blue,white}=await probe([1360,365,108,116]);
          assert(t===209 ? blue>0 : blue+white===0,'停火后龙口余星滞留异常');
        }
      }
      fs.writeFileSync(path.join(out,id+'-'+t+'.png'),data);
      frames.set(t,data);
    }
    for(const [t,z,bg] of shots.reverse()) assert(frames.get(t).equals(await draw(t,z,bg,id)),id+' 跳转错帧 '+t);
  }
  // 原先两簇之间的空档。检查热流下沿以外的金边，避免把蓝焰内的亮芯算作连续喷射。
  for(let t=61;t<=66;t++) {
    await draw(t,2,'深色','pass');
    const {amber,white}=await probe([1000,435,204,75]);
    assert(amber>700 && white>700,'520g 侧刺中断 F'+t);
  }
  await page.evaluate(()=>{setView(2);setBackground('腐化');setLoop(false);restart();});
  const stats=await page.evaluate(()=>new Promise(resolve=>{
    const t0=performance.now(),frames=new Set();
    let prev='',last=t0,worst=0;
    function sample(){
      const now=performance.now();
      if(previousFrame.startsWith(sceneKey())&&prev!==previousFrame){
        frames.add(previousFrame);prev=previousFrame;worst=Math.max(worst,now-last);last=now;
      }
      if(!playing||now-t0>14000) resolve([frames.size,Math.round(now-t0),Math.round(worst),previousFrame]);
      else requestAnimationFrame(sample);
    }
    sample();
  }));
  await wait('pass',599);
  await browser.close();
  console.log('星辰龙炎，三种目标倒序通过。原速不同帧数、耗时和最大间隔（毫秒）、末帧',stats);
  assert.deepEqual(errors,[]);
  assert(stats[0]>200 && stats[1]<12500);
})();
