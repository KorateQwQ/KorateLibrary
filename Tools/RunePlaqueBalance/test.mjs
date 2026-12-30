import test from 'node:test';
import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { runInNewContext } from 'node:vm';
import { attribute, chargedAttackBonus, condition, conditionalFloor, environmentNames, format, manaSwarm, mechanicGroups, mechanicText, problem, projectProblem, range, strength, value } from './model.mjs';
import { changes, environmentSection, readProject, root, section, serialize, wikiCatalog, writeChanges } from './sync.mjs';
import { editorServer } from './server.mjs';

// 独立样本，实际改名、增删词条和调基准值时不需要同步修改测试。
const sample = {
  version:1, quality:{min:80,max:120}, growth:[{level:1,percent:40},{level:17,percent:200},{level:27,percent:250}],
  stats:{damage:{label:'全伤害',unit:'percent'},crit:{label:'暴击率',unit:'chance'}},
  effects:[
    {id:'one',name:'常驻',stat:'damage',base:5,trigger:{kind:'always'},enabled:true},
    {id:'two',name:'连击',stat:'crit',base:6,trigger:{kind:'repeatHit',stacks:3,seconds:2},enabled:true},
  ],
};

const envSample = {
  version:1, quality:{min:70,max:130}, growth:sample.growth, stats:sample.stats,
  pools:Object.fromEntries(Object.entries(environmentNames).map(([key,name])=>[key,
    Array.from({length:6},(_,i)=>({id:`test${key}${i}`,name:`${name}效果${i}`,stat:'damage',base:10,enabled:true,
      trigger:{kind:'mechanic',when:'命中 | 暴击',description:'3 秒内伤害提高 {值}。'}})),
  ])),
};

test('噬魔虫群按余量分档，400 封顶，灰之魔女仅切换资源和实付',()=>{
  for (const [mana,paid,count,damage] of [[0,0,0,0],[1,1,2,3],[149,29,2,87],[150,30,3,90],
    [199,39,3,117],[200,40,4,120],[300,60,4,150],[399,79,4,178.5],[400,80,4,180],[900,80,4,180]]) {
    assert.deepEqual(manaSwarm(180,mana),{paid,count,damage});
    if (mana>=40) assert.deepEqual(manaSwarm(180,mana,900),{paid:40,count,damage});
  }
  assert.deepEqual(manaSwarm(180,39.9,600),{paid:0,count:0,damage:0});
  assert.deepEqual(manaSwarm(180,200,250),{paid:25,count:4,damage:120});
});

test('虫群的每轮上限随共鸣与品质变化，灰之魔女的预览不改普通卡面',()=>{
  const data=structuredClone(envSample);
  data.stats.summon={label:'召唤基础伤害',unit:'points'};
  const effect={...data.pools.Corruption[0],id:'manaSwarm',stat:'summon',base:180};
  for (const [level,q,cap] of [[1,100,72],[7,100,180],[17,100,360],[17,120,432]]) {
    assert.equal(manaSwarm(value(data,effect,level,q),800).damage,cap);
  }
  assert.match(mechanicText(data,effect,180,true),/^吞噬最大魔力的 10%（最多 40 点）/);
  assert.match(mechanicText(data,effect,180),/^吞噬当前魔力的 20%（最多 80 点）/);
});

test('实际项目可往返保存，文档和试抽已同步',()=>{
  const p=readProject();
  assert.deepEqual(JSON.parse(serialize(p.data)),p.data);
  assert.deepEqual(JSON.parse(serialize(p.environments)),p.environments);
  assert.deepEqual(changes(p).map(([file])=>file),[]);
});

test('图鉴按棱彩、十个环境、普通收录全部铭牌，各档数值与单张预览相同',()=>{
  const {data,environments}=readProject();
  const {levels,cards,special,ordinary}=wikiCatalog(data,environments);
  const effects=[...environments.prismatic,...Object.values(environments.pools).flat(),...data.effects];
  assert.deepEqual(cards.map(card=>card.id),effects.map(e=>e.id));
  for (const [i,e] of effects.entries()) {
    const pool=data.effects.includes(e) ? data : environments;
    const qualities=pool===data ? ordinary : special;
    assert.equal(cards[i].when,condition(e));
    assert.equal(cards[i].effectOnly,e.effectOnly);
    for (const [j,level] of levels.entries()) for (const [k,q] of qualities.entries()) {
      const v=value(pool,e,level,q);
      assert.equal(cards[i].values[j][k],format(pool,e,v));
      if (cards[i].text) assert.equal(cards[i].text.replace('{值}',cards[i].values[j][k]),mechanicText(pool,e,v));
    }
  }
});

test('图鉴中每张铭牌都能生成小牌简述，纯文字配置与牌面索引一致',()=>{
  const {data,environments}=readProject();
  const catalog=wikiCatalog(data,environments);
  const script=readFileSync(join(root,'Tools/RunePlaqueWiki/entries.js'),'utf8');
  const {ordered,overviewLines}=runInNewContext(script+'\n;({ordered,overviewLines})',{catalog});
  const textures=JSON.parse(readFileSync(join(root,'Tools/RunePlaqueReveal/Textures/index.json'),'utf8'));
  assert.equal(ordered.length,catalog.cards.length);
  for (const card of ordered) {
    const value=card.values[catalog.levels.indexOf(7)][1];
    assert.ok(overviewLines(card,value).join('').includes(value),card.id);
    assert.equal(Object.hasOwn(textures,card.id),!card.effectOnly,card.id+' 请核对牌面索引和 effectOnly 标记');
  }
});

test('无相、环境和棱彩的牌面不显示内部流派名，包括未启用的试算稿',()=>{
  const {data,environments}=readProject();
  for (const [pool,effects] of [[data,data.effects],[environments,Object.values(mechanicGroups(environments)).flat()]]) {
    for (const effect of effects) {
      const parts=[effect.name,attribute(pool,effect),condition(effect)];
      if (effect.trigger.kind==='mechanic') parts.push(mechanicText(pool,effect,value(pool,effect,7,100)));
      assert.doesNotMatch(parts.join(' '),/显化/,effect.id);
    }
  }
});

test('潮歌等环境暴击率只乘品质，无相池保留原曲线',()=>{
  const data=structuredClone(envSample);
  const song=Object.assign(data.pools.Ocean[0],{stat:'crit',base:12,trigger:{kind:'mechanic',when:'潮歌期间',description:'暴击率提高 {值} 个百分点。'}});
  for (const level of [1,7,17,27]) {
    assert.deepEqual([80,100,120].map(q=>value(data,song,level,q)),[10,12,14]);
    assert.equal(mechanicText(data,song,value(data,song,level,100)),'暴击率提高 12 个百分点。');
  }
  assert.deepEqual([1,7,17].map(l=>value(sample,sample.effects[1],l,100)),[2,6,12]);
});

test('恒星的每种保底比例不随品质或共鸣变化，棱彩不进入环境试抽',()=>{
  const data=structuredClone(envSample);
  data.stats.conditionalFloor={label:'每种无相的保底比例',unit:'percent'};
  const star={id:'fixedStar',name:'恒星',stat:'conditionalFloor',base:25,enabled:false,
    trigger:{kind:'mechanic',when:'装备条件型无相铭牌',description:'每种提供 {值} 的保底比例。'}};
  data.prismatic=[star];
  assert.equal(problem(data,true),'');
  for (const level of [1,7,17,27]) {
    assert.equal(range(data,star,level),'25%');
    for (const q of [70,100,130]) assert.equal(value(data,star,level,q),25);
  }
  assert.doesNotMatch(environmentSection(data),/恒星/);
  assert.deepEqual([0,1,2,3,4,5].map(n=>conditionalFloor(value(data,star,17,70),n)),[0,25,50,75,100,100]);
  star.base=20;
  assert.equal(conditionalFloor(value(data,star,1,130),4),80);
});

test('双子星按秒编辑单次时长，保留小数且不随共鸣或品质变化',()=>{
  const data=structuredClone(envSample);
  data.stats.starlightDuration={label:'星光持续时间',unit:'seconds'};
  const stars={id:'twinStars',name:'双子星',stat:'starlightDuration',base:0.8,enabled:false,
    trigger:{kind:'mechanic',when:'按下铭牌技能键时',description:'化作星光自由飞行 {值}。'}};
  data.prismatic=[stars];
  assert.equal(problem(data,true),'');
  for (const level of [1,7,8.5,17,27]) {
    assert.equal(range(data,stars,level),'0.8 秒');
    for (const q of [70,100,130])
      assert.equal(mechanicText(data,stars,value(data,stars,level,q)),'化作星光自由飞行 0.8 秒。');
  }
  stars.base=0.85;
  const saved=JSON.parse(serialize(data));
  assert.equal(range(saved,saved.prismatic[0],27),'0.85 秒');
  assert.doesNotMatch(environmentSection(saved),/双子星/);
});

test('环境池逐一对应游戏的铭牌类型，试抽仅含本池启用词条',()=>{
  const items=readFileSync(join(root,'RoguelikeSystem/RunePlaques/RunePlaque.cs'),'utf8');
  const registered=Object.fromEntries([...items.matchAll(/class (\S+)铭牌 : RunePlaque\s*\{\s*public override RuneEnvironment\? Environment => RuneEnvironment\.(\w+);/g)]
    .map(([,name,key])=>[key,name]));
  assert.equal(Object.keys(registered).length,10);
  assert.deepEqual(environmentNames,registered);
  const p=readProject();
  const preview=JSON.parse(p.envSnapshot.match(/const environmentPools = (.*);/)[1]);
  assert.deepEqual(preview.quality,p.environments.quality);
  assert.deepEqual(Object.keys(preview.names).sort(),Object.values(registered).sort());
  for (const [key,name] of Object.entries(registered)) {
    const active=p.environments.pools[key].filter(e=>e.enabled);
    assert.ok(active.length<=6);
    assert.deepEqual(preview.names[name],active.map(e=>e.name));
    for (const e of active) assert.ok(p.document.includes(`| ${e.name} |`));
  }
});

test('各环境限 0～6 条，停用不占名额，拒绝缺池、串池和错误的成长占位符',()=>{
  const valid=structuredClone(envSample);
  const first=valid.pools.Jungle[0];
  assert.equal(mechanicText(valid,first,value(valid,first,7,120)),'3 秒内伤害提高 12%。');
  assert.match(environmentSection(valid),/命中 &#124; 暴击 \| 3 秒内伤害提高 \*\*10%\*\*/);
  const extra={...first,id:'extra',name:'新增候选',enabled:false};
  valid.pools.Jungle.push(extra);
  valid.pools.Sky.slice(1).forEach(e=>e.enabled=false);
  assert.equal(problem(valid,true),'');
  assert.doesNotMatch(environmentSection(valid),/新增候选/);
  extra.enabled=true;
  assert.match(problem(valid,true),/丛林池.*最多启用 6 条/);
  for (const mutate of [
    p=>delete p.Jungle, p=>p.Prismatic=[],
    p=>p.Sky[0].id=p.Jungle[0].id, p=>p.Sky[0].name=p.Ocean[0].name, p=>p.Sky[0].id='one',
    p=>p.Sky[0].trigger.when='', p=>p.Sky[0].trigger.description='无数值',
    p=>p.Sky[0].trigger.description='{值} 和 {值}', p=>p.Sky[0].trigger={kind:'always'},
  ]) {
    const environments=structuredClone(envSample);
    mutate(environments.pools);
    assert.ok(projectProblem({data:sample,environments}));
  }
});

test('小数等级、上下限、整数及小数取整、逐层只取整一次',()=>{
  const [a,b]=sample.effects;
  assert.deepEqual([0,1,7,8.5,17,17.5,27,40].map(l=>strength(sample,l)),[40,40,100,115,200,202.5,250,250]);
  assert.equal(range(sample,a,7),'4～6%');
  assert.equal(range(sample,b,17),'10～14');
  assert.equal(value(sample,a,12,110),8.3);
  assert.equal(value(sample,b,2,100,1),1);
  assert.deepEqual([1,2,3].map(i=>value(sample,b,8.5,100,i)),[2,5,7]);
  assert.equal(value(sample,{...b,base:5},2,100),3);
});

test('环境牌直接治疗只乘品质，同池独立伤害仍按共鸣成长',()=>{
  const data=structuredClone(envSample);
  data.stats.heal={label:'生命恢复量',unit:'points'};
  data.stats.strike={label:'追加伤害',unit:'points'};
  const [heal,strike]=data.pools.Ocean;
  Object.assign(heal,{stat:'heal',base:15,trigger:{kind:'mechanic',when:'武器攻击造成伤害时',description:'各恢复 {值} 点生命。'}});
  Object.assign(strike,{stat:'strike',base:15});
  assert.equal(problem(data,true),'');
  for (const level of [1,7,17,27]) {
    assert.deepEqual([80,100,120].map(q=>value(data,heal,level,q)),[12,15,18]);
    assert.equal(mechanicText(data,heal,value(data,heal,level,100)),'各恢复 15 点生命。');
  }
  assert.deepEqual([1,7,17].map(l=>value(data,strike,l,100)),[6,15,30]);
  assert.match(environmentSection(data),/直接治疗量[^。，]*不乘共鸣/);
});

test('临时召唤数量的基础加成只随品质改变，不能套用召唤伤害曲线',()=>{
  const data=structuredClone(envSample);
  data.stats.broodBonus={label:'临时召唤数量基础加成',unit:'percent'};
  const effect=data.pools.Jungle[0];
  Object.assign(effect,{stat:'broodBonus',base:20,trigger:{kind:'mechanic',when:'召唤时',description:'数量提高 {值}。'}});
  assert.equal(problem(data,true),'');
  for (const level of [1,7,17,27]) {
    assert.deepEqual([80,100,120].map(q=>value(data,effect,level,q)),[16,20,24]);
    assert.equal(mechanicText(data,effect,value(data,effect,level,100)),'数量提高 20%。');
  }
  assert.match(environmentSection(data),/临时召唤数量加成[^。，]*不乘共鸣/);
});

test('黑日与裁决之矛允许各职业触发，裁决之矛转为低血处决',()=>{
  const {environments:data}=readProject();
  const beam=data.prismatic.find(e=>e.id==='blackSun');
  assert.equal(beam.stat,'strike');
  assert.equal(condition(beam),'你的武器攻击命中时');
  const text=mechanicText(data,beam,value(data,beam,7,100));
  assert.match(text,/折光棱镜.*雪崩.*额外.*2 点.*12 点.*30 点魔法伤害/);
  assert.doesNotMatch(text,/最高|持续伤害|魔法攻击/);
  const spear=data.pools.Hallow.find(e=>e.id==='judgmentSpear');
  assert.equal(spear.stat,'damage');
  assert.match(condition(spear),/低生命/);
  assert.match(mechanicText(data,spear,value(data,spear,7,100)),/Boss.*25%.*12%.*处决秒杀/);
});

test('抄本和焚魂契约只按品质提高收益，代价固定，射线每段直伤按共鸣成长',()=>{
  const data=structuredClone(envSample);
  data.stats.afflictionSpeed={label:'异常结算速度加成',unit:'percent'};
  data.stats.strike={label:'追加伤害',unit:'points'};
  const [book,contract]=data.pools.Dungeon;
  Object.assign(book,{stat:'crit',base:10,trigger:{kind:'mechanic',when:'诅咒：生命上限降低 10%',description:'持续伤害基础暴击率为 {值}%。'}});
  Object.assign(contract,{stat:'afflictionSpeed',base:35,trigger:{kind:'mechanic',when:'诅咒',description:'受到的治疗量降低 40%，结算速度提高 {值}。'}});
  const beam={id:'beam',name:'光束',stat:'strike',base:30,enabled:false,trigger:{kind:'mechanic',when:'充满 12 点',description:'每 0.25 秒造成 {值} 点伤害。'}};
  data.prismatic=[beam];
  assert.equal(problem(data,true),'');
  for (const level of [1,7,17,27]) {
    assert.equal(range(data,book,level),'7～13');
    assert.deepEqual([80,100,120].map(q=>value(data,contract,level,q)),[28,35,42]);
    assert.equal(mechanicText(data,contract,value(data,contract,level,120)),'受到的治疗量降低 40%，结算速度提高 42%。');
    assert.equal(condition(book),'诅咒：生命上限降低 10%');
    assert.equal(mechanicText(data,book,value(data,book,level,80)),'持续伤害基础暴击率为 8%。');
  }
  assert.deepEqual([1,7,17].map(l=>value(data,beam,l,100)),[12,30,60]);
  assert.equal(mechanicText(data,beam,value(data,beam,7,120)),'每 0.25 秒造成 36 点伤害。');
  assert.match(environmentSection(data),/异常结算速度加成[^。，]*暴击率加成[^。，]*不乘共鸣/);
});

test('复合和距离增伤、额外跳伤比例只看品质，独立远程攻击按单发成长',()=>{
  const data=structuredClone(envSample);
  const examples=[
    ['hybridDamage',8,'常驻','近战伤害和持续伤害各提高 {值}。',[6.4,8,9.6]],
    ['distanceDamage',10,'与敌人相距不超过 500 码时','直接伤害提高 {值}。',[8,10,12]],
    ['distanceDamage',10,'与敌人相距至少 800 码时','直接伤害提高 {值}。',[8,10,12]],
    ['dotPulseRatio',100,'命中 500 码内的敌人时，每 4 秒最多一次','额外造成单次伤害的 {值}。',[80,100,120]],
  ];
  const pool=data.pools.Sky;
  for (const [i,[stat,base,when,description]] of examples.entries()) {
    data.stats[stat]={label:stat,unit:'percent'};
    Object.assign(pool[i],{stat,base,trigger:{kind:'mechanic',when,description}});
  }
  data.stats.strike={label:'追加伤害',unit:'points'};
  const pulse=pool[4];
  Object.assign(pulse,{stat:'strike',base:32,trigger:{kind:'mechanic',when:'远程命中时',description:'射下 6 道脉冲激光，每道造成 {值} 点远程伤害。'}});
  assert.equal(problem(data,true),'');
  const section=environmentSection(data);
  assert.match(section,/复合增伤、距离增伤、额外结算的单跳比例[^。，]*不乘共鸣/);
  for (const [i,[,base,when,description,expected]] of examples.entries()) {
    for (const level of [1,7,12.5,17,27]) {
      assert.deepEqual([80,100,120].map(q=>value(data,pool[i],level,q)),expected);
      assert.equal(mechanicText(data,pool[i],value(data,pool[i],level,100)),description.replace('{值}',`${base}%`));
    }
    assert.ok(section.includes(when+' | '+description.replace('{值}',`**${base}%**`)));
  }
  assert.deepEqual([1,7,17].map(l=>value(data,pulse,l,100)),[13,32,64]);
  assert.equal(mechanicText(data,pulse,value(data,pulse,17,100)),'射下 6 道脉冲激光，每道造成 64 点远程伤害。');
});

test('烙印取直伤比例，熔甲按每点防御换近战增伤；独立火伤和光矛才乘共鸣',()=>{
  const data=structuredClone(envSample);
  const entries=[
    ['brandRatio',10,'percent',[8,10,12]],
    ['meleePerDefense',1,'percent',[0.8,1,1.2]],
    ['dot',8,'rate',[6.4,8,9.6]],
    ['strike',60,'points',[48,60,72]],
  ];
  for (const [index,[stat,base,unit,values]] of entries.entries()) {
    data.stats[stat]={label:stat,unit};
    const effect=Object.assign(data.pools.Underworld[index],{stat,base});
    for (const level of [1,7,17]) {
      const multiplier=unit==='percent' ? 1 : strength(data,level)/100;
      assert.deepEqual([80,100,120].map(q=>value(data,effect,level,q)),values.map(v=>Number((v*multiplier).toFixed(unit==='points'?0:1))));
    }
  }
  assert.equal(problem(data,true),'');
  assert.match(environmentSection(data),/烙印每秒伤害占比、每点防御换取的近战增伤[^。，]*不乘共鸣/);
});

test('铭牌的固定仆从栏单独校验并同步到图鉴',()=>{
  const env=structuredClone(envSample);
  const e=env.pools.Jungle[0];
  for (const n of [-1,1.5,null,'2']) {
    e.minionSlots=n;
    assert.match(problem(env,true),/仆从栏/);
  }
  for (const n of [0,2,3]) {
    e.minionSlots=n;
    assert.equal(problem(env,true),'');
    const card=wikiCatalog(sample,env).cards.find(c=>c.id===e.id);
    assert.equal(card.passive,n?'仆从栏上限提高 '+n+'。':undefined);
  }
});

test('棱彩与十个环境分开保存，共用成长与 ID 校验，不允许加入试抽',()=>{
  const environments=structuredClone(envSample);
  const entry={...environments.pools.Dungeon[0],id:'king',name:'棱彩样本',enabled:false};
  environments.prismatic=[entry];
  assert.equal(projectProblem({data:sample,environments}),'');
  assert.deepEqual(JSON.parse(serialize(environments)),environments);
  assert.equal(environmentSection(environments),environmentSection(envSample));
  for (const patch of [{enabled:true},{id:'one'},{id:'testDungeon0'},{name:'地牢效果0'},{trigger:{kind:'always'}}]) {
    const invalid=structuredClone(environments);
    Object.assign(invalid.prismatic[0],patch);
    assert.match(projectProblem({data:sample,environments:invalid}),/棱彩/);
  }
  assert.ok(problem({...environments,prismatic:null},true));
});

test('蓄势试算按出手间隔与品质取值，满蓄上限不随共鸣变化',()=>{
  const draft=structuredClone(sample);
  const attack={id:'shot',name:'齐射',stat:'damage',base:30,enabled:true,trigger:{kind:'chargedAttack',seconds:3}};
  draft.effects.push(attack);
  assert.equal(problem(draft),'');
  assert.match(condition(attack),/3 秒.*出手.*所有弹幕.*范围伤害/);
  assert.ok(section(draft).includes(condition(attack)));
  assert.deepEqual([1,7,12,27].map(l=>range(draft,attack,l)),Array(4).fill('24～36%'));
  const bonus=s=>chargedAttackBonus(draft,attack,100,s);
  assert.deepEqual([0,0.1,0.5,0.8,1,2,3,8].map(bonus),[0,1,5,8,10,20,30,30]);
  assert.equal(chargedAttackBonus(draft,attack,120,1),12);
  // 30.09 的一半为 15.045，不能先把满蓄值取整到 30.1 再折半。
  assert.equal(chargedAttackBonus(draft,{...attack,base:30.09},100,1.5),15);
  attack.trigger.seconds=2.5;
  assert.equal(bonus(1),12);
  assert.match(section(draft),/2\.5 秒/);
  attack.trigger.seconds=0;
  assert.match(problem(draft),/时间/);
});

test('非法定义会拒绝保存，允许按已有模板组合和自定义条件',()=>{
  for (const mutate of [
    d=>d.effects[1].id='one', d=>d.effects[1].name='常驻', d=>d.effects[1].trigger.stacks=0,
    d=>d.effects[0].base=-1, d=>d.effects[0].stat='missing', d=>d.effects[0].trigger.seconds=5,
    d=>d.effects[1].trigger.kind='unknown', d=>d.effects.forEach(e=>e.enabled=false),
    d=>d.growth[1].level=1, d=>d.growth[1].percent=300, d=>d.quality.min=121,
  ]) {
    const draft=structuredClone(sample);
    mutate(draft);
    assert.ok(problem(draft));
  }
  const draft=structuredClone(sample);
  draft.effects[1].trigger={kind:'custom',description:'测试 | <条件> & 其他'};
  assert.equal(problem(draft),'');
  assert.match(section(draft),/测试 &#124; &lt;条件&gt; &amp; 其他/);
});

function testProject() {
  const out=join(root,'.vissandbox/rune-plaque-balance');
  mkdirSync(out,{recursive:true});
  const dir=mkdtempSync(join(out,'test-'));
  mkdirSync(join(dir,'Tools/RunePlaqueBalance'),{recursive:true});
  mkdirSync(join(dir,'Tools/RunePlaquePixel'));
  mkdirSync(join(dir,'Tools/RunePlaqueWiki'));
  const plan=join(dir,'肉鸽系统策划案.md');
  writeFileSync(join(dir,'Tools/RunePlaqueBalance/formless.json'),serialize(sample));
  writeFileSync(join(dir,'Tools/RunePlaqueBalance/environments.json'),serialize(envSample));
  writeFileSync(plan,'标题\r\n<!-- environments:start -->\r\n<!-- environments:end -->\r\n两池之间\r\n<!-- formless:start -->\r\n<!-- formless:end -->\r\n保留段落');
  writeChanges(changes(readProject(dir)));
  return {dir, plan};
}

test('常驻编辑器按新规则读取空池、添加首条、停用最后一条并同步试抽',async t=>{
  const {dir}=testProject();
  const tools=join(dir,'Tools/RunePlaqueBalance');
  for (const name of ['server.mjs','sync.mjs'])
    copyFileSync(join(root,'Tools/RunePlaqueBalance',name),join(tools,name));
  const model=join(tools,'model.mjs');
  const source=join(root,'Tools/RunePlaqueBalance/model.mjs');
  // 先以空池不合法的旧规则启动。只在样本中换规则，端口和进程保持不变。
  copyFileSync(source,join(tools,'base-model.mjs'));
  writeFileSync(model,`
    export * from './base-model.mjs';
    import { projectProblem as validate } from './base-model.mjs';
    export function projectProblem(book) {
      const pools=Object.values(book.environments.pools);
      return validate(book) || (pools.some(pool=>!pool.some(e=>e.enabled)) ? '效果池不能为空。' : '');
    }
  `);
  const {editorServer:start}=await import(pathToFileURL(join(tools,'server.mjs')));
  const server=start(dir);
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>server.close());
  const origin='http://127.0.0.1:'+server.address().port;
  const api=origin+'/api/config';
  const put=book=>fetch(api,{method:'PUT',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify(book)});
  const previous=await (await fetch(api)).json();
  previous.environments.pools.Ocean.forEach(e=>e.enabled=false);
  assert.equal((await put(previous)).status,422);

  copyFileSync(source,model);
  const next=structuredClone(previous.environments);
  next.pools.Hallow=[];
  writeFileSync(join(tools,'environments.json'),serialize(next));
  const response=await fetch(api);
  const book=await response.json();
  assert.equal(response.status,200,book.error);
  assert.deepEqual(book.environments,next);
  assert.equal(book.needsSync,true);
  assert.equal((await put(previous)).status,409);
  book.environments.pools.Hallow.push(envSample.pools.Hallow[0]);
  const saved=await put(book);
  assert.equal(saved.status,200);
  const state=await saved.json();
  assert.equal(state.needsSync,false);
  assert.deepEqual(readProject(dir).environments,book.environments);
  assert.match(readProject(dir).envSnapshot,/神圣效果0/);
  state.environments.pools.Hallow[0].enabled=false;
  assert.equal((await put(state)).status,200);
  const final=readProject(dir);
  assert.match(final.document,/神圣（暂无候选）/);
  assert.doesNotMatch(final.envSnapshot,/神圣效果0|海洋效果/);
  assert.match(readFileSync(final.catalog,'utf8'),/神圣效果0/);
  assert.deepEqual(changes(final),[]);

  // 只修改同步模板也要生效，不能依赖下一次改动校验规则。
  const sync=join(tools,'sync.mjs');
  const template=readFileSync(sync,'utf8');
  writeFileSync(sync,template.replaceAll('暂无候选','等待新效果'));
  const refreshed=await (await fetch(api)).json();
  assert.equal(refreshed.needsSync,true);
  assert.equal((await put(refreshed)).status,200);
  assert.match(readProject(dir).document,/神圣（等待新效果）/);
});

test('编辑器保存、停用、修订冲突与非生成段保护',async t=>{
  const {dir,plan}=testProject();
  const server=editorServer(dir);
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>server.close());
  const origin=`http://127.0.0.1:${server.address().port}`;
  const api=origin+'/api/config';
  const {data,environments,revision}=await (await fetch(api)).json();
  const put=(data,revision,env=environments)=>fetch(api,{method:'PUT',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify({data,environments:env,revision})});
  assert.equal((await put({...data,effects:[]},revision)).status,422);
  assert.equal((await put({...data,effects:[data.effects[0]]},revision)).status,422);
  const swapped=structuredClone(environments);
  [swapped.pools.Ocean,swapped.pools.Sky]=[swapped.pools.Sky,swapped.pools.Ocean];
  assert.equal((await put(data,revision,swapped)).status,422);
  environments.pools.Jungle.push({...environments.pools.Jungle[0],id:'extra',name:'新增候选'});
  assert.equal((await put(data,revision)).status,422);
  assert.equal(readProject(dir).revision,revision);
  environments.pools.Jungle[0].enabled=false;
  environments.pools.Ocean[0].enabled=false;
  const before=readProject(dir);
  const envResponse=await put(data,revision);
  assert.equal(envResponse.status,200);
  const updated=readProject(dir);
  assert.deepEqual(updated.environments,environments);
  assert.equal(updated.snapshot,before.snapshot);
  assert.match(updated.envSnapshot,/新增候选/);
  assert.doesNotMatch(updated.envSnapshot,/丛林效果0|海洋效果0/);
  assert.match(updated.document,/海洋（5 选 1）/);
  assert.match(updated.document,/丛林（6 选 1）/);
  assert.match(updated.document,/两池之间/);
  assert.equal((await put(data,revision)).status,409);
  writeFileSync(plan,readFileSync(plan,'utf8').replace('保留段落','用户改写的段落'));
  data.effects[1].enabled=false;
  data.effects.push({...data.effects[0],id:'newEffect',name:'新效果',trigger:{kind:'kill',seconds:2.5}});
  const response=await put(data,updated.revision);
  assert.equal(response.status,200);
  assert.equal((await response.json()).needsSync,false);
  const saved=readProject(dir);
  assert.deepEqual(saved.data,data);
  assert.equal(saved.envSnapshot,updated.envSnapshot);
  assert.ok(saved.document.endsWith('用户改写的段落'));
  assert.ok(!saved.document.replaceAll('\r\n','').includes('\n'));
  assert.match(saved.document,/每条概率为 1\/2/);
  assert.match(saved.document,/击杀敌人后的 2.5 秒内/);
  assert.match(saved.snapshot,/新效果/);
  assert.doesNotMatch(saved.snapshot,/连击/);
  assert.equal((await put(sample,revision)).status,409);
  assert.equal(readProject(dir).revision,saved.revision);
  writeFileSync(plan,saved.document.replace('<!-- environments:end -->',''));
  assert.throws(()=>readProject(dir),/environments/);
  writeFileSync(plan,'无标记');
  assert.throws(()=>readProject(dir),/标记/);
});

test('旧配置可单独录入和修改棱彩，不改变试抽，保存时不得丢失或移入环境池',async t=>{
  const {dir}=testProject();
  const server=editorServer(dir);
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>server.close());
  const origin='http://127.0.0.1:'+server.address().port;
  const api=origin+'/api/config';
  const put=book=>fetch(api,{method:'PUT',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify(book)});
  const before=readProject(dir);
  const draft=await (await fetch(api)).json();
  const entry={...draft.environments.pools.Jungle[0],id:'king',name:'棱彩样本',minionSlots:2,enabled:false};
  draft.environments.prismatic=[entry];
  const response=await put(draft);
  assert.equal(response.status,200);
  const saved=await response.json();
  assert.deepEqual(saved.environments.prismatic,[entry]);
  assert.notEqual(saved.revision,draft.revision);
  assert.equal((await put(draft)).status,409);
  saved.environments.prismatic[0].base=180;
  saved.environments.prismatic[0].minionSlots=3;
  const revised=await (await put(saved)).json();
  const after=readProject(dir);
  assert.equal(after.environments.prismatic[0].base,180);
  assert.equal(after.environments.prismatic[0].minionSlots,3);
  assert.match(readFileSync(after.catalog,'utf8'),/仆从栏上限提高 3。/);
  assert.equal(after.envSnapshot,before.envSnapshot);
  assert.match(readFileSync(after.catalog,'utf8'),/棱彩样本/);
  assert.equal(after.document,before.document);
  delete revised.environments.prismatic;
  assert.equal((await put(revised)).status,422);
  revised.environments.pools.Dungeon.push(entry);
  assert.equal((await put(revised)).status,422);
  assert.equal(readProject(dir).revision,after.revision);
});
