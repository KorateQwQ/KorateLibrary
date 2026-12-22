// 可选的离线浏览器回归。只读本机 file 页面，使用项目外安装的 Playwright 和 Chrome。
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const work = path.resolve(__dirname, '../../.vissandbox/rune-effect-preview');
const output = path.join(work,'checks');
const realtime = process.argv.includes('--live');
const web = 'http://127.0.0.1:53174/';
const address = file => file === web ? web : pathToFileURL(file).href;
const pageFile = path.join(__dirname,'index.html');
const bundled = path.join(work,'肉鸽特效预览.html');

// 单文件页的图集内嵌，可直接读回像素。以独立的原始帧合成作对照，检查倍率和镜头中心。
async function checkLensPixels(page, scale) {
  const result = await page.evaluate(mag => {
    const reference = document.createElement('canvas');
    reference.width = 960;
    reference.height = 512;
    const ref = reference.getContext('2d');
    ref.fillStyle = '#191a24';
    ref.fillRect(0,0,960,512);
    const img = cache.get('manaSwarm/fishron-200/5').image;
    ref.drawImage(img,0,3*512,960,512,0,0,960,512); // 第 69 帧，图集第 5 页第 9 格
    const base = ref.getImageData(0,0,960,512).data;
    ref.globalCompositeOperation = 'lighter';
    ref.drawImage(img,960,3*512,960,512,0,0,960,512);
    const final = ref.getImageData(0,0,960,512).data;
    let halo = 0;
    for (let j=0; j<base.length; j+=4) {
      if (base[j]===25 && base[j+1]===26 && base[j+2]===36 && final[j+2]>base[j+2]+2) ++halo;
    }
    const src = new Uint32Array(final.buffer);
    const dst = new Uint32Array(ctx.getImageData(0,0,1920,1024).data.buffer);
    let changed = 0, active = 0;
    for (let j=0; j<1024; ++j) for(let i=0; i<1920; ++i) {
      const u = Math.floor((i-960)/mag)+480, v = Math.floor((j-512)/mag)+256;
      const expected = u<0 || v<0 || u>=960 || v>=512 ? src[0] : src[v*960+u];
      if (expected !== src[0]) ++active;
      if (dst[j*1920+i] !== expected) ++changed;
    }
    return {changed,active,halo};
  },scale);
  assert.equal(result.changed,0);
  assert.ok(result.active > 1000);
  assert.ok(result.halo > 100, '咬合处缺少轮廓外的 Bloom，发光像素 '+result.halo);
  return result.active;
}

async function checkPage(browser, file) {
  const solo = file === bundled;
  const page = await browser.newPage({viewport:{width:1366,height:768}});
  const errors = [], files = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('requestfailed', req => errors.push(req.url().slice(0,150)));
  page.on('request', req => { if (!req.url().startsWith('data:')) files.push(req.url()); });
  page.setDefaultTimeout(8000);
  await page.goto(address(file));
  const id = key => page.locator('#'+key);
  const button = name => page.getByRole('button',{name,exact:true});
  const wait = async key => page.waitForFunction(k => previousFrame === k, key);
  const lens = n => id('zoom').getByRole('button',{name:n+'×',exact:true});
  const checkZoom = async n => {
    assert.equal(await lens(n).getAttribute('aria-pressed'),'true');
    assert.equal(await page.evaluate(()=>zoom),n);
  };
  await id('loading').waitFor({state:'hidden'});
  await checkZoom(1);
  assert.deepEqual(await id('scene').evaluate(c=>[c.width,c.height]),[1920,1024]);
  await id('toggle').click();
  await id('back').click();
  await page.keyboard.press('Shift+ArrowRight');
  await wait('manaSwarm/fishron-200/69');
  await page.keyboard.press('ArrowRight');
  await wait('manaSwarm/fishron-200/70');
  await id('back').click();
  await wait('manaSwarm/fishron-200/69');
  assert.equal(await id('marks').locator('i').count(),16);
  if (solo) {
    await page.screenshot({path:path.join(output,'single.png')});
    await button('深色').click();
    await wait('manaSwarm/fishron-200/69');
    const native = await checkLensPixels(page,1);
    await lens(2).click();
    await wait('manaSwarm/fishron-200/69');
    assert.equal(await checkLensPixels(page,2),native*4);
    await button('腐化').click();
    await wait('manaSwarm/fishron-200/69');
    await page.screenshot({path:path.join(output,'single-2x.png')});
    await lens(1).click();
  }
  for (const [name, target] of [['猪鲨','fishron'],['石巨人','golem'],['毁灭者','destroyer']]) {
    await button(name).click();
    for (const [mana, count] of [['100',2],['150',3],['200',4]]) {
      await button(mana).click();
      await wait('manaSwarm/'+target+'-'+mana+'/69');
      assert.equal(await id('time').inputValue(),'69');
      assert.equal(await id('marks').locator('i').count(),4*count);
      assert.ok((await id('detail').innerText()).includes(count+' 只'));
    }
    if (!solo) await page.screenshot({path:path.join(output,target+'.png')});
  }
  await id('legend').click();
  await wait('manaSwarm/destroyer-200/87');
  await button('孵化').click();
  await wait('manaSwarm/destroyer-200/0');
  await checkZoom(1);
  await id('forward').click();
  await wait('manaSwarm/destroyer-200/1');
  await button('轮咬').click();
  await wait('manaSwarm/destroyer-200/52');
  assert.equal(await id('marks').locator('i').count(),8);
  await checkZoom(1);
  await id('legend').click();
  await wait('manaSwarm/destroyer-200/69');
  await lens(2).click();
  await wait('manaSwarm/destroyer-200/69');
  await checkZoom(2);
  for (const t of [87,105,123,141]) {
    await page.keyboard.press('Shift+ArrowRight');
    await wait('manaSwarm/destroyer-200/'+t);
  }
  assert.equal(await id('speed').inputValue(),'1');
  assert.equal(await id('toggle').getAttribute('aria-label'),'播放');
  await button('退场').click();
  await wait('manaSwarm/destroyer-200/338');
  await checkZoom(2);
  await id('loop').click();
  await id('speed').selectOption('2');
  await page.keyboard.press('Space');
  await page.waitForFunction(() => !playing && previousFrame === 'manaSwarm/destroyer-200/383');
  assert.equal(await id('toggle').getAttribute('aria-label'),'播放');
  await button('完整').click();
  await lens(4).click();
  await wait('manaSwarm/destroyer-200/0');
  await checkZoom(4);
  assert.equal(await id('speed').inputValue(),'2');
  const box = await id('scene').boundingBox();
  const oldX = await page.evaluate(() => x);
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
  await page.mouse.down();
  await page.mouse.move(box.x+box.width*.74,box.y+box.height*.57,{steps:5});
  await page.mouse.up();
  assert.ok(await page.evaluate(() => x) < oldX);
  await lens(2).click();
  for (const name of ['浅色','深色','腐化']) {
    await button(name).click();
    assert.equal(await button(name).getAttribute('aria-pressed'),'true');
  }
  const rail = await id('time').boundingBox();
  await page.mouse.move(rail.x+17,rail.y+rail.height/2);
  await page.mouse.down();
  await page.mouse.move(rail.x+rail.width*.5,rail.y+rail.height/2,{steps:8});
  await page.mouse.up();
  await page.waitForFunction(() => Math.abs(Number(document.querySelector('#time').value)-192) < 2);
  await id('effect').selectOption('plaque');
  await page.waitForFunction(() => previousFrame.startsWith('plaque/idle/'));
  await checkZoom(2);
  assert.ok(await id('enemies').isHidden() && await id('options').isHidden() && await id('cuts').isHidden());
  await id('effect').selectOption('manaSwarm');
  await id('reset').click();
  await page.waitForFunction(() => previousFrame.startsWith('manaSwarm/fishron-200/'));
  await checkZoom(1);
  assert.equal(await id('speed').inputValue(),'1');
  assert.equal(await id('loop').getAttribute('aria-pressed'),'true');
  await page.keyboard.press('r');
  const result = await page.evaluate(async () => {
    const t0 = performance.now();
    const first = position;
    await new Promise(done=>setTimeout(done,1600));
    return {ms:performance.now()-t0, ticks:position-first};
  });
  console.log(path.basename(file),'播放实测',result);
  assert.ok(Math.abs(result.ticks-result.ms*.06) < 14);
  await id('fullscreen').click();
  await page.waitForFunction(() => !!document.fullscreenElement);
  await page.keyboard.press('f');
  await page.waitForFunction(() => !document.fullscreenElement);
  assert.deepEqual(errors,[]);
  if (solo) assert.deepEqual(files,[pathToFileURL(file).href]);
  await page.close();
}

// 深色底的实际合成结果。沿束轴测断口，轴外分开看喷射粒子与断裂后的余烬。
async function checkSunMotion(page) {
  const frames = await page.evaluate(async () => {
    const {width:w,height:h} = effect;
    const g = new OffscreenCanvas(w,h).getContext('2d',{willReadFrequently:true});
    const result = {};
    // 主束和飞屑已消散。量亮芯的离轴距离，并按连通像素的主轴检查火花是否细长。
    function sparks(pixels) {
      const mask=new Uint8Array(w*h);
      let distance=0, count=0, narrow=0, total=0;
      for(let x=300;x<w-1;x++) {
        const axis=Math.round(h/2-52+(x-172)*Math.tan(.103));
        for(let d=-100;d<=100;d++) {
          const p=(axis+d)*w+x, i=p*4;
          if (pixels[i]+pixels[i+1]+pixels[i+2]<360) continue;
          mask[p]=1;
          distance+=Math.abs(d);
          ++count;
        }
      }
      const stack=[];
      for(let p=0;p<mask.length;p++) {
        if (!mask[p]) continue;
        let n=0, sx=0, sy=0, xx=0, xy=0, yy=0;
        stack.push(p);
        mask[p]=0;
        while(stack.length) {
          const q=stack.pop(), x=q%w, y=Math.floor(q/w);
          ++n; sx+=x; sy+=y; xx+=x*x; xy+=x*y; yy+=y*y;
          for(let r=q-w;r<=q+w;r+=w) for(let j=r-1;j<=r+1;j++) if(mask[j]) {
            mask[j]=0;
            stack.push(j);
          }
        }
        if (n<6 || n>55) continue;
        xx-=sx*sx/n; xy-=sx*sy/n; yy-=sy*sy/n;
        const delta=Math.hypot(xx-yy,2*xy);
        // 协方差主轴方差比超过 9，亮芯长宽比超过 3。
        if (xx+yy+delta>9*(xx+yy-delta)) ++narrow;
        ++total;
      }
      return {distance:distance/count,narrow,total};
    }
    let glowing;
    for (const t of [0,2,8,10,12,18,60,103,104,105,107,111,115,119,122,123,130,140,effect.length-1]) {
      if (live) {
        seek(t);
        while (previousFrame!==sceneKey()+t) await new Promise(requestAnimationFrame);
        g.drawImage(canvas,(canvas.width-w)/2+effect.offsetX,(canvas.height-h)/2,w,h,0,0,w,h);
      } else g.drawImage(buffered.pages[Math.floor(t/catalog.rows)],0,-h*(t%catalog.rows));
      const pixels = g.getImageData(0,0,w,h).data;
      let hot=0, far=0, continuous=0, dust=0, scattered=0, shifted=0;
      const dots = t===122 || t===123 ? new Uint8Array(w*h) : null;
      for(let x=300;x<w;x++) {
        let lit=false;
        const axis=Math.round(h/2-52+(x-172)*Math.tan(.103));
        for(let d=-100;d<=100;d++) {
          const k=4*((axis+d)*w+x);
          const energy=pixels[k]+pixels[k+1]+pixels[k+2];
          if(energy>660) ++hot;
          if(energy<260) continue;
          if(Math.abs(d)<=2) lit=true;
          if(Math.abs(d)>55 && x>860) ++far;
          if(Math.abs(d)>=6 && Math.abs(d)<24) ++dust;
          if(Math.abs(d)>=6) {
            ++scattered;
            if (dots) dots[k/4]=1;
            if (t===123 && !glowing[k/4]) ++shifted;
          }
        }
        if(lit) ++continuous;
      }
      if (t===122) glowing=dots;
      result[t]={hot,far,continuous,dust,scattered,shifted};
      if (t===119 || t===123 || t===130) result[t].sparks=sparks(pixels);
      // 用束芯内的 25 条平行采样线检查两次穿越。前弧应连续，后弧应被暗芯挡住。
      if (t===10 || t===12) {
        const travel=1-(1-t/17)**2, radius=(17+86*travel)*.89;
        const energyAt=(x,y)=>{
          const u=Math.floor(172+x*Math.cos(.103)-y*Math.sin(.103));
          const v=Math.floor(h/2-52+x*Math.sin(.103)+y*Math.cos(.103));
          const k=4*(v*w+u);
          return pixels[k]+pixels[k+1]+pixels[k+2];
        };
        const arcCoverage=side=>{
          let rows=0;
          for (let y=-12;y<=12;y++) {
            const x=41+86*travel+side*Math.sqrt(radius*radius-y*y)/2.75;
            if ([-2,-1,0,1,2].some(dx=>energyAt(x+dx,y)>490)) ++rows;
          }
          return rows;
        };
        result[t].front=arcCoverage(1);
        result[t].back=arcCoverage(-1);
      }
    }
    return result;
  });
  console.log('黑日动态',frames);
  assert.ok(frames[2].hot > 3*frames[60].hot && frames[2].hot > frames[8].hot, '起射闪光不明显');
  for (const t of [10,12]) assert.ok(frames[t].front>=22 && frames[t].back<8, '冲击环遮挡异常 '+t);
  assert.ok(frames[0].far===0 && frames[18].far===0 && frames[60].far>40, '远端粒子到达时间异常');
  assert.ok(frames[103].continuous>1000 && frames[103].dust>60 &&
    frames[104].dust>frames[103].dust+150 && frames[105].dust>frames[104].dust+300,
    '第 103 帧亮丝出现时余烬就应离轴，接下来两帧持续散开');
  assert.ok(frames[105].continuous<950 && frames[105].continuous>300 && frames[107].continuous<400 &&
    frames[111].continuous<200 && frames[111].dust>1500,'断口应迅速张开，碎屑继续远离光轴');
  assert.ok(frames[119].scattered>1500 && frames[123].shifted>300 && frames[130].scattered>500,
    '射线消失后余烬应继续飘动');
  const [early,mid,late]=[119,123,130].map(t=>frames[t].sparks);
  assert.ok(mid.total>=60 && mid.narrow>mid.total*.75,'火星的亮芯应保持细长');
  assert.ok(mid.distance>early.distance+2 && late.distance>mid.distance+4,
    '余烬摇曳时应持续离开光束，不能停在原地打转');
  const final=frames[Math.max(...Object.keys(frames).map(Number))];
  assert.ok(frames[140].scattered<frames[130].scattered/3 && !final.scattered && !final.continuous,
    '余烬应逐渐淡出，循环前完全清空');
}

// 用播放器已经合成好的深色底帧生成共用指南的原生局部图，保留同一取景和像素尺寸。
async function exportSunExamples(page) {
  const strips = await page.evaluate(() => {
    const strip = (ticks, x, y, width, height) => {
      const target = document.createElement('canvas');
      const gap = 4;
      target.width = ticks.length*(width+gap)-gap;
      target.height = height;
      const g = target.getContext('2d');
      ticks.forEach((tick, i) => {
        const source = buffered.pages[Math.floor(tick/catalog.rows)];
        const top = tick%catalog.rows*effect.height+y;
        g.drawImage(source,x,top,width,height,i*(width+gap),0,width,height);
      });
      return target.toDataURL('image/png').split(',')[1];
    };
    return {
      'sun-opening': strip([2,10,42],68,40,320,264),
      'sun-release': strip([103,105,123],340,132,320,154)
    };
  });
  for (const [name,data] of Object.entries(strips))
    fs.writeFileSync(path.join(output,name+'.png'),Buffer.from(data,'base64'));
}

async function checkBlackSun(browser, file) {
  const solo = file === bundled;
  const page = await browser.newPage({viewport:{width:1366,height:768},reducedMotion:'reduce'});
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('requestfailed',r=>errors.push(r.url().slice(0,100)));
  await page.goto(pathToFileURL(file).href + '#blackSun');
  const ready = () => page.waitForFunction(() => buffered?.ready && previousFrame.startsWith('blackSun/idle/'));
  await ready();
  const [length,seconds]=await page.evaluate(()=>[effect.length,effect.length/catalog.fps]);
  assert.equal(await page.locator('#time').getAttribute('max'),String(length-1));
  assert.equal(await page.locator('#effect').inputValue(),'blackSun');
  assert.equal(await page.locator('#clock').innerText(),'0.00 / '+seconds.toFixed(2)+' s');
  assert.equal(await page.locator('#enemies, #options, #cuts, #legend').evaluateAll(items=>items.every(e=>e.hidden)),true);
  const result = await page.evaluate(async () => {
    setLoop(false);
    const tiles = buffered.pages.slice();
    const t0 = performance.now();
    let samples = 0, waits = 0, largestGap = 0, prev = t0;
    restart();
    while (playing) {
      await new Promise(requestAnimationFrame);
      const time = performance.now();
      largestGap = Math.max(largestGap,time-prev);
      prev = time;
      if (pending != null || !buffered.ready) waits++;
      ++samples;
    }
    const ms = performance.now()-t0;
    const frame = previousFrame;
    setLoop(true);
    seek(effect.length-2);
    setPlaying(true);
    while (position >= effect.length-2) await new Promise(requestAnimationFrame);
    seek(42);
    return {ms, samples, waits, frame, largestGap, reused:tiles.every((p,i)=>p === buffered.pages[i])};
  });
  console.log(path.basename(file),'黑日实测',result);
  assert.ok(Math.abs(result.ms - seconds*1000) < 170 && result.reused);
  assert.equal(result.waits,0);
  assert.equal(result.frame,'blackSun/idle/'+(length-1));
  const at42 = () => page.waitForFunction(() => previousFrame === 'blackSun/idle/42');
  await at42();
  await page.screenshot({path:path.join(output,solo?'sun-single.png':'sun-1x.png')});
  await page.locator('#zoom button').nth(1).click();
  await at42();
  await page.screenshot({path:path.join(output,'sun-2x.png')});
  if (solo) {
    await page.locator('#zoom button').first().click();
    await page.getByRole('button',{name:'浅色',exact:true}).click();
    await ready();
    await at42();
    // 逐帧比较原始图集的不透明宽度，避免把高亮反射误算成缺口。另查合成后的暗芯。
    const widths = await page.evaluate(async () => {
      const strip = new OffscreenCanvas(2*effect.length, effect.height);
      const g = strip.getContext('2d');
      for (let i=0;i<buffered.pages.length;i++) {
        const src = await readPage(buffered.folder+i);
        for (let j=0;j<catalog.rows;j++) {
          const k = i*catalog.rows+j;
          for (const [column,u] of [effect.width/2, effect.width-1].entries())
            g.drawImage(src,u,j*effect.height,1,effect.height,2*k+column,0,1,effect.height);
        }
      }
      const px = g.getImageData(0,0,strip.width,strip.height).data;
      const sizes = [];
      for(let col=0;col<strip.width;col++) {
        let opaque = 0;
        for(let row=0;row<strip.height;row++) {
          const n = 4*(row*strip.width+col);
          if (px[n+3] === 255) ++opaque;
        }
        sizes.push(opaque);
      }
      const right = ctx.getImageData(1919,0,1,1024).data;
      let covered = 0;
      for(let i=0;i<right.length;i+=4) if(right[i]+right[i+1]+right[i+2]<265) ++covered;
      return {sizes,covered};
    });
    assert.ok(widths.covered > 24);
    for(let t=18;t<=94;t++) {
      const [mid,edge] = widths.sizes.slice(2*t,2*t+2);
      assert.ok(edge>34 && mid>34 && Math.abs(mid-edge)<10,'第 '+t+' 帧激光未贯穿 '+mid+' / '+edge);
    }
    await page.screenshot({path:path.join(output,'sun-light.png')});
  }
  // 加载中途切走，再选回时不允许旧背景覆盖正在准备的帧。
  await page.getByRole('button',{name:'深色',exact:true}).click();
  await page.locator('#effect').selectOption('plaque');
  await page.waitForFunction(()=>previousFrame.startsWith('plaque/idle/') && !buffered);
  await page.locator('#effect').selectOption('blackSun');
  await page.locator('#zoom button').last().click();
  await ready();
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(()=>previousFrame==='blackSun/idle/1' && buffered.background==='深色');
  if (solo) {
    await checkSunMotion(page);
    await exportSunExamples(page);
  }
  await page.locator('#reset').click();
  await page.waitForFunction(()=>previousFrame.startsWith('manaSwarm/') && !buffered);
  assert.deepEqual(errors,[]);
  await page.close();
}

async function screens(browser) {
  for (const [width,height,scale] of [[390,844,1],[681,860,1],[820,920,1],[1000,730,1],[1536,864,1.25],[1920,1080,2]]) {
    const page = await browser.newPage({viewport:{width,height},deviceScaleFactor:scale, reducedMotion:'reduce'});
    await page.goto(realtime ? web : address(pageFile));
    await page.waitForSelector('#loading',{state:'hidden'});
    await page.locator('#legend').click();
    await page.waitForFunction(() => previousFrame === 'manaSwarm/fishron-200/69');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.ok(await page.evaluate(() => {
      const bar=document.querySelector('.buttons');
      const lastButton=document.querySelector('#zoom button:last-child').getBoundingClientRect();
      const hit=document.elementFromPoint(lastButton.left+lastButton.width/2,lastButton.top+lastButton.height/2);
      return bar.scrollWidth<=bar.clientWidth+1 && hit?.closest('#zoom button')?.textContent==='4×';
    }), '镜头控件溢出或被遮挡 '+width);
    await page.screenshot({path:path.join(output,'viewport-'+(width*scale)+'-'+scale+'.png'), fullPage:width<1000});
    if (scale>1) {
      await page.locator('#effect').selectOption('blackSun');
      await page.evaluate(()=>seek(60));
      await page.waitForFunction(()=>(live || buffered?.ready) && previousFrame==='blackSun/idle/60');
      await page.screenshot({path:path.join(output,'sun-'+(width*scale)+'-'+scale+'.png')});
    }
    await page.close();
  }
}

async function verifyFrames(browser) {
  const page = await browser.newPage({reducedMotion:'reduce'});
  await page.goto(address(pageFile));
  await page.waitForFunction(()=>window.previewCatalog);
  const total = await page.evaluate(async () => {
    let loaded=0;
    const image = new Image();
    for (const e of catalog.effects) for (const t of e.targets ? catalog.targets : [{id:'idle'}]) {
      const columns = e.columns ?? catalog.columns;
      const size = catalog.rows*columns;
      for (const v of e.variants ?? [null]) {
        for (let n=0;n<Math.ceil(e.length/size);++n) {
          image.src = root+e.id+'/'+t.id+(v?'-'+v.id:'')+'/'+n+'.webp';
          await image.decode();
          if (image.naturalWidth !== e.width*columns*(e.additive?2:1) || image.naturalHeight !== e.height*catalog.rows)
            throw new Error('图集尺寸不符 '+image.src);
          ++loaded;
        }
      }
    }
    return loaded;
  });
  console.log('完整解码',total,'页');
  await page.close();
}
async function checkLive(browser) {
  const page=await browser.newPage({viewport:{width:1366,height:768}, reducedMotion:'reduce'});
  const errors=[], sent=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('requestfailed',r=>errors.push(r.url()));
  page.on('request',r=>{ if (r.url().includes('.webp') || r.url().includes('/frames/')) errors.push(r.url()); });
  page.on('websocket',socket=>socket.on('framesent',event=>sent.push(event.payload)));
  await page.goto(web+'#blackSun');
  const wait=t=>page.waitForFunction(t=>window.previewLive && typeof previousFrame!=='undefined' && previousFrame===sceneKey()+t,t);
  await wait(0);
  assert.equal(await page.locator('#mode').innerText(),'FNA 实时渲染');
  assert.deepEqual(sent,['blackSun/idle/0']);
  const result=await page.evaluate(async()=>{
    const frame=()=>new Promise(requestAnimationFrame);
    const t0=performance.now();
    let shown=0, prev='', gap=0, before=t0;
    setLoop(false);
    restart();
    while (playing || previousFrame!==sceneKey()+(effect.length-1)) {
      await frame();
      const now=performance.now();
      if (prev!==previousFrame) {
        shown++; prev=previousFrame; gap=Math.max(gap,now-before); before=now;
      }
      if (now-t0>4000) throw new Error('未能完成黑日');
    }
    return {ms:performance.now()-t0,shown,gap,expected:effect.length*1000/catalog.fps,length:effect.length};
  });
  console.log('实时黑日',result);
  assert.ok(Math.abs(result.ms-result.expected)<200 && result.shown>=result.length*.7 && result.gap<160);
  await page.evaluate(()=>seek(42));
  await wait(42);
  await page.waitForTimeout(100);
  const count=sent.length;
  await page.evaluate(()=>setBackground('浅色'));
  await wait(42);
  const covered=await page.evaluate(()=>{
    const px=ctx.getImageData(1919,0,1,1024).data;
    let n=0;
    for (let i=0;i<px.length;i+=4) if (px[i]+px[i+1]+px[i+2]<265) n++;
    return n;
  });
  assert.ok(covered>24);
  await page.evaluate(()=>setBackground('深色'));
  await wait(42);
  await page.evaluate(()=>setView(2));
  await wait(42);
  await page.evaluate(()=>setView(1));
  await wait(42);
  assert.equal(sent.length,count,'暂停换背景或镜头不应重算');
  await checkSunMotion(page);
  const switches=await page.evaluate(async()=>{
    const times=[];
    for (const index of [0,1,2,0,1]) {
      const t0=performance.now();
      selectEffect(index);
      while (previousFrame!==sceneKey()+0) await new Promise(requestAnimationFrame);
      times.push(performance.now()-t0);
    }
    return times;
  });
  console.log('实时切换 ms',switches);
  assert.ok(Math.max(...switches)<500);
  await page.evaluate(async()=>{
    for (const i of [1,0,2,1,0]) { selectEffect(i); seek(35); await new Promise(requestAnimationFrame); }
    selectEffect(1);seek(12);
  });
  await wait(12);
  await page.waitForTimeout(120);
  assert.equal(await page.evaluate(()=>previousFrame),'blackSun/idle/12');
  await page.screenshot({path:path.join(output,'live-sun.png')});
  assert.deepEqual(errors,[]);
  await page.close();
}

(async () => {
  fs.mkdirSync(output,{recursive:true});
  const browser = await chromium.launch({channel:'chrome',headless:true});
  if (realtime) {
    await checkLive(browser);
    await checkPage(browser,web);
    await screens(browser);
    await browser.close();
    console.log('实时预览通过。截图见 '+output);
    return;
  }
  await checkPage(browser,pageFile);
  await checkPage(browser,bundled);
  await checkBlackSun(browser,pageFile);
  await checkBlackSun(browser,bundled);
  await screens(browser);
  await verifyFrames(browser);
  await browser.close();
  console.log('通过。截图见 '+output);
})();
