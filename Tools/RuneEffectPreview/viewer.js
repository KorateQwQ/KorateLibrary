'use strict';

const $ = id => document.getElementById(id);
const catalog = window.previewCatalog;
const live = window.previewLive;
const root = live ? '/' : '../../.vissandbox/rune-effect-preview/frames/';
const media = path => window.previewFiles ? window.previewFiles[path] : path;
const canvas = $('scene');
const ctx = canvas.getContext('2d', {alpha:false});
const grounds = new Map();
const cache = new Map();
const backgrounds = ['腐化', '深色', '浅色'];
const lenses = [1, 2, 4];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
let effect, enemy, camera, variant, shot, background, zoom, x, y;
let buffered;
let position, last, playing, loop, previousFrame = '', pending, drag;
let dashFrames = [];

function fail(message) {
  playing = false;
  $('loading').hidden = true;
  $('fault').textContent = message;
  $('fault').hidden = false;
  throw new Error(message);
}

function choices(id, items, label, change, image) {
  const box = $(id);
  box.replaceChildren();
  for (const item of items) {
    const btn = document.createElement('button');
    if (image) {
      const img = document.createElement('img');
      img.alt = '';
      img.src = image(item);
      btn.append(img);
    }
    if (id === 'scenes') btn.append(document.createElement('i'));
    btn.append(label(item));
    btn.onclick = () => change(item);
    box.append(btn);
  }
}
function press(id, index) {
  [...$(id).children].forEach((btn,i) => btn.setAttribute('aria-pressed', String(i === index)));
}
function setPlaying(value) {
  last = null;
  playing = value;
  $('toggle').querySelector('use').setAttribute('href',value?'#pause':'#play');
  $('toggle').setAttribute('aria-label',value?'暂停':'播放');
  $('toggle').title = (value?'暂停':'播放')+' (空格)';
}
function setLoop(value) {
  loop = value;
  $('loop').setAttribute('aria-pressed', String(value));
}
function setBackground(value) {
  background = value;
  press('scenes', backgrounds.indexOf(value));
  redraw();
}
function setView(value) {
  zoom = value;
  // 1× 每个世界像素占一个画布像素。动态层只存中央活动区，镜头和背景共享完整视野。
  x = canvas.width / 2;
  y = canvas.height / 2;
  if (zoom > 2) {
    x += (shot?.x ?? effect.focusX ?? effect.width/2) - effect.width/2 + (effect.offsetX ?? 0);
    y += (shot?.y ?? effect.focusY ?? effect.height/2) - effect.height/2;
  }
  press('zoom',lenses.indexOf(zoom));
  $('viewport').classList.toggle('draggable', zoom > 1);
  redraw();
}
// 按实际显示帧取景，拖动保留相对于跟随点的偏移。部分片段为 2× 单独提供轨迹。
function applyCamera(tick, track = camera.track?.[tick]) {
  const w = canvas.width, h = canvas.height;
  const mid = zoom === 2 && (camera.midTrack?.[tick] ??
    (shot && camera.midShot?.start === shot.start && camera.midShot.track[tick-shot.start]));
  const target = zoom > 2 && track;
  const dx = mid ? mid[0]-w/2 : target ? target[0] - (shot?.x ?? effect.focusX ?? effect.width/2) : 0;
  const dy = mid ? mid[1]-h/2 : target ? target[1] - (shot?.y ?? effect.focusY ?? effect.height/2) : 0;
  const cx = Math.max(w/(2*zoom), Math.min(w-w/(2*zoom), x+dx));
  const cy = Math.max(h/(2*zoom), Math.min(h-h/(2*zoom), y+dy));
  x = cx-dx; y = cy-dy;
  ctx.setTransform(zoom,0,0,zoom,Math.round(w/2-cx*zoom),Math.round(h/2-cy*zoom));
}
function selectVariant(value) {
  variant = value;
  if (value) {
    press('variants',effect.variants.indexOf(value));
    $('detail').textContent = value.detail;
  }
  marks();
  redraw();
}
function enemyOptions(item) { return item.enemies ?? catalog.targets; }
function selectEnemy(value) {
  enemy = value;
  camera = effect.enemies ? value : effect;
  $('dash').hidden = !live || !camera.dashCooldown;
  press('targets',enemyOptions(effect).indexOf(value));
  redraw();
}
function selectShot(value) {
  shot = value;
  position = start();
  last = null;
  if (effect.shots) press('shots',value ? effect.shots.indexOf(value)+1 : 0);
  $('time').min = start();
  $('time').max = end()-1;
  marks();
  setView(zoom);
}
function selectEffect(index, targetId = enemy?.id, actId) {
  const entry = catalog.effects[index];
  $('effect').selectedIndex = index;
  $('title').textContent = entry.title;
  $('group').textContent = entry.group;
  $('icon').src = media('../../RoguelikeSystem/RunePlaques/Assets/'+entry.icon+'.png');
  $('performances').hidden = !entry.acts;
  if (entry.acts) {
    choices('acts',entry.acts,item => item.name,item => selectAct(item));
    selectAct(entry.acts.find(item => item.id === actId) ?? entry.acts[0],targetId);
  } else selectAct(entry,targetId);
}
function selectAct(item, targetId = enemy?.id) {
  releaseBuffer();
  dashFrames = [];
  $('dash').hidden = true;
  effect = item;
  const acts = catalog.effects[$('effect').selectedIndex].acts;
  if (acts) {
    press('acts',acts.indexOf(item));
    zoom = item.initialZoom ?? 1;
  }
  canvas.style.imageRendering = effect.smooth ? 'auto' : '';
  $('enemies').hidden = !effect.targets;
  if (effect.targets) {
    const options = enemyOptions(effect);
    choices('targets',options,t => t.name,selectEnemy,effect.enemies ? null : t => media(root+t.id+'.png'));
    selectEnemy(options.find(t => t.id === targetId) ?? options[0]);
  } else camera = effect;
  $('options').hidden = !effect.variants;
  $('cuts').hidden = !effect.shots;
  document.querySelector('aside').classList.toggle('simple', !effect.targets && !effect.variants);
  if (effect.variants) {
    $('option-title').textContent = effect.option;
    choices('variants', effect.variants, item => item.name, selectVariant);
  }
  if (effect.shots) choices('shots', [null,...effect.shots], v => v?.name ?? '完整', selectShot);
  shot = null;
  position = 0;
  selectVariant(effect.variants?.at(-1));
  selectShot(null);
  setPlaying(!reduced);
}
function reset(index = 0, targetId = catalog.targets[0].id, actId) {
  zoom = lenses[0];
  $('speed').value = '1';
  setLoop(true);
  selectEffect(index,targetId,actId);
  setBackground(backgrounds[effect.backdrop ?? 0]);
}
function start() { return shot?.start ?? 0; }
function end() { return shot?.end ?? effect.length; }
function activeMarks() {
  return (variant?.marks ?? effect.marks ?? []).filter(t => t >= start() && t < end());
}
function marks() {
  const ticks = $('marks');
  ticks.replaceChildren();
  const list = activeMarks();
  $('legend').hidden = !list.length;
  $('legend').textContent = (effect.markName ?? '关键帧')+' · '+list.length+' 次';
  for (const t of list) {
    const bar = document.createElement('i');
    bar.style.left = (t - start()) * 100 / (end()-start()-1) + '%';
    ticks.append(bar);
  }
}
function redraw() { previousFrame = ''; last = null; }
function seek(t) {
  position = Math.max(start(), Math.min(end()-1, Math.floor(t)));
  setPlaying(false);
}
function jump(direction) {
  const ticks = activeMarks();
  if (!ticks.length) return;
  if (direction < 0) ticks.reverse();
  seek(ticks.find(t => (t - Math.floor(position))*direction > 0) ?? ticks[0]);
}
function toggle() {
  if (live && playing && previousFrame) position = Number($('time').value);
  if (!playing && position >= end()-1) position = start();
  setPlaying(!playing);
}
function restart() { dashFrames = []; position = start(); setPlaying(true); }
function dash() {
  const tick = Math.max(1, liveTick());
  const prior = dashFrames.filter(t => t < tick);
  const lastDash = prior.at(-1) ?? camera.demoDashes.findLast(t => t < tick);
  if (tick - lastDash < camera.dashCooldown) return;
  dashFrames = [...prior, tick];
  position = tick;
  redraw();
}

function readPage(key) {
  const image = new Image();
  image.decoding = 'async';
  image.src = media(root + key + '.webp');
  return image.decode().then(() => image, error => {
    fail('无法读取预览帧 '+key+'。请运行「重建预览.cmd」。\n'+error);
  });
}

// 长演出按需加载，只保留少量相邻页。
function loadPage(key) {
  if (cache.has(key)) {
    const page = cache.get(key);
    cache.delete(key);
    cache.set(key,page);
    return page;
  }
  const entry = {ready:false};
  cache.set(key,entry);
  readPage(key).then(image => {entry.image = image; entry.ready = true;});
  if (cache.size > 5) cache.delete(cache.keys().next().value);
  return entry;
}
function backdrop(context, dx, dy, w, h, tick, scroll = camera.scroll?.[tick]) {
  if (scroll && background===backgrounds[0]) {
    if (!grounds.has('valley')) grounds.set('valley',movingValley(canvas.width,canvas.height));
    grounds.get('valley')(context,scroll);
    return;
  }
  if (background === backgrounds[0]) {
    const grounded = !!(effect.targets && enemy.ground);
    if (!grounds.has(grounded)) grounds.set(grounded,corruptionValley(grounded,canvas.width,canvas.height));
    context.drawImage(grounds.get(grounded),dx/2,dy/2,w/2,h/2,0,0,w,h);
  } else {
    context.fillStyle = background === backgrounds[1] ? '#191a24' : '#c5c4cf';
    context.fillRect(0,0,w,h);
  }
}
function releaseBuffer() {
  if (!buffered) return;
  for (const image of buffered.pages) image?.close();
  buffered = null;
}

// 高密度短片在开播前分批解码。把底图、普通层、叠色层按原始像素合成一次，
// 之后变速、拖动和循环只读成品。切换背景或演出时丢弃过期任务和纹理。
function prepare(folder, columns, dx, dy, first) {
  releaseBuffer();
  cache.clear();
  const {width:w, height:h, length, additive} = effect;
  const count = Math.ceil(length/(columns*catalog.rows));
  const buffer = buffered = {folder, background, pages:[], ready:false};
  const base = new OffscreenCanvas(w,h);
  const gc = base.getContext('2d',{alpha:false});
  gc.imageSmoothingEnabled = false;
  backdrop(gc,dx,dy,w,h);
  let next = 0;
  async function decode() {
    const target = new OffscreenCanvas(w*columns,h*catalog.rows);
    const paint = target.getContext('2d',{alpha:false});
    while (buffer === buffered && next < count) {
      const i = (first + next++) % count;
      const image = await readPage(folder+i);
      if (buffer !== buffered) return;
      for (let col=0;col<columns;col++) {
        const sx = col*w*(additive?2:1);
        for (let row=0;row<catalog.rows;row++) paint.drawImage(base,col*w,row*h);
        paint.drawImage(image,sx,0,w,target.height,col*w,0,w,target.height);
        if (additive) {
          paint.globalCompositeOperation = 'lighter';
          paint.drawImage(image,sx+w,0,w,target.height,col*w,0,w,target.height);
          paint.globalCompositeOperation = 'source-over';
        }
      }
      buffer.pages[i] = target.transferToImageBitmap();
    }
  }
  Promise.all(Array.from({length:Math.min(4,count)},decode)).then(() => {
    if (buffer !== buffered) return;
    // 等最后一批合成提交后再取时间基准，准备阶段的长帧不应跳过起射。
    requestAnimationFrame(() => {
      if (buffer !== buffered) return;
      buffer.ready = true;
      $('loading').hidden = true;
    });
  });
}
function updateTime(tick) {
  $('time').value = tick;
  $('time').setAttribute('aria-valuetext', '第 '+tick+' 帧');
  $('progress').style.width = ((tick-start()) / (end()-start()-1) * 100)+'%';
  $('clock').textContent = ((tick-start())/catalog.fps).toFixed(2)+' / '+((end()-start())/catalog.fps).toFixed(2)+' s';
  $('frame').textContent = tick+' 帧';
}
function sceneKey() {
  const inputs = camera.dashCooldown && dashFrames.length ? '@'+dashFrames.join(',') : '';
  return effect.id + '/' + (effect.targets ? enemy.id : 'idle') + (variant ? '-'+variant.id : '') + inputs + '/';
}
function draw(tick) {
  const folder = sceneKey();
  const frame = folder + tick;
  if (frame === previousFrame) return !effect.preload || buffered.ready;
  const columns = effect.columns ?? catalog.columns;
  const capacity = columns * catalog.rows;
  const index = Math.floor(tick / capacity);
  const w = canvas.width, h = canvas.height;
  const sw = effect.width, sh = effect.height;
  const dx = (w - sw)/2 + (effect.offsetX ?? 0), dy = (h - sh)/2;
  if (effect.preload && (buffered?.folder !== folder || buffered.background !== background))
    prepare(folder, columns, dx, dy, index);
  const page = effect.preload ? buffered : loadPage(folder+index);
  if (effect.preload ? !page.pages[index] : !page.ready) {
    pending ??= performance.now();
    if (performance.now()-pending > 160) $('loading').hidden = false;
    return false;
  }
  pending = null;
  // 优先显示起始帧或刚刚定位的帧，全部准备完才开始计时。
  $('loading').hidden = page.ready || !playing;
  const moved = !previousFrame;
  previousFrame = frame;
  const additive = !effect.preload && effect.additive;
  const sx = tick % columns * sw * (additive ? 2 : 1);
  const sy = Math.floor(tick % capacity / columns) * sh;
  ctx.save();
  ctx.imageSmoothingEnabled = !!effect.smooth;
  applyCamera(tick);
  if (moved || !effect.preload) backdrop(ctx,0,0,w,h,tick);
  ctx.drawImage(effect.preload ? page.pages[index] : page.image, sx, sy, sw, sh, dx, dy, sw, sh);
  if (additive) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(page.image,sx+sw,sy,sw,sh,dx,dy,sw,sh);
  }
  ctx.restore();
  updateTime(tick);
  if (playing && !effect.preload) {
    const next = (index+1)*capacity;
    if (next < end()) loadPage(folder+(index+1));
    else if (loop) loadPage(folder+Math.floor(start()/capacity));
  }
  return page.ready;
}
// rAF 时间戳可能在整数帧边界前后轻微抖动，避免连续重复上一帧再跳过下一帧。
function liveTick() { return Math.min(end()-1, Math.floor(position+.01)); }
function animate(now) {
  if (playing && last != null && !document.hidden) {
    position += (now-last)*Number($('speed').value)*catalog.fps/1000;
    if (position >= end()) {
      if (loop) position = start() + (position - start()) % (end() - start());
      else { position = end()-1; setPlaying(false); }
    }
  }
  if (document.hidden) last = null;
  else last = (live ? live.draw(liveTick()) : draw(Math.floor(position))) ? now : null;
  requestAnimationFrame(animate);
}
function fullscreen() {
  if (document.fullscreenElement) document.exitFullscreen();
  else $('player').requestFullscreen();
}
function configure() {
  if (!catalog) fail('尚未生成本机预览帧。请双击同目录下的「重建预览.cmd」，完成后刷新。');
  catalog.effects.forEach(e => $('effect').add(new Option(e.group+' · '+e.title, e.id)));
  $('effect').onchange = e => {selectEffect(e.target.selectedIndex); e.target.blur();};
  choices('scenes',backgrounds,v => v,setBackground);
  $('reset').onclick = () => reset();
  $('toggle').onclick = toggle;
  $('restart').onclick = restart;
  $('back').onclick = () => seek(position-1);
  $('forward').onclick = () => seek(position+1);
  $('time').oninput = e => seek(Number(e.target.value));
  $('time').onpointerdown = () => setPlaying(false);
  $('speed').onchange = e => { last=null; e.target.blur(); };
  $('legend').onclick = () => jump(1);
  $('loop').onclick = () => setLoop(!loop);
  choices('zoom',lenses,value => value+'×',setView);
  $('fullscreen').onclick = fullscreen;
  document.onfullscreenchange = () => {
    const full = !!document.fullscreenElement;
    $('fullscreen').querySelector('use').setAttribute('href', full?'#small':'#full');
    $('fullscreen').title = full?'退出全屏 (F)':'全屏 (F)';
  };
  document.onvisibilitychange = () => {last=null;};
  document.onkeydown = e => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.target.matches('select')) return;
    if (e.code === 'Space') toggle();
    else if (e.code === 'KeyX' && live && camera.dashCooldown) { if (!e.repeat) dash(); }
    else if (e.code === 'ArrowLeft') e.shiftKey ? jump(-1) : seek(position-1);
    else if (e.code === 'ArrowRight') e.shiftKey ? jump(1) : seek(position+1);
    else if (e.code === 'KeyR') restart();
    else if (e.code === 'KeyF') fullscreen();
    else return;
    e.preventDefault();
  };
  canvas.onpointerdown = e => {
    if (e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    drag = {px:e.clientX, py:e.clientY, x, y, moved:false};
  };
  canvas.onpointermove = e => {
    if (!drag || zoom <= 1) return;
    const scale = Math.min(canvas.clientWidth / canvas.width, canvas.clientHeight / canvas.height) * zoom;
    const dx = e.clientX - drag.px, dy = e.clientY - drag.py;
    if (Math.abs(dx)+Math.abs(dy)>3) drag.moved = true;
    if (drag.moved) { x = drag.x - dx/scale; y = drag.y - dy/scale; previousFrame=''; }
  };
  canvas.onpointerup = () => { if (drag && !drag.moved) toggle(); drag = null; };
  canvas.onpointercancel = () => { drag = null; };
  // 兼容以前分享的折射链接，仍进入同一个虹冕时间轴。
  const legacyFan = location.hash === '#prismFan';
  const id = legacyFan ? 'prismCrown' : location.hash.slice(1);
  const selected = catalog.effects.findIndex(item => item.id === id || item.acts?.some(act => act.id === id));
  const params = new URLSearchParams(location.search);
  reset(Math.max(0,selected),params.get('target') ?? undefined,id);
  if (legacyFan && selected>=0) selectShot(effect.shots.find(s=>s.name==='折射'));
  // 片段直达先看完整取景；一般演出链接保留各自的初始镜头。
  const requestedShot = params.get('shot');
  const clip = selected>=0 && effect.shots?.find(s=>s.name===requestedShot);
  if (clip) { zoom = 1; selectShot(clip); }
  else if (effect.initialZoom) setView(effect.initialZoom);
  if (live) live.connect();
  requestAnimationFrame(animate);
}
configure();
