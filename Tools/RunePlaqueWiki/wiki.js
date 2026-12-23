'use strict';

const $ = selector => document.querySelector(selector);
const query = $('#query'), theme = $('#theme'), stats = $('#stats'), content = $('#content');
const detail = $('#detail'), categoryLinks = [...document.querySelectorAll('nav a')];
const storageKey = 'kl.runeCodex.saved';
const sizeKey = 'kl.runeCodex.cardSize';
const sizeInput = $('#cardSize');
const saved = new Set(JSON.parse(localStorage.getItem(storageKey) ?? '[]').filter(id=>byId.has(id)));
const defaultLevel = catalog.levels.indexOf(7);
let level = defaultLevel, quality = 1;
let page = null, region = '', active = null, visibleCards = [];

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function icon(name) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns,'svg');
  const use = document.createElementNS(ns,'use');
  svg.classList.add('icon');
  svg.setAttribute('aria-hidden','true');
  use.setAttribute('href','#'+name);
  svg.append(use);
  return svg;
}

function image(src, className) {
  const img = el('img',className);
  img.alt = '';
  img.src = window.codexImages ? window.codexImages[src] : src;
  return img;
}

function glyph(card) {
  if (card.effectOnly) return document.createDocumentFragment();
  return image(`../../RoguelikeSystem/RunePlaques/Assets/Icons/${card.id}.png`, 'glyph');
}

function settingsFor(card) {
  const q = card.trigger ? catalog.ordinary : catalog.special;
  return `共鸣 ${catalog.levels[level]} 级 · 品质 ${q[quality]}%`;
}

// 无字牌上已合成主图、角花和闪星。所有文字保留为可检索的独立图层。
function face(card,{summary,lines,short}) {
  const paper = el('div','face');
  if (!card.effectOnly) {
    const plate = image(`../RunePlaqueReveal/Textures/Cards/${card.id}.png`,'plate');
    plate.width = 105;
    plate.height = 139;
    paper.append(plate);
  }
  const caption = el('div','caption');
  function copy(rows,style) {
    const text = el('p',style);
    for (const line of rows) {
      const row = el('span','line');
      row.append(rich(line));
      text.append(row);
    }
    return text;
  }
  const stats = el('div','imprint',settingsFor(card));
  if (short || card.category!=='prismatic') stats.prepend(el('span','origin',card.subtitle));
  const tag = el('span','tag',card.theme);
  tag.classList.toggle('long',card.theme.length>3);
  caption.append(el('h3',null,card.name),tag,copy(lines ?? [summary],'summary'),stats);
  if (short) {
    caption.append(copy(short,'short'));
    caption.append(el('span','place',card.trigger ? '无相 · '+card.subtitle : card.subtitle));
  }
  paper.append(caption);
  return paper;
}

function listRow(card,full) {
  const seal = el('div','seal');
  seal.append(glyph(card));
  const caption = el('div','caption');
  const heading = el('div','title-row');
  heading.append(el('h3',null,card.name),el('span','tag',card.theme),el('span','origin',card.subtitle));
  const copy = el('p');
  copy.append(rich(full));
  caption.append(heading,copy);
  return [seal,caption];
}

// 只把数字和单位作为一个整体强调。编辑器输入始终作为普通文字插入。
function rich(text, magic=false) {
  const frag = document.createDocumentFragment();
  const pattern = /\d+(?:\.\d+)?(?:～\d+)?(?:%| (?:秒|格|层|码|点|只|枚|柄|颗|条|种|对|栏|倍|个百分点))?|魔力|冻结/g;
  let last = 0;
  for (const match of text.matchAll(pattern)) {
    const term = match[0];
    frag.append(text.slice(last,match.index));
    if (term==='魔力' && magic) {
      const mana = el('span','magic',term);
      mana.prepend(image('art/magic.png','term'));
      frag.append(mana);
    } else if (term==='冻结') {
      const freeze = el('span','freeze',term);
      freeze.prepend(image('../../Drawing/Snippets/Icons/IceIcon.png','term'));
      frag.append(freeze);
    } else frag.append(term==='魔力' ? term : el('strong',null,term));
    last = match.index+term.length;
  }
  frag.append(text.slice(last));
  return frag;
}

function updateMark(button,card) {
  button.setAttribute('aria-label',`收藏${card.name}`);
  button.title = saved.has(card.id) ? '取消收藏' : '收藏';
  button.setAttribute('aria-pressed',saved.has(card.id));
}

function updateTabs() {
  for (const link of categoryLinks) {
    const name = link.hash.slice(1);
    if (page===name) link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
    link.querySelector('span').textContent = name==='all' ? entries.length : name==='saved' ? saved.size : entries.filter(c=>c.category===name).length;
  }
}

function toggleSaved(card) {
  if (saved.has(card.id)) saved.delete(card.id);
  else saved.add(card.id);
  localStorage.setItem(storageKey,JSON.stringify([...saved]));
  if (page==='saved') render();
  else {
    updateTabs();
    const mark = document.getElementById('save-'+card.id);
    if (mark) updateMark(mark,card);
  }
  if (detail.open) {
    updateMark($('#detail .mark'),card);
    updatePager();
  }
}

function cardElement(card,description) {
  const article = el('article',`card ${card.category}`);
  article.dataset.art = card.id;
  article.dataset.region = card.group;
  const link = el('a','entry');
  link.href = destination(card);
  const list = content.classList.contains('list');
  if (list) link.append(...listRow(card,description.full));
  else link.append(face(card,description));
  const mark = el('button','mark');
  mark.id = 'save-'+card.id;
  mark.append(icon(list ? 'bookmark' : 'ribbon'));
  updateMark(mark,card);
  mark.addEventListener('click',()=>toggleSaved(card));
  article.append(link,mark);
  return article;
}

function headingFor(category,count) {
  const head = el('div','section-heading');
  const title = el('h2',null,sections[category]?.title ?? (category==='saved' ? '我的收藏' : '铭牌总览'));
  title.prepend(sections[category] ? image(`art/${category}.png`,'sigil') : icon(category==='saved'?'bookmark':'cards'));
  head.append(title,el('span','total',count),el('div','rule'));
  if (category==='environment' || category==='all' || (category==='saved' && (region || visibleCards.some(c=>c.region)))) {
    const label = el('label','pick');
    const select = el('select');
    select.setAttribute('aria-label','环境来源');
    select.add(new Option('全部环境',''));
    for (const key of regions) select.add(new Option(catalog.regions[key],key));
    select.value = region;
    select.addEventListener('change',()=>{
      region = select.value;
      replaceAddress();
      render();
      window.scrollTo(0,0);
      $('.section-heading select').focus({preventScroll:true});
    });
    label.append(icon('mountain'),select,icon('chevron'));
    head.append(label);
  }
  if (category==='ordinary') {
    const note = el('span','alias','无相铭牌');
    head.append(note);
  }
  return head;
}

function render() {
  updateTabs();
  const words = query.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matches = [];
  for (const c of ordered) {
    if (page==='saved' ? !saved.has(c.id) : page!=='all' && page!==c.category) continue;
    if ((region && c.group!==region) || (theme.value && c.theme!==theme.value)) continue;
    const description = describe(c,level,quality,false);
    description.short = overviewLines(c,c.values[level][quality]);
    const {summary,full} = description;
    const search = [c.name, sections[c.category].title, c.subtitle, c.theme, summary, full,
      description.short.join(''),
      c.trigger ? '无相' : '', c.witch ? '灰之魔女' : ''].join(' ').toLowerCase();
    if (words.every(word=>search.includes(word))) matches.push({card:c,description});
  }
  visibleCards = matches.map(row=>row.card);
  const count = visibleCards.length;
  const filtered = !!(words.length || theme.value || region);
  $('.result').hidden = !filtered;
  $('#status').textContent = [query.value.trim() && `“${query.value.trim()}”`, theme.value, catalog.regions[region], `共 ${count} 张`].filter(Boolean).join('  ·  ');
  $('#clear').hidden = !query.value;
  $('kbd').hidden = !!query.value;
  $('#empty').hidden = count>0;
  if (!count) {
    const nothingSaved = page==='saved' && !saved.size;
    $('#empty h2').textContent = nothingSaved ? '还没有收藏铭牌' : '没有符合条件的铭牌';
    $('#empty p').textContent = nothingSaved ? '点亮铭牌上的书签，即可在这里查看。' : '试试其他名称、效果或环境。';
  }
  // 全部和收藏也连续排版，分类切换处不空出半行。
  const section = el('section',page);
  const grid = el('div','grid');
  grid.append(...matches.map(({card,description})=>cardElement(card,description)));
  section.append(headingFor(page,count),grid);
  content.replaceChildren(section);
}

function showDetail(card) {
  active = card;
  detail.dataset.art = card.id;
  detail.dataset.region = card.group;
  updatePager();
  $('.meta').textContent = [card.region ?? (card.trigger ? '无相' : '棱彩'), card.theme, settingsFor(card)].join('  ·  ');
  $('#cardTitle').textContent = card.name;
  updateMark($('#detail .mark'),card);
  $('#witchOption').hidden = !card.witch;
  const witch = card.witch && $('#witch').checked;
  const description = describe(card,level,quality,witch);
  const {full} = description;
  $('#banner').replaceChildren(face(card,description));
  $('.effect').replaceChildren(rich(full,witch));
  $('.glossary').open = false;
  $('.glossary').hidden = !full.includes('武器攻击');
  $('.source p').textContent = sections[card.category].source.replace('{环境}',card.region);
  const neighbours = related(card);
  $('.related').hidden = !neighbours.length;
  $('.related div').replaceChildren(...neighbours.map(neighbour=>{
    const a = el('a',null,neighbour.name);
    a.prepend(glyph(neighbour));
    a.href = destination(neighbour);
    return a;
  }));
  if (!detail.open) detail.showModal();
  $('.dialog-scroll').scrollTop = 0;
}

// 翻牌只遍历当前结果。关联铭牌可以跳出筛选范围，此时隐藏页码。
function updatePager() {
  const i = visibleCards.indexOf(active);
  $('.pager').hidden = i<0 || visibleCards.length<2;
  $('#position').textContent = `${i+1} / ${visibleCards.length}`;
}

function turnPage(delta) {
  if ($('.pager').hidden) return;
  const n = visibleCards.length;
  const next = visibleCards[(visibleCards.indexOf(active)+delta+n)%n];
  history.replaceState(null,'',destination(next));
  route();
}

// 分类、筛选与单卡都可用地址直接打开。更换详情时不销毁下方的列表和滚动位置。
function destination(card=null) {
  const params = new URLSearchParams();
  if (region) params.set('region',region);
  if (theme.value) params.set('type',theme.value);
  if (query.value) params.set('q',query.value);
  if (card) params.set('card',card.id);
  return `#${page}${params.size ? '?'+params : ''}`;
}

function replaceAddress() {
  history.replaceState(null,'',destination());
}

function route() {
  const [tab,search] = location.hash.slice(1).split('?');
  const params = new URLSearchParams(search);
  const category = categoryLinks.some(a=>a.hash.slice(1)===tab) ? tab : 'all';
  const place = regions.includes(params.get('region')) ? params.get('region') : '';
  const type = Object.hasOwn(themes,params.get('type')) ? params.get('type') : '';
  const term = params.get('q') ?? '';
  const card = byId.get(params.get('card'));
  if (detail.open && !card) detail.close();
  if (page!==category || region!==place || theme.value!==type || query.value!==term) {
    page = category;
    region = place;
    query.value = term;
    theme.value = type;
    render();
    window.scrollTo(0,0);
  }
  if (card) showDetail(card);
  else active = null;
  document.title = card ? `${card.name} · 铭牌图鉴` : `${sections[page]?.title ?? (page==='saved' ? '我的收藏' : '铭牌图鉴')} · Rune Codex`;
}

function closeDetail() {
  replaceAddress();
  route();
}

function filter() {
  replaceAddress();
  render();
  window.scrollTo(0,0);
}

function settings() {
  const same = catalog.ordinary[quality]===catalog.special[quality];
  const percent = same ? `${catalog.special[quality]}%` : ['最低','标准','最高'][quality];
  $('#setting').textContent = `共鸣 ${catalog.levels[level]} 级 · 品质 ${percent}`;
  for (const [id,index] of [['levels',level],['quality',quality]]) {
    $('#'+id).querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',index===i));
  }
}

function choices(target,labels,change) {
  labels.forEach((text,index)=>{
    const button = el('button',null,text);
    button.onclick = ()=>{ change(index); settings(); render(); };
    target.append(button);
  });
}

// 调整时只重排网格，保留筛选、滚动位置和原来的 DOM。详情和列表有独立排版。
function resizeCards() {
  const size = sizeInput.valueAsNumber;
  content.style.setProperty('--scale',size/100);
  $('#resetSize').textContent = size+'%';
  sizeInput.setAttribute('aria-valuetext',size+'%');
  $('#smaller').disabled = size<=Number(sizeInput.min);
  $('#larger').disabled = size>=Number(sizeInput.max);
}

function readingPosition() {
  const top = $('.rail').getBoundingClientRect().bottom;
  const card = scrollY>top && [...content.querySelectorAll('.card')].find(c=>c.getBoundingClientRect().top>=top);
  return card ? {card,y:card.getBoundingClientRect().top} : null;
}

// 连续拖动或点击加减时沿用同一张牌，避免列数变化后逐次跳到上一行。
let anchor;
function changeSize() {
  if (!anchor?.card.isConnected || Math.abs(anchor.card.getBoundingClientRect().top-anchor.y)>1)
    anchor = readingPosition();
  resizeCards();
  if (anchor) window.scrollBy(0,anchor.card.getBoundingClientRect().top-anchor.y);
  localStorage.setItem(sizeKey,sizeInput.value);
}

sizeInput.value = localStorage.getItem(sizeKey) ?? sizeInput.defaultValue;
resizeCards();
sizeInput.oninput = changeSize;
$('#smaller').onclick = ()=>{ sizeInput.stepDown(); changeSize(); };
$('#larger').onclick = ()=>{ sizeInput.stepUp(); changeSize(); };
$('#resetSize').onclick = ()=>{ sizeInput.value=sizeInput.defaultValue; changeSize(); };

for (const label of Object.keys(themes)) theme.add(new Option(label,label));
choices($('#levels'),catalog.levels,i=>level=i);
choices($('#quality'),catalog.special.map((q,i)=>q===catalog.ordinary[i] ? q+'%' : ['最低','标准','最高'][i]),i=>quality=i);
$('#reset').onclick = ()=>{ level=defaultLevel; quality=1; settings(); render(); };
document.addEventListener('click',e=>{ if (!stats.contains(e.target)) stats.open=false; });
document.addEventListener('keydown',e=>{
  if (e.isComposing) return;
  if (detail.open) {
    if (!e.altKey && !e.metaKey && !e.ctrlKey && ['ArrowLeft','ArrowRight'].includes(e.key)) {
      e.preventDefault();
      turnPage(e.key==='ArrowLeft' ? -1 : 1);
    }
    return;
  }
  if (e.key==='Escape') stats.open=false;
  if (e.key==='/' && document.activeElement!==query && !e.ctrlKey && !e.altKey && !e.metaKey) {
    e.preventDefault();
    stats.open=false;
    window.scrollTo(0,0);
    query.focus();
    query.select();
  }
});
query.oninput = filter;
theme.onchange = filter;
$('#clear').onclick = ()=>{ query.value=''; filter(); query.focus(); };
$('#resetSearch').onclick = ()=>{ theme.value=''; query.value=''; region=''; filter(); };
$('#showAll').onclick = ()=>{ location.hash='all'; };
$('#previous').onclick = ()=>turnPage(-1);
$('#next').onclick = ()=>turnPage(1);
$('#witch').onchange = ()=>showDetail(active);
$('#detail .mark').onclick = ()=>toggleSaved(active);
$('.close').onclick = closeDetail;
detail.oncancel = e=>{e.preventDefault(); closeDetail();};
detail.onclick = e=>{ if (e.target===detail) closeDetail(); };
for (const mode of ['grid','list']) {
  $('#'+mode+'View').onclick = ()=>{
    content.classList.toggle('list',mode==='list');
    $('.sizing').hidden=mode==='list';
    $('#gridView').setAttribute('aria-pressed',mode==='grid');
    $('#listView').setAttribute('aria-pressed',mode==='list');
    render();
  };
}
$('#backTop').onclick = ()=>window.scrollTo(0,0);
window.addEventListener('scroll',()=>$('#backTop').hidden=window.scrollY<window.innerHeight*.65);
window.addEventListener('hashchange',route);
route();
settings();
