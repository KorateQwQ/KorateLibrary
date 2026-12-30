// 从本机 FNA 取样，网页和离线动图共享同一套绘制。仅将预乘色叠到底色，保持 2×2 原画格。
const assert = require('node:assert/strict');
const { once } = require('node:events');
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
const { chromium } = require('playwright');
const root = path.resolve(__dirname,'../../../.vissandbox/draco');
const url = 'http://127.0.0.1:'+Number(process.argv[2] || 53174);
const file = name=>path.join(root,name);
const dark = [25,26,36];
fs.mkdirSync(root,{recursive:true});

function crop(data,w,h,dx,dy) {
  const arr = new Uint8ClampedArray(w*h*3);
  for (let i=0;i<arr.length;i+=3) arr.set(dark,i);
  for (let i=0;i<data.length;) {
    let q=data[i++],n=data[i++];
    for (let j=0;j<n;j++,q++) {
      const x=q%960-480+w/2-dx, y=Math.floor(q/960)-256+h/2-dy;
      const rgba=data[i++];
      if (x<0 || y<0 || x>=w || y>=h) continue;
      const p=(y*w+x)*3,a=1-(rgba>>>24)/255;
      arr[p]=(rgba&255)+dark[0]*a;
      arr[p+1]=(rgba>>>8&255)+dark[1]*a;
      arr[p+2]=(rgba>>>16&255)+dark[2]*a;
    }
  }
  return Buffer.from(arr);
}

async function share(id) {
  const turn=id==='dracoTurn';
  const name=turn?'Turn':'Draco';
  const moments=turn ? [42,112,120,129,137,146,212,309] : [12,242];
  const stills=[];
  const scene=JSON.parse((await (await fetch(url+'/catalog.js')).text()).trim()
    .replace(/^window.previewCatalog = /,'').replace(/;$/,''))
    .effects.find(e=>e.id==='draco').acts.find(e=>e.id===id);
  assert.deepEqual([scene.width,scene.height,scene.length],[960,512,360]);
  const socket = new WebSocket(url.replace('http:','ws:')+'/render',{headers:{Origin:url}});
  socket.binaryType='arraybuffer';
  await once(socket,'open');
  async function read(t) {
    const reply=once(socket,'message');
    socket.send(id+'/idle/'+t);
    return new Uint32Array((await reply)[0].data);
  }
  const frames=[],hold=turn?122:12,fly=turn?310:242;
  const w=544,h=280, delays=[];
  let hover,cruise,margin=Infinity;
  for (let t=0;t<scene.length;t++) {
    const data=await read(t);
    let body=0;
    for(let i=0;i<data.length;) {
      let q=data[i++],n=data[i++];
      for(let j=0;j<n;j++,q++) {
        if(data[i++]>>>24<250) continue;
        const x=q%960-480,y=Math.floor(q/960)-256;
        margin=Math.min(margin,240-Math.abs(x),128-Math.abs(y));
        ++body;
      }
    }
    assert(body>5400 && margin>0,'实体越界或缺图，第 '+t+' 帧');
    if(t===hold) hover=data;
    if(t===fly) cruise=data;
    if(moments.includes(t)) {
      stills.push({input:crop(data,452,254,0,0),left:(stills.length%2)*454,top:Math.floor(stills.length/2)*256,
        raw:{width:452,height:254,channels:3}});
    }
    if(t%2===0) {
      frames.push(crop(data,w,h,0,0));
      const k=delays.length;
      delays.push(Math.round((k+1)*100/3)-Math.round(k*100/3));
    }
  }
  assert.deepEqual(await read(fly),cruise);
  assert.deepEqual(await read(hold),hover);
  socket.close();
  await once(socket,'close');
  console.log('360 帧，4× 镜头实体最小边距',margin,'世界像素，倒序定位通过');
  const raw={width:w,height:h,channels:3};
  const movie = Buffer.concat(frames);
  await sharp(movie,{raw:{...raw,height:h*frames.length,pageHeight:h}})
    .webp({lossless:true,effort:2,loop:0,delay:delays}).toFile(file(name+'.webp'));
  const info=await sharp(file(name+'.webp'),{animated:true}).metadata();
  assert.equal(info.pages,180);
  assert.equal(info.delay.reduce((a,b)=>a+b,0),6000);
  await sharp({create:{width:906,height:stills.length/2*256-2,channels:3,background:'#34374c'}})
    .composite(stills).png().toFile(file(turn?'Turn.png':'Flight.png'));
  if(turn) {
    const out=await sharp(file('Turn.png')).extract({left:0,top:256,width:906,height:510}).png().toBuffer();
    await sharp(out).png().toFile(file('Corner.png'));
  }
}

async function player(id) {
  const browser=await chromium.launch({channel:'chrome',headless:true});
  const page=await browser.newPage({viewport:{width:1600,height:960},reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if (/\.webp|\/frames\//.test(r.url())) errors.push(r.url());});
  await page.goto(url+'/#'+id);
  const wait=t=>page.waitForFunction(([id,t])=>typeof previousFrame!=='undefined' && previousFrame===id+'/idle/'+t,[id,t]);
  await wait(0);
  assert.equal(await page.evaluate(()=>zoom),4);
  for (const [t,z,bg] of [[12,1,'深色'],[122,4,'浅色'],[242,4,'腐化']]) {
    await page.evaluate(([t,z,bg])=>{setView(z); setBackground(bg); seek(t);},[t,z,bg]);
    await wait(t);
    const data=await page.evaluate(()=>canvas.toDataURL());
    fs.writeFileSync(file(id+'-View-'+t+'.png'),Buffer.from(data.split(',')[1],'base64'));
  }
  await page.evaluate(()=>{setBackground('深色');setLoop(false);restart();});
  const stats=await page.evaluate(()=>new Promise(resolve=>{
    const t0=performance.now(),frames=new Set();
    function sample() {
      if(previousFrame.startsWith(sceneKey())) frames.add(previousFrame);
      if(!playing || performance.now()-t0>10000) resolve([frames.size,Math.round(performance.now()-t0),previousFrame]);
      else requestAnimationFrame(sample);
    }
    sample();
  }));
  await wait(359);
  await page.close();
  await browser.close();
  console.log('原速播放，实际显示帧数、毫秒、结束帧',stats);
  assert(stats[0]>120 && stats[1]<8500);
  assert.deepEqual(errors,[]);
}
(async()=>{
  for(const id of ['dracoTurn','draco']) {
    console.log(id);
    await share(id);
    await player(id);
  }
})();
