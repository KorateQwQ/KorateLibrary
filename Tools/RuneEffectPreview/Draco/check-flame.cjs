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
  for(const id of ['group','fishron','pass']) {
    const frames=new Map();
    const shots=[[48,4,'浅色'],[60,4,'腐化'],[62,4,'腐化'],[66,2,'腐化'],[72,4,'深色'],
      [96,2,'深色'],[113,2,'腐化'],[132,2,'腐化'],[134,2,'深色'],[171,2,'腐化'],
      [205,4,'深色'],[209,2,'深色'],[220,2,'深色'],[250,2,'腐化'],[363,4,'腐化'],[424,1,'腐化'],[470,2,'深色']];
    for(const [t,z,bg] of shots) {
      const data=await draw(t,z,bg,id);
      fs.writeFileSync(path.join(out,id+'-'+t+'.png'),data);
      frames.set(t,data);
    }
    for(const [t,z,bg] of shots.reverse()) assert(frames.get(t).equals(await draw(t,z,bg,id)),id+' 跳转错帧 '+t);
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
