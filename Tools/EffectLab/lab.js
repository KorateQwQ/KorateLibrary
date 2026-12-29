const $ = id => document.getElementById(id);
const view = $('view'), ctx = view.getContext('2d',{alpha:false}), seek = $('seek');
const queue = [];
let info, clip, study, socket, rgba, pixels, tick, last, shown = 0, sample = 0;
let current = -1, generation = 0, speed = 1, playing = true;
const target = () => Math.floor(tick);
const studies = ['hit','line','strike','impact','jet','gather','breath'];
const hasBackdrop = () => ['jet','breath','gather'].includes(studies[study]);
const swayModes = [...$('swaySettings').children];
let swayMode = 'burst';
const directions = [...$('directions').children], details = [...$('details').children];
let direction = 0, detail = 0;
const flame = () => studies[study]==='hit' && swayMode==='flame';
// Keep bits 2 and 3 for Bloom and the selected study's variant, matching Host.cs.txt.
const variant = () => flame() || (studies[study]==='gather' && $('oblique').checked);
const layers = () => (study & 3) | ((study >> 2) << 4) | ($('bloom').checked ? 4 : 0) | (variant() ? 8 : 0);
function pump() {
  if (document.hidden || socket?.readyState !== WebSocket.OPEN || queue.length >= 2) return;
  const t = target();
  if (current === t || queue.some(q=>q.generation === generation && q.t === t)) return;
  queue.push({generation,t});
  const request = [t & 255,t >> 8,layers()];
  if (studies[study]==='gather') request.push($('gatherLayer').selectedIndex);
  if (hasBackdrop()) request.push(+$('backdrop').checked);
  if (studies[study]==='impact') {
    const rgb = parseInt($('shell').value.slice(1),16);
    request.push(direction,detail,rgb>>16,(rgb>>8)&255,rgb&255,$('texture').selectedIndex);
  }
  socket.send(new Uint8Array(request));
}
function present({data}) {
  const job = queue.shift();
  if (job.generation !== generation) return pump();
  const packet = new Uint32Array(data);
  pixels.fill(0xff000000);
  for (let i=0;i<packet.length;) {
    const offset = packet[i++], n = packet[i++];
    for (let j=0;j<n;j++) pixels[offset+j] = packet[i++] | 0xff000000;
  }
  current = job.t;
  view.style.mixBlendMode = hasBackdrop() && $('backdrop').checked ? 'normal' : '';
  ctx.putImageData(rgba,0,0);
  $('saveFrame').disabled = false;
  seek.value = current;
  seek.style.setProperty('--progress',100*(current-seek.min)/(seek.max-seek.min)+'%');
  const frame = current / info.samples;
  $('clock').textContent = `${frame.toFixed(2).padStart(6,'0')} / ${clip.last} F`;
  const markers = [...$('markers').children];
  const active = markers.findLastIndex(b=>+b.value <= frame);
  markers.forEach((b,i)=>b.classList.toggle('active',i===active));
  if (playing) {
    const now = performance.now();
    last ??= now;
    shown++;
    if (now-sample>850) {
      $('fps').textContent = `${Math.round(1000*shown/(now-sample))} FPS`;
      sample = now; shown = 0;
    }
  }
  pump();
}
function update(now) {
  if (playing && last != null && !document.hidden) {
    tick += Math.max(0,now-last) * speed * clip.rate * info.samples / 1000;
    if (tick >= +seek.max+1) tick = +seek.min + (tick-seek.min) % (seek.max-seek.min+1);
    last = now;
  }
  pump(); requestAnimationFrame(update);
}
function play(on) {
  playing = on; last = on && current>=0 ? performance.now() : null;
  $('toggle').querySelector('use').setAttribute('href',on?'#pause':'#play');
  $('fps').textContent = on ? '— FPS' : '暂停';
  sample = performance.now(); shown = 0;
}
function jump(t,run=false) {
  generation++; current = -1; $('saveFrame').disabled = true;
  tick = Math.max(+seek.min,Math.min(t,+seek.max));
  play(run); pump();
}
function fail(text) {
  $('status').classList.remove('live'); $('status').textContent = '未连接';
  $('fault').hidden = false; $('fault').textContent = text;
}
function showImpact() {
  directions.forEach((button,i)=>button.setAttribute('aria-pressed',i===direction));
  details.forEach((button,i)=>button.setAttribute('aria-pressed',i===detail));
  $('comparison').hidden = details[detail].id!=='compare';
  $('caption').textContent = ['攻击向右 · 受击点向左反喷','落雷向下 · 受击点向上反喷','沿发射方向向右喷出'][direction];
}
function impactURL() {
  const query = new URLSearchParams({effect:'impact',mode:directions[direction].value,
    view:details[detail].id,texture:$('texture').value,color:$('shell').value.slice(1)});
  if (!playing) query.set('frame',target()/info.samples);
  history.replaceState(null,'','?'+query);
}
function changeImpact() {
  showImpact(); impactURL();
  jump(target(),playing);
}
function swayURL() {
  const query = new URLSearchParams({effect:'hit',mode:swayMode});
  if (!playing) query.set('frame',target()/info.samples);
  history.replaceState(null,'','?'+query);
}
function breathURL() {
  const query = new URLSearchParams({effect:studies[study]});
  if (studies[study]==='gather') {
    query.set('layer',$('gatherLayer').value);
    if ($('oblique').checked) query.set('view','oblique');
  }
  if ($('backdrop').checked) query.set('bg','light');
  if (!playing) query.set('frame',target()/info.samples);
  history.replaceState(null,'','?'+query);
}
function selectStudy(index,at=null,run=false) {
  study = index; clip = info.clips[index];
  studies.forEach((id,i)=>$(id).setAttribute('aria-pressed',i===study));
  const isBreath = hasBackdrop();
  $('breathSettings').hidden = !isBreath;
  $('breath').setAttribute('aria-pressed',isBreath);
  $('whole').setAttribute('aria-pressed',studies[study]==='breath');
  $('backgroundChoice').hidden = !isBreath;
  seek.min = clip.first*info.samples; seek.max = clip.last*info.samples;
  $('swaySettings').hidden = studies[study]!=='hit';
  swayModes.forEach(b=>b.setAttribute('aria-pressed',b.value===swayMode));
  $('impactSettings').hidden = studies[study]!=='impact';
  $('gatherView').hidden = studies[study]!=='gather';
  if (!$('impactSettings').hidden) showImpact();
  else {
    $('comparison').hidden = true;
    $('caption').textContent = [flame() ? '斜向升起 · 随风飘移' : '受击迸射 · 沿各自方向飘散','虹冕单挂 · 第一发','双击 · 橙红余烬',null,'青焰喷流','旋流内卷 · 青焰凝聚','青焰凝聚 · 喷射'][index];
  }
  const fire = info.gather.fire;
  const points = [
    flame() ? [[0,'持续飘升']] : [[0,'命中'],[15,'飞散'],[45,'摇曳'],[87,'余星']],
    [[clip.first,'起射'],[126,'收束'],[130,'断裂'],[135,'残芒']],
    [[0,'首击'],[info.followTick,'追击'],[32,'冷却']],
    [[0,'迸发'],[5,'张开'],[11,'蚀开'],[17,'残尖'],[info.repeatTick,'再发'],[info.repeatTick+11,'消融']],
    [[0,'起射'],[info.jet.sustain,'喷流'],[info.jet.release,'收束']],
    [[0,'引火'],[info.gather.inhale,'吸入'],[info.gather.wrap,'回卷'],[info.gather.focus,'聚闪'],[info.gather.lock,'凝核']],
    [[0,'凝聚'],[info.gather.focus,'聚闪'],[info.gather.lock,'凝核'],[fire,'起射'],[fire+info.jet.release,'收束']]
  ][index];
  $('markers').replaceChildren();
  for (const [frame,label] of points) {
    const b = document.createElement('button'); b.textContent = label; b.value = frame;
    b.style.left = 100*(frame-clip.first)/(clip.last-clip.first)+'%'; b.title = `第 ${frame} 帧`;
    b.onclick = () => jump(frame*info.samples); $('markers').append(b);
  }
  if (at!==null) jump(Math.round(at*info.samples),run);
  else jump(playing ? +seek.min : [15,130,9,5,info.jet.sustain,info.gather.wrap,fire+info.jet.sustain][study]*info.samples,playing);
}
async function init() {
  if (location.protocol === 'file:') return fail('请双击同目录的「启动特效演示.cmd」打开实时页面。');
  info = await (await fetch('/info')).json();
  view.width = info.width; view.height = info.height;
  rgba = ctx.createImageData(info.width,info.height); pixels = new Uint32Array(rgba.data.buffer);
  studies.forEach((id,i)=>$(id).onclick = () => {
    selectStudy(i);
    if (id==='impact') impactURL();
    else if (id==='hit') swayURL();
    else if (hasBackdrop()) breathURL();
    else history.replaceState(null,'',`?effect=${id}`);
  });
  $('whole').onclick = () => $('breath').click();
  for (const v of [.1,.25,.5,1,2]) {
    const b = document.createElement('button'); b.textContent = v+'×';
    b.setAttribute('aria-pressed',v===speed);
    b.onclick = () => {speed = v; for (const el of $('speeds').children) el.setAttribute('aria-pressed',el===b);};
    $('speeds').append(b);
  }
  for (const el of document.querySelectorAll('.layers input')) el.oninput = () => jump(target(),playing);
  $('toggle').onclick = () => playing ? jump(current<0?target():current) : play(true);
  seek.oninput = () => jump(+seek.value);
  $('back').onclick = () => jump(target()-1);
  $('next').onclick = () => jump(target()+1);
  $('restart').onclick = () => jump(+seek.min,true);
  $('fullscreen').onclick = () => document.fullscreenElement ? document.exitFullscreen() : $('player').requestFullscreen();
  $('saveFrame').onclick = () => {
    const name = studies[study]==='hit' ? swayModes.find(b=>b.value===swayMode).textContent : $(studies[study]).textContent;
    const link = document.createElement('a'); link.download = `${name}-${current/info.samples}.png`;
    link.href = view.toDataURL(); link.click();
  };
  document.addEventListener('keydown',e=>{
    if (e.altKey || e.ctrlKey || e.metaKey || e.target.tagName==='SELECT') return;
    const id = {Space:'toggle',ArrowLeft:'back',ArrowRight:'next'}[e.code];
    if (id) {e.preventDefault(); $(id).click();}
  });
  document.addEventListener('visibilitychange',()=>{
    last = document.hidden || !playing || current<0 ? null : performance.now();
    sample = performance.now(); shown = 0;
  });
  const params = new URLSearchParams(location.search), frame = params.get('frame');
  const effect = params.get('effect') ?? (frame ? 'line' : 'hit');
  $('oblique').checked = params.get('view')==='oblique';
  $('backdrop').checked = params.get('bg')==='light';
  const layer = $('gatherLayer');
  layer.selectedIndex = Math.max(0,[...layer.options].findIndex(o=>o.value===params.get('layer')));
  layer.onchange = () => {breathURL(); jump(target(),playing)};
  $('oblique').onchange = $('backdrop').onchange = breathURL;
  if (effect==='hit' && params.get('mode')==='flame') swayMode='flame';
  swayModes.forEach(b=>b.onclick = () => {
    if (b.value===swayMode) return;
    swayMode=b.value;
    selectStudy(study,target()/info.samples,playing);
    swayURL();
  });
  direction = Math.max(0,directions.findIndex(b=>b.value===params.get('mode')));
  directions.forEach((button,i)=>button.onclick = () => {direction=i; changeImpact();});
  detail = Math.max(0,details.findIndex(b=>b.id===params.get('view')));
  details.forEach((button,i)=>button.onclick = () => {detail=i; changeImpact();});
  const textures = [...$('texture').options];
  $('texture').selectedIndex = Math.max(0,textures.findIndex(o=>o.value===params.get('texture')));
  $('texture').onchange = changeImpact;
  const color = params.get('color');
  $('shell').value = /^[0-9a-f]{6}$/i.test(color) ? '#'+color : info.impactColor;
  $('shell').oninput = () => jump(target(),playing);
  $('shell').onchange = impactURL;
  selectStudy(Math.max(0,studies.indexOf(effect)),frame && Number.isFinite(+frame) ? +frame : null);
  socket = new WebSocket('ws://'+location.host+'/render'); socket.binaryType = 'arraybuffer';
  socket.onopen = () => {
    $('status').textContent = 'FNA 实时渲染'; $('status').classList.add('live');
    sample = performance.now(); requestAnimationFrame(update);
  };
  socket.onmessage = present;
  socket.onclose = () => fail('实时渲染已断开，请重新运行「启动特效演示.cmd」。');
  window.addEventListener('pagehide',()=>{socket.onclose=null; socket.close();});
  window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
}
init();
