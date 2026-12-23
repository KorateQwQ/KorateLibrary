// 与网页共用月后职业参数。每次读取磁盘配置，不保存试算结果。
import {readFileSync} from 'node:fs';
import {readProject} from './sync.mjs';
import {stageDps} from './server.mjs';
import {builds,catalog,equipment,jobs,moonProfile,sample,scenario,sets} from './estimate.mjs';

const nodes=stageDps(readFileSync(new URL('../../Utils/KLDpsHelper.cs',import.meta.url),'utf8'));
const book=catalog(readProject());
const defaults={stage:18,quality:100,curve:'editor',generic:28,defense:50,extraSlots:0,matrix:0,
  seconds:60,mana:200,rounds:4,king:1,heal:0,kill:0,distance:300,life:100,
  slow:0,travel:8,pulses:6,pellets:5,slashes:.5,ice:.5,flight:0,feather:50};
const routes={melee:['近战显化','暴击','无相强化','恒星'],ranged:['远程追击','巡星夹击','碎金近袭','暴击','异常吞噬','黑日'],
  magic:['魔法转化','异常吞噬','黑日'],summon:['虫群','孤王','养蜂']};
const conditions={'近战显化':{distance:120,life:80},'远程追击':{distance:850},'巡星夹击':{distance:850},'碎金近袭':{distance:300},'养蜂':{heal:10}};
const pct=ratio=>(ratio*100).toFixed(1)+'%';
for (const job of Object.keys(jobs)) {
  const p={...defaults,job,...moonProfile(job,nodes)};
  const model=scenario(book,nodes,p);
  for (const budget of [5,6]) {
    const base=model.compute(sets[job].slice(0,budget)).total;
    const results=routes[job].map(name=>{
      const m=scenario(book,nodes,{...p,...conditions[name]});
      const total=m.compute(builds[name].slice(0,budget-1),true).total;
      return name+' '+pct(total/base);
    });
    const hands=sample(model,book,Array(budget-1).fill(''),8,42,false);
    const spread=[10,50,90].map(pos=>pct(hands[pos-1].total/base));
    console.log(jobs[job],budget+' 位',...results,'| 散搭 P10/P50/P90',spread.join(' / '));
  }
}

// 比较预设时可能不止一格不同。另算只替换棱彩这一格的差值，不能拿两个预设直接相减。
const ordinary=[...book.cards.values()].filter(c=>c.supported && c.pool!=='Prismatic').map(c=>c.id);
const isPrismatic=id=>book.cards.get(id)?.pool==='Prismatic';
function inspect(job,name,budget,quality,mana) {
  const m=scenario(book,nodes,{...defaults,job,...moonProfile(job,nodes),...conditions[name],quality,mana});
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
