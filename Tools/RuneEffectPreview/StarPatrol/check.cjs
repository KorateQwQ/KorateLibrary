// 两种敌人共用时间轴。切换前后对照同一帧，并覆盖追逐期间两次换边。
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const out=path.resolve(__dirname,'../../../.vissandbox/pursuit');
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 const p=await browser.newPage({viewport:{width:1536,height:864},reducedMotion:'reduce'});
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 const wait=t=>p.waitForFunction(t=>typeof previousFrame!=='undefined'&&previousFrame===sceneKey()+t,t);
 const click=name=>p.getByRole('button',{name,exact:true}).click();
 const snap=async(name)=>{
   const uri=await p.evaluate(()=>{const c=document.createElement('canvas');c.width=960;c.height=512;
    c.getContext('2d').drawImage(canvas,0,0,960,512);return c.toDataURL()});
   fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(uri.split(',')[1],'base64'));return uri;
 };
 for(const [id,alt,frames] of [['starPatrol','训练靶',[0,8,28,79,99,155,166,174,175,176,186,211,244,385,432,445,459,468,469,476,493,582,583,588,594,600,606,607,614,659]],
   ['prismCrown','群怪',[0,123,266,313,320,329,369,525,564,605,770,842,1154]],['swordCourt',null,[197,210,225,300,390]]]){
  await p.goto('http://127.0.0.1:53174/?target=fishron&test='+id+'#'+id);await wait(0);
  if(alt) assert.equal(await p.evaluate(()=>enemy.id),'fishron');
  assert.equal(await p.evaluate(()=>zoom),1);
  await p.evaluate(()=>setView(2));await wait(0);
  if(id==='starPatrol' && !process.argv.includes('--frames')){
   const stats=await p.evaluate(async()=>{
    let t0=performance.now(),last=t0,gap=0,shown=0,prev='';setLoop(false);restart();
    while(playing || previousFrame!==sceneKey()+(end()-1)){
     await new Promise(requestAnimationFrame);const now=performance.now();
     if(prev!==previousFrame){shown++;gap=Math.max(gap,now-last);last=now;prev=previousFrame;}
     if(now-t0>15000)throw Error('巡星播放超时');
    }
    return {ms:performance.now()-t0,gap,shown,total:end(),expected:end()*1000/catalog.fps};
   });console.log('巡星追逐',stats);
   assert.ok(Math.abs(stats.ms-stats.expected)<250 && stats.gap<180 && stats.shown>=stats.total*.7);
  }
  for (const t of frames){
   await p.evaluate(t=>seek(t),t);await wait(t);
   const image=await snap(id+t);
   if(!alt) continue;
   await click(alt);await wait(t);
   assert.equal(await p.evaluate(()=>camera.scroll),id==='starPatrol'?undefined:null);
   assert.notEqual(await snap(id+'-alt'+t),image);
   await click('猪鲨');await wait(t);assert.equal(await snap(id+t),image);
  }
  if(!alt) continue;
  if(id==='starPatrol') {
   const go=async t=>{await p.evaluate(t=>seek(t),t);await wait(t)};
   assert.ok(await p.locator('#dash').isVisible());
   // 后撤时喷焰朝左，右侧无炮群与弹道，分上下两条窄带检查翼尖历史轨迹。
   await p.evaluate(()=>setBackground('深色'));await go(600);
   const lines=await p.evaluate(()=>[350,562].map(y=>{
    const rgba=ctx.getImageData(570,y,58,42).data;
    let lit=0;
    for(let i=0;i<rgba.length;i+=4) if(rgba[i+2]>68 && rgba[i+1]>40) ++lit;
    return lit;
   }));
   assert.ok(lines.every(x=>x>15),'缺少翼尖拖尾 '+lines);
   await snap('wake600');await go(659);await snap('rest659');
   await p.evaluate(()=>setBackground('浅色'));await go(594);await snap('light594');
   await p.evaluate(()=>setBackground('腐化'));
   await go(99);const cruise=await snap('normal99');
   await go(84);const normal=await snap('normal84');
   await go(76);await p.keyboard.press('x');await wait(76);
   await go(84);const burst=await snap('dash84');assert.notEqual(burst,normal);
   await p.keyboard.press('x');assert.deepEqual(await p.evaluate(()=>dashFrames),[76]);
   await go(99);assert.notEqual(await snap('dash99'),cruise);
   await go(100);await snap('dash100');
   await go(111);await snap('dash111');
   await go(175);await p.keyboard.press('x');await wait(175);
   await go(181);await snap('dash181');
   assert.deepEqual(await p.evaluate(()=>dashFrames),[76,175]);
   await go(84);assert.equal(await snap('replay84'),burst);
   await click(alt);await wait(84);assert.ok(await p.locator('#dash').isHidden());
   await p.keyboard.press('x');await click('猪鲨');await wait(84);
   assert.equal(await snap('return84'),burst);
   await p.keyboard.press('r');await go(84);assert.equal(await snap('reset84'),normal);
   console.log('巡星手动冲刺、冷却、倒放、换靶和重播复位通过');
  }
  const shotName=id==='starPatrol'?'绕顶':'折射';
  await click(shotName);const t=id==='starPatrol'?445:525;
  await p.evaluate(t=>seek(t),t);await wait(t);
  await p.screenshot({path:path.join(out,id+'.png')});
  await p.evaluate(()=>setView(4));await wait(t);
  await click(alt);await wait(t);assert.deepEqual(await p.evaluate(()=>[shot.name,zoom,position]),[shotName,4,t]);
  await snap(id+'-detail');
  await click('猪鲨');await wait(t);await snap(id+'-chase-detail');
  console.log(id,'敌人切换、原帧复现、片段与倍率保持通过');
 }
 assert.deepEqual(errors,[]);await browser.close();
})();
