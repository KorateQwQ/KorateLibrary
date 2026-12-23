import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { once } from 'node:events';
import { editorServer,stageDps } from './server.mjs';
import { damageStats, isFixedMechanic, strength, value } from './model.mjs';
import { builds,catalog,compare,jobs,moonProfile,prismaticLensRate,pursuitRates,sample,samplePool,scenario,sets,stages } from './estimate.mjs';

const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const nodes=stageDps(read('../../Utils/KLDpsHelper.cs'));
const book=catalog({data:JSON.parse(read('formless.json')),environments:JSON.parse(read('environments.json'))});
const settings={stage:2,job:'ranged',weapon:100,quality:100,curve:'editor',minions:1,extraSlots:0,matrix:0,
  seconds:60,drain:0,mana:200,rounds:4,king:1,heal:0,generic:0,kill:0,distance:300,classBonus:0,
  armor:0,defense:0,speed:0,life:100,speedUse:0,hits:3,shots:3,crit:0,weaponCrit:0,slow:0,travel:8,
  pulses:6,pellets:5,slashes:.5,ice:.5,flight:0,feather:50};
const at=overrides=>scenario(book,nodes,{...settings,...overrides});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} ≠ ${b}`);

test('原版各阶段的独立伤害按 KL 相对肉墙取整，月后不外推；加成、转化与固定效果不膨胀',()=>{
  for(let level=1;level<=17;level++) {
    const expected=Math.round(100*nodes[level+1]/nodes[8]);
    near(strength(book.environments,level),expected);
    near(at({stage:level+1}).growth,expected/100);
  }
  near(strength(book.environments,16.5),757);
  near(strength(book.environments,27),1000);
  for (const e of book.cards.values()) {
    const pool=e.pool==='Formless'?book.data:book.environments;
    for(const q of [80,100,120]) {
      const ref=value(pool,e,7,q);
      if (isFixedMechanic(e)) near(ref,e.base);
      if (damageStats.has(e.stat)) near(value(pool,e,17,100),10*e.base);
      else for (const level of [1,8.5,17,27]) near(value(pool,e,level,q),ref);
    }
  }
});

test('读取 KL 19 项，不把首领前当成 1 级；拒绝损坏、表达式或错位数组',()=>{
  const source=`float[] stateDps = [${nodes.map(n=>n+'f, // 注释 42\n').join('')}];`;
  assert.deepEqual(stageDps(source),nodes);
  for(const bad of ['',source.replace('[',''),source.replace('f,','f+20f,'),source.replace('];','1f];')])
    assert.throws(()=>stageDps(bad));
  for(const [stage,baseline] of nodes.entries()) {
    const m=at({stage}); near(m.compute([]).total,baseline);
    assert.equal(m.active,stage>=2);
    if (stage<2) near(m.compute(['power','manaSwarm'],true).total,baseline);
  }
});
test('折光棱镜同波多目标只出一面，冷却中的暴击不会补发',()=>{
  near(prismaticLensRate(0,1),0);
  near(prismaticLensRate(10,0,6),0);
  near(prismaticLensRate(1,1,6),1);
  near(prismaticLensRate(1,.5,2),.75);
  near(prismaticLensRate(4,1),4);
  near(prismaticLensRate(10,1,6),10/3);
  near(prismaticLensRate(60,1,20),4);
});
test('折光棱镜原地暴击即可触发，虹光吃魔法而非召唤加成，不随野性本能再暴击',()=>{
  const card=book.cards.get('prismaticLens');
  assert.equal(card.stat,'strike');
  assert.match(card.trigger.description,/魔法伤害.*共享 0\.25 秒冷却/);
  const m=at({stage:8,hits:1,crit:100,flight:0});
  const extra=(...ids)=>m.compute([card.id,...ids],true).extra;
  near(extra(),card.base);
  near(extra('summoner','wildInstinct','beehive'),card.base);
  near(extra('sorcerer'),card.base*1.15);
  near(at({stage:8,job:'summon',hits:1,flight:24}).compute([card.id],true).extra,0);
  near(at({stage:8,job:'summon',hits:1}).compute([card.id,'wildInstinct'],true).extra,card.base*book.cards.get('wildInstinct').base/100);
});
test('远程追击独立计冷却，脉冲逐道射出，停火不能继续出击',()=>{
  const all={pulses:6,pellets:7};
  assert.deepEqual(Object.values(pursuitRates(0,60,all)),[0,0,0,0]);
  near(pursuitRates(10,.36,all).starRain*.36,3);
  near(pursuitRates(10,3,all).starRain*3,6);
  near(pursuitRates(10,3.01,all).starRain*3.01,7);
  const minute=pursuitRates(12,60,all);
  near(minute.tideTorpedo*60,24*.9);
  near(minute.starRain*60,20*6);
  near(minute.goldenScatter*60,48*7);
  near(pursuitRates(12,60,all).starPatrol,8);
  near(pursuitRates(100,60,all).starPatrol,10);
  near(pursuitRates(1,6,all).goldenScatter,7/2);
  const extra=(id,changes={})=>at({stage:8,hits:10,...all,...changes}).compute([id],true).extra;
  near(extra('tideTorpedo'),97.2);
  near(extra('starRain'),96);
  near(extra('starRain',{pulses:2}),32);
  near(extra('goldenScatter',{hits:12}),145.6);
  near(extra('goldenScatter'),47*7*26/60); // 每秒 10 击时，1.25 秒冷却需等到 1.3 秒。
  near(extra('goldenScatter',{pellets:0}),0);
  near(extra('starPatrol'),300);
});
test('巡星两翼各支援一轮，六枚兵装共享光弹，不复制枪击、召唤或雪崩',()=>{
  const weapons=['tideTorpedo','starRain','goldenScatter'];
  for (const job of Object.keys(jobs)) {
    const m=at({job,stage:8,hits:10,defense:6});
    const d=(...ids)=>m.compute(ids,true).extra;
    const light=job==='ranged'?(30-3)*10:0;
    const rates=pursuitRates(10,settings.seconds,settings);
    const wings=id=>job==='ranged'?2*rates[id]*(book.cards.get(id).base/2-3):0;
    near(d('starPatrol','wildInstinct','beehive'),light);
    for(const id of weapons) {
      if(job!=='ranged') near(d(id),0);
      near(d('starPatrol',id),light+d(id)+wings(id));
    }
    near(d('starPatrol',...weapons,'avalanche'),light+d(...weapons)+weapons.reduce((sum,id)=>sum+wings(id),0)+d('avalanche'));
  }
  for (const name of ['远程追击','巡星夹击','碎金近袭']) assert.ok(!builds[name].includes('avalanche'));
});
test('碎金双翼逐枚扣防，单发伤害保底不减少命中数',()=>{
  const m=at({stage:8,hits:12,seconds:1,pellets:7,defense:30});
  const d=(...ids)=>m.compute(ids,true).extra;
  near(d('starPatrol','goldenScatter')-d('starPatrol'),7*(26-15)+14);
});
test('月后巡星预设按同栏位对照，品质只放大铭牌伤害一次，不改变原版基准',()=>{
  for (const [name,distance] of [['巡星夹击',850],['碎金近袭',300]]) {
    const params={...moonProfile('ranged',nodes),stage:18,generic:28,defense:50,distance};
    const [low,normal,high]=[80,100,120].map(quality=>at({...params,quality}));
    for (const n of [5,6]) {
      const vanilla=sets.ranged.slice(0,n);
      const base=normal.compute(vanilla).total;
      near(low.compute(vanilla).total,base);
      near(high.compute(vanilla).total,base);
      // 去掉随品质变化的增伤和易伤，单独核对光弹、原轮和支援轮的线性成长。
      const attacks=builds[name].slice(0,n-1).filter(id=>book.cards.get(id).stat==='strike');
      assert.equal(attacks.length,3);
      const damage=m=>m.compute(attacks,true).extra;
      near(damage(high)-damage(normal),damage(normal)-damage(low));
    }
  }
});
test('雪崩保留通用命中积雪，爆发只取魔法职业加成',()=>{
  const m=at({stage:8,hits:4,seconds:2});
  const d=(...ids)=>m.compute(['avalanche',...ids],true).extra;
  near(d('ranger','poisonwood'),60);
  near(d('sorcerer','frostErosion'),60*1.23);
  near(at({stage:8,hits:3,seconds:2}).compute(['avalanche'],true).extra,0);
});
test('加算强化不重复乘共鸣；独立伤害仅按所选一条曲线成长',()=>{
  for(const stage of [2,8,18]) {
    const m=at({stage,quality:110,curve:'kl'});
    near(m.compute(['power'],true).total,nodes[stage]*(1+book.cards.get('power').base*.011));
    near(m.compute(['frostbite'],true).dot,book.cards.get('frostbite').base*1.1*nodes[stage]/nodes[8]);
  }
  const month=at({stage:18});
  near(month.compute(['frostbite'],true).dot,book.cards.get('frostbite').base*month.growth);
});
test('原版混搭、白板占位、逐格收益与相同输入归一',()=>{
  const m=at({generic:50});
  const r=compare(m,['ranger','necro'],['ranger']);
  near(r.common.total,nodes[2]*1.5); near(r.vanilla.total,nodes[2]*1.77);
  near(r.without[0],nodes[2]*.15);near(r.interaction,0);
  near(compare(m,['sniper'],['sniper']).ratio,1);
  const mix=compare(m,[],['precision','divineSword']);
  assert.ok(mix.interaction>0);near(mix.without[1],mix.interaction);
});
test('蜜酿累计总治疗，每次放蜂前最多存五只，出场才由蜂巢增员',()=>{
  const bees=(p,...cards)=>at({stage:8,seconds:1,hits:1,heal:15,...p})
    .compute(['honeyBrew',...cards],true).extra*(p.seconds??1)/book.cards.get('honeyBrew').base;
  near(bees({}),3);
  near(bees({},'soulburnPact'),1);
  near(bees({heal:2,seconds:5}),2);
  near(bees({heal:4},'beehive'),0);
  near(bees({heal:225}),5);
  near(bees({heal:225},'beehive'),6);
  near(bees({heal:50,hits:2,shots:1}),5);
  near(bees({heal:50,hits:2,shots:2}),10);
  near(bees({heal:50,hits:2,shots:1,job:'summon'}),10);
  near(bees({heal:50,hits:.5}),0);
});
test('召唤栏只影响普通仆从，不重复放大临时召唤；空蓝和孤王献祭',()=>{
  const p={job:'summon',minions:8,stage:18,generic:28,classBonus:66};
  const m=at(p), plus=at({...p,extraSlots:1});
  assert.equal(m.compute(sets.summon.slice(0,5)).slots,11);
  const a=m.compute(['manaSwarm'],true), b=plus.compute(['manaSwarm'],true);
  near(b.weapon/a.weapon,9/8);near(a.extra,b.extra);assert.ok(a.extra>0);
  near(at({...p,mana:0}).compute(['manaSwarm'],true).extra,0);
  near(at({...p,seconds:6}).compute(['manaSwarm','loneKing'],true).extra,0);
});
test('孤王激活即加两栏，卸下、未激活和其他召唤牌不加栏',()=>{
  const p={job:'summon',minions:8,extraSlots:1};
  for (const stage of [2,8,18]) for (const quality of [80,100,120]) {
    const m=at({...p,stage,quality});
    const solo=m.compute(['loneKing'],true);
    assert.equal(solo.plaqueSlots,2);
    assert.equal(solo.slots,11);
    near(solo.extra,0);
    near(solo.weapon/m.compute([],true).weapon,11/9);
    assert.equal(m.compute(['loneKing','loneKing','scroll'],true).slots,12);
    assert.equal(m.compute(['loneKing']).slots,8);
    for (const name of ['虫群','养蜂']) assert.equal(m.compute(builds[name],true).slots,9);
  }
  assert.equal(at({...p,stage:1}).compute(['loneKing'],true).slots,8);
  const mage=at({job:'magic'});
  near(mage.compute(['loneKing'],true).weapon,mage.compute([]).weapon);
});
test('孤王栏位来自配置，蜂巢按填满的栏位增员，君王伤害不按栏数倍增',()=>{
  const custom=structuredClone(book);
  custom.cards.get('loneKing').minionSlots=0;
  const ids=['loneKing','beehive','manaSwarm'];
  for (const minions of [1,8]) {
    const p={...settings,stage:18,job:'summon',minions};
    const withKing=at(p).compute(ids,true);
    const noSlots=scenario(custom,nodes,p).compute(ids,true);
    const viaBase=scenario(custom,nodes,{...p,extraSlots:2}).compute(ids,true);
    assert.equal(noSlots.slots,minions);
    assert.equal(withKing.slots,minions+2);
    near(withKing.total,viaBase.total);
    assert.ok(withKing.extra>0);
    if (minions===1) assert.ok(withKing.extra>noSlots.extra);
    else near(withKing.extra,noSlots.extra);
  }
});
test('四职业、所有模板、全部已建模效果在各阶段的拆分一致',()=>{
  for(const job of Object.keys(jobs)) for(const stage of stages.keys()) {
    const m=at({stage,job});
    for (const cards of [...Object.values(builds),...[...book.cards.values()].filter(e=>e.supported).map(e=>[e.id])]) {
      const r=m.compute(cards,true);
      near(r.total,r.weapon+r.dot+r.extra);assert.ok(r.total>0);
    }
  }
});
test('肉前散搭只出无相，击败血肉墙后十种环境同时开放，手动试算不受影响',()=>{
  const wall=stages.indexOf('血肉墙');
  const before=at({stage:wall-1}), after=at({stage:wall});
  for (const enabledOnly of [false,true]) {
    const ordinary=[...book.cards.values()].filter(e=>e.pool==='Formless' && e.supported && (!enabledOnly||e.enabled));
    assert.deepEqual(samplePool(before,book,enabledOnly),ordinary.map(e=>e.id));
    assert.throws(()=>sample(before,book,[''],ordinary.length+1,42,enabledOnly),/候选数/);
  }
  const groups=new Set(samplePool(after,book,false).map(id=>book.cards.get(id).pool));
  assert.deepEqual(groups,new Set(['Formless',...Object.keys(book.environments.pools)]));
  assert.ok(before.compute(['frostbite'],true).dot>0);
});
test('散搭种子可重复，保留右侧饰品；不加入棱彩和未启用候选',()=>{
  const run=()=>sample(at({stage:8}),book,['ranger','','power'],5,17,true,10);
  const rows=run();assert.deepEqual(rows,run());
  for(const {pick} of rows) {
    assert.equal(pick[0],'ranger');assert.equal(new Set(pick).size,3);
    assert.ok(pick.slice(1).every(id=>book.cards.get(id).enabled && book.cards.get(id).pool!=='Prismatic'));
  }
});
test('同一编辑器提供只读阶段数据及工具页面',async t=>{
  const server=editorServer(); t.after(()=>server.close());
  server.listen(0,'127.0.0.1');await once(server,'listening');
  const url=`http://127.0.0.1:${server.address().port}`;
  assert.deepEqual(await (await fetch(url+'/api/stages')).json(),nodes);
  for(const path of ['/compare','/compare.css','/compare.mjs','/estimate.mjs']) assert.equal((await fetch(url+path)).status,200);
  assert.equal((await fetch(url+'/api/stages',{method:'PUT'})).status,404);
});
