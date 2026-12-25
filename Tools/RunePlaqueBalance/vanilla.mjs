import {meta,samples} from './vanillaData.mjs';

// 与 VanillaCombat/Program.cs.txt 同一套护甲、工作站、七险恶和武器词缀。
export const weapons={
  melee:{star:'狂星之怒',cat:'彩虹猫之刃'},
  ranged:{sdmg:'太空海豚机枪＋叶绿弹',crystal:'太空海豚机枪＋水晶子弹'},
  magic:{prism:'最终棱镜',lunar:'月耀'},
  summon:{blade:'泰拉棱镜＋万花筒',dragon:'星尘龙＋万花筒',fire:'星尘龙＋鞭炮'},
};
export const scenes={still:'静止 · 220 像素',fast:'高速折返 · 横距 220',near:'静止 · 120 像素',far:'静止 · 850 像素'};
export function scenesFor(job) {
  return Object.fromEntries(Object.entries(scenes).filter(([id])=>id==='still'||id==='fast'||
    (id==='near'&&job==='melee')||(id==='far'&&job==='ranged')));
}
const armor={
  melee:{classBonus:29,crit:26,speed:15,armor:78},ranged:{classBonus:36,crit:27,speed:0,armor:62},
  magic:{classBonus:31,crit:18,speed:0,armor:46},summon:{classBonus:66,crit:0,speed:0,armor:38},
};
const sharedDamage=28;
const hitsOf=row=>Object.entries(row.parts).reduce((n,[id,[,hits]])=>id==='guardian'?n:n+hits,0);
const capped=x=>Math.min(1,Math.max(0,x));
export function moonProfile(job,key=Object.keys(weapons[job])[0],scene='still') {
  if (!weapons[job][key] || !scenesFor(job)[scene]) throw new Error('没有对应的原版战斗样本 '+job+'/'+key+'/'+scene);
  const ref=samples[key+'/'+scene+'/6'];
  const pet=job==='summon';
  return {...armor[job],key,scene,weapon:100,generic:sharedDamage,genericCrit:0,defense:meta.defense,seconds:meta.seconds,
    baseCrit:4,weaponCrit:pet?0:samples[key+'/'+scene+'/s1'].crit-armor[job].crit-4,
    speedUse:job==='melee'||pet?100:0,minions:pet?8:1,whipCrit:10*ref.tag,
    manaSickness:ref.loss*100,drain:ref.drain,hits:hitsOf(ref),shots:ref.shots,
    distance:scene==='far'?850:scene==='near'?120:220,travel:scene==='fast'?75:0};
}

// 用同一组离线扣血记录做两侧的起点。先还原参考状态下的每次命中，再只应用属性差。
// 五格、六格各有独立样本。未带输出饰品的对照用于检查外推误差和近战攻速变化。
export function combatProfile(p,gear) {
  const {job,key,scene}=p;
  if (!weapons[job][key] || !scenesFor(job)[scene]) throw new Error('无效的武器或轨迹 '+key+'/'+scene);
  const path=key+'/'+scene+'/';
  const budget=p.budget===5?5:6, ref=samples[path+budget], full=samples[path+6];
  const base=armor[job], pet=job==='summon', melee=job==='melee';
  const commonMult=1+(sharedDamage+base.classBonus)/100;
  const referenceMult=(commonMult+(gear.all+gear[job])/100)*(1-ref.loss);
  const referenceSpeed=1+(base.speed+gear.speed)/100;
  const referenceDefense=(meta.defense-(melee?12:0))/2;
  const referenceCrit=pet?ref.tag*.1:ref.crit/100;
  const frequency=p.hits/hitsOf(full);
  const sameWindow=p.seconds===meta.seconds && Math.abs(frequency-1)<1e-8;
  const flat=pet?20*ref.tag:0;
  const unarmed=melee?samples[path+'s1']:null;
  function calculate({slots,mult,defense,critChance,speed,reserve}) {
    const scale=mult*p.weapon/100;
    const parts={};
    let hits=0, critical=0, original=0, critBase=0;
    function part(id,row,damageScale,rate,chance,refCrit,tag=0) {
      if (!row.parts[id]) return;
      const [dps,n]=row.parts[id];
      const raw=dps/n/(1+refCrit)+referenceDefense-tag;
      const perHit=Math.max(1,raw*damageScale+tag-defense);
      const count=n*rate*frequency;
      parts[id]=perHit*count*(1+chance);
      original+=parts[id];
      // 星尘守卫来自护甲，不算武器攻击。鞭击本身不获得仆从暴击。
      if (id!=='guardian') {
        hits+=count;
        critical+=count*chance;
        critBase+=perHit*count*chance;
      }
    }
    if (pet) {
      const sampled=Math.min(15,Math.max(8,slots));
      const row=sampled===ref.slots?ref:samples[path+'s'+sampled];
      const blade=key==='blade';
      const dragonFactor=n=>1+.23*Math.min(50,2*n+1);
      const size=blade?1:dragonFactor(slots)/dragonFactor(sampled);
      const sourceMult=sampled===ref.slots?referenceMult:commonMult;
      part('minion',row,scale/sourceMult*size,blade?slots/sampled:1,critChance,row.tag*.1,20*row.tag);
      part('guardian',ref,scale/referenceMult,1,critChance,referenceCrit,flat);
      part('whip',ref,scale/referenceMult,speed,0,0);
    } else {
      // 战士卸下手套会同时改变挥速、弹道和免疫重叠，按两次实测间的相对出手速度插值。
      const attackScale=melee?speed/referenceSpeed:1;
      const between=melee?capped((speed-1-base.speed/100)/(gear.speed/100)):1;
      for (const id of ['swing','projectile']) {
        let rate=attackScale;
        if (melee && ref.parts[id] && unarmed.parts[id]) {
          const ratio=unarmed.parts[id][1]/ref.parts[id][1];
          rate=(ratio+(1-ratio)*between)*speed/Math.min(referenceSpeed,Math.max(1+base.speed/100,speed));
        }
        part(id,ref,scale/referenceMult*(1+reserve),rate,critChance,referenceCrit);
      }
    }
    return {original,hits,critical,critBase,parts,perHit:(original-(parts.guardian??0)-critBase)/hits};
  }
  function pursuit() {
    if (!sameWindow || job!=='ranged') return null;
    const [tide,,scatter,patrol]=ref.procs;
    return {tideTorpedo:tide*.9,starRain:ref.pulses*p.pulses/6,goldenScatter:scatter*p.pellets,starPatrol:patrol*2};
  }
  return {calculate,ref,referenceSpeed,pursuit:pursuit(),flat};
}
