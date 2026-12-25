import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { once } from 'node:events';
import { editorServer,stageDps } from './server.mjs';
import { damageStats, isFixedMechanic, strength, value } from './model.mjs';
import { builds,catalog,compare,jobs,moonProfile,prismaticLensRate,pursuitRates,sample,samplePool,scenario,sets,stages } from './estimate.mjs';

import { samples,meta } from './vanillaData.mjs';
import { weapons,scenesFor } from './vanilla.mjs';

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
  const pets=at({stage:8,job:'summon',hits:1}).compute([card.id,'wildInstinct'],true);
  near(pets.hits,2);
  near(pets.extra,card.base*prismaticLensRate(pets.hits,book.cards.get('wildInstinct').base/100));
});
test('各职业武器暴击均可释放裁决之矛，最多四柄，伤害和独立暴击取近战属性',()=>{
  const p={stage:8,job:'melee',weaponCrit:100,hits:1,seconds:7};
  const volley=(options,...ids)=>{
    const m=at({...p,...options});
    return (m.compute(['judgmentSpear',...ids],true).extra-m.compute(ids,true).extra)*(options.seconds??p.seconds);
  };
  near(volley({weaponCrit:0}),0);
  near(volley({seconds:1}),0);
  const four=4*60*.85;
  for(const job of ['magic','ranged','summon']) {
    const p={job,classBonus:40,crit:100,whipCrit:100,weaponCrit:0};
    near(volley(p),four);
    near(volley({...p,genericCrit:10},'warrior'),four*1.15*1.1);
  }
  near(volley({job:'summon',whipCrit:0}),0);
  near(volley({job:'ranged'},'ranger','sniper'),four);
  near(volley({hits:1/6}),four);
  near(volley({hits:1/10,seconds:11}),four);
  near(volley({hits:10},'sorcerer'),four);
  near(volley({crit:30,genericCrit:10},'warrior'),four*1.15*1.4);
});
test('各职业武器命中、折光棱镜和雪崩均能为黑日充能，光束只取魔法属性',()=>{
  const p={stage:8,job:'magic',hits:6,crit:20};
  const beam=(options,...ids)=>{
    const m=at({...p,...options});
    return m.compute(['blackSun',...ids],true).extra-m.compute(ids,true).extra;
  };
  const dots=['frostbite','barbedBriars','hungryFlame','moltenCore'];
  near(beam({seconds:5,hits:100}),0);
  near(beam({seconds:6})*6,2*30*1.2);
  const solo=beam({}), lens=beam({},'prismaticLens'), snow=beam({},'avalanche');
  assert.ok(solo>0 && lens>solo && snow>solo);
  const both=beam({},'prismaticLens','avalanche');
  assert.ok(both>Math.max(lens,snow));
  for(const job of ['melee','ranged','summon']) {
    // 让四种来源的实际触发暴击率均为 20%，仆从这份来自鞭标。
    const offClass={job,classBonus:40,crit:job==='summon'?0:20,whipCrit:20};
    near(beam(offClass),solo/1.2);
    near(beam(offClass,...dots,'prismaticLens','avalanche'),both/1.2);
    near(beam({...offClass,genericCrit:10},'sorcerer'),solo/1.2*1.15*1.1);
  }
  near(beam({},...dots,'forbiddenGrimoire','warrior'),solo);
  near(beam({},'sorcerer'),solo*1.15);
  near(beam({weaponCrit:80}),solo);
  near(beam({manaSickness:25}),solo*.75);
  near(beam({quality:120}),solo*1.2);
  near(beam({crit:0},'prismaticLens'),beam({crit:0}));
});
test('魔力病只乘一次魔法伤害，原版与铭牌共用，不改武器暴击和追击频率',()=>{
  const trial=(job,manaSickness)=>at({stage:8,job,crit:50,classBonus:30,generic:28,manaSickness})
    .compute(['judgmentSpear','blackSun','avalanche','prismaticLens','frostbite'],true);
  const normal=trial('magic',0), sick=trial('magic',25);
  const spear=at({stage:8,job:'magic',crit:50,classBonus:30,generic:28}).compute(['judgmentSpear'],true).extra;
  near(sick.weapon,normal.weapon*.75);
  near(sick.extra,(normal.extra-spear)*.75+spear);
  near(sick.dot,normal.dot);
  near(trial('melee',25).weapon,trial('melee',0).weapon);
});
test('远程铭牌按玩家远程暴击率结算，原轮、光弹、两翼都计，不继承武器专属暴击',()=>{
  const p={stage:8,hits:12,defense:12};
  for (const id of ['tideTorpedo','starRain','goldenScatter','starPatrol']) {
    for (const ids of [[id],[id,'starPatrol']]) {
      const atCrit=opts=>at({...p,...opts}).compute(ids,true);
      const d=atCrit({}).extra;
      near(atCrit({baseCrit:4,crit:27,genericCrit:10,weaponCrit:20}).extra,d*1.41);
      near(atCrit({baseCrit:4,crit:27,genericCrit:10,weaponCrit:20}).critChance,.61);
      near(atCrit({crit:150}).extra,d*2);
      near(at({...p,slow:100}).compute([...ids,'bitterCold'],true).extra,d);
    }
  }
  const m=at({...p,defense:0});
  near(m.compute(['starRain','recon'],true).extra,m.compute(['starRain'],true).extra*1.1*1.1);
  const magic=m.compute(['avalanche'],true).extra;
  near(at({...p,defense:0,crit:80,genericCrit:10}).compute(['avalanche','recon'],true).extra,magic*1.1);
  near(at({...p,defense:0,job:'magic',crit:80,genericCrit:10}).compute(['avalanche','recon'],true).extra,magic*1.9);
});
test('鞭子标记对普通仆从和所有铭牌召唤物有效，野性本能只计一次通用加成',()=>{
  const p={stage:8,job:'summon',minions:8,heal:10,baseCrit:4,weaponCrit:50,genericCrit:8};
  const marked=at({...p,whipCrit:12});
  near(marked.compute([]).critChance,.12);
  near(at(p).compute(['precision'],true).critChance,0);
  near(marked.compute(['wildInstinct','precision'],true).critChance,.36);
  for (const ids of [['manaSwarm'],['spiritCall'],['sharkAmbush'],['honeyBrew'],['spiritCall','loneKing']]) {
    const plain=at(p).compute(ids,true);
    assert.ok(plain.extra>0);
    near(marked.compute(ids,true).extra,plain.extra*1.12);
    const withWild=[...ids,'wildInstinct'];
    const wild=at(p).compute(withWild,true);
    near(marked.compute(withWild,true).extra,wild.extra/1.16*1.28);
  }
  const ranger=at({...p,job:'ranged',whipCrit:10});
  near(ranger.compute(['spiritCall'],true).critChance,.62);
  near(ranger.compute(['spiritCall'],true).extra,at({...p,job:'ranged'}).compute(['spiritCall'],true).extra*1.1);
});
test('铭牌直伤暴击不重复触发棱镜，不给持续伤害额外暴击',()=>{
  const p={stage:8,job:'magic',hits:1,crit:100};
  const result=at(p).compute(['prismaticLens','frostbite'],true);
  near(result.extra,book.cards.get('prismaticLens').base*2);
  near(result.dot,book.cards.get('frostbite').base);
  near(at({...p,crit:0,weaponCrit:100}).compute(['prismaticLens'],true).extra,book.cards.get('prismaticLens').base);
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
  near(extra('tideTorpedo'),41.4);
  near(extra('starRain'),42);
  near(extra('starRain',{pulses:2}),14);
  near(extra('goldenScatter',{hits:12}),61.6);
  near(extra('goldenScatter'),47*7*11/60); // 每秒 10 击时，1.25 秒冷却需等到 1.3 秒。
  near(extra('goldenScatter',{pellets:0}),0);
  near(extra('starPatrol'),60);
});
test('巡星两翼各支援一轮，六枚兵装共享光弹，不复制枪击、召唤或雪崩',()=>{
  const weapons=['tideTorpedo','starRain','goldenScatter'];
  for (const job of Object.keys(jobs)) {
    const m=at({job,stage:8,hits:10,defense:6});
    const d=(...ids)=>m.compute(ids,true).extra;
    const light=job==='ranged'?(book.cards.get('starPatrol').base-3)*10:0;
    const rates=pursuitRates(10,settings.seconds,settings);
    const wings=id=>job==='ranged'?2*rates[id]*(book.cards.get(id).base/2-3):0;
    near(d('starPatrol','wildInstinct','beehive'),light);
    for(const id of weapons) {
      if(job!=='ranged') near(d(id),0);
      near(d('starPatrol',id),light+d(id)+wings(id));
    }
    near(d('starPatrol',...weapons,'avalanche'),light+d(...weapons)+weapons.reduce((sum,id)=>sum+wings(id),0)+d('avalanche'));
  }
  for (const name of ['远程追击','巡星夹击','流沙近袭']) assert.ok(!builds[name].includes('avalanche'));
});
test('流沙弹双翼逐枚扣防，单发伤害保底不减少命中数',()=>{
  const m=at({stage:8,hits:12,seconds:1,pellets:7,defense:14});
  const d=(...ids)=>m.compute(ids,true).extra;
  near(d('starPatrol','goldenScatter')-d('starPatrol'),7*(11-7)+14);
});
test('月后六格普通双追击按同弹药、同距离的原版配装定档',()=>{
  for (const key of ['sdmg','crystal']) for (const [quality,lower,upper] of [[100,1,1.15],[120,1.15,1.30]]) {
    for (const [scene,items] of [
      ['far',builds['远程追击']],
      ['still',['tideTorpedo','goldenScatter','windScour','closeQuarters','recon']],
      ['still',['starRain','goldenScatter','windScour','closeQuarters','recon']],
    ]) {
      const m=at({...moonProfile('ranged',key,scene),stage:18,budget:6,quality,pulses:6,pellets:5});
      const ratio=m.compute(items,true).total/m.compute(sets.ranged).total;
      assert.ok(ratio>=lower && ratio<=upper,[key,quality,items,ratio].join(' '));
    }
  }
});
test('月后巡星预设按同栏位对照，品质只放大铭牌伤害一次，不改变原版基准',()=>{
  for (const [name,distance] of [['巡星夹击',850],['流沙近袭',300]]) {
    const params={...moonProfile('ranged'),stage:18,generic:28,defense:50,distance};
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
  near(b.weapon/a.weapon,10/9);near(a.extra,b.extra);assert.ok(a.extra>0);
  near(at({...p,mana:0}).compute(['manaSwarm'],true).extra,0);
  near(at({...p,seconds:6}).compute(['manaSwarm','loneKing'],true).extra,0);
});
test('普通召唤牌固定加一栏，孤王加两栏，重复、卸下和未激活不额外加栏',()=>{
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
    for (const id of ['manaSwarm','beehive','wildInstinct','honeyBrew','sharkAmbush','spiritCall']) {
      assert.equal(m.compute([id,id],true).slots,10);
      assert.equal(m.compute([id],false).slots,8);
    }
    assert.equal(m.compute(['parasitism','forbiddenPages'],true).plaqueSlots,0);
    for (const name of ['虫群','养蜂']) assert.equal(m.compute(builds[name],true).slots,13);
    assert.equal(m.compute(builds['孤王'],true).plaqueSlots,5);
    assert.equal(m.compute(builds['招魂'],true).plaqueSlots,6);
  }
  assert.equal(at({...p,stage:1}).compute(['loneKing'],true).slots,8);
  const mage=at({job:'magic'});
  near(mage.compute(['loneKing'],true).weapon,mage.compute([]).weapon);
});
test('孤王栏位来自配置，蜂巢按填满的栏位增员，君王伤害不按栏数倍增',()=>{
  const custom=structuredClone(book);
  for (const id of ['manaSwarm','beehive','loneKing']) custom.cards.get(id).minionSlots=0;
  const withSlots=structuredClone(custom);
  withSlots.cards.get('loneKing').minionSlots=2;
  const ids=['loneKing','beehive','manaSwarm'];
  for (const minions of [1,8]) {
    const p={...settings,stage:18,job:'summon',minions};
    const withKing=scenario(withSlots,nodes,p).compute(ids,true);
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
test('招魂按首击触发，蜂巢先增员，孤王只献祭所需数量，退场才能留羽',()=>{
  const p={stage:8,job:'ranged',shots:1,hits:5,seconds:4};
  const damage=(ids,opts={})=>at({...p,...opts}).compute(['spiritCall',...ids],true).extra*(opts.seconds??p.seconds);
  const base=id=>book.cards.get(id).base;
  const spirit=base('spiritCall'), king=base('loneKing');
  near(damage([],{shots:0}),0);
  near(damage([],{shots:.5}),4*spirit);
  near(damage([]),8*spirit);
  near(damage(['beehive']),9*spirit);
  near(damage(['wildInstinct']),8*spirit*(1+base('wildInstinct')/100));
  near(damage(['loneKing'],{seconds:3}),0);
  near(damage(['loneKing','returningGeese']),king);
  near(damage(['loneKing','beehive','returningGeese'],{feather:100}),king+spirit+base('returningGeese'));
  near(damage(['sharkAmbush','loneKing']),king+spirit+base('sharkAmbush'));
});
test('月后 44 组五格、六格对照还原原版单体扣血，不继承 KL 裸装伤害',()=>{
  const other=nodes.slice(); other[18]*=3;
  assert.equal(Object.keys(samples).length,120);
  assert.equal(meta.seconds,60);
  for(const [job,list] of Object.entries(weapons)) for(const key of Object.keys(list)) {
    for(const scene of Object.keys(scenesFor(job))) for(const budget of [5,6]) {
      const p={...settings,job,stage:18,budget,...moonProfile(job,key,scene)};
      const ids=sets[job].slice(0,budget);
      const ref=samples[key+'/'+scene+'/'+budget];
      const model=scenario(book,nodes,p), result=model.compute(ids);
      assert.ok(Math.abs(result.total-ref.dps)<.001,[key,scene,budget,result.total,ref.dps].join(' '));
      near(result.weapon,scenario(book,other,p).compute(ids).weapon);
      near(result.weapon,model.compute(ids,true).weapon);
      assert.ok(result.hits>0 && ref.range[0]-.1<=ref.dps && ref.dps<=ref.range[1]+.1);
    }
  }
  assert.throws(()=>moonProfile('magic','sdmg'));
  assert.throws(()=>moonProfile('summon','blade','far'));
});
test('卸下全部输出饰品的估值与另采的扣血对照一致，保留相同护甲与词缀',()=>{
  for(const [job,list] of Object.entries(weapons)) for(const key of Object.keys(list)) {
    for(const scene of Object.keys(scenesFor(job))) {
      const p={stage:18,job,budget:6,...moonProfile(job,key,scene)};
      const control=samples[key+'/'+scene+'/s'+p.minions];
      const error=at(p).compute([]).total/control.dps-1;
      assert.ok(Math.abs(error)<(scene==='fast'?.07:.03),key+' '+scene+' '+error);
    }
  }
});
test('月后鞭击、守卫不随栏位翻倍，星尘龙与泰拉棱镜在两种轨迹的排序不同',()=>{
  const run=(key,scene,extraSlots=0)=>at({stage:18,job:'summon',...moonProfile('summon',key,scene),extraSlots}).compute(sets.summon,true);
  for (const scene of ['still','fast']) {
    const blade=run('blade',scene),dragon=run('dragon',scene),added=run('dragon',scene,2);
    assert.equal(dragon.total>blade.total,scene==='still');
    assert.equal(added.slots,13);
    near(added.sources.whip,dragon.sources.whip);near(added.sources.guardian,dragon.sources.guardian);
    assert.notEqual(added.sources.minion,dragon.sources.minion);
    near(dragon.hits,samples['dragon/'+scene+'/6'].parts.minion[1]+samples['dragon/'+scene+'/6'].parts.whip[1]);
    near(run('fire',scene).petCrit,0);assert.ok(blade.petCrit>.09);
  }
});
test('月后魔力病来自实际连续耗魔，魔力病不重复扣，武器专属暴击不传给追击',()=>{
  const prism=moonProfile('magic','prism'),lunar=moonProfile('magic','lunar');
  assert.ok(prism.manaSickness>lunar.manaSickness && lunar.manaSickness>0);
  assert.ok(samples['prism/still/6'].drinks>samples['lunar/still/6'].drinks);
  const mage={stage:18,job:'magic',...prism};
  assert.ok(at({...mage,manaSickness:0}).compute(sets.magic).total>at(mage).compute(sets.magic).total);
  const gun=at({stage:18,job:'ranged',...moonProfile('ranged')}).compute(sets.ranged);
  near(gun.critChance,.76);near(gun.plaqueCrit,.61);
});
test('原版射手的追击依照命中帧排程，同一冷却不按水晶碎片数重复计算',()=>{
  const p={stage:18,job:'ranged',...moonProfile('ranged','crystal','fast')};
  const model=at(p), ref=model.reference;
  const output=model.compute(['starPatrol'],true);
  const single=(book.cards.get('starPatrol').base*model.growth*1.64-25)*1.31;
  near(output.extra,ref.procs[3]*2*single);
  assert.ok(ref.procs[3]<5 && ref.procs[3]>0);
  assert.notEqual(output.extra,at({...p,hits:15}).compute(['starPatrol'],true).extra);
});
test('月后普通召唤保留原版栏位，单世界招魂在无治疗、无棱彩时能独立成型',()=>{
  for (const budget of [5,6]) {
    const m=at({stage:18,job:'summon',budget,...moonProfile('summon'),heal:0});
    const ref=m.compute(sets.summon.slice(0,budget));
    assert.equal(ref.slots,11);
    for (const name of ['虫群','养蜂','招魂','孤王','虫蜂孤王']) {
      const trial=m.compute(builds[name].slice(0,budget-1),true);
      assert.ok(trial.slots>=ref.slots,name);
    }
    const independent=['spiritCall','sharkAmbush','papyrus','scroll','beehive'].slice(0,budget-1);
    const trial=m.compute(independent,true);
    assert.equal(trial.slots,ref.slots+budget-4);
    assert.ok(trial.total>=ref.total);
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
  for(const path of ['/compare','/compare.css','/compare.mjs','/estimate.mjs','/vanilla.mjs','/vanillaData.mjs']) assert.equal((await fetch(url+path)).status,200);
  assert.equal((await fetch(url+'/api/stages',{method:'PUT'})).status,404);
});
