import { damageStats, isFixedMechanic, mechanicGroups, mechanicNames, manaSwarm, strength, conditionalFloor } from './model.mjs';

// 下标是 KL 数组下标，不是共鸣等级。前两个节点还没有基质。
export const stages = ['初始','首领前','史莱姆王','克苏鲁之眼','世界吞噬者 / 克苏鲁之脑','蜂王','骷髅王','独眼巨鹿','血肉墙','史莱姆皇后','双子魔眼','毁灭者','机械骷髅王','世纪之花','石巨人','猪龙鱼公爵','光之女皇','四柱','月亮领主'];
const wallOfFleshStage=8; // 试算节点表示击败该 Boss 后，血肉墙节点起进入困难模式。
export const jobs = {melee:'战士', ranged:'射手', magic:'法师', summon:'召唤师'};
const profiles={
  melee:[29,26,15,1,8,3,0,78],ranged:[36,27,0,1,12,12,0,62],
  magic:[26,16,0,1,6,6,60,46],summon:[66,0,0,8,12,1,0,38],
};
export function moonProfile(job,nodes) {
  const [classBonus,crit,speed,minions,hits,shots,drain,armor]=profiles[job];
  // 泰拉棱镜按每剑约 39.5 帧一次计，整组基础输出不再直接套 3500。
  const frequency=job==='summon'?Number((minions*60/39.5).toFixed(2)):hits;
  const weapon=job==='summon'?Number((106*frequency/nodes[18]*100).toFixed(2)):100;
  return {classBonus,crit,speed,minions,hits:frequency,shots,drain,armor,weapon,weaponCrit:job==='summon'?0:4,speedUse:job==='melee'?100:0};
}
export const equipment = {
  warrior:['战士徽章',{melee:15}], ranger:['射手徽章',{ranged:15}],
  sorcerer:['巫师徽章',{magic:15}], celestial:['天界徽章',{magic:15}],
  summoner:['召唤师徽章',{summon:15}], beetle:['大力士甲虫',{summon:15}],
  scroll:['死灵卷轴',{summon:10,slots:1}], papyrus:['甲虫莎草纸',{summon:15,slots:1}],
  pygmy:['矮人项链',{slots:1}], necro:['复仇者徽章',{all:12}],
  destroyer:['毁灭者徽章',{all:10,crit:8}], golem:['石巨人之眼',{crit:10}],
  sniper:['狙击镜',{ranged:10,scope:10}], recon:['侦察镜',{ranged:10,scope:10}],
  glove:['机械手套',{melee:12,speed:12}], fire:['烈火手套',{melee:12,speed:12}],
  shell:['天界壳（日间）',{all:10,crit:2,speed:10}], tooth:['鲨牙项链',{pierce:5}],
  feral:['猛爪手套',{speed:12}],
};
export const sets = {
  melee:['fire','glove','shell','destroyer','warrior','necro'],
  ranged:['recon','sniper','destroyer','ranger','necro','shell'],
  magic:['destroyer','sorcerer','celestial','golem','necro','shell'],
  summon:['papyrus','scroll','pygmy','beetle','summoner','necro'],
};
export const builds = {
  '无相强化':['power','precision','focus','reserve','valor'],
  '恒星':['fixedStar','reserve','focus','valor','momentum'],
  '异常吞噬':['frostbite','barbedBriars','hungryFlame','manyAfflictions','moltenCore'],
  '黑日':['frostbite','barbedBriars','hungryFlame','blackSun','moltenCore'],
  '暴击':['precision','focus','divineSword','windScour','glazedFlame'],
  '远程追击':['tideTorpedo','starRain','windScour','eagleEye','recon'],
  '巡星夹击':['starPatrol','tideTorpedo','starRain','windScour','eagleEye'],
  '碎金近袭':['starPatrol','goldenScatter','tideTorpedo','closeQuarters','windScour'],
  '近战显化':['smeltArmor','nightsEdge','fleshHeart','windScour','bloodEdge'],
  '魔法转化':['forbiddenPages','embers','forbiddenGrimoire','windScour','focus'],
  '虫群':['manaSwarm','beehive','wildInstinct','forbiddenPages','sharkAmbush'],
  '孤王':['manaSwarm','beehive','wildInstinct','loneKing','forbiddenPages'],
  '养蜂':['honeyBrew','beehive','returningTide','wildInstinct','sharkAmbush'],
};
const independent = new Set(`manaSwarm hungryFlame barbedBriars prismaticLens glazedFlame judgmentSpear fleshHeart honeyBrew iceTrail frostbite avalanche stormEye moltenCore sharkAmbush tideTorpedo nightsEdge returningGeese starRain goldenScatter starPatrol loneKing blackSun`.split(' '));
const utility = new Set('toughness vitality agility regeneration reflex adversity recovery bloodChalice longTide returningTide tailwind twinStars'.split(' '));
const supported = new Set([...independent,...utility,...`power precision insight momentum focus reserve valor manyAfflictions parasitism divineSword boilingBlood boneCrown bloodEdge beehive wildInstinct springAwakening poisonwood bitterCold frostErosion windScour closeQuarters embers soulburnPact searingBrand smeltArmor sirenSong forbiddenPages forbiddenGrimoire eagleEye fixedStar`.split(' ')]);
export function catalog({data,environments}) {
  const cards = new Map();
  const groups = {Formless:data.effects,...mechanicGroups(environments)};
  for (const [pool,items] of Object.entries(groups)) for (const e of items) {
    const group = pool==='Formless'?'无相':mechanicNames[pool];
    cards.set(e.id,{...e,pool,group,utility:utility.has(e.id),supported:supported.has(e.id)});
  }
  return {cards,environments,data};
}

// 等间隔命中，同一波目标各自判暴击，但共用一次生成机会。冷却结束的那一波可以触发。
export function prismaticLensRate(waves,critChance,targets=1) {
  if (waves<=0) return 0;
  const chance=1-(1-critChance)**targets;
  const skipped=Math.ceil(waves*.25)-1;
  // 每次触发后跳过冷却中的波次，再平均等待 1/chance 波。主试算只看单体。
  return waves*chance/(1+skipped*chance);
}

// 一次远程武器伤害只检查各牌自己的冷却。六枚兵装共享光弹额度；夹击按轮响应，不按弹数响应。
const pursuitWeapons = {
  tideTorpedo: {cooldown:2.5, count:1},
  starRain: {cooldown:3, count:6, interval:.12},
  goldenScatter: {cooldown:1.25, count:7},
  starPatrol: {cooldown:.2, count:2, supportWings:2, supportScale:.5},
};

// 首击在 0 秒，后续有效命中等间隔。冷却到点须再命中；战斗结束时未射出的脉冲不算伤害。
export function pursuitRates(hits,seconds,{pulses,pellets}) {
  const result={};
  for (const [id,{cooldown,count,interval=0}] of Object.entries(pursuitWeapons)) {
    if (hits===0) {result[id]=0; continue;}
    const period=Math.max(1,Math.ceil(cooldown*hits-1e-9))/hits;
    const accuracy=id==='tideTorpedo' ? .9 : id==='starRain' ? pulses/count : id==='goldenScatter' ? pellets/count : 1;
    let shots=0;
    for (let i=0;i<count;i++) {
      shots+=Math.max(0,Math.ceil((seconds-i*interval)/period-1e-9));
    }
    result[id]=shots*accuracy/seconds;
  }
  return result;
}

// 每次改参数只编译一次，散搭与逐张卸下均复用同一组输入。KL 仅确定武器裸装参考和可选成长曲线。
export function scenario(book,nodes,p) {
  const level=p.stage-1, baseline=nodes[p.stage], active=level>0;
  const growth=p.curve==='kl'?baseline/nodes[wallOfFleshStage]:strength(book.environments,level)/100;
  const values=Object.create(null);
  for (const e of book.cards.values()) {
    const quality=isFixedMechanic(e)?1:p.quality/100;
    values[e.id]=e.base*quality*(damageStats.has(e.stat)?growth:1);
  }
  const {job,seconds}=p;
  const sum=job==='summon';
  const isItem=id=>Object.hasOwn(equipment,id);
  const cap=x=>Math.min(1,Math.max(0,x));
  const baseDps=baseline*p.weapon/100;
  function compute(ids,withBase=false) {
    const enabled=withBase && active;
    const a={melee:0,ranged:0,magic:0,summon:0,slots:0,speed:0,scope:0,crit:0,pierce:0,all:0};
    const cards=new Set();
    for (const id of ids) {
      if (!id) continue;
      if (isItem(id)) {
        for (const [key,n] of Object.entries(equipment[id][1])) a[key]+=n;
      } else if (!book.cards.get(id)?.supported) throw new Error(`没有试算公式：${id}`);
      else if (enabled) cards.add(id);
    }
    const v=id=>cards.has(id)?values[id]:0;
    const pct=id=>v(id)/100;
    // 常驻栏位独立于君王献祭、在场时间与伤害成长。同名铭牌只计一次。
    let plaqueSlots=0;
    for (const id of cards) plaqueSlots+=book.cards.get(id).minionSlots ?? 0;
    const slots=p.minions+a.slots+(enabled?p.extraSlots:0)+plaqueSlots;
    const count=[...cards].filter(id=>book.cards.get(id).pool==='Formless' && book.cards.get(id).trigger.kind!=='always').length;
    const floor=conditionalFloor(v('fixedStar'),count)/100;
    const swarm=manaSwarm(v('manaSwarm'),cards.has('manaSwarm')?p.mana:0);
    // 连续消耗均摊；单靠虫群时，每六秒一批，首批立即给层。
    let pages=0;
    if (v('forbiddenPages')) {
      for(let i=0;i<seconds;i++) pages+=Math.min(10,Math.floor(((i+.5)*p.drain+(1+Math.floor(i/6))*swarm.paid)/20));
      pages*=v('forbiddenPages')/(seconds*10);
    }
    const heal=p.heal*(v('soulburnPact') ? .6 : 1);
    const all=1+(p.generic+a.all+v('power')+v('momentum')*Math.max(floor,p.kill/100))/100;
    const direct=all+(p.distance<=500?pct('closeQuarters'):p.distance>=800?pct('eagleEye'):0);
    a[job]+=p.classBonus+(enabled?p.matrix:0);
    a.summon+=pages+v('parasitism'); a.magic+=pages+v('frostErosion');
    a.ranged+=v('poisonwood'); a.melee+=v('bloodEdge')+Math.min(p.armor/4,25)*v('smeltArmor');
    const mult=type=>direct+a[type]/100;
    const best=Math.max(...Object.keys(jobs).map(mult));
    const pierce=a.pierce+v('insight')+v('boneCrown')*cap(heal*seconds/1200);
    const defense=Math.max(0,p.defense-pierce)/2;
    const attackRate=1+(p.speed+(job==='melee'?a.speed:0)+v('boilingBlood')*cap((100-p.life)/50))/100*p.speedUse/100;
    const focus=book.cards.get('focus')?.trigger;
    const stacks=focus?.stacks??1;
    const focusRatio=p.hits*attackRate*(focus?.seconds??2)<1?0:cap(1-(stacks+1)/(2*seconds*p.hits*attackRate));
    const genericCrit=(a.crit+v('precision')+v('focus')*Math.max(floor,focusRatio)+v('sirenSong')*cap(heal/10))/100;
    const bonusCrit=(p.crit+(job==='ranged'?a.scope:0))/100+genericCrit;
    const petCrit=v('wildInstinct')?cap(pct('wildInstinct')+genericCrit):0;
    const crit=sum?petCrit:bonusCrit+p.weaponCrit/100+pct('bitterCold')*p.slow/100;
    const critChance=cap(crit);
    const valorCoverage=1-(1-critChance)**(p.hits*attackRate*(book.cards.get('valor')?.trigger.seconds??3));
    const rate=sum?slots/p.minions:attackRate+pct('valor')*Math.max(floor,valorCoverage)*p.speedUse/100;
    const hits=p.hits*rate, critical=hits*critChance;
    const reserve=sum?0:pct('reserve')*Math.max(floor,cap(1/(p.shots*rate*(book.cards.get('reserve')?.trigger.seconds??3))));
    // 裸装 B 为整组普通攻击，不是每段攻击或每只仆从。阶段默认不二次扣防。
    const perHit=Math.max(1,baseDps/p.hits*mult(job)*(1+reserve)-defense);
    const original=perHit*hits*(1+critChance);
    const directDps=original*(1-pct('embers'))+perHit*critical*crit*pct('divineSword')/2;
    let extra=0,extraHits=0;
    function hit(id,frequency,scale,bonus=1) {
      if (!v(id) || frequency<=0) return;
      extra+=Math.max(1,v(id)*scale-defense)*frequency*bonus;
      extraHits+=frequency;
    }
    const pace=1+pct('soulburnPact');
    const dots=['frostbite','barbedBriars','hungryFlame','embers','searingBrand','glazedFlame']
      .filter(id=>v(id) && (id!=='glazedFlame'||critical>0));
    const bites=v('hungryFlame')?Math.min(3,dots.length-1+Number(!!v('moltenCore'))):0;
    const dotBonus=pct('manyAfflictions')*Math.min(3,dots.length)+pct('bloodEdge')+pct('frostErosion')+pct('poisonwood')+pct('parasitism');
    const dotCrit=v('forbiddenGrimoire')?1+cap(pct('forbiddenGrimoire')+bonusCrit):1;
    const tears=v('barbedBriars')?p.travel/8:0;
    const ticks=(dots.length+bites)*pace+tears;
    const supply=1-Math.min(1,2/seconds);
    let flat=(v('frostbite')+v('barbedBriars')+v('hungryFlame')*(1+bites)+v('glazedFlame')*Math.min(5,4*critical/pace))*pace+tears*v('barbedBriars');
    if (p.distance<=500) flat+=pct('springAwakening')*Math.min(.25,hits)*(v('frostbite')+v('barbedBriars')+v('hungryFlame')+(critical?v('glazedFlame'):0));
    const converted=original*pct('embers')*2*supply+perHit*(1-pct('embers'))*pct('searingBrand')*(1+cap(4*critical))*cap(4*hits);
    const dot=(flat*(all+dotBonus)+converted*(1+dotBonus))*dotCrit;
    if (dots.length>=3) hit('blackSun',4*cap(ticks/6)*cap(1-12/ticks/seconds),best);
    hit('moltenCore',Math.floor(seconds*pace*(bites?2:1)/8)/seconds,mult('ranged'));
    if (job==='ranged' && (v('starPatrol') || v('tideTorpedo') || v('starRain') || v('goldenScatter'))) {
      const rates=pursuitRates(hits,seconds,p);
      hit('starPatrol',rates.starPatrol,mult(job));
      const {supportWings,supportScale}=pursuitWeapons.starPatrol;
      for (const id of ['tideTorpedo','starRain','goldenScatter']) {
        hit(id,rates[id],mult(job));
        // 两翼保留完整弹数，先缩放单发伤害再逐弹扣防，命中照常计入风蚀。
        if (v('starPatrol')) hit(id,rates[id]*supportWings,mult(job)*supportScale);
      }
    }
    if (job==='melee') hit('nightsEdge',Math.min(hits,p.slashes),mult(job));
    if (p.distance<=160) hit('fleshHeart',Math.min(.5,hits),mult('melee')*p.life/100);
    hit('avalanche',Math.floor(Math.min(4,hits)*seconds/8)/seconds,mult('magic'));
    hit('judgmentSpear',Math.min(2/3,critical*4)*.85,mult('magic'));
    if (p.distance>=160 && p.distance<=320) hit('stormEye',10*cap(hits*4),mult('magic'));
    hit('iceTrail',Math.min(p.ice,10/3,p.flight/2),mult('magic'));
    hit('prismaticLens',prismaticLensRate(hits,critChance),mult('magic'));
    // 均匀受疗，按每次攻击的首次命中放蜂。普通仆从自主攻击，不受玩家出手频率限制。
    const beeHits=sum?hits:Math.min(hits,p.shots*rate);
    const healingPerHit=beeHits>0?heal/beeHits:0;
    const healingPerBee=5, beeLimit=5;
    let storedHealing=0, nextHit=1;
    // 同批先增员、再献祭。蜂巢只接收实际放出的整只蜂，不占储备上限。
    const hive=v('beehive')?1+pct('beehive')+.05*Math.min(3,sum?slots:0):1;
    const units={manaSwarm:0,honeyBrew:0,sharkAmbush:0};
    let sacrifice=0,until=0,kingTime=0,retired=0;
    function spawn(id,amount,t) {
      units[id]+=amount*hive;
      let n=Math.floor(units[id]+1e-8); units[id]-=n;
      if (v('loneKing') && t>=until) {
        const take=Math.min(n,8-sacrifice); n-=take; sacrifice+=take;
        if (sacrifice===8) { sacrifice=0; until=t+15; kingTime+=Math.min(15,seconds-t); }
      }
      retired+=n;
      return n/seconds;
    }
    if (swarm.count || v('honeyBrew') || v('sharkAmbush')) for(let t=0;t<seconds;t++) {
      if (swarm.count && t%6===0) {
        const rounds=Math.min(p.rounds,Math.floor((seconds-t)*p.rounds/6));
        const freq=spawn('manaSwarm',swarm.count,t)*rounds;
        hit('manaSwarm',freq,mult('summon')*swarm.damage/swarm.count/v('manaSwarm'),1+petCrit);
      }
      if (v('sharkAmbush') && t%3===0) hit('sharkAmbush',spawn('sharkAmbush',1,t),mult('summon')*(p.distance<=500?1:1.6),1+petCrit);
      if (v('honeyBrew') && heal>0) {
        let released=0;
        for (;nextHit<=(t+1)*beeHits+1e-8;nextHit++) {
          storedHealing=Math.min(beeLimit*healingPerBee,storedHealing+healingPerHit);
          const bees=Math.floor(storedHealing/healingPerBee+1e-8);
          storedHealing-=bees*healingPerBee;
          released+=bees;
        }
        if (released) hit('honeyBrew',spawn('honeyBrew',released,t),mult('summon'),1+petCrit);
      }
    }
    hit('loneKing',p.king*kingTime/seconds,mult('summon'),1+petCrit);
    hit('returningGeese',(p.flight/20+retired/seconds)*p.feather/100,mult('ranged'));
    const wind=[1,2,3,4,5].reduce((total,i)=>total+cap(1-i*5/((hits+extraHits)*seconds)),0)/5;
    const amp=(1+pct('windScour')*wind)*(1+Math.max(0,pierce-p.defense)*.002*Number(!!v('boneCrown')));
    return {total:(directDps+extra+dot)*amp,weapon:directDps*amp,extra:extra*amp,dot:dot*amp,slots,plaqueSlots,hits,critChance};
  }
  return {compute,growth,baseline,active,level,hardmode:p.stage>=wallOfFleshStage};
}

export function compare(model,left,right) {
  const common=model.compute([]), vanilla=model.compute(left), trial=model.compute(right,true);
  const without=right.map((id,i)=>trial.total-model.compute(right.filter((_,j)=>i!==j),true).total);
  const solo=right.reduce((n,id)=>n+model.compute([id],true).total-model.compute([],true).total,0);
  return {common,vanilla,trial,without,ratio:trial.total/vanilla.total,interaction:trial.total-model.compute([],true).total-solo};
}

// 只约束随机取得的候选；手选配装仍可跨阶段检查同一组数值。
export function samplePool(model,book,enabledOnly) {
  return [...book.cards.values()].filter(e=>e.supported && (!enabledOnly || e.enabled) &&
    (model.hardmode ? e.pool!=='Prismatic' : e.pool==='Formless')).map(e=>e.id);
}

// 固定种子的独立手牌。保留右侧原版饰品；候选含功能牌，不含棱彩。
export function sample(model,book,right,handSize,seed,enabledOnly,runs=100) {
  const kept=right.filter(id=>Object.hasOwn(equipment,id));
  const take=right.length-kept.length;
  const pool=samplePool(model,book,enabledOnly);
  if (!take || handSize<take || handSize>pool.length) throw new Error(`候选数应为 ${take}～${pool.length}，且至少保留一个铭牌位`);
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const results=[];
  for(let i=0;i<runs;i++) {
    for(let j=0;j<handSize;j++) {
      const k=j+Math.floor(random()*(pool.length-j));
      [pool[j],pool[k]]=[pool[k],pool[j]];
    }
    let best=-Infinity, pick;
    const chosen=[...kept];
    function visit(start,remaining) {
      if (!remaining) {
        const n=model.compute(chosen,true).total;
        if (n>best) {best=n; pick=chosen.slice();}
        return;
      }
      for(let j=start;j<=handSize-remaining;j++) {
        chosen.push(pool[j]); visit(j+1,remaining-1); chosen.pop();
      }
    }
    visit(0,take); results.push({total:best,pick});
  }
  return results.sort((a,b)=>a.total-b.total);
}
