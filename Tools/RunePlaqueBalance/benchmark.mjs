// 与网页共用月后职业参数。每次读取磁盘配置，不保存试算结果。
import {readFileSync} from 'node:fs';
import {readProject} from './sync.mjs';
import {stageDps} from './server.mjs';
import {builds,catalog,jobs,moonProfile,sample,scenario,sets} from './estimate.mjs';

const nodes=stageDps(readFileSync(new URL('../../Utils/KLDpsHelper.cs',import.meta.url),'utf8'));
const book=catalog(readProject());
const defaults={stage:18,quality:100,curve:'editor',generic:28,defense:50,extraSlots:0,matrix:0,
  seconds:60,mana:200,rounds:4,king:1,heal:0,overflow:0,kill:0,distance:300,life:100,
  slow:0,travel:8,arrows:4,slashes:.5,ice:.5,flight:0,feather:50};
const routes={melee:['近战显化','暴击','无相强化','恒星'],ranged:['远程显化','暴击','异常吞噬','黑日'],
  magic:['魔法转化','异常吞噬','黑日'],summon:['虫群','孤王','养蜂']};
const conditions={'近战显化':{distance:120,life:80},'远程显化':{distance:850},'养蜂':{heal:10,overflow:80}};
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
