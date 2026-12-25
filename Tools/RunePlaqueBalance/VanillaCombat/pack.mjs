import {readFileSync, writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const {rows,...meta}=JSON.parse(readFileSync(process.argv[2],'utf8'));
const sum=a=>a.reduce((n,v)=>n+v,0);
const lines=[];
const keys=new Set();
for(const row of rows) {
  const {key,scene,slots,budget,boosted,totals,dps,shots,sickness,drinks,mana,tag,procs,pulses,crit,use,damage}=row;
  const id=[key,scene,boosted?'buff':budget||'s'+slots].join('/');
  assert.ok(!keys.has(id),id);
  keys.add(id);
  const time=meta.runs*meta.seconds;
  assert.equal(dps.length,meta.runs);
  assert.ok(dps.every(v=>v>0));
  assert.equal(Math.round(sum(dps)*meta.seconds),sum(Object.values(totals).map(([n])=>n)),id);
  const perSecond=v=>+(v/time).toFixed(6);
  const parts=Object.fromEntries(Object.entries(totals).map(([name,values])=>[name,values.map(perSecond)]));
  const data={slots,crit,use,damage,dps:perSecond(Math.round(sum(dps)*meta.seconds)),range:[Math.min(...dps),Math.max(...dps)].map(n=>+n.toFixed(1)),
    shots:perSecond(shots),drain:perSecond(mana),drinks:drinks/meta.runs,loss:perSecond(sickness/60),tag:perSecond(tag/60),
    procs:procs.map(perSecond),pulses:perSecond(pulses),parts};
  lines.push('  '+JSON.stringify(id)+':'+JSON.stringify(data));
}
assert.equal(keys.size,120);
writeFileSync(new URL('../vanillaData.mjs',import.meta.url),
  '// VanillaCombat/run.ps1 生成。parts 为 [DPS, 每秒命中]，procs 为 150、180、75、12 帧冷却的每秒触发次数。\n'+
  'export const meta='+JSON.stringify(meta)+';\nexport const samples={\n'+lines.join(',\n')+'\n};\n');
