import { attribute, chargedAttackBonus, condition, conditionalFloor, environmentLimit, format, isFixedMechanic, manaSwarm, mechanicDescription, mechanicGroups, mechanicNames, mechanicText, problem, projectProblem, range, sampleLevels, slotBonus, stages, strength, triggers, units, value } from './model.mjs';

const $ = id => document.getElementById(id);
const pool = $('pool').tBodies[0];
const growth = $('growth').tBodies[0];
const chooser = $('poolSelect');
let disk, draft, selected = 0, busy = false;
const settings = (book = draft) => chooser.value ? book.environments : book.data;
const isPrismatic = () => chooser.value === 'Prismatic';
const effects = (book = draft) => chooser.value ? mechanicGroups(book.environments)[chooser.value] : book.data.effects;
const current = () => effects()[selected];
const original = () => effects(disk)[selected];
const changed = (a,b) => JSON.stringify(a) !== JSON.stringify(b);
const dirty = () => !!draft && (changed(draft.data,disk.data) || changed(draft.environments,disk.environments));
const number = input => Number.isFinite(input.valueAsNumber) ? input.valueAsNumber : null;

for (const [key,name] of Object.entries(mechanicNames)) chooser.add(new Option(name+'铭牌',key));
chooser.onchange = () => {
  selected = 0;
  $('plaqueIcon').src = chooser.value ? `/${chooser.value}.png` : '/plaque.png';
  clearFilters();
  updateBounds();
  loadFields();
  render();
  pool.parentElement.parentElement.scrollTop = 0;
};

function showError(message) {
  $('error').hidden = !message;
  $('error').textContent = message;
}

function setBusy(active) {
  busy = active;
  $('workspace').inert = active;
  for (const id of ['reload','rules','save']) $(id).disabled = active || (!draft && id !== 'reload');
  if (!active && draft) render();
}

async function transfer(save) {
  if (busy) return;
  const id = draft && current()?.id;
  setBusy(true);
  $('status').textContent = save ? '保存中…' : '读取中…';
  const response = await fetch('/api/config', save ? {
    method:'PUT', headers:{'Content-Type':'application/json'},
    body:JSON.stringify({revision:disk.revision,...draft}),
  } : {});
  const result = await response.json();
  if (!response.ok) {
    setBusy(false);
    $('status').textContent = save ? '保存失败' : '读取失败';
    showError(result.error);
    return;
  }
  disk = result;
  // 常驻的旧服务会读取新版页面，但没有新增路由；让独立入口接手，不中断正在编辑的会话。
  const compareLink = document.querySelector('.compare-link');
  if (!disk.comparePath) {
    compareLink.href = 'http://127.0.0.1:8786/compare';
    compareLink.title = '旧版服务请先双击“打开强度试算.cmd”启动独立入口';
  } else compareLink.href = disk.comparePath;
  draft = structuredClone({data:disk.data,environments:disk.environments});
  selected = Math.max(0, effects().findIndex(e=>e.id === id));
  $('workspace').hidden = false;
  if (!save) clearFilters();
  updateBounds();
  loadFields();
  setBusy(false);
}

window.addEventListener('unhandledrejection',event=>{
  setBusy(false);
  $('status').textContent = '操作失败';
  showError(event.reason.stack ?? String(event.reason));
});
window.addEventListener('beforeunload',e=>{
  if (dirty()) { e.preventDefault(); e.returnValue = true; }
});
$('reload').onclick = () => {
  if (!dirty() || confirm('放弃所有未保存的改动，重新读取磁盘文件？')) transfer(false);
};
$('save').onclick = () => transfer(true);
window.addEventListener('keydown',event=>{
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
    event.preventDefault();
    if (!document.querySelector('dialog[open]')) $('save').click();
  }
});

function updateBounds() {
  const {min,max} = settings().quality;
  const input = $('quality');
  input.min = min;
  input.max = max;
  input.value = Math.max(min,Math.min(max,number(input) ?? min));
  $('qualityBounds').textContent = `${min}～${max}%`;
}

function matching(e) {
  const group = $('filter').value;
  const query = $('search').value.toLowerCase().trim();
  const kind = e.trigger.kind;
  return (group === 'all' || (group === 'off' ? !e.enabled : e.enabled && (group === 'always') === (kind === 'always')))
    && [e.name,e.id,settings().stats[e.stat].label,triggers[kind].label,condition(e),slotBonus(e),mechanicDescription(e,$('witch').checked) ?? ''].some(s=>s.toLowerCase().includes(query));
}

function addCells(row,...texts) {
  for (const text of texts) row.insertCell().textContent = text;
}

function render() {
  const data = settings(), entries = effects();
  const env = !!chooser.value;
  const display = (e,n) => (env ? '' : '+') + format(data,e,n);
  const effect = current();
  const level = number($('level')), q = number($('quality'));
  const problemText = projectProblem(draft);
  const previewError = level === null || level < 0 || level > 10000 ? '试算等级应在 0～10000 之间。'
    : !Number.isInteger(q) || q < data.quality.min || q > data.quality.max ? '试算品质应为品质区间内的整数。' : '';
  const ready = !problemText && !previewError;
  const modified = dirty();
  const count = entries.filter(e=>e.enabled).length;
  const previewOnly = isPrismatic();
  const full = env && !previewOnly && count >= environmentLimit;
  const pending = disk.needsSync || modified;
  showError(problemText || previewError);
  $('save').disabled = busy || !!problemText || !pending;
  $('status').textContent = modified ? '有未保存的改动' : disk.needsSync ? '需同步策划案或试抽' : '已同步';
  $('status').dataset.dirty = pending;
  $('title').textContent = effect?.name || (env && !entries.length ? '暂无候选' : '新效果');
  $('stage').textContent = stages.get(level) ?? (level > 17 ? '月后' : '');
  $('strength').textContent = ready ? Number(strength(data,level).toFixed(2))+'%' : '—';
  $('unit').textContent = effect ? units[data.stats[effect.stat].unit].label : '';
  $('probability').textContent = effect?.enabled ? `入池概率 1/${count}` : '仅保留定义';
  $('enabled').disabled = previewOnly || (full && effect && !effect.enabled);
  $('enabled').parentElement.hidden = previewOnly;
  $('filter').hidden = previewOnly;
  $('revert').disabled = !effect || (original() && !changed(effect,original()));
  $('revert').textContent = original() ? '还原本条' : '撤销新增';
  $('copy').disabled = !effect || full || !!problemText;
  $('add').disabled = full || !!problemText;
  $('copy').title = $('add').title = full ? '候选池已满，先停用一条效果再新增。' : '';
  $('pool').classList.toggle('environment',env);
  const oldScroll = pool.parentElement.parentElement.scrollTop;
  pool.replaceChildren();
  for (const [index,e] of entries.entries()) {
    if (!matching(e)) continue;
    const row = pool.insertRow();
    row.dataset.index = index;
    row.setAttribute('aria-current',String(index === selected));
    const button = document.createElement('button');
    button.textContent = e.name || '新效果';
    if (changed(e,effects(disk)[index])) button.className = 'changed';
    if (!e.enabled && !previewOnly) row.className = 'off';
    row.insertCell().append(button);
    const preview = ready ? display(e,value(data,e,level,q)) : '—';
    const when = env ? condition(e) : triggers[e.trigger.kind].label;
    addCells(row, e.enabled || previewOnly ? when : '停用', attribute(data,e),
      e.base === null ? '—' : format(data,e,e.base), preview, ready ? range(data,e,level) : '—');
  }
  pool.parentElement.parentElement.scrollTop = oldScroll;
  $('empty').hidden = pool.rows.length > 0;
  $('empty').textContent = entries.length ? '没有符合条件的效果' : '暂无效果，点击“新增效果”开始设计。';
  $('count').textContent = previewOnly ? `${entries.length} 条定义 · 仅供试算`
    : `${count}${env ? '/'+environmentLimit : ''} 条启用 · ${entries.length-count} 条停用`;
  $('fields').hidden = !effect;
  $('detailEmpty').hidden = !!effect;
  $('result').hidden = !effect;
  $('growthTitle').hidden = !effect;
  $('growth').hidden = !effect;
  if (!effect) {
    $('title').textContent = '暂无候选';
    $('unit').textContent = '';
    $('bonus').textContent = '';
    $('description').textContent = '';
    $('layers').hidden = true;
    growth.replaceChildren();
    return;
  }
  const bonus = ready ? value(data,effect,level,q) : null;
  $('bonus').textContent = ready ? display(effect,bonus) : '—';
  $('description').textContent = env ? (ready ? `${slotBonus(effect)}${condition(effect)}：${mechanicText(data,effect,bonus,$('witch').checked)}` : '—')
    : `${attribute(data,effect)} · ${condition(effect)}`;
  $('phaseQuality').textContent = !ready ? '' : isFixedMechanic(effect) ? '不随共鸣和品质变化' : `按品质 ${q}% 试算`;
  growth.replaceChildren();
  const stacks = effect.trigger.stacks;
  const charging = effect.trigger.kind === 'chargedAttack';
  const floor = env && effect.stat === 'conditionalFloor';
  const swarm = env && effect.id === 'manaSwarm';
  $('swarm').hidden = !swarm;
  $('layers').hidden = !ready || !(stacks || charging || floor || swarm);
  if (!ready) return;
  if (swarm) {
    const witch = $('witch').checked, mana = number($('mana')), max = number($('maxMana'));
    $('bonus').textContent = '每轮上限 ' + bonus;
    $('manaLimit').hidden = !witch;
    $('mana').step = witch ? 'any' : '1';
    if (mana === null || !$('mana').validity.valid || (witch && (max === null || mana > max))) {
      $('layers').textContent = witch ? '请填写有效的魔力值，当前魔力不能超过上限。' : '请填写非负整数。';
    } else {
      const {paid,count,damage} = manaSwarm(bonus,mana,witch ? max : null);
      $('layers').textContent = count ? `吞噬 ${paid} 点 · 孵出 ${count} 只 · 每轮共 ${+damage.toFixed(2)} 点` : '魔力不足，无法孵化。';
    }
  } else if (floor) {
    const kinds = new Set(draft.data.effects.filter(e=>e.enabled && e.trigger.kind!=='always').map(e=>e.id));
    const gains = [];
    for (let i=1;i<=kinds.size;i++) {
      const minimum = conditionalFloor(bonus,i);
      gains.push(i+' 种 '+minimum+'%');
      if (minimum===100) break;
    }
    $('layers').textContent = gains.length ? '最低效果　'+gains.join(' · ') : '暂无启用的条件型无相铭牌';
  } else if (charging) {
    const full = effect.trigger.seconds;
    const intervals = [0.5,1,2].filter(t=>t<full).concat(full);
    const gains = intervals.map(t=>`${t} 秒 ${display(effect,chargedAttackBonus(data,effect,q,t))}`);
    $('layers').textContent = `出手间隔　${gains.join(' · ')}`;
  } else if (stacks) {
    const gains = Array.from({length:stacks},(_,i)=>format(data,effect,value(data,effect,level,q,i+1)));
    $('layers').textContent = `各层加成　${gains.join(' → ')}`;
  }
  for (const stage of sampleLevels(data)) {
    addCells(growth.insertRow(),stage,stages.get(stage) ?? '上限',
      display(effect,value(data,effect,stage,q)), range(data,effect,stage));
  }
}

function clearFilters() { $('filter').value='all'; $('search').value=''; }
for (const id of ['level','quality','search','filter','witch','mana','maxMana']) $(id).oninput = render;
pool.addEventListener('click',event=>{
  const row = event.target.closest('tr');
  if (!row) return;
  selected = Number(row.dataset.index);
  loadFields();
  render();
  if (matchMedia('(max-width: 1050px)').matches) $('title').scrollIntoView({block:'start'});
  if (event.detail === 0) $('name').focus();
});

const fieldLabels = {seconds:'持续时间（秒）', threshold:'生命低于（%）', stacks:'最大层数', description:'自定义触发条件'};
function fieldLabel(kind,field) {
  if (kind === 'mechanic') return field === 'when' ? '触发条件' : '效果说明（用 {值} 表示试算数值）';
  if (field === 'seconds' && kind === 'repeatHit') return '断连清空（秒）';
  if (field === 'seconds' && kind === 'chargedAttack') return '蓄满时间（秒）';
  if (field === 'seconds' && ['outOfCombat','nextHit'].includes(kind)) return '等待时间（秒）';
  return fieldLabels[field];
}
function loadParams() {
  $('params').replaceChildren();
  const trigger = current().trigger;
  $('params').classList.toggle('mechanic',trigger.kind === 'mechanic');
  for (const key of triggers[trigger.kind].fields) {
    const label = document.createElement('label');
    label.textContent = fieldLabel(trigger.kind,key);
    const text = key === 'description' || key === 'when';
    const input = document.createElement(key === 'description' ? 'textarea' : 'input');
    if (key === 'description' && trigger.kind === 'mechanic') input.rows = 3;
    input.id = `param-${key}`;
    if (text) input.maxLength = key === 'when' ? 60 : 240;
    else { input.type = 'number'; input.step = key === 'stacks' ? 1 : 0.01; }
    input.value = trigger[key] ?? '';
    input.oninput = ()=>{ trigger[key] = text ? input.value : number(input); render(); };
    label.append(input);
    $('params').append(label);
  }
}
function loadFields() {
  const e = current();
  $('fields').hidden = !e;
  $('detailEmpty').hidden = !!e;
  $('result').hidden = !e;
  $('growthTitle').hidden = !e;
  $('growth').hidden = !e;
  if (!e) {
    $('revert').disabled = true;
    $('copy').disabled = true;
    $('title').textContent = '暂无候选';
    $('detailEmpty').textContent = '暂无效果。新增效果即可开始设计。';
    $('unit').textContent = '';
    $('bonus').textContent = '';
    $('description').textContent = '';
    $('layers').hidden = true;
    growth.replaceChildren();
    return;
  }
  $('stat').replaceChildren(...Object.entries(settings().stats).map(([k,v])=>new Option(v.label,k)),new Option('＋ 新增属性…',''));
  for (const key of ['id','name','stat','base']) $(key).value = e[key] ?? '';
  $('minionSlots').parentElement.hidden = !Object.hasOwn(e,'minionSlots');
  $('minionSlots').value = e.minionSlots ?? '';
  $('id').readOnly = !!original();
  $('enabled').checked = e.enabled;
  $('kindLabel').hidden = !!chooser.value;
  $('filter').querySelector('[value="always"]').hidden = !!chooser.value;
  if (!chooser.value) $('kind').value = e.trigger.kind;
  loadParams();
}
for (const [id,t] of Object.entries(triggers)) if (id !== 'mechanic') $('kind').add(new Option(t.label,id));
const precision = {1:'整数',10:'一位小数',100:'两位小数'};
for (const [id,u] of Object.entries(units)) $('statUnit').add(new Option(`${u.label} · ${precision[u.scale]}`,id));
for (const key of ['id','name','base','minionSlots','enabled']) $(key).oninput = event=>{
  const field = event.target;
  current()[key] = field.type === 'number' ? number(field) : key === 'enabled' ? field.checked : field.value;
  render();
};
$('kind').onchange = ()=>{
  const kind = $('kind').value;
  const trigger = {kind};
  const defaults = {seconds:3,stacks:3,threshold:40,description:''};
  for (const key of triggers[kind].fields) trigger[key] = current().trigger[key] ?? defaults[key];
  current().trigger = trigger;
  loadParams();
  render();
};
$('stat').onchange = ()=>{
  if ($('stat').value) { current().stat = $('stat').value; render(); return; }
  $('stat').value = current().stat;
  $('statForm').reset();
  $('statForm').querySelector('.warning').textContent = '';
  $('newStat').showModal();
};
$('statForm').onsubmit = event=>{
  event.preventDefault();
  const key = $('statId').value;
  const stats = {...settings().stats, [key]:{label:$('statName').value, unit:$('statUnit').value}};
  const error = Object.hasOwn(settings().stats,key) ? '属性 ID 已存在。' : problem({...settings(disk),stats},!!chooser.value);
  $('statForm').querySelector('.warning').textContent = error;
  if (error) return;
  settings().stats = stats;
  current().stat = key;
  $('newStat').close();
  loadFields();
  render();
};

function addEffect(copy) {
  if (isPrismatic()) draft.environments.prismatic ??= [];
  const entries = effects();
  const trigger = chooser.value ? {kind:'mechanic',when:'命中敌人',description:'额外造成 {值} 点伤害。'} : {kind:'always'};
  const effect = copy ? structuredClone(current()) : {stat:Object.keys(settings().stats)[0],base:1,trigger};
  if (copy && effect.id === 'manaSwarm') effect.trigger.description = mechanicDescription(effect,$('witch').checked);
  const prefix = copy ? effect.id.slice(0,54)+'_' : 'effect';
  const label = copy ? effect.name.slice(0,23)+' 副本' : '新效果';
  let i=1;
  const all = draft.data.effects.concat(...Object.values(mechanicGroups(draft.environments)));
  while (all.some(e=>e.id===prefix+i || e.name===label+i)) i++;
  entries.push({...effect,id:prefix+i,name:label+i,enabled:!isPrismatic()});
  selected = entries.length - 1;
  clearFilters();
  loadFields();
  render();
  pool.lastElementChild.scrollIntoView({block:'nearest'});
  $('name').select();
}
$('add').onclick = ()=>addEffect(false);
$('copy').onclick = ()=>addEffect(true);
$('revert').onclick = ()=>{
  if (original()) effects()[selected] = structuredClone(original());
  else { effects().splice(selected,1); selected = Math.max(0,selected-1); }
  loadFields();
  render();
};

for (const b of document.querySelectorAll('[data-close]')) b.onclick = ()=>b.closest('dialog').close();
for (const form of document.querySelectorAll('dialog form')) {
  form.oninput = ()=>{ form.querySelector('.warning').textContent = ''; };
}
function addPoint(point) {
  const group = document.createElement('div');
  group.className = 'point';
  for (const [key,label] of [['level','共鸣等级'],['percent','强度（%）']]) {
    const field = document.createElement('label');
    field.textContent = label;
    const input = document.createElement('input');
    input.type = 'number'; input.min = 1; input.required = true;
    input.value = point[key]; input.name = key;
    input.readOnly = key === 'level' && !$('points').childElementCount;
    field.append(input);
    group.append(field);
  }
  const remove = document.createElement('button');
  remove.type = 'button'; remove.textContent = '移除';
  remove.disabled = !$('points').childElementCount;
  remove.onclick = ()=>group.remove();
  group.append(remove);
  $('points').append(group);
}
$('rules').onclick = ()=>{
  $('settingsTitle').textContent = (chooser.value ? '环境与棱彩铭牌' : '无相牌') + ' · 共鸣与品质';
  $('min').value = settings().quality.min;
  $('max').value = settings().quality.max;
  $('curveForm').querySelector('.warning').textContent = '';
  $('points').replaceChildren();
  settings().growth.forEach(addPoint);
  $('settings').showModal();
};
$('pointAdd').onclick = ()=>{
  const [level,percent] = $('points').lastElementChild.querySelectorAll('input');
  addPoint({level:number(level)+1,percent:number(percent)});
  $('points').lastElementChild.querySelector('input').focus();
};
$('curveForm').onsubmit = event=>{
  event.preventDefault();
  const growth = [...$('points').children].map(row=>Object.fromEntries([...row.querySelectorAll('input')].map(input=>[input.name,number(input)])));
  const quality = {min:number($('min')),max:number($('max'))};
  const error = problem({...settings(disk),growth,quality},!!chooser.value);
  $('curveForm').querySelector('.warning').textContent = error;
  if (error) return;
  Object.assign(settings(),{growth,quality});
  updateBounds();
  $('settings').close();
  render();
};

await transfer(false);
