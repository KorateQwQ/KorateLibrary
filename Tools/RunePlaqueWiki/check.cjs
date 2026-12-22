// 在项目外安装 Playwright，使用本机 Chrome 的无头模式；不读写玩家的浏览器配置。
const assert = require('node:assert/strict');
const {resolve} = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');

const output = resolve(__dirname,'../../.vissandbox/rune-wiki');
const source = pathToFileURL(resolve(__dirname,'index.html')).href;
const portable = pathToFileURL(resolve(output,'铭牌图鉴.html')).href;

async function open(browser,url,width,height,scale) {
  const page = await browser.newPage({viewport:{width,height},deviceScaleFactor:scale,reducedMotion:'reduce'});
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror',e=>errors.push(e.stack));
  page.on('requestfailed',r=>errors.push(r.url()));
  page.on('request',r=>{ if (url===portable && !r.isNavigationRequest()) errors.push(r.url()); });
  await page.goto(url);
  await page.evaluate(()=>document.fonts.ready);
  await page.locator('.card').first().waitFor();
  assert.deepEqual(errors,[]);
  return {page,errors};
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
  }
  await measure();
  await snapshot('index');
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
  await page.click('#listView');
  await measure();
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
  const cards = await page.evaluate(()=>entries.map(c=>({id:c.id,name:c.name,group:c.group,category:c.category})));
  assert.equal(await count(),cards.length);
  assert.deepEqual(await page.locator('section').evaluateAll(nodes=>nodes.map(n=>n.className)),['prismatic','environment','ordinary']);
  assert.deepEqual(await page.evaluate(()=>{
    const issues = [];
    const ids = ordered.map(c=>c.id);
    if (ids.length!==new Set(ids).size || ids.length!==catalog.cards.length) issues.push('丢失或重复');
    const internal = /显化|结算顺序|试算|编辑器|策划|占位|\{值\}|undefined|NaN|%%/;
    for (const card of entries) {
      if (card.category!=='prismatic' && !document.querySelector(`[data-art="${card.id}"] .art :is(.emblem,.plaque)`)) issues.push(card.id);
      const literal = brief[card.id]?.match(/\d+(?:\.\d+)?%?/g) ?? [];
      const pool = `${card.when}${card.text}`.match(/\d+(?:\.\d+)?%?/g) ?? [];
      for (const n of literal) if (!pool.includes(n)) issues.push(`${card.name}：卡面 ${n} 与完整机制不符`);
      for (const [j,values] of card.values.entries()) for (const [k,value] of values.entries()) {
        const {summary,full} = describe(card,j,k,false);
        if (!summary.includes(value) || !full.includes(value) || internal.test(summary+full)) issues.push(`${card.name}：${summary}`);
      }
    }
    return issues;
  }),[]);

  // 逐张通过地址打开，检查详情不是仅有一个空壳的示例页。
  for (const {id,name} of cards) {
    await page.evaluate(id=>{location.hash='all?card='+id;},id);
    await page.waitForSelector(`dialog[open][data-art="${id}"]`);
    assert.equal(await page.textContent('#cardTitle'),name);
    assert.ok((await page.textContent('.effect')).length>4);
  }
  await page.click('.close');
  await page.keyboard.press('/');
  assert.ok(await page.locator('#query').evaluate(e=>e===document.activeElement));
  await page.fill('#query','黑日');
  assert.equal(await count(),1);
  await page.click('#save-blackSun');
  await page.reload();
  await category('saved');
  assert.equal(await count(),1);
  await page.click('#save-blackSun');
  assert.ok(await page.isVisible('#empty'));
  await page.click('#showAll');
  await page.waitForSelector('nav [href="#all"][aria-current]');
  await page.fill('#query','不存在的铭牌');
  assert.equal(await count(),0);
  await page.click('#clear');
  await page.selectOption('#theme','召唤');
  assert.ok(await count()>1);
  assert.ok((await page.locator('.tag').allTextContents()).every(x=>x==='召唤'));
  await page.click('#resetSearch');
  await category('prismatic');
  assert.equal(await count(),cards.filter(c=>c.category==='prismatic').length);
  await page.click('#stats summary');
  await page.locator('#levels button',{hasText:/^17$/}).click();
  await page.locator('#quality button',{hasText:'120%'}).click();
  assert.match(await page.textContent('[data-art=loneKing] .caption'),/1080 点/);
  assert.match(await page.textContent('[data-art=fixedStar] .caption'),/25%/);
  assert.match(await page.textContent('[data-art=twinStars] .caption'),/0.8 秒/);
  await page.click('#reset');
  await page.keyboard.press('Escape');
  await page.click('article[data-art=blackSun] .entry');
  await page.locator('.related a',{hasText:'冻伤'}).click();
  await page.waitForSelector('dialog[data-art=frostbite]');
  await page.goBack();
  await page.waitForSelector('dialog[data-art=blackSun]');
  await page.keyboard.press('Escape');
  await category('environment');
  for (const group of new Set(cards.filter(c=>c.category==='environment').map(c=>c.group))) {
    await page.selectOption('[aria-label="环境来源"]',group);
    assert.equal(await count(),cards.filter(c=>c.group===group).length);
  }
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
  await checkActions(browser,source);
  await checkActions(browser,portable);
  for (const [w,h,scale] of [[1920,1080,1],[1366,768,1],[1536,864,1.25],[1920,1080,2],[390,844,1]])
    await checkLayout(browser,w,h,scale);
  await browser.close();
}

main();
