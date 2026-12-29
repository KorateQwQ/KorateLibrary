const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const out=path.resolve(__dirname,'../../../.vissandbox/prism-crown/chase');
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true});
 const p=await b.newPage({viewport:{width:1920,height:1080},reducedMotion:'reduce'});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const wait=t=>p.waitForFunction(t=>typeof previousFrame!=='undefined' && previousFrame==='prismCrown/fishron/'+t,t);
 for(const [name,frames] of [
  ['展翼',[0,12,24,32,44,72,87]],
  ['单挂',[123,124,125,126,129,130,138,145,160,162,166,196,202,208,216,228]],
  ['折光',[263,266,268,271,278,279,282,297,306,310,314,318,319,320,321,326,330,336,368,370]],
  ['雪崩',[746,756,759,761,764,769,770,771,775,784,812,828,842,843,844,856,869,881]],
  ['串联',[1094,1125,1126,1127,1139,1154,1179,1201,1232,1242,1250,1260,1307]],
  ['折射',[525,556,564,569,604,610]]
 ]){
  await p.goto('http://127.0.0.1:53174/?shot='+name+'#prismCrown');
  await p.waitForFunction(()=>typeof previousFrame!=='undefined' && previousFrame===sceneKey()+start());
  assert.equal(await p.evaluate(()=>shot.name),name);
  await p.evaluate(()=>setView(2));
  await p.waitForFunction(()=>previousFrame===sceneKey()+start());
  const stats=await p.evaluate(async()=>{
   const shown=new Set(),first=performance.now(),duration=(end()-start())*1000/catalog.fps;
   let gap=0,at=first;setLoop(false);restart();
   while(playing||previousFrame!==sceneKey()+(end()-1)){
    await new Promise(requestAnimationFrame);const now=performance.now();
    if(!shown.has(previousFrame)){shown.add(previousFrame);gap=Math.max(gap,now-at);at=now;}
    if(now-first>duration*2) throw Error('播放超时');
   }
   return {duration,ms:performance.now()-first,shown:shown.size,total:end()-start(),gap};
  });
  console.log(name,stats);
  assert.ok(Math.abs(stats.ms-stats.duration)<250 && stats.gap<180 && stats.shown>=stats.total*.7,name+' 原速播放异常');
  const sample=async(t,zoom=1,bg='腐化')=>{
   await p.evaluate(([t,z,bg])=>{seek(t);setView(z);setBackground(bg)},[t,zoom,bg]);await wait(t);
   const uri=await p.evaluate(()=>{const c=document.createElement('canvas');c.width=960;c.height=512;const g=c.getContext('2d');if(zoom===1)g.drawImage(canvas,-480,-256);else g.drawImage(canvas,0,0,960,512);return c.toDataURL()});
   return Buffer.from(uri.split(',')[1],'base64');
  };
  for(const t of frames)fs.writeFileSync(path.join(out,t+'.png'),await sample(t));
  if(name==='折光') {
    // 2× 追击，两次朝向相反的开火都应完整显示左右两扇主镜。
    for(const t of [266,368]) {
      await sample(t,2,'深色');
      const mirrors=await p.evaluate(()=>[280,1640].map(x=>{
        const {data}=ctx.getImageData(x-32,310,64,100);
        let bright=0;
        for(let i=2;i<data.length;i+=4) if(data[i]>165) bright++;
        return bright;
      }));
      assert.ok(mirrors.every(n=>n>300),'折光 2× 双镜取景异常 F'+t+' '+mirrors);
    }
  }
  if(name==='单挂') {
    // 猪鲨 1× 暗底。采样镜口最上方短芒的白芯及其外侧，排除下方的主束。
    await sample(128,1,'深色');
    const [core,halo,far]=await p.evaluate(()=>[388,384,374].map(y=>{
      const row=ctx.getImageData(1100,y,11,1).data;
      let blue=0;
      for(let i=2;i<row.length;i+=4) blue+=row[i];
      return blue/11;
    }));
    assert.ok(core>220 && halo>far+40 && halo<core-60,'单挂镜口短芒需保留亮芯和渐弱的外晕');
  }
  const mid=frames[3];const ref=await sample(mid,2);
  await sample(frames[0],4,'深色');await sample(frames.at(-1),1,'浅色');
  assert.ok(ref.equals(await sample(mid,2)),'倒放位置或背景变化');
 }
 assert.deepEqual(errors,[]);await b.close();
})();
