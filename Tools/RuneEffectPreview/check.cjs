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
    for (const e of catalog.effects.flatMap(entry => entry.acts ?? [entry])) for (const t of e.targets ? enemyOptions(e) : [{id:'idle'}]) {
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
// 深色 1× 的固定截段。只对本场景固定种子断言，不要求所有光束每帧都开新缺口。
async function checkCrownRelease(page,wait) {
  async function select(name) {
    await page.getByRole('button',{name,exact:true}).click();
    await wait(0);
    await page.evaluate(()=>{setView(1);setBackground('深色');});
  }
  async function sample(t,rect,soloBeam=false) {
    await page.evaluate(t=>seek(t),t);
    await page.waitForFunction(t=>previousFrame==='prismCrown/group/'+t,t);
    return page.evaluate(({rect,soloBeam})=>{
      const {data,width,height}=ctx.getImageData(...rect);
      let columns=0,pixels=0,violet=0,mask='';
      const dust=[0,0,0,0],threshold=soloBeam ? 140 : 100;
      for (let x=0;x<width;x++) {
        let peak=0,span=0,purple=false;
        for (let y=0;y<height;y++) {
          const i=(y*width+x)*4,blue=data[i+2];
          // 群怪第一发远端。沿光轴找断口，离轴的细屑按四段分别计数。
          const offset=soloBeam ? Math.abs(y-13-.339572*x) : 0;
          if (offset>5 && blue>130) dust[Math.floor(x*4/width)]++;
          if (offset<2) peak=Math.max(peak,blue);
          if (offset>=5) continue;
          if (blue>70) span++;
          if (data[i]>data[i+1]+20 && blue>data[i+1]+30) purple=true;
        }
        mask+=peak>threshold?'1':'0';
        if (peak>threshold) { columns++; pixels+=span; }
        if (purple) violet++;
      }
      return {columns,thickness:columns?pixels/columns:0,violet,mask,dust};
    },{rect,soloBeam});
  }
  await select('单挂');
  // 群怪第一发。上侧最外沿近乎水平，F124 已冲出主束，F125 后亮芒减速收短。
  const jets=[];
  for (const t of [124,125,126,127,128]) jets.push(await sample(t,[870,405,170,9]));
  const tips=jets.map(j=>j.mask.lastIndexOf('1'));
  const steps=tips.slice(1).map((x,i)=>x-tips[i]);
  const lower=await sample(125,[890,505,36,22]);
  assert.ok(jets[0].columns>20 && lower.columns>15,'单挂起喷后上下两侧都应有长芒冲出主束');
  assert.ok(steps.every((v,i)=>v>0 && (!i || v<steps[i-1])) && jets[1].columns>50 &&
    jets[4].columns<jets[2].columns,'单挂镜口长芒应快速前冲，逐帧减速并收短');
  assert.deepEqual(await sample(124,[870,405,170,9]),jets[0],'回看不能重抽镜口喷发');
  // 镜口上方的 520.G 侧叉。这里只取主束和喷射细芒外侧，检查根部先蚀开、前尖仍外移。
  const spur=t=>sample(t,[783,352,75,38]);
  const opening=await spur(124),solid=await spur(127),torn=await spur(129),gone=await spur(133);
  assert.ok(opening.columns>15 && solid.columns>opening.columns && torn.columns<solid.columns &&
    torn.mask.indexOf('1')>solid.mask.indexOf('1') && torn.mask.lastIndexOf('1')>solid.mask.lastIndexOf('1') &&
    !gone.columns,'单挂镜口 520.G 侧叉应随起喷展开，根部先退，残尖前进后消失');
  await spur(163);
  assert.deepEqual(await spur(127),solid,'切换发射种子后回看，520.G 侧叉应保持一致');
  console.log('虹冕单挂镜口前尖横向步长',steps,'520.G 侧叉亮列',[opening,solid,torn,gone].map(s=>s.columns));
  const strip=await page.evaluateHandle(()=>Object.assign(document.createElement('canvas'),{width:900,height:600}));
  const solo=[];
  for (const [i,t] of [129,130,131,132,135,138].entries()) {
    solo.push(await sample(t,[1450,630,440,182],true));
    await page.evaluate(({strip,i,t})=>{
      const brush=strip.getContext('2d'),x=i%2*450,y=Math.floor(i/2)*200;
      brush.fillStyle='#191a24';brush.fillRect(x,y,450,200);
      brush.drawImage(canvas,1450,630,440,182,x+5,y+9,440,182);
      brush.font='16px monospace';brush.fillStyle='#c2d7e8';brush.fillText('F'+t,x+12,y+180);
    },{strip,i,t});
  }
  const png=await strip.evaluate(c=>c.toDataURL());
  fs.writeFileSync(path.join(output,'crown-release.png'),Buffer.from(png.split(',')[1],'base64'));
  await strip.dispose();
  assert.ok(solo[0].dust.every(n=>n>10),'F129 完整细线上应已同时有多处粒子飞离');
  assert.ok(solo[1].thickness<solo[0].thickness,'单挂断光首帧不应重新变宽');
  assert.ok(solo[0].columns===440 && solo[5].columns>0 &&
    solo.slice(1).every((frame,i)=>frame.columns<solo[i].columns),'单挂应在收细时开始消融');
  const runs=solo[1].mask.match(/1+/g)??[];
  assert.ok(runs.some(s=>s.length>100) && runs.slice(1,-1).some(s=>s.length>=4 && s.length<40),
    'F130 应同时保有长亮段和两处缺口之间的短芒');
  // F145 束身已退。沿原光轴两侧取样，再用窄窗追踪上侧一颗短芒的质心。
  const above=await sample(145,[1510,621,110,47]);
  const below=await sample(145,[1690,780,155,75]);
  assert.ok(above.columns>0 && below.columns>0,'单挂残粒应向光轴两侧散开');
  const trace=[];
  for (const t of [135,138,142,146,138]) {
    await page.evaluate(t=>seek(t),t);
    await page.waitForFunction(t=>previousFrame==='prismCrown/group/'+t,t);
    trace.push(await page.evaluate(t=>{
      const left=1440+4*(t-128);
      const {data,width}=ctx.getImageData(left,612,32,39);
      let x=0,y=0,n=0;
      for(let i=0;i<data.length/4;i++) if(data[i*4+2]>125) {
        x+=left+i%width; y+=612+Math.floor(i/width); n++;
      }
      if(!n) throw Error('未找到单挂残屑 F'+t);
      return {x:x/n,side:(y-.34*x)/n,area:n};
    },t));
  }
  assert.deepEqual(trace.pop(),trace[1],'回看不能重抽单挂残屑');
  assert.ok(trace[0].area>trace[1].area && trace[1].area>trace[3].area && trace[3].area<45,
    '单发长芒应先快速收短，再收成细小亮芯');
  const drift=trace.slice(1).map((p,i)=>p.side-trace[i].side);
  assert.ok(trace.every((p,i)=>!i || p.x>trace[i-1].x) && drift[0]<drift[1] && drift[1]<drift[2] && drift[2]<0,
    '这颗残屑应持续前进，向外散开时逐渐减速');
  await select('折光');
  // 680 px 主镜间距。两侧扇面都应在开火后越出束边，收短后仍有离轴亮点。
  // 左侧取上扇面、右侧取下扇面，避开正在穿过右上方的腐化敌群。
  for (const rect of [[950,365,140,105],[1370,630,100,140]]) {
    const before=await sample(265,rect);
    const burst=await sample(268,rect);
    const sparks=await sample(278,rect);
    assert.ok(!before.columns && burst.columns>45 && sparks.columns>0 && sparks.columns<burst.columns,
      '折光双镜应同时向内喷发，长芒减速后收成点');
  }
  // 左门外移 123 px，沿用原来距左门相同的光路截段。
  const pair=[];
  for (const t of [278,279,282]) pair.push(await sample(t,[937,547,90,19]));
  assert.ok(pair[1].thickness<pair[0].thickness && pair[2].columns<pair[1].columns && pair[2].columns>0,
    '双门主束应直接收细并露出缺口，不换成更宽的残线');
  await select('折射');
  const fan=[];
  // 群怪追瞄后，F603 紫束在 y=494–525。只取最后照射的光路，避免把上方粉束算进去。
  for (const t of [603,604,607,619,647]) fan.push(await sample(t,[1390,480,490,60]));
  assert.ok(fan[0].violet>450 && fan[1].violet>200 && fan[1].violet<fan[0].violet &&
    fan[2].violet>0 && fan[2].violet<fan[1].violet,'折射紫束应原色消融');
  assert.ok(fan[3].violet>0 && fan[3].columns<fan[2].columns && !/1{32}/.test(fan[3].mask) && !fan[4].columns,
    'F619 紫束应只剩离散短芒，F647 余光清空');
  console.log('虹冕消融：单挂亮列',solo.map(s=>s.columns),'双门厚度',pair.map(s=>s.thickness.toFixed(2)),
    '折射紫色列',fan.map(s=>s.violet));
}

async function checkCrownEject(page,wait) {
  await page.getByRole('button',{name:'串联',exact:true}).click();
  await wait(0);
  await page.evaluate(()=>{setView(1);setBackground('深色');});
  // 固定种子下左门右上方的一根长芒。沿飞行方向取窄带，避开冲击环和相邻粒子。
  const trace=[];
  for (const t of [1130,1131,1132,1133]) {
    await page.evaluate(t=>seek(t),t);
    await page.waitForFunction(t=>previousFrame==='prismCrown/group/'+t,t);
    trace.push(await page.evaluate(()=>{
      const {data,width,height}=ctx.getImageData(1008,380,84,69);
      const rows=[];
      for (let y=0;y<height;y++) {
        const x=Math.round(50+(25-y)*.976);
        for (let dx=-2;dx<=2;dx++) {
          if (data[(y*width+x+dx)*4+2]>85) {rows.push(y);break;}
        }
      }
      return {tip:rows[0],length:rows.length};
    }));
  }
  const steps=trace.slice(1).map((p,i)=>trace[i].tip-p.tip);
  assert.ok(trace[0].length>32 && trace.at(-1).length>0 && steps.every((v,i)=>
    v>0 && (!i || v<steps[i-1]) && trace[i+1].length<trace[i].length),
    '虹冕镜口应喷出细长亮痕，前尖继续向外减速，亮痕随之收短：'+JSON.stringify(trace));
  console.log('虹冕镜口喷发：前尖纵向步长',steps,'亮痕覆盖行数',trace.map(p=>p.length));
}

// 固定 1× 全景，在 NPC 身上取被不透明束芯覆盖的区域。
// 半透明补画、按碰撞区挖淡束身都会让成片的暗像素重新出现。
async function checkTargetOrder(browser) {
  const page=await browser.newPage({reducedMotion:'reduce'});
  for(const [effect,target,t,rect] of [
    ['dracoCannon','idle',53,[1050,485,44,26]],
    ['dracoFlame','pass',58,[927,765,32,22]],
    ['prismCrown','group',270,[1190,548,32,12]]
  ]) {
    await page.goto(web+'?target='+target+'#'+effect);
    const key=effect+'/'+target+'/';
    await page.waitForFunction(k=>typeof previousFrame!=='undefined' && previousFrame===k,key+'0');
    await page.evaluate(n=>{setView(1);setBackground('深色');seek(n);},t);
    await page.waitForFunction(k=>previousFrame===k,key+t);
    const fraction=await page.evaluate(area=>{
      const pixels=ctx.getImageData(...area).data;
      let bright=0;
      for(let i=0;i<pixels.length;i+=4)
        if(Math.min(pixels[i],pixels[i+1],pixels[i+2])>225) bright++;
      return bright*4/pixels.length;
    },rect);
    assert(fraction>.95,effect+' F'+t+' 靶心的束芯透出 NPC，亮区占比 '+fraction);
    console.log(effect,'F'+t,'靶心处束芯亮区占比',fraction);
  }
  await page.close();
}

async function checkFan(browser) {
  const page=await browser.newPage({viewport:{width:1920,height:1080},reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(web+'?target=group#prismFan');
  const wait=t=>page.waitForFunction(t=>typeof previousFrame!=='undefined' && previousFrame==='prismCrown/group/'+(start()+t),t);
  await wait(0);
  assert.equal(await page.locator('#effect').inputValue(),'prismCrown');
  assert.equal(await page.locator('#effect option[value=prismFan]').count(),0);
  assert.equal(await page.evaluate(()=>shot.name),'折射');
  await page.evaluate(()=>{setView(1);setBackground('深色');seek(start()+85);});
  await wait(85);
  // 检查网页真正呈现的外沿，而不是光束在世界坐标中的理论长度。
  const edge=await page.evaluate(()=>{
    const w=canvas.width,h=canvas.height,p=ctx.getImageData(0,0,w,h).data;
    const lit=i=>Math.max(p[i*4],p[i*4+1],p[i*4+2])>125;
    const path=[];
    for(let x=0;x<w;x++) path.push(lit(x));
    for(let y=1;y<h-1;y++) path.push(lit(y*w+w-1));
    for(let x=w-1;x>=0;x--) path.push(lit((h-1)*w+x));
    return path.filter((v,i)=>v&&!path[i-1]).length;
  });
  assert.equal(edge,6,'虹冕折射 1× 第 85 帧应有六束光穿过画面外沿');
  await page.evaluate(()=>setBackground('腐化'));await wait(85);
  const image=await page.evaluate(()=>canvas.toDataURL());
  fs.writeFileSync(path.join(output,'fan-85.png'),Buffer.from(image.split(',')[1],'base64'));
  const playback=()=>page.evaluate(async()=>{
    setLoop(false);restart();
    const length=shot.end-shot.start,start=performance.now(),duration=1000*length/catalog.fps;
    const shown=new Set();
    let last=previousFrame,before=start,gap=0;
    while(playing || previousFrame!==sceneKey()+(shot.end-1)) {
      await new Promise(requestAnimationFrame);
      const now=performance.now();
      if(previousFrame!==last) {shown.add(previousFrame);gap=Math.max(gap,now-before);last=previousFrame;before=now;}
      if(now-start>duration+1500) throw Error(shot.name+'播放超时');
    }
    return {shown:shown.size,length,gap,ms:performance.now()-start,duration};
  });
  // 像素读回可能触发 Chrome 切换画布后端，单独用干净画布验原速，再对照回看结果。
  await page.reload();
  await wait(0);
  const motion=await playback();
  console.log('实时折射',motion,'第 85 帧出屏光束',edge);
  assert.ok(Math.abs(motion.ms-motion.duration)<250 && motion.shown>=motion.length*.7 && motion.gap<180);
  for(const [name,tick] of [['折光',57],['雪崩',209],['串联',237],['折射',85]]) {
    await page.getByRole('button',{name,exact:true}).click();
    await page.evaluate(t=>seek(start()+t),tick);await wait(tick);
    assert.equal(await page.evaluate(()=>shot.name),name);
  }
  assert.ok(image===await page.evaluate(()=>canvas.toDataURL()),'折射回看不应改变镜面或流光相位');
  await checkCrownRelease(page,wait);
  await checkCrownEject(page,wait);
  // 暗底 1×，只取角色和背环上方。旧版在两个方向过肩时都会把远翼淡至全透明。
  await page.evaluate(()=>{setView(1);setBackground('深色');});
  for(const [name,first,x] of [['展翼',71,797],['串联',1264,683]]) {
    await page.getByRole('button',{name,exact:true}).click();
    await wait(0);
    if(name==='展翼') {
      const flight=await playback();
      console.log('实时虹冕展翼',flight);
      assert.ok(Math.abs(flight.ms-flight.duration)<250 && flight.shown>=flight.length*.7 && flight.gap<180);
    }
    let initial;
    for(const t of [first,first+1,first+2,first+3,first]) {
      await page.evaluate(t=>seek(t),t);
      await page.waitForFunction(t=>previousFrame==='prismCrown/group/'+t,t);
      const plume=await page.evaluate(x=>{
        const p=ctx.getImageData(x,356,120,69).data;
        let area=0, rows=0;
        for(let y=0;y<69;y++) {
          let width=0;
          for(let j=y*480;j<(y+1)*480;j+=4)
            if(p[j+2]>115 && p[j+1]>74 && p[j+2]>p[j]+20) ++width;
          area+=width;
          if(width>=3) ++rows;
        }
        return {area,rows};
      },x);
      assert.ok(plume.area>=150 && plume.rows>=18,`虹冕 F${t} 远翼过薄或消失 ${JSON.stringify(plume)}`);
      if(initial && t===first) assert.deepEqual(plume,initial,'虹冕反向定位后羽面不一致');
      initial ??= plume;
    }
  }
  assert.deepEqual(errors,[]);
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
    for (const index of [0,1,2,3,0,1]) {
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
  await page.locator('#effect').selectOption('starPatrol');
  await wait(0);
  await page.getByRole('button',{name:'训练靶'}).click();
  await wait(0);
  await page.evaluate(()=>{setView(2); setBackground('腐化');});
  const playPatrol=()=>page.evaluate(async()=>{
    let before=performance.now(), t0=before, gap=0, lastFrame='', shown=0;
    const expected=effect.length*1000/catalog.fps;
    setLoop(false); restart();
    while (playing || previousFrame!==sceneKey()+(effect.length-1)) {
      await new Promise(requestAnimationFrame);
      const now=performance.now();
      if (previousFrame!==lastFrame) {
        ++shown; gap=Math.max(gap,now-before); before=now; lastFrame=previousFrame;
      }
      if (now-t0>expected+1500) throw Error('巡星未能播完');
    }
    return {ms:performance.now()-t0,shown,gap,expected,length:effect.length};
  });
  async function checkPlay(label) {
    const result=await playPatrol();
    console.log(label,result);
    assert.ok(Math.abs(result.ms-result.expected)<250 && result.shown>=result.length*.7 && result.gap<180);
  }
  await checkPlay('实时巡星');
  await page.evaluate(()=>setBackground('深色'));
  for (const tick of [0,330,659]) {
    await page.evaluate(t=>seek(t),tick); await wait(tick);
    // 两轮交界和循环边界也应保留完整白色翼尖与蓝焰。2× 下玩家中心约 (602,578)。
    const visible=await page.evaluate(()=>[-1,1].map(side=>{
      const data=ctx.getImageData(602+(side<0?-242:144),480,98,172).data;
      let hull=0, fire=0;
      for(let j=0;j<data.length;j+=4) {
        if(data[j]>220 && data[j+1]>220 && data[j+2]>230) ++hull;
        if(data[j+2]-data[j]>90 && data[j+1]>120) ++fire;
      }
      return {hull,fire};
    }));
    for(const wing of visible) assert.ok(wing.hull>90 && wing.fire>60,`常驻主翼 F${tick} ${JSON.stringify(wing)}`);
  }
  // 推进与后撤都向右持枪。2× 时两帧玩家中心均在 x=684 附近，排除角色和枪管。
  for (const tick of [600,639]) {
    await page.evaluate(t=>seek(t),tick); await wait(tick);
    const [back,front]=await page.evaluate(()=>[370,750].map(x=>{
      const rgba=ctx.getImageData(x,378,260,352).data;
      let white=0;
      for (let i=0;i<rgba.length;i+=4) if (rgba[i]>200 && rgba[i+1]>200 && rgba[i+2]>224) ++white;
      return white;
    }));
    assert.ok(back>400 && front<100,`巡星 F${tick} 收翼应在持枪者身后：后 ${back}，前 ${front}`);
  }
  await page.evaluate(()=>setBackground('腐化'));
  const snapshot=()=>page.evaluate(()=>canvas.toDataURL());
  await page.evaluate(()=>seek(445)); await wait(445);
  const orbit=await snapshot();
  await page.screenshot({path:path.join(output,'live-patrol.png')});
  for (const [cut,t] of [['主翼',96],['点射',181],['齐射',244],['推进',600],['绕顶',445]]) {
    await page.getByRole('button',{name:cut,exact:true}).click();
    await page.evaluate(t=>seek(t),t); await wait(t);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    if(cut==='绕顶') assert.ok(orbit===await snapshot(),'巡星倒序跳转须复现同一帧');
    await page.evaluate(()=>setView(4)); await wait(t);
    await page.screenshot({path:path.join(output,`patrol-${t}.png`)});
    await page.evaluate(()=>setView(2)); await wait(t);
  }
  await page.locator('#effect').selectOption('starPatrolFlight');
  await wait(0);
  await page.evaluate(()=>setView(4)); await wait(0);
  await checkPlay('实时巡星飞行 · 4× 跟随');
  // 观察翼甲从正面到侧壁再绕到背后的过程。同一帧从两个方向进入应完全相同。
  await page.evaluate(()=>setBackground('深色'));
  const sweep=await page.evaluate(async()=>{
    const sheet=document.createElement('canvas');
    sheet.width=1440; sheet.height=1044;
    const g=sheet.getContext('2d'); g.imageSmoothingEnabled=false;
    const ticks=[100,105,108,110,133,242];
    for(const [i,t] of ticks.entries()) {
      seek(t);
      const deadline=performance.now()+2000;
      while(previousFrame!==sceneKey()+t) {
        if(performance.now()>deadline) throw Error('巡星换翼帧未显示 '+t);
        await new Promise(requestAnimationFrame);
      }
      g.drawImage(canvas,240,56,1440,696,i%2*720,Math.floor(i/2)*348,720,348);
    }
    return sheet.toDataURL();
  });
  fs.writeFileSync(path.join(output,'flight-sweep.png'),Buffer.from(sweep.split(',')[1],'base64'));
  const reverse=await snapshot();
  for(const t of [108,242]) { await page.evaluate(t=>seek(t),t); await wait(t); }
  assert.ok(reverse===await snapshot(),'翼甲深度目标必须按帧清空');
  await page.evaluate(()=>setBackground('腐化'));
  for (const [cut,t] of [['起飞',58],['前冲',133],['制动',166],['折返',242],['降落',332]]) {
    await page.getByRole('button',{name:cut,exact:true}).click();
    await page.evaluate(t=>seek(t),t); await wait(t);
    await page.screenshot({path:path.join(output,`flight-${t}.png`)});
    if (cut==='前冲' || cut==='折返' || cut==='起飞') {
      await page.evaluate(()=>setBackground('深色')); await wait(t);
      // 4× 跟拍时玩家在水平正中。排除角色本体，检查两侧的白紫装甲与喷焰。
      const sides=await page.evaluate(()=>[-1,1].map(s=>{
        const pixels=ctx.getImageData(canvas.width/2+(s<0?-640:80),0,560,canvas.height).data;
        let lit=0;
        for(let i=0;i<pixels.length;i+=4) if(pixels[i+2]>150 && pixels[i+1]>80) ++lit;
        return lit>400;
      }));
      assert.deepEqual(sides,[cut!=='折返',cut!=='前冲'],`${cut}：主翼与蓝焰方位`);
      await page.evaluate(()=>setBackground('腐化')); await wait(t);
    }
  }
  assert.deepEqual(errors,[]);
  await page.close();
}

(async () => {
  fs.mkdirSync(output,{recursive:true});
  const browser = await chromium.launch({channel:'chrome',headless:true});
  if (realtime) {
    if (process.argv.includes('--targets') || !process.argv.includes('--fan')) await checkTargetOrder(browser);
    if (process.argv.includes('--targets')) {await browser.close();return;}
    await checkFan(browser);
    if (process.argv.includes('--fan')) {await browser.close();return;}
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
