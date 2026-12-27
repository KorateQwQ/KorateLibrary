import { builds, catalog, compare, equipment, jobs, moonProfile, patrolModelNote, sample, samplePool, scenario, sets, stages } from './estimate.mjs';

import { weapons, scenesFor } from './vanilla.mjs';
import { meta } from './vanillaData.mjs';

const $=id=>document.getElementById(id);
const fmt=n=>n.toLocaleString('zh-CN',{maximumFractionDigits:1});
const pct=x=>`${fmt(x*100)}%`;
const delta=x=>(x>0?'+':'')+fmt(x);
function element(tag,text,cls) {
  const node=document.createElement(tag);
  if (text!==undefined) node.textContent=text;
  if (cls) node.className=cls;
  return node;
}
function options(select,entries) {
  for (const [value,label] of Object.entries(entries)) select.add(new Option(label,value));
}
const fields=[];
function field(parent,id,label,initial,min=0,max=1000,step='any') {
  const select=typeof initial==='object';
  const input=element(select?'select':'input'); input.id=id;
  if (select) options(input,initial);
  else Object.assign(input,{type:'number',min,max,step,required:true,defaultValue:initial});
  const wrap=element('label',label); wrap.append(input); parent.append(wrap);
  fields.push(input);
}
let book,nodes,mode='quick',left=[],right=[];
const examples={melee:'近战显化',ranged:'远程追击',magic:'魔法转化',summon:'虫群'};
function setup() {
  const core=$('core');
  field(core,'stage','Boss 阶段',stages.map((name,i)=>`${name} · ${nodes[i]}`));
  field(core,'job','职业',jobs);
  field(core,'weapon','武器 / KL（%）',100,1,10000);
  field(core,'budget','可用输出位（含基质）',{2:'2 位',3:'3 位',4:'4 位',5:'5 位',6:'6 位'});
  field(core,'quality','铭牌品质（%）',100,1,1000);
  field(core,'curve','独立伤害成长',{editor:'编辑器曲线',kl:'KL 比例 · 肉墙为 1'});
  field($('target'),'lower','目标下限（左侧 %）',90,0,10000);
  field($('target'),'upper','目标上限（左侧 %）',110,0,10000);
  const sections={
    '双方共用 · 不含下方饰品':[
      ['classBonus','职业增伤 %',0],['generic','通用增伤 %',0],['crit','本职业暴击加成 %',0],['genericCrit','通用暴击加成 %',0],
      ['baseCrit','玩家基础暴击 %',0],['weaponCrit','仅武器暴击加成 %',0],['manaSickness','魔力病平均减伤 %',0,0,50],
      ['speed','已有攻速 %',0],['speedUse','攻速生效率 %',0,0,100],['armor','自身防御',0],['life','平均生命 %',100,1,100]],
    '单体战斗 · 月后频率按六格样本填写':[
      ['seconds','战斗秒数',60,1,600,1],['defense','目标防御',0],['shots','出手 / 秒',3,.01],['hits','有效命中 / 秒',3,.01],
      ['distance','距离（像素）',300],['travel','敌人移动 格/秒',8],['flight','飞行 格/秒',0],['kill','击杀增益覆盖 %',0,0,100],
      ['slow','减速覆盖 %',0,0,100],['heal','治疗 / 秒（含溢出）',0],
      ['pulses','激光命中 / 轮',6,0,6],['pellets','流沙弹命中 / 轮',5,0,7],
      ['slashes','永夜命中 / 秒',.5],['ice','冰带命中 / 秒',.5],['feather','风羽命中率 %',50,0,100]],
  };
  for (const [title,entries] of Object.entries(sections)) {
    const group=element('div',undefined,'fields'); $('params').append(element('h3',title),group);
    entries.forEach(args=>field(group,...args));
  }
  for (const args of [['matrix','基质职业增伤 %',0],['extraSlots','基质额外仆从栏',0,0,20,1],['minions','基础仆从栏',1,1,40,1],
    ['whipCrit','鞭子标记暴击 %',0,0,100],['mana','每批吞噬前魔力',200,0,10000],['drain','其他耗魔 / 秒',0],['rounds','虫群轮数 / 6 秒',4,1,60,1],['king','君王命中 / 秒',1]]) field($('matrixFields'),...args);
  for (const args of [['hand','每手候选数',8,1,12,1],['seed','随机种子',42,0,9999999,1],['pool','选牌范围',{all:'全部已建模词条',enabled:'仅启用试抽'}]]) field($('sampling'),...args);
  options($('build'),Object.fromEntries(Object.keys(builds).map(k=>[k,k])));
}
function inputs() {
  const p=Object.fromEntries(fields.map(f=>[f.id,f.type==='number'?f.valueAsNumber:f.value]));
  if (mode==='late') { p.key=$('key').value;p.scene=$('scene').value; }
  p.stage=Number(p.stage); p.budget=Number(p.budget);
  return p;
}
function set(params) { for(const [k,v] of Object.entries(params)) $(k).value=v; }
function selectProfile() {
  const job=$('job').value;
  if (mode==='late') {
    const scene=$('scene').value;
    $('key').replaceChildren(); $('scene').replaceChildren();
    options($('key'),weapons[job]);options($('scene'),scenesFor(job));
    $('scene').value=scene==='fast'?'fast':job==='ranged'?'far':job==='melee'?'near':'still';
    loadWeapon();
  }
  if ($('reference').value==='late') left=sets[job].slice();
}
function loadWeapon() {
  const values=moonProfile($('job').value,$('key').value,$('scene').value);
  set(values);
}
function preset(key) {
  mode=key;
  for(const f of fields) {
    if (f.type==='number') f.value=f.defaultValue;
    else f.selectedIndex=0;
  }
  const late=key==='late';
  $('quick').classList.toggle('primary',!late); $('late').classList.toggle('primary',late);
  set({stage:late?18:2,job:'ranged',budget:late?5:3,reference:late?'late':'empty',build:late?examples.ranged:'custom'});
  $('weapons').hidden=!late;
  $('stageTrend').hidden=late;
  $('stage').disabled=late;
  $('scene').replaceChildren();
  $('weapon').parentElement.firstChild.textContent=late?'武器伤害系数（%）':'武器 / KL（%）';
  left=[];selectProfile();
  right=late?builds[examples.ranged].slice():['power'];
  resize();
}
const label=id=>equipment[id]?.[0]??book.cards.get(id)?.name??'空位';
function slot(side,i,items) {
  const select=element('select'); select.setAttribute('aria-label',`${side===left?'左侧饰品':'右侧配装'} ${i+1}`);
  select.add(new Option('空位',''));
  const groups=new Map();
  function add(id,name,group,disabled=false) {
    if (!groups.has(group)) {
      const node=element('optgroup');node.label=group;groups.set(group,node);select.append(node);
    }
    const opt=new Option(name,id); opt.disabled=disabled||(side.includes(id)&&side[i]!==id);
    groups.get(group).append(opt);
  }
  if (items) for (const e of book.cards.values()) add(e.id,`${e.name}${!e.supported?' · 未建模':e.utility?' · 功能':''}`,e.group,!e.supported);
  for (const [id,[name]] of Object.entries(equipment)) add(id,name,'原版饰品');
  select.value=side[i];
  select.onchange=()=>{
    side[i]=select.value; $(side===left?'reference':'build').value='custom';
    resize(); $(`select[aria-label="${select.getAttribute('aria-label')}"]`)?.focus();
  };
  return select;
}
function resize() {
  const n=Number($('budget').value);
  left=Array.from({length:n},(_,i)=>left[i]||''); right=Array.from({length:n-1},(_,i)=>right[i]||'');
  $('slots').replaceChildren();
  for(let i=0;i<n;i++) {
    const row=element('div',undefined,'pair');
    row.append(slot(left,i,false),i?slot(right,i-1,true):element('div','','base'));
    $('slots').append(row);
  }
  render();
}
function rating(p,ratio) {
  if (ratio<p.lower/100-1e-9) return 'low';
  if (ratio>p.upper/100+1e-9) return 'high';
  return 'within';
}
function trend(p) {
  const rows=nodes.map((_,stage)=>{
    const m=scenario(book,nodes,{...p,stage});
    return m.compute(right,true).total/m.compute(left).total;
  });
  const limit=Math.max(1.2,...rows)*1.04;
  $('trend').style.setProperty('--mark',`${100-100/limit}%`);
  $('trend').replaceChildren(...rows.map((x,i)=>{
    const btn=element('button'); btn.title=`${stages[i]} · KL ${nodes[i]} · ${pct(x)}`;
    const bar=element('i'),fill=element('em');fill.style.height=`${100*x/limit}%`;bar.append(fill);
    btn.append(element('small',i===0?'初始':i===1?'首领前':`Lv.${i-1}`),bar,element('small',`${Math.round(100*x)}%`));
    btn.classList.toggle('current',p.stage===i);btn.classList.add(i<2?'off':rating(p,x));
    btn.setAttribute('aria-label',btn.title);
    btn.onclick=()=>{set({stage:i});render();};return btn;
  }));
}
function render() {
  $('distribution').replaceChildren();
  const bad=fields.find(f=>!f.validity.valid);
  const badRange=Number($('lower').value)>Number($('upper').value);
  const missing=right.find(id=>id && !equipment[id] && !book.cards.get(id)?.supported);
  const invalid=!!bad||!!missing||badRange;
  $('notice').hidden=!invalid; $('trend').hidden=invalid;
  for (const id of ['summary','bars','details','contrib','verdict']) $(id).hidden=invalid;
  $('roll').disabled=invalid || Number($('stage').value)<2;
  if(invalid) {
    $('notice').textContent=bad?`${bad.parentElement.firstChild.textContent}：${bad.validationMessage}`:badRange?'目标下限不能高于上限。':`没有对应公式：${missing}，请更换铭牌。`;
    return;
  }
  const p=inputs(),model=scenario(book,nodes,p);
  const {common,vanilla,trial,ratio,without,interaction}=compare(model,left,right);
  const ref=left.some(Boolean)?'原版配装':'共同基准';
  $('hint').textContent=mode==='quick'?'默认不加装备属性，直接看铭牌相对 KL 的变化。':
    '原版 '+meta.version.split('+')[0]+' · '+meta.runs+' 轮 × '+meta.seconds+' 秒。切换武器或轨迹会载入对应的常规属性。距离输入只调整铭牌条件。';
  document.querySelector('.base').textContent=!model.active?'未获得基质':`基质 · ${p.matrix||p.extraSlots?`+${p.matrix}% 职业 / +${p.extraSlots} 栏`:'只占一格'}`;
  const warnings=[];
  if (right.includes('starPatrol')) warnings.push(patrolModelNote);
  if (p.key && p.distance<800 && right.includes('eagleEye')) warnings.push('当前距离不触发鹰眼。');
  if (p.key && p.distance>500 && right.includes('closeQuarters')) warnings.push('当前距离不触发蚁狮之颚。');
  if (p.key && p.job==='summon' && [vanilla,trial].some(r=>r.slots<8 || r.slots>15)) warnings.push('仆从栏超出 8～15 栏采样范围，结果含外推。');
  if (p.key && p.seconds!==meta.seconds) warnings.push('武器命中和耗魔仍取 60 秒平均值。');
  if(!model.active) warnings.push('首领前没有基质，全部铭牌停用。');
  if(!model.hardmode && right.some(id=>book.cards.has(id) && book.cards.get(id).pool!=='Formless')) warnings.push('肉前的环境牌与棱彩牌仅作假设试算。');
  if (p.job!=='summon' && p.extraSlots===0 && right.includes('wildInstinct')) warnings.push('野性本能只强化仆从和临时召唤物，不提高武器暴击。');
  if(p.stage<18 && $('reference').value==='late') warnings.push('仍在使用毕业饰品，未按阶段自动更换。');
  const utility=right.filter(id=>book.cards.get(id)?.utility);
  if(utility.length) warnings.push(`未折算生存与机动：${utility.map(label).join('、')}。`);
  if (p.job!=='summon' && (trial.plaqueSlots || (model.active && p.extraSlots))) warnings.push('额外栏只在召唤师模型计入普通仆从输出。');
  $('foot').textContent=warnings.join(' ')||'同一效果限一张。右侧可以混搭原版饰品，功能位与两侧共用属性不变。';
  const gap=trial.total-vanilla.total;
  const desc=element('div',`相对${ref} · ${delta(gap)} DPS`);
  const origin=model.reference?'原版样本 '+(p.budget===5?5:6)+' 格 '+fmt(model.reference.dps)+' DPS':'KL 裸装 '+model.baseline;
  desc.append(element('p',origin+'　/　共鸣 '+Math.max(0,model.level)+' 级　/　独立伤害 ×'+fmt(model.active?model.growth:0)));
  const band=rating(p,ratio);
  $('summary').replaceChildren(element('strong',pct(ratio),model.active?band:''),desc);
  const lo=vanilla.total*p.lower/100,hi=vanilla.total*p.upper/100;
  const message=band==='low'?`还差 ${fmt(lo-trial.total)} DPS`:band==='high'?`超出 ${fmt(trial.total-hi)} DPS`:'在区间内';
  $('verdict').className=band;
  $('verdict').textContent=model.active?`目标 ${fmt(lo)}～${fmt(hi)} DPS · ${message}。区间仅作试算。`:'未获得基质，不评估铭牌强度。';
  const top=Math.max(common.total,vanilla.total,trial.total);
  $('bars').replaceChildren(...[['共同基准',common],['左侧原版',vanilla],['右侧肉鸽',trial]].map(([title,r])=>{
    const row=element('div',undefined,'metric'); const meter=element('meter');meter.max=top;meter.value=r.total;
    row.append(element('span',title),meter,element('b',fmt(r.total)));return row;
  }));
  $('details').replaceChildren(...[['武器 / 仆从',trial.weapon],['铭牌直接攻击',trial.extra],['持续伤害',trial.dot]].map(([title,n])=>{
    const item=element('span',title);item.append(element('b',fmt(n)));return item;
  }),element('p',`左侧较基准 ${delta(vanilla.total-common.total)}，右侧 ${delta(trial.total-common.total)} DPS。右侧每秒 ${fmt(trial.hits)} 次武器命中，暴击率 ${pct(trial.critChance)}。`));
  if (p.job!=='summon') $('details').append(element('p','同职业铭牌直伤暴击率 '+pct(trial.plaqueCrit)+'。'));
  if (p.key && p.job==='summon') {
    const parts=r=>['minion','whip','guardian'].map(id=>fmt(r.sources[id]??0)).join(' / ');
    $('details').append(element('p','仆从 / 鞭击 / 守卫（转化和易伤前）　左 '+parts(vanilla)+'，右 '+parts(trial)+'。'));
  }
  if (p.key && p.job==='magic') $('details').append(element('p','采样每分钟喝药 '+fmt(model.reference.drinks)+' 瓶，当前平均魔力病减伤 '+fmt(p.manaSickness)+'%。'));
  if (p.job==='summon' || trial.plaqueSlots) $('details').append(element('p','召唤物暴击率　原版 '+pct(vanilla.petCrit)+' / 右侧 '+pct(trial.petCrit)+'。'));
  if(trial.plaqueSlots) {
    const sources=right.map(id=>book.cards.get(id)).filter(e=>e?.minionSlots);
    $('details').append(element('p',sources.map(e=>`${e.name} +${e.minionSlots} 仆从栏`).join('、')));
  }
  if(p.job==='summon') {
    const plus=scenario(book,nodes,{...p,extraSlots:p.extraSlots+1}).compute(right,true);
    $('details').append(element('p',`仆从栏：左 ${vanilla.slots} / 右 ${trial.slots}。基质再加一栏：${delta(plus.total-trial.total)} DPS。`));
  }
  $('contrib').replaceChildren(element('p','保持其他位置不变，移除该格会损失的 DPS。各项含联动，不能直接相加。'));
  for(const [i,id] of right.entries()) if(id) {
    const row=element('p',label(id));row.append(element('strong',delta(without[i])));$('contrib').append(row);
  }
  $('contrib').append(element('p',`整套比各格单挂收益之和多 ${delta(interaction)} DPS（含属性乘算）。`));
  if (!p.key) trend(p);
}
function roll() {
  const p=inputs(),model=scenario(book,nodes,p),ref=model.compute(left).total;
  const out=$('distribution');out.replaceChildren();
  const take=right.filter(id=>!equipment[id]).length;
  const size=samplePool(model,book,p.pool==='enabled').length;
  if (!take || p.hand<take || p.hand>size) {
    out.textContent=take?`每手候选数需要在 ${take}～${Math.min(12,size)} 之间。`:'请留出至少一个铭牌位。';return;
  }
  const results=sample(model,book,right,p.hand,p.seed,p.pool==='enabled');
  out.append(element('p',`每手 ${p.hand} 选 ${take} · ${results.filter(r=>r.total>=ref).length} 手达到左侧输出。点击分位数载入对应组合。`));
  for(const pos of [10,50,90]) {
    const row=results[pos-1],button=element('button',`P${pos}　${pct(row.total/ref)}`);
    button.title=row.pick.map(label).join('、');
    button.onclick=()=>{right=row.pick.slice();$('build').value='custom';resize();$('slots').scrollIntoView({block:'center'});};
    out.append(button);
  }
}
async function get(path) {
  const res=await fetch(path);const json=await res.json();
  if (!res.ok) throw new Error(json.error);
  return json;
}
async function load() {
  const [data,curve]=await Promise.all([get('/api/config'),get('/api/stages')]);
  const first=!book; book=catalog(data); nodes=curve;
  if(first) { setup();preset('quick'); }
  else {
    [...$('stage').options].forEach((o,i)=>o.textContent=`${stages[i]} · ${nodes[i]}`);
    resize();
  }
  $('lab').hidden=false;
}
function fail(error) {
  $('notice').hidden=false;$('notice').textContent=error.stack;$('lab').hidden=true;console.error(error);
}
$('reload').onclick=()=>load().then(undefined,fail);
$('quick').onclick=()=>preset('quick'); $('late').onclick=()=>preset('late'); $('reset').onclick=()=>preset(mode);
$('roll').onclick=roll;
$('clear').onclick=()=>{left=[];right=[];set({build:'custom',reference:'empty'});resize();};
$('reference').onchange=()=>{left=$('reference').value==='late'?sets[$('job').value].slice():[];resize();};
$('build').onchange=()=>{right=builds[$('build').value]?.slice()??[];resize();};
$('lab').addEventListener('input',event=>{
  const input=event.target;
  if (input.id==='key'||input.id==='scene') {loadWeapon();render();return;}
  if (!fields.includes(input)) return;
  if(input.id==='job') {
    const wasExample=Object.values(examples).includes($('build').value);
    selectProfile();
    if(mode==='late' && wasExample) { $('build').value=examples[input.value];right=builds[examples[input.value]].slice(); }
    resize();
  } else if(input.id==='budget') {
    if($('reference').value==='late') left=sets[$('job').value].slice();
    if($('build').value!=='custom') right=builds[$('build').value].slice();
    resize();
  } else render();
});
load().then(undefined,fail);
