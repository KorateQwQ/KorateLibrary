// 生成可单独发送的离线页。项目内的 index.html 不需要构建或本地服务。
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { changes, readProject, wikiCatalog } from '../RunePlaqueBalance/sync.mjs';

const project = readProject();
if (changes(project).some(([path])=>path===project.catalog))
  throw new Error('铭牌数据已改变，请先运行 node Tools/RunePlaqueBalance/sync.mjs');

const here = dirname(fileURLToPath(import.meta.url));
const read = file => readFileSync(resolve(here,file),'utf8');
const imageData = file => 'data:image/png;base64,'+readFileSync(resolve(here,file)).toString('base64');
const icons = '../../RoguelikeSystem/RunePlaques/Assets/';
const textures = '../RunePlaqueReveal/Textures/';
const index = JSON.parse(read(textures+'index.json'));
const catalog = wikiCatalog(project.data,project.environments);
const cards = catalog.cards.filter(card=>!card.effectOnly);
assert.deepEqual(Object.keys(index).sort(),cards.map(c=>c.id).sort(),'图鉴与像素牌不一致，请更新图稿并运行 RunePlaqueReveal/bake-cards.mjs');
const files = [
  'art/prismatic.png','art/environment.png','art/ordinary.png','art/magic.png',
  '../../Drawing/Snippets/Icons/IceIcon.png',
];
for (const {id,group} of cards) {
  const {card,icon,theme} = index[id];
  assert.deepEqual([theme,card,icon],[group,`Cards/${id}.png`,`Icons/${id}.png`],id+' 牌面索引不匹配');
  assert(readFileSync(resolve(here,icons+icon)).equals(readFileSync(resolve(here,textures+icon))),id+' 正式图标与预览不一致');
  files.push(icons+icon);
}
const images = Object.fromEntries(files.map(file=>[file,imageData(file)]));
// 单文件先提供可直接阅读的静态牌面。开启脚本后复用这些 PNG，按当前筛选重排。
const {ordered,overviewLines,describe} = runInNewContext(read('entries.js')+'\n;({ordered,overviewLines,describe})',{catalog});
const escape = text=>text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const level = catalog.levels.indexOf(7);
const staticCards = ordered.map(card=>{
  const file = card.effectOnly ? null : textures+index[card.id].card;
  const plate = file ? `<img class="plate" alt="" data-file="${escape(file)}" src="${imageData(file)}">` : '';
  const rows = overviewLines(card,card.values[level][1]);
  const place = card.trigger ? '无相 · '+card.subtitle : card.subtitle;
  return `<details class="card" data-art="${escape(card.id)}" data-region="${escape(card.group)}">
    <summary class="face">${plate}
      <div class="caption"><h3>${escape(card.name)}</h3><span class="tag">${escape(card.theme)}</span>
      <p class="short">${rows.map(line=>'<span class="line">'+escape(line)+'</span>').join('')}</p>
      <span class="place">${escape(place)}</span></div>
    </summary><p>${escape(describe(card,level,1,false).full)}</p></details>`;
}).join('\n');
const preview = `<div id="offlineCards">
  <p>共鸣 7 级 · 品质 100%　用浏览器打开文件可搜索铭牌、调整大小和切换数值。</p>
  <div class="grid">${staticCards}</div></div>`;
const scripts = [`window.codexImages = ${JSON.stringify(images)};
for (const img of document.querySelectorAll('#offlineCards .plate')) window.codexImages[img.dataset.file] = img.src;`];
const html = read('index.html')
  .replaceAll('art/book.png',imageData('art/book.png'))
  .replace(/<link rel="stylesheet" href="([^"]+)">/g, (_,file)=>
    '<style>'+read(file).replace(/url\((art\/\w+\.png)\)/g,(_,file)=>'url('+imageData(file)+')')+'</style>')
  .replace(/<script defer src="([^"]+)"><\/script>/g,(_,file)=>{ scripts.push(read(file)); return ''; })
  .replace('<div id="content"></div>',()=>'<div id="content">'+preview+'</div>')
  .replace('</body>',()=>scripts.map(code=>`<script>${code.replaceAll(/<\/script/gi,'<\\/script')}</script>`).join('\n')+'\n</body>');
const out = resolve(here,'../../.vissandbox/rune-wiki/铭牌图鉴.html');
mkdirSync(dirname(out),{recursive:true});
writeFileSync(out,html);
console.log(`离线单页：${out} (${Math.ceil(Buffer.byteLength(html)/1024)} KiB)`);
