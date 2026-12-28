// 实际播放器 + 本机 FNA。只保存静态 PNG；相同时刻跳回后，逐像素比较画布。
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { values } = require('node:util').parseArgs({options:{
  port:{type:'string',default:'53174'}, frames:{type:'string'}, play:{type:'boolean'}, light:{type:'boolean'}, dark:{type:'boolean'}
}});
const root = path.resolve(__dirname,'../../../.vissandbox/sword-court/checks');
const background = values.light ? '浅色' : values.dark ? '深色' : '腐化';
fs.mkdirSync(root,{recursive:true});

// 逐拍只检查即时返回的边缘，连同零 Alpha 的加色像素一起测，不保存序列。
async function checkEdges(origin,{width,height,length,id,shots,courtDrop,courtPlant,courtFirstHit,courtFinish,track}) {
  const socket = new WebSocket(origin.replace('http:', 'ws:')+'/render',{headers:{Origin:origin}});
  socket.binaryType = 'arraybuffer';
  const {once} = require('node:events');
  await once(socket,'open');
  const rain = shots.find(s=>s.name==='天坠'), weave = shots.find(s=>s.name==='穿斩'), court = shots.find(s=>s.name==='剑阵');
  const last = rain.start+3*(weave.start-rain.start);
  let peak=0, at=0, rise=0, fall=0, pierce=0, lift=0, plunge=0;
  for(let t=0; t<length; ++t) {
    const reply = once(socket,'message');
    socket.send(`${id}/idle/${t}`);
    const data = new Uint32Array((await reply)[0].data);
    for(let i=0;i<data.length;) {
      let index=data[i++], count=data[i++];
      for(let k=0;k<count;++k,++index) {
        const pixel=data[i++];
        if(!pixel || index>=width && index<width*(height-1) && index%width>0 && index%width<width-1) continue;
        const value=Math.max(pixel&255,pixel>>>8&255,pixel>>>16&255,pixel>>>24);
        // 天坠只允许从上沿发射和进入、从目标下方穿出。背剑不能从左下重新飞入。
        const x=index%width, top=index<width;
        // 开阵先飞离玩家头顶，再从敌人上方入场；仅放行这两次实际穿过上沿的剑光。
        if (top && t>=court.start && t<courtPlant) {
          if (t<courtDrop && x>width*.16 && x<width*.49) { if (value>120) ++lift; continue; }
          if (t>=courtDrop && x>width*.39 && x<width*.71) { if (value>120) ++plunge; continue; }
        }
        const flying=t>=rain.start && t<weave.start || t>=weave.end && t<court.start ||
          t>=court.end+weave.end-weave.start && t<last;
        if(flying && x>0 && x<width-1) {
          // 冲刺最近时斜剑从中央偏左穿出，严格区分背翼所在的左下角。
          if (!top && (track[t][0]<width/2 ? x>width*.62 : x<width*.38)) assert.ok(value<10,`第 ${t} 帧出现下沿回剑`);
          if(t<rain.end && value>120) {
            if(top && x<width/2) ++rise;
            if(top && x>=width/2) ++fall;
            if(!top && x>=width/2) ++pierce;
          }
          continue;
        }
        // 旧裂痕和终斩迸出的碎片会从右侧滑出。剑身两端另由宿主逐帧检查。
        if(x===width-1 && t>=courtFirstHit && t<courtFinish+20 && value<(t<courtFinish ? 40 : 128)) continue;
        if(value>peak) { peak=value; at=t; }
      }
    }
  }
  socket.close();
  console.log('上升、入场、贯穿越界像素',rise,fall,pierce,'其余边缘通道峰值',peak,'帧',at);
  assert.ok(rise && fall && pierce,'天坠没有真正穿出画面');
  console.log('剑阵升空、聚束落剑越界像素',lift,plunge);
  assert.ok(lift && plunge,'剑阵没有从画外落下');
  assert.ok(peak<10,'活动区裁掉了可见光');
}

(async()=>{
  const browser = await chromium.launch({channel:'chrome',headless:true});
  const page = await browser.newPage({viewport:{width:1920,height:1080},reducedMotion:'reduce'});
  const errors = [], sent = [];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{ if (/\.webp|\/frames\//.test(r.url())) errors.push(r.url()); });
  page.on('websocket',s=>s.on('framesent',e=>sent.push(e.payload)));
  const wait = t=>page.waitForFunction(t=>window.previewLive && typeof previousFrame!=='undefined' && previousFrame===sceneKey()+t,t);
  const start = performance.now();
  const origin = `http://127.0.0.1:${Number(values.port)}`;
  await page.goto(origin+'/#swordCourt');
  await wait(0);
  console.log('首帧',Math.round(performance.now()-start),'ms');
  assert.deepEqual(sent,['swordCourt/idle/0']);
  assert.equal(await page.locator('#title').innerText(),'万仞');
  assert.equal(await page.evaluate(()=>zoom),2);
  await page.evaluate(bg=>{setView(1); setBackground(bg);},background);
  await wait(0);
  async function image(t) {
    await page.evaluate(t=>seek(t),t);
    await wait(t);
    const uri = await page.evaluate(()=>{
      const crop = document.createElement('canvas');
      crop.width = effect.width; crop.height = effect.height;
      crop.getContext('2d').drawImage(canvas,(effect.width-canvas.width)/2,(effect.height-canvas.height)/2);
      return crop.toDataURL();
    });
    return Buffer.from(uri.split(',')[1],'base64');
  }
  const {courtPlant,courtCut,courtFinish,samples} = await page.evaluate(()=>effect);
  const ticks = values.frames?.split(',').map(Number) ?? samples;
  const reference = await image(courtCut);
  if (background==='腐化') {
    // 取左侧远离角色的地表。验证近景相对天幕移动，跳回时恢复同一块地表。
    const pan=await page.evaluate(()=>{
      const start=effect.shots.find(s=>s.name==='穿斩').start;
      const grid=v=>2*Math.round(v/2);
      const dx=grid(effect.scroll[start][0])-grid(effect.scroll[start+8][0]);
      const dy=grid(effect.scroll[start][1])-grid(effect.scroll[start+8][1]);
      return {start,dx,dy};
    });
    assert.ok(pan.dx>100,'穿斩镜头未随撤退前进');
    const sample=(x,y)=>page.evaluate(([x,y])=>Array.from(ctx.getImageData(x,y,120,80).data),[x,y]);
    await image(pan.start);
    const initial=await sample(150,827);
    await image(pan.start+8);
    assert.ok((await sample(150,827)).some((v,i)=>v!==initial[i]),'近景停在原地');
    const moved=await sample(150+pan.dx,827+pan.dy);
    assert.ok(moved.filter((v,i)=>v===initial[i]).length>initial.length*.9,'近景和世界移动不一致');
    await image(pan.start);
    assert.deepEqual(await sample(150,827),initial,'回看时近景未复原');
  }
  for (const t of ticks) fs.writeFileSync(path.join(root,`${background}-${t}.png`),await image(t));
  await image(0);
  assert.ok(reference.equals(await image(courtCut)),'重复定位改变了剑阵');
  if (values.dark) {
    // 六张原生裁片，只在图外标注出处，不重画特效。无需录像或预烘焙序列。
    const pieces = [
      ['单翼 · 御剑',103,-222,439], ['天坠',223,-29,477], ['逐剑双斩',487,102,507],
      ['剑阵 · 聚束贯穿',courtPlant+3,10,542], ['空间切割',courtCut,40,510], ['终斩',courtFinish+5,130,525]
    ];
    const layers = [];
    for (const [name,frame,cx,cy] of pieces) {
      await page.evaluate(frame=>seek(frame),frame);
      await wait(frame);
      layers.push(await page.evaluate(({cx,cy})=>{
        const tile=document.createElement('canvas');
        tile.width=700; tile.height=530;
        tile.getContext('2d').drawImage(canvas,350-cx-canvas.width/2,265-cy-(canvas.height-effect.height)/2);
        return tile.toDataURL();
      },{cx,cy}));
    }
    const sheet = await page.evaluate(async({layers,pieces})=>{
      const sheet=document.createElement('canvas');
      sheet.width=2104; sheet.height=1164;
      const brush=sheet.getContext('2d');
      brush.fillStyle='#383d51'; brush.fillRect(0,0,sheet.width,sheet.height);
      for(let i=0;i<layers.length;++i) {
        const [title,tick] = pieces[i];
        const x=i%3*702,y=Math.floor(i/3)*583;
        const image=new Image(); image.src=layers[i]; await image.decode();
        brush.drawImage(image,x,y+51);
        brush.fillStyle='#141621'; brush.fillRect(x,y,700,51);
        brush.font='20px Microsoft YaHei'; brush.fillStyle='#e0ebff'; brush.fillText(title,x+24,y+32);
        brush.font='16px Consolas'; brush.fillStyle='#a4b8de'; brush.fillText(String(tick).padStart(4,'0')+' F',x+615,y+31);
      }
      return sheet.toDataURL();
    },{layers,pieces});
    fs.writeFileSync(path.join(root,'../万仞-关键帧.png'),Buffer.from(sheet.split(',')[1],'base64'));
  }
  console.log(ticks.length,'张原生截图和倒放检查：',root);
  if (values.play) {
    await page.evaluate(t=>{seek(t); setView(2);},courtCut);
    await wait(courtCut);
    await page.screenshot({path:path.join(root,'player.png')});
    const paused = sent.length;
    for (const bg of ['浅色','深色',background]) {
      await page.evaluate(bg=>setBackground(bg),bg);
      await wait(courtCut);
    }
    assert.equal(sent.length,paused,'暂停切底色不应向 FNA 再请求一帧');
    await checkEdges(origin,await page.evaluate(()=>effect));
    await page.evaluate(()=>setView(4));
    for (const cut of await page.evaluate(()=>effect.shots)) {
      await page.locator('#shots button',{hasText:cut.name}).click();
      await wait(cut.start);
      await page.locator('#forward').click();
      await wait(cut.start+1);
      await page.locator('#scene').screenshot({path:path.join(root,`${cut.name}-detail.png`)});
    }
    // 截图回读会改变 Chrome 的画布加速策略。用新页面计时，避免把导图开销计入原速播放。
    await page.reload();
    await wait(0);
    await page.evaluate(bg=>{setView(2); setBackground(bg);},background);
    await page.locator('#shots button',{hasText:'完整'}).click();
    await wait(0);
    const result = await page.evaluate(async()=>{
      const now = ()=>performance.now();
      const first = now();
      let lastTick='', lastAt=first, shown=0, gap=0;
      setLoop(false); restart();
      while (playing || previousFrame!==sceneKey()+(effect.length-1)) {
        await new Promise(requestAnimationFrame);
        if (lastTick!==previousFrame) {
          lastTick=previousFrame; ++shown; gap=Math.max(gap,now()-lastAt); lastAt=now();
        }
        if (now()-first>30000) throw new Error('原速播放超时');
      }
      return {ms:now()-first,expected:effect.length*1000/catalog.fps,shown,gap,total:effect.length};
    });
    console.log('实时原速',result);
    assert.ok(Math.abs(result.ms-result.expected)<500 && result.shown>=result.total*.7 && result.gap<180);
    for (const key of ['blackSun','swordCourt','plaque','swordCourt']) {
      const since=performance.now();
      await page.locator('#effect').selectOption(key);
      await wait(0);
      assert.ok(performance.now()-since<500,'切换演出超时：'+key);
    }
    const court = await page.evaluate(()=>effect.shots.find(c=>c.name==='剑阵'));
    await page.goto(origin+'/?shot=剑阵#swordCourt');
    await wait(court.start);
    assert.deepEqual(await page.evaluate(()=>[effect.id,shot.name,zoom,start(),end()]),
      ['swordCourt',court.name,1,court.start,court.end]);
  }
  assert.deepEqual(errors,[]);
  await browser.close();
})();
