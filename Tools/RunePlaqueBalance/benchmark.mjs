// 与网页共用月后职业参数。每次读取磁盘配置，不保存试算结果。
import {readFileSync} from 'node:fs';
import {readProject} from './sync.mjs';
import {stageDps} from './server.mjs';
import {builds,catalog,equipment,jobs,moonProfile,patrolModelNote,sample,scenario,sets} from './estimate.mjs';

import {weapons,scenes} from './vanilla.mjs';
import {meta,samples} from './vanillaData.mjs';

const nodes=stageDps(readFileSync(new URL('../../Utils/KLDpsHelper.cs',import.meta.url),'utf8'));
const book=catalog(readProject());
const defaults={stage:18,quality:100,curve:'editor',generic:28,defense:50,extraSlots:0,matrix:0,
  seconds:60,mana:200,rounds:4,king:1,heal:0,kill:0,distance:300,life:100,
  slow:0,travel:8,pulses:6,pellets:5,slashes:.5,ice:.5,flight:0,feather:50};
const routes={melee:['近战显化','近战追击','暴击','无相强化','恒星'],ranged:['远程追击','巡星夹击','流沙近袭','暴击','异常吞噬'],
  magic:['魔法转化','异常吞噬','黑日'],summon:['虫群','孤王','养蜂','招魂','虫蜂孤王']};
const conditions={'近战显化':{distance:120,life:80},'远程追击':{distance:850},'巡星夹击':{distance:850},'流沙近袭':{distance:220},'养蜂':{heal:10},'虫蜂孤王':{heal:10}};
const pct=ratio=>(ratio*100).toFixed(1)+'%';
function profile(job,name,budget) {
  const scene=conditions[name]?.distance===850?'far':name==='近战显化'?'near':'still';
  return {...defaults,job,budget,...moonProfile(job,undefined,scene),...conditions[name]};
}
console.log('原版离线单体 | tML',meta.version,meta.runs+' 轮 × '+meta.seconds+' 秒 | 五格 / 六格 / 六格高增益');
console.log(patrolModelNote);
for (const [job,list] of Object.entries(weapons)) for (const [key,label] of Object.entries(list)) {
  for (const scene of ['still','fast']) {
    const path=key+'/'+scene+'/';
    const ref=samples[path+6];
    const values=[5,6,'buff'].map(id=>Math.round(samples[path+id].dps));
    const p={...defaults,job,budget:6,...moonProfile(job,key,scene)};
    const model=scenario(book,nodes,p);
    const selected=job==='summon'?['虫群','招魂','孤王']:job==='ranged'?['流沙近袭']:job==='magic'?['黑日','魔法转化']:['近战追击'];
    const rows=selected.map(name=>name+' '+pct(model.compute(builds[name],true).total/ref.dps));
    const sources=job==='summon'?' 仆从/鞭/守卫 '+['minion','whip','guardian'].map(id=>Math.round(ref.parts[id][0])).join('/'):
      job==='magic'?' 喝药 '+ref.drinks+' 瓶，魔力病均减 '+pct(ref.loss):'';
    console.log(jobs[job],label,scenes[scene],values.join(' / '),sources,'| 六格常规',...rows);
  }
}
console.log('\n固定路线 | 各职业默认武器，散搭取静止 220 像素，路线按距离另取同场景原版');
for (const job of Object.keys(jobs)) {
  for (const budget of [5,6]) {
    const model=scenario(book,nodes,profile(job,null,budget));
    const base=model.compute(sets[job].slice(0,budget)).total;
    const results=routes[job].map(name=>{
      const m=scenario(book,nodes,profile(job,name,budget));
      const total=m.compute(builds[name].slice(0,budget-1),true).total;
      return name+' '+pct(total/m.compute(sets[job].slice(0,budget)).total);
    });
    const hands=sample(model,book,Array(budget-1).fill(''),8,42,false);
    const spread=[10,50,90].map(pos=>pct(hands[pos-1].total/base));
    console.log(jobs[job],budget+' 位',...results,'| 散搭 P10/P50/P90',spread.join(' / '));
  }
}

console.log('\n普通双追击 | 五格 / 六格，六格追加侦察镜，星之雨中六道，流沙弹中五枚');
for (const [key,label] of Object.entries(weapons.ranged)) for (const quality of [100,120]) {
  const results=[];
  for (const [name,scene,items] of [
    ['潮雷＋星之雨','far',builds['远程追击']],
    ['潮雷＋流沙弹','still',['tideTorpedo','goldenScatter','windScour','closeQuarters','recon']],
    ['星之雨＋流沙弹','still',['starRain','goldenScatter','windScour','closeQuarters','recon']],
  ]) {
    const ratios=[5,6].map(budget=>{
      const m=scenario(book,nodes,{...defaults,job:'ranged',budget,...moonProfile('ranged',key,scene),quality});
      return pct(m.compute(items.slice(0,budget-1),true).total/m.compute(sets.ranged.slice(0,budget)).total);
    });
    results.push(name+' '+ratios.join(' / '));
  }
  console.log(label,quality+'%',...results);
}

console.log('\n850 像素静止单体 | 六格，潮雷九成命中，左、右采用相同弹药，改变星之雨每轮命中数');
for (const [key,label] of Object.entries(weapons.ranged)) for (const pulses of [3,6]) {
  const model=scenario(book,nodes,{...defaults,job:'ranged',budget:6,...moonProfile('ranged',key,'far'),pulses});
  const base=model.compute(sets.ranged).total;
  console.log(label,'原版 '+Math.round(base),'命中 '+pulses+' 道',...['远程追击','巡星夹击'].map(name=>name+' '+pct(model.compute(builds[name],true).total/base)));
}

// 每行两侧共用增益。枪械不计箭术药水。
console.log('\n远程增益复核｜六输出位 · 同条件原版 = 100%');
const ranger=profile('ranged',null,6);
const foodAndPotions={generic:ranger.generic+20,genericCrit:14};
for (const [label,buff] of Object.entries({常规:{},满品质:{quality:120},怒气:{generic:ranger.generic+10},
  暴怒:{genericCrit:10},双药和食物:foodAndPotions,
  满潜行:{classBonus:ranger.classBonus+80,crit:ranger.crit+20}})) {
  const values=['远程追击','巡星夹击','流沙近袭'].map(name=>{
    const m=scenario(book,nodes,{...profile('ranged',name,6),...buff});
    const right=m.compute(builds[name],true);
    return name+' '+pct(right.total/m.compute(sets.ranged).total)+'（远程暴击 '+pct(right.plaqueCrit)+'）';
  });
  console.log(label,...values);
}

// 同栏位横向看原生仆从，避免铭牌额外攻击掩盖栏位损失。无腐化组不依赖受疗。
console.log('\n召唤师｜普通仆从 / 整套，均相对同栏位原版整套；受疗按每秒计');

const alternatives={
  '无丛林':['spiritCall','sharkAmbush','papyrus','scroll','loneKing'],
  '缺潜鲨':['spiritCall','wildInstinct','papyrus','scroll','loneKing'],
  '缺招魂':['sharkAmbush','beehive','papyrus','scroll','wildInstinct'],
  '无棱彩':['spiritCall','sharkAmbush','beehive','papyrus','scroll'],
};
for (const budget of [5,6]) {
  const summon=profile('summon',null,budget);
  const ref=scenario(book,nodes,summon).compute(sets.summon.slice(0,budget));
  console.log(budget+' 位，原版 '+ref.slots+' 栏');
  for (const name of [...routes.summon,...Object.keys(alternatives)]) {
    const ids=(alternatives[name]??builds[name]).slice(0,budget-1);
    const heal=conditions[name]?.heal??0;
    const run=quality=>scenario(book,nodes,{...summon,heal,quality}).compute(ids,true);
    const row=run(100);
    console.log(' ',name,row.slots+' 栏','受疗 '+heal, pct(row.sources.minion/ref.total)+' / '+pct(row.total/ref.total),'满品质整套 '+pct(run(120).total/ref.total));
  }
}

// 比较预设时可能不止一格不同。另算只替换棱彩这一格的差值，不能拿两个预设直接相减。
const ordinary=[...book.cards.values()].filter(c=>c.supported && c.pool!=='Prismatic').map(c=>c.id);
const isPrismatic=id=>book.cards.get(id)?.pool==='Prismatic';
function inspect(job,name,budget,quality,mana) {
  const m=scenario(book,nodes,{...profile(job,name,budget),quality,mana});
  const base=m.compute(sets[job].slice(0,budget)).total;
  const ids=builds[name].slice(0,budget-1);
  const ratio=m.compute(ids,true).total/base;
  const slot=ids.findIndex(isPrismatic);
  if (slot<0) return {ratio};
  const choices=[...ordinary,...sets[job]].filter(id=>!ids.includes(id));
  const best=choices.map(id=>{
    const alt=ids.slice(); alt[slot]=id;
    return {id,ratio:m.compute(alt,true).total/base};
  }).sort((a,b)=>b.ratio-a.ratio)[0];
  return {ratio,swap:book.cards.get(best.id)?.name??equipment[best.id][0],without:best.ratio,gap:ratio-best.ratio};
}

console.log('\n棱彩依赖复核｜同栏位原版 = 100%，仅替换棱彩一格；差值为原版基准的百分点');
for (const quality of [100,120]) for (const budget of [5,6]) {
  const check=(job,name)=>inspect(job,name,budget,quality,defaults.mana);
  const king=check('summon','孤王');
  console.log(`品质 ${quality}% · ${budget} 位 · ${defaults.mana} 魔力 |`,['养蜂','虫群'].map(name=>name+' '+pct(check('summon',name).ratio)).join(' / '));
  for (const [job,names] of Object.entries(routes)) for (const name of names) {
    const row=check(job,name);
    if (row.gap===undefined) continue;
    const note=row.gap>king.gap?'｜单格差值高于孤王，复核普通组件':'';
    console.log(`  ${jobs[job]}·${name} ${pct(row.ratio)} → 换${row.swap} ${pct(row.without)}，差 ${(100*row.gap).toFixed(1)} 点${note}`);
  }
  if (quality===120) console.log('  高投入另列：400 魔力孤王',pct(inspect('summon','孤王',budget,quality,400).ratio));
}
