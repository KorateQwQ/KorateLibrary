// 在项目外安装 Playwright，使用本机 Chrome 的无头模式；不读写玩家的浏览器配置。
const assert = require('node:assert/strict');
const {resolve} = require('node:path');
const {copyFileSync,mkdtempSync,unlinkSync,rmdirSync} = require('node:fs');
const {tmpdir} = require('node:os');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');

const output = resolve(__dirname,'../../.vissandbox/rune-wiki');
const source = pathToFileURL(resolve(__dirname,'index.html')).href;
const folder = mkdtempSync(resolve(tmpdir(),'rune-wiki-'));
const copy = resolve(folder,'好友收到的图鉴.html');
copyFileSync(resolve(output,'铭牌图鉴.html'),copy);
const portable = pathToFileURL(copy).href;

async function open(browser,url,width,height,scale,javaScriptEnabled=true) {
  const page = await browser.newPage({viewport:{width,height},deviceScaleFactor:scale,javaScriptEnabled,offline:url===portable,reducedMotion:'reduce'});
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror',e=>errors.push(e.stack));
  page.on('requestfailed',r=>errors.push(r.url()));
  page.on('request',r=>{ if (url===portable && r.url().split('#')[0]!==portable) errors.push(r.url()); });
  await page.goto(url);
  await page.evaluate(()=>document.fonts.ready);
  await page.locator('.card').first().waitFor();
  assert.deepEqual(errors,[]);
  return {page,errors};
}

// 以无字 PNG 的格坐标为准，逐牌核对实际布局。卡图不能替代可读的文字层。
function measureCards() {
  const issues = [];
  for (const face of document.querySelectorAll('.face')) {
    const id = face.closest('[data-art]').dataset.art;
    const card = byId.get(id);
    const plate = face.querySelector('.plate');
    const file = '../RunePlaqueReveal/Textures/Cards/'+id+'.png';
    if (card.effectOnly ? !!plate : !plate || plate.src!==(window.codexImages?.[file] ?? new URL(file,location.href).href) ||
        getComputedStyle(plate).imageRendering!=='pixelated' || plate.naturalWidth!==105 || plate.naturalHeight!==139)
      issues.push(id+' 缺少对应像素牌');
    const rect = face.getBoundingClientRect();
    if (!rect.width) continue;
    const {summary,lines} = describe(card,level,quality,false);
    const small = !!face.querySelector('.short')?.offsetWidth;
    const copy = small ? '.short' : '.summary';
    const footer = small ? '.place' : '.imprint';
    const expected = small ? overviewLines(card,card.values[level][quality]).join('') : summary;
    const imprint = small ? (card.trigger ? '无相 · '+card.subtitle : card.subtitle) : settingsFor(card);
    if (face.querySelector('h3').textContent!==card.name || face.querySelector(copy).textContent!==expected ||
        !face.querySelector(footer).textContent.includes(imprint) || small!==!!(face.closest('article') && rect.width<268))
      issues.push(id+' 牌面数据错误');
    const bounds = selector=>{
      const area = face.querySelector(selector).getBoundingClientRect();
      return {top:(area.top-rect.top)*139/rect.height,bottom:(area.bottom-rect.top)*139/rect.height,width:area.width*105/rect.width};
    };
    const tag = bounds('.tag'), title = bounds('h3'), text = bounds(copy), stats = bounds(footer);
    if (Math.abs(rect.height/rect.width-139/105)>.001 || title.top<53 || title.bottom>69 ||
        tag.width>(small?40:card.group==='Hallow'?17:23) || tag.top<69 || tag.bottom>(small?78:77) ||
        text.top<tag.bottom || text.top<76 || text.bottom>116 || stats.top<120 || stats.bottom>(small?131:130) || stats.width>84)
      issues.push({id,level,quality,title,tag,text,stats});
    if (small || lines) for (const line of face.querySelectorAll(copy+' .line')) {
      if (line.getBoundingClientRect().height>parseFloat(getComputedStyle(line).lineHeight)+1 || line.scrollWidth>line.clientWidth+1) issues.push(id+' 意外换行 '+line.textContent);
    }
    const mark = face.closest('article')?.querySelector('.mark');
    if (mark) {
      const ink = mark.querySelector('use').getBoundingClientRect(), hit = mark.getBoundingClientRect();
      if (ink.top<hit.top-1 || ink.bottom>hit.bottom+1 || ink.left<hit.left-1 || ink.right>hit.right+1)
        issues.push(id+' 书签超出点击区域');
    }
  }
  return issues;
}

async function checkFaces(page) {
  await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));
  assert.deepEqual(await page.evaluate(measureCards),[]);
}

async function checkLayout(browser,width,height,scale) {
  const {page,errors} = await open(browser,source,width,height,scale);
  const snapshot = name=>page.screenshot({path:resolve(output,`${name}-${width}x${height}-${scale}.png`)});
  async function measure() {
    const problems = await page.evaluate(()=>{
      const nodes = document.querySelectorAll('body,.toolbar,.options,nav,.section-heading,.entry,.caption,.title-row,.dialog-body,.popover');
      const clipped = [...nodes].filter(n=>n.clientWidth && n.scrollWidth>n.clientWidth+1).map(n=>n.className || n.tagName);
      const broken = [...document.images].filter(i=>i.complete && !i.naturalWidth).map(i=>i.src.slice(-60));
      return {clipped,broken};
    });
    assert.deepEqual(problems,{clipped:[],broken:[]});
    await checkFaces(page);
  }
  await measure();
  const shown = ()=>page.locator('article.card').evaluateAll(nodes=>nodes.filter(n=>{
    const r = n.getBoundingClientRect();
    return r.top>=0 && r.bottom<=innerHeight;
  }).length);
  if (width===1366 || width===1920) {
    assert.ok(await shown()>=(width===1366?12:24));
    await page.locator('#cardSize').press('Home');
    assert.ok(await shown()>=(width===1366?24:44));
    await measure();
    await snapshot('small');
    await page.click('#resetSize');
  }
  await snapshot('index');
  await page.click('#stats summary');
  await page.locator('#levels button').last().click();
  await page.locator('#quality button').last().click();
  await measure();
  await page.click('#reset');
  await page.keyboard.press('Escape');
  await page.locator('[data-art=blackSun] .entry').click();
  await page.locator('dialog[open]').waitFor();
  await measure();
  await snapshot('detail');
  await page.keyboard.press('Escape');
  await page.locator('nav [href="#ordinary"]').click();
  await page.waitForSelector('nav [href="#ordinary"][aria-current]');
  await measure();
  await snapshot('ordinary');
  await page.locator('nav [href="#environment"]').click();
  await page.waitForSelector('nav [href="#environment"][aria-current]');
  await measure();
  await snapshot('environment');
  await page.selectOption('[aria-label="环境来源"]','Ocean');
  await page.click('[data-art=sharkAmbush] .entry');
  await page.waitForSelector('dialog[open][data-art=sharkAmbush]');
  await measure();
  await snapshot('shark');
  await page.keyboard.press('Escape');
  await page.selectOption('[aria-label="环境来源"]','');
  await page.click('#listView');
  await measure();
  await snapshot('list');
  await page.click('#stats summary');
  assert.ok(await page.evaluate(()=>{
    const rect = document.querySelector('.popover').getBoundingClientRect();
    return rect.left>=0 && rect.right<=innerWidth && rect.bottom<=innerHeight;
  }));
  assert.deepEqual(errors,[]);
  await page.close();
  console.log(`布局 ${width}×${height} @${scale} 通过`);
}

async function checkActions(browser,url) {
  const {page,errors} = await open(browser,url,1366,768,1);
  const count = () => page.locator('article.card').count();
  const category = async name=>{
    await page.click(`nav [href="#${name}"]`);
    await page.waitForSelector(`nav [href="#${name}"][aria-current]`);
  };
  const cards = await page.evaluate(()=>entries.map(c=>({id:c.id,name:c.name,group:c.group,category:c.category,effectOnly:c.effectOnly})));
  assert.equal(await count(),cards.length);
  assert.deepEqual(await page.locator('.grid article.card').evaluateAll(nodes=>nodes.map(n=>n.dataset.art)),await page.evaluate(()=>ordered.map(c=>c.id)));
  assert.deepEqual(await page.evaluate(()=>{
    const issues = [];
    const ids = ordered.map(c=>c.id);
    if (ids.length!==new Set(ids).size || ids.length!==catalog.cards.length) issues.push('丢失或重复');
    const internal = /显化|结算顺序|试算|编辑器|策划|占位|\{值\}|undefined|NaN|%%/;
    for (const card of entries) {
      if (document.querySelectorAll(`article[data-art="${card.id}"] .face .plate`).length!==(card.effectOnly?0:1)) issues.push(card.id);
      const literal = brief[card.id]?.match(/\d+(?:\.\d+)?%?/g) ?? [];
      const pool = `${card.when}${card.text}`.match(/\d+(?:\.\d+)?%?/g) ?? [];
      for (const n of literal) if (!pool.includes(n)) issues.push(`${card.name}：卡面 ${n} 与完整机制不符`);
      for (const [j,values] of card.values.entries()) for (const [k,value] of values.entries()) {
        const {summary,full} = describe(card,j,k,false);
        const short = overviewLines(card,value).join('');
        if (card.passive && ![short,summary,full].every(text=>text.startsWith(card.passive))) issues.push(card.id+' 缺少常驻效果');
        if (!short.includes(value) || !summary.includes(value) || !full.includes(value) || internal.test(short+summary+full)) issues.push(`${card.name}：${summary}`);
      }
    }
    return issues;
  }),[]);

  // 验证所有档位的实际牌面，包含最长的多位数和小数。
  const slider = page.locator('#cardSize');
  const size = async n=>{
    assert.equal(await slider.inputValue(),String(n));
    assert.equal(await page.textContent('#resetSize'),n+'%');
    assert.equal(await page.isDisabled('#smaller'),n===70);
    assert.equal(await page.isDisabled('#larger'),n===170);
  };
  await size(100);
  await page.evaluate(()=>window.scrollTo(0,920));
  const y = await page.evaluate(()=>scrollY);
  for (const button of ['#larger','#smaller']) {
    const rect = await page.locator(button).boundingBox();
    await page.mouse.click(rect.x+rect.width/2,rect.y+rect.height/2);
  }
  assert.ok(Math.abs(await page.evaluate(()=>scrollY)-y)<=1,'调回原大小时丢失阅读位置');
  await page.evaluate(()=>window.scrollTo(0,0));
  await page.click('#smaller');
  await size(95);
  await page.click('#larger');
  await slider.press('ArrowRight');
  await size(105);
  await page.reload();
  await size(105);
  for (const [key,n] of [['End',170],['Home',70]]) {
    await slider.press(key);
    await size(n);
    await page.click('#stats summary');
    for (const level of await page.locator('#levels button').all()) {
      await level.click();
      for (const quality of await page.locator('#quality button').all()) {
        await quality.click();
        await checkFaces(page);
      }
    }
    await page.click('#reset');
    await page.keyboard.press('Escape');
  }
  await page.selectOption('[aria-label="环境来源"]','Ocean');
  assert.equal(await count(),5);
  await size(70);
  await page.click('#resetSearch');
  await page.click('#listView');
  await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));
  assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('.card')].flatMap(n=>{
    const card = byId.get(n.dataset.art);
    const icon = n.querySelector('.glyph');
    const file = '../../RoguelikeSystem/RunePlaques/Assets/Icons/'+card.id+'.png';
    const full = describe(card,level,quality,false).full;
    if (card.effectOnly) return !icon && n.querySelector('p').textContent===full ? [] : [card.id];
    return icon.src===(window.codexImages?.[file] ?? new URL(file,location.href).href) &&
      icon.naturalWidth===43 && icon.naturalHeight===41 && n.querySelector('p').textContent===full ? [] : [card.id];
  })),[]);
  assert.ok(await page.isHidden('.sizing'));
  await page.click('#gridView');
  assert.ok(await page.isVisible('.sizing'));
  await size(70);

  // 逐张通过地址打开，检查详情不是仅有一个空壳的示例页。
  for (const {id,name,effectOnly,category} of cards) {
    await page.evaluate(id=>{location.hash='all?card='+id;},id);
    await page.waitForSelector(`dialog[open][data-art="${id}"]`);
    assert.equal(await page.textContent('#cardTitle'),name);
    const origin=await page.textContent('.source p');
    if (category==='environment') assert.match(origin,/进入困难模式后，在.+中击败敌怪.*显现.*探索新区域/,name);
    if (category==='ordinary') assert.doesNotMatch(origin,/困难模式/,name);
    assert.ok(await page.isVisible('#banner .summary'));
    assert.equal(await page.textContent('.effect'),await page.evaluate(id=>describe(byId.get(id),level,quality,false).full,id));
    if (effectOnly) assert.equal(await page.locator('#banner .plate').count(),0);
    else assert.equal(await page.locator('#banner .plate').getAttribute('src'),await page.locator(`article[data-art="${id}"] .plate`).getAttribute('src'));
  }
  await page.click('.close');
  await page.keyboard.press('/');
  assert.ok(await page.locator('#query').evaluate(e=>e===document.activeElement));
  await page.fill('#query','黑日');
  assert.equal(await count(),1);
  await page.click('#save-blackSun');
  await page.reload();
  await category('saved');
  await size(70);
  await page.click('#resetSize');
  await size(100);
  assert.equal(await count(),1);
  await page.click('#save-blackSun');
  assert.ok(await page.isVisible('#empty'));
  await page.click('#showAll');
  await page.waitForSelector('nav [href="#all"][aria-current]');
  await page.fill('#query','不存在的铭牌');
  assert.equal(await count(),0);
  await page.click('#clear');
  await page.selectOption('#theme','召唤');
  assert.equal(await count(),7);
  for (const id of ['spiritCall','manaSwarm','wildInstinct','honeyBrew','sharkAmbush','beehive','loneKing']) {
    const passive='仆从栏上限提高 '+(id==='loneKing'?2:1)+'。';
    assert.ok((await page.textContent('[data-art='+id+'] .caption')).includes(passive),id);
  }
  assert.ok((await page.locator('.tag').allTextContents()).every(x=>x==='召唤'));
  assert.equal(await page.locator('article[data-art=wildInstinct]').count(),1,'野性本能应归入召唤');
  assert.equal(await page.locator('article[data-art=prismaticLens]').count(),0,'折光棱镜不属于召唤');
  await page.selectOption('#theme','暴击');
  const lens=page.locator('article[data-art=prismaticLens] .caption');
  assert.equal(await lens.count(),1,'折光棱镜应归入暴击');
  assert.match(await lens.textContent(),/暴击伤害.*折射给附近.*折射回原目标/s);
  await page.selectOption('#theme','增伤');
  assert.match(await page.textContent('article[data-art=judgmentSpear] .caption'),/Boss.*处决秒杀/s);
  await page.selectOption('#theme','追加攻击');
  assert.match(await page.textContent('article[data-art=blackSun] .caption'),/武器命中.*折光棱镜.*雪崩.*魔法伤害/s);
  await page.click('#resetSearch');
  await category('prismatic');
  assert.equal(await count(),cards.filter(c=>c.category==='prismatic').length);
  await page.click('#stats summary');
  await page.locator('#levels button',{hasText:/^17$/}).click();
  await page.locator('#quality button',{hasText:'120%'}).click();
  assert.match(await page.textContent('[data-art=loneKing] .caption'),/1020 点/);
  assert.match(await page.textContent('[data-art=fixedStar] .caption'),/25%/);
  assert.match(await page.textContent('[data-art=twinStars] .caption'),/0.8 秒/);
  await page.click('#reset');
  await page.keyboard.press('Escape');
  await page.click('article[data-art=blackSun] .entry');
  await page.waitForSelector('dialog[open][data-art=blackSun]');
  assert.match(await page.textContent('.effect'),/武器攻击命中.*额外充能 2 点.*点魔法伤害/s);
  assert.equal(await page.locator('.related a',{hasText:'折光棱镜'}).count(),1);
  await page.locator('.related a',{hasText:'雪崩'}).click();
  await page.waitForSelector('dialog[data-art=avalanche]');
  await page.goBack();
  await page.waitForSelector('dialog[data-art=blackSun]');
  await page.keyboard.press('Escape');
  await category('environment');
  for (const group of new Set(cards.filter(c=>c.category==='environment').map(c=>c.group))) {
    await page.selectOption('[aria-label="环境来源"]',group);
    assert.equal(await count(),cards.filter(c=>c.group===group).length);
  }
  await page.selectOption('[aria-label="环境来源"]','Ocean');
  await page.click('[data-art=longTide] .entry');
  await page.waitForSelector('dialog[open][data-art=longTide]');
  await page.keyboard.press('ArrowLeft');
  await page.waitForSelector('dialog[data-art=tideTorpedo]');
  assert.equal(await page.textContent('#position'),'5 / 5');
  await page.click('#next');
  await page.waitForSelector('dialog[data-art=longTide]');
  await page.keyboard.press('ArrowRight');
  await page.waitForSelector('dialog[data-art=returningTide]');
  await page.keyboard.press('Escape');
  assert.equal(await count(),5);
  await page.selectOption('[aria-label="环境来源"]','Corruption');
  await page.click('#listView');
  assert.match(await page.textContent('[data-art=manaSwarm] .caption'),/当前魔力的 20%/);
  await page.click('[data-art=manaSwarm] .entry');
  await page.check('#witch');
  assert.match(await page.textContent('.effect'),/最大魔力的 10%/);
  await page.evaluate(()=>Promise.all([...document.images].map(img=>img.decode())));
  await page.keyboard.press('Escape');
  await page.click('#gridView');
  await category('ordinary');
  await page.fill('#query','蓄势');
  assert.equal(await count(),1);
  await page.click('#resetSearch');
  assert.equal(await count(),cards.filter(c=>c.category==='ordinary').length);
  assert.deepEqual(errors,[]);
  console.log(`${url===source?'项目':'单文件'}：${cards.length} 张铭牌、全部数值档、详情与交互通过`);
  await page.close();
}

async function main() {
  const browser = await chromium.launch({channel:'chrome',headless:true});
  const {page,errors} = await open(browser,portable,1366,768,1,false);
  const ids = await page.locator('#offlineCards .plate').evaluateAll(nodes=>nodes.map(n=>n.naturalWidth===105 && n.naturalHeight===139 ? n.closest('details').dataset.art : null));
  const textures = require('../RunePlaqueReveal/Textures/index.json');
  assert.deepEqual([...ids].sort(),Object.keys(textures).sort(),'离线图鉴应逐一收录所有铭牌贴图');
  assert.match(await page.textContent('#offlineCards [data-art=goldenScatter] > p'),/不消耗弹药.*流沙.*防御降低/);
  const patrol = await page.textContent('#offlineCards [data-art=starPatrol] > p');
  assert.match(patrol,/飞行.*远程伤害时.*浮游兵装.*阶段门槛.*实战任务/);
  assert.doesNotMatch(patrol,/半伤|各追加一轮|星之雨/);
  assert.match(await page.textContent('#offlineCards [data-art=spiritCall] > p'),/仆从栏上限提高 1。.*4 只幽魂.*10 点召唤伤害/);
  assert.equal(textures.powerPact.theme,'Dungeon');
  for (const [id,theme] of Object.entries({closeQuarters:'Sandstorm',goldenScatter:'Sandstorm',spiritCall:'Dungeon',starPatrol:'Prismatic'})) {
    assert.equal(textures[id].theme,theme,id);
    assert.equal(textures[id].icon,'Icons/'+id+'.png');
  }
  await page.click('#offlineCards [data-art=sharkAmbush] summary');
  assert.match(await page.innerText('#offlineCards details[open] > p'),/潜鲨/);
  assert.deepEqual(errors,[]);
  await page.close();
  console.log(`独立目录断网、禁用脚本，${ids.length} 张静态牌与展开说明通过`);
  await checkActions(browser,source);
  await checkActions(browser,portable);
  for (const [w,h,scale] of [[1920,1080,1],[1366,768,1],[1536,864,1.25],[1920,1080,2],[390,844,1],[320,680,1],[586,800,1],[731,900,1],[768,1024,1],[1121,765,1],[1211,800,1]])
    await checkLayout(browser,w,h,scale);
  await browser.close();
  unlinkSync(copy);
  rmdirSync(folder);
}

main();
