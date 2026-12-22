'use strict';

// 只维护阅读顺序、短文案与关联。牌名、完整机制、成长数值和收录范围来自编辑器。
const sections = {
  prismatic: { title: '棱彩铭牌', source: '进入困难模式后，寻找星陨留下的三道倒影，任选其一。探索时也有极小概率遇到棱彩奇遇。' },
  environment: { title: '环境铭牌', source: '在{环境}中寻找悬浮的铭牌。离开该环境后，铭牌仍然生效。' },
  ordinary: { title: '普通铭牌', source: '探索时打开天然宝箱，有机会获得无相铭牌。' },
};

const themes = {
  召唤: 'loneKing manaSwarm prismaticLens beehive honeyBrew sharkAmbush',
  强化: 'fixedStar parasitism bloodEdge poisonwood frostErosion forbiddenPages power insight momentum reserve valor boilingBlood',
  机动: 'twinStars returningGeese tailwind agility reflex',
  持续伤害: 'blackSun hungryFlame manyAfflictions barbedBriars glazedFlame frostbite springAwakening embers searingBrand',
  暴击: 'divineSword wildInstinct bitterCold sirenSong precision focus',
  追加攻击: 'judgmentSpear fleshHeart iceTrail avalanche stormEye moltenCore tideTorpedo nightsEdge starRain',
  生存: 'bloodChalice toughness vitality adversity',
  治疗: 'boneCrown longTide returningTide regeneration recovery',
  增伤: 'windScour closeQuarters eagleEye',
  诅咒: 'soulburnPact smeltArmor forbiddenGrimoire',
};
const themeOf = new Map(Object.entries(themes).flatMap(([label,ids]) => ids.split(' ').map(id=>[id,label])));

// 简短效果直接用原文。长机制的卡面优先说明如何触发、得到什么、付出什么。
const brief = {
  loneKing: '献祭 8 只新召出的临时召唤物，召来骸骨君王作战 15 秒。君王每次挥剑造成 {值} 点召唤伤害。',
  fixedStar: '每装备一种有触发条件的无相铭牌，所有这类铭牌的保底效果提高 {值}，最多 100%。即使未触发也能生效。',
  blackSun: '同一敌人受到你施加的至少 3 种持续伤害时，每次发作充能 1 点。满 12 点射出贯穿光束，每 0.25 秒造成 {值} 点伤害。',
  twinStars: '按下铭牌技能键消耗 1 颗伴星，化作星光自由飞行 {值}，免疫敌人和弹幕的伤害。每 10 秒恢复 1 颗，最多 2 颗。',
  manaSwarm: '没有噬魂虫时，武器首次命中或指挥仆从会消耗魔力孵出虫群，持续 6 秒。魔力越多，每轮伤害越高，最多造成 {值} 点召唤伤害。',
  hungryFlame: '武器命中点燃诅咒焰，持续 6 秒，每秒造成 {值} 点持续伤害。每吞噬其他减益 1 秒，额外灼烧一次。',
  manyAfflictions: '目标身上每有一种你施加的持续伤害，你对它造成的持续伤害就提高 {值}，最多计入 3 种。',
  barbedBriars: '武器命中使腐棘缠绕目标 6 秒，每秒造成 {值} 点持续伤害。目标每移动 8 格，额外撕裂一次。',
  divineSword: '武器暴击时随机追加伤害，最多为普通命中伤害 × 本次暴击率 × {值}。超过 100% 的暴击率也计入。',
  prismaticLens: '武器首次暴击召出棱镜。离它至少 12 格时再次暴击，棱镜射出贯穿虹光，造成 {值} 点召唤伤害，再移到你身边。',
  glazedFlame: '武器暴击点燃一层琉璃火，最多 5 层。每层持续 4 秒，每秒造成 {值} 点持续伤害。',
  judgmentSpear: '每 1.5 秒凝聚一柄光矛，最多 4 柄。武器暴击时光矛齐射，每柄对沿途敌人造成 {值} 点魔法伤害。',
  bloodChalice: '将献血和受伤所失生命的 {值} 存入圣杯。储血达到生命上限的 10% 后，可耗尽储血抵挡一次致命伤并恢复等量生命。冷却 90 秒。',
  fleshHeart: '武器命中 10 格内的敌人时，献出当前生命的 4% 释放冲击。满血时造成 {值} 点近战伤害，命中恢复已损失生命的 4%。冷却 2 秒。',
  boilingBlood: '每损失生命上限的 5%，攻击速度提高一层。生命降至一半时达到 10 层，共提高 {值}。',
  boneCrown: '战斗中每受到 20 点治疗，骨冠成长一层。满 30 层时提高 {值} 点护甲穿透，每溢出 1 点穿透，对目标的伤害提高 0.2%。',
  beehive: '临时召唤物的数量提高 {值}。每占用 1 个仆从栏，再提高 5 个百分点，最多计入 3 栏。',
  wildInstinct: '仆从和临时召唤物可以暴击，暴击率提高 {值} 个百分点，并享受通用暴击率加成。',
  honeyBrew: '每溢出 5 点治疗，储备 1 只蜜蜂。下次武器命中时放出全部蜜蜂，每只造成 {值} 点召唤伤害。',
  springAwakening: '武器命中 500 码内的敌人时，你施加的每种持续伤害立即额外发作一次，伤害为平时的 {值}。冷却 4 秒。',
  iceTrail: '武器首次命中获得 24 格铺冰路程。跑动或飞行时留下冰带，接触的敌人受到 {值} 点魔法伤害并短暂减速。',
  frostbite: '武器命中使敌人冻伤 6 秒，每秒造成 {值} 点持续伤害。再次命中延长 2 秒，剩余时间最多 12 秒。',
  avalanche: '武器命中积累积雪，每 0.25 秒最多 1 层。积满 8 层引发雪崩，对目标和周围的敌人造成 {值} 点冰冻伤害。',
  stormEye: '武器首次命中时，身边掀起持续 4 秒的沙尘暴。距你 10～20 格的敌人每 0.1 秒受到 {值} 点伤害。',
  windScour: '每命中同一敌人 5 次，叠加 1 层风蚀。满 5 层时目标受到的伤害提高 {值}。铭牌的额外攻击也能叠层。',
  moltenCore: '武器命中时埋入熔核，8 秒后爆炸，对目标和周围敌人造成 {值} 点伤害。饥饿之炎能让它提前引爆。',
  embers: '将武器命中伤害的 {值} 转为余火，在 3 秒内造成转化量 2 倍的持续伤害。余火可以叠加。',
  soulburnPact: '持续伤害发作和延时引爆的速度提高 {值}，持续时间相应缩短。你受到的治疗量降低 40%。',
  searingBrand: '武器造成伤害时留下烙印，持续 4 秒，每秒造成相当于此次直伤 {值} 的持续伤害。每个敌人只保留最强的烙印。',
  smeltArmor: '熔去自身 25% 的防御，最多 25 点。每熔去 1 点防御，近战伤害提高 {值}。',
  returningTide: '将武器伤害的 1% 存为潮能。消耗 30 点潮能，为你和 30 格内的友军各恢复 {值} 点生命。每 10 秒最多治疗一次。',
  sharkAmbush: '武器首次命中召来潜鲨，冷却 3 秒。敌人进入 500 码内时，潜鲨一齐扑咬，每条造成 {值} 点召唤伤害。潜游越久，伤害越高。',
  sirenSong: '每受到 10 点治疗，获得 1 秒潮歌，最多积存 10 秒。潮歌期间暴击率提高 {值} 个百分点。溢出治疗也计入。',
  tideTorpedo: '武器造成远程伤害时发射追踪鱼雷，命中后爆炸，对目标和附近敌人造成 {值} 点远程伤害。冷却 3 秒。',
  forbiddenPages: '每消耗 20 点魔力，获得 1 层禁忌知识。满 10 层时，魔法和召唤伤害各提高 {值}。连续 8 秒未消耗魔力后，每秒失去 1 层。',
  forbiddenGrimoire: '持续伤害可以暴击，基础暴击率为 {值}%，并享受你各伤害类型中最高的暴击率加成。生命上限降低 10%。',
  nightsEdge: '武器造成近战伤害时，定期对目标附近的多个敌人发动永夜斩击，每道造成 {值} 点近战伤害。',
  returningGeese: '每飞行 20 格或临时召唤物自然退场时，留下一枚风羽。相距 24 格时风羽飞回，对沿途敌人造成 {值} 点伤害。',
  starRain: '武器造成远程伤害时，在命中处射下 3 对交叉贯穿的星矢，每支造成 {值} 点远程伤害。冷却 4 秒。',
};

// 关联按能一起用的机制编排，允许从任一张牌回看同组的其他铭牌。
const pairings = [
  'loneKing manaSwarm beehive honeyBrew', 'loneKing sharkAmbush beehive',
  'fixedStar reserve focus valor', 'fixedStar momentum reflex adversity recovery',
  'blackSun frostbite barbedBriars hungryFlame', 'blackSun manyAfflictions springAwakening',
  'twinStars returningGeese iceTrail tailwind', 'iceTrail bitterCold avalanche',
  'manaSwarm forbiddenPages parasitism wildInstinct', 'returningGeese sharkAmbush',
  'hungryFlame moltenCore soulburnPact', 'manyAfflictions glazedFlame embers forbiddenGrimoire',
  'prismaticLens wildInstinct precision', 'precision divineSword focus glazedFlame',
  'judgmentSpear sirenSong valor precision', 'bloodChalice fleshHeart boilingBlood vitality',
  'fleshHeart nightsEdge smeltArmor toughness', 'boneCrown longTide sirenSong regeneration',
  'returningTide honeyBrew recovery', 'stormEye windScour avalanche',
  'closeQuarters sharkAmbush springAwakening', 'starRain tideTorpedo eagleEye poisonwood',
  'searingBrand reserve bloodEdge', 'frostErosion frostbite forbiddenPages',
  'agility tailwind returningGeese', 'insight power momentum',
].map(group=>group.split(' '));

function ordinaryText({when,trigger,stat}, value) {
  const {kind,stacks,seconds}=trigger;
  const bonus = stat.unit==='rate' ? `每秒恢复 ${value} 点生命` :
    `${stat.label}提高 ${value}${stat.unit==='chance' ? ' 个百分点' : stat.unit==='points' ? ' 点' : ''}`;
  if (kind==='always') return bonus+'。';
  if (kind==='repeatHit') return `连续命中同一目标时，每次命中后叠加 1 层。满 ${stacks} 层时，${bonus}。换目标重新叠加，${seconds} 秒未命中则清空。`;
  if (kind==='chargedAttack') return `两次出手间隔越久，下一次攻击的伤害越高。${seconds} 秒蓄满，整次攻击的伤害最多提高 ${value}。`;
  if (kind==='outOfCombat') return `连续 ${seconds} 秒未造成伤害也未受伤时，${bonus}，直至再次造成伤害或受伤。`;
  return `${when}，${bonus}。`;
}

function describe(card, levelIndex, qualityIndex, witch) {
  const value = card.values[levelIndex][qualityIndex];
  if (card.trigger) {
    const full = ordinaryText(card,value);
    return {summary:full,full};
  }
  const effect = (witch && card.witch ? card.witch : card.text).replace('{值}',value);
  const full = card.when==='常驻' ? effect : `${card.when}，${effect}`;
  const summary = brief[card.id]?.replace('{值}',value) ?? full;
  return {summary,full};
}

const entries = catalog.cards.map(card => {
  const category = card.group==='Prismatic' ? 'prismatic' : card.group==='Formless' ? 'ordinary' : 'environment';
  const region = catalog.regions[card.group];
  const subtitle = region ?? (card.trigger ? (card.trigger.kind==='always' ? '常驻' : '条件') : '棱彩');
  const theme = themeOf.get(card.id) ?? subtitle;
  return {...card, category, region, subtitle, theme};
});

// 各地形轮流展示第一张、第二张……，进入具体环境时仍按原顺序排列。
const regions = Object.keys(catalog.regions);
const byRegion = regions.map(key => entries.filter(c=>c.group===key));
const environmentOrder = Array.from({length:Math.max(...byRegion.map(row=>row.length))},
  (_,n) => byRegion.map(row=>row[n]).filter(Boolean)).flat();
const ordered = [...entries.filter(c=>c.category==='prismatic'), ...environmentOrder, ...entries.filter(c=>c.category==='ordinary')];
const byId = new Map(entries.map(c=>[c.id,c]));

function related(card) {
  const groups = pairings.filter(group=>group.includes(card.id));
  const ids = new Set([...groups.flat(), ...entries.filter(c=>c.theme===card.theme).map(c=>c.id)]);
  ids.delete(card.id);
  return [...ids].map(id=>byId.get(id)).filter(Boolean).slice(0,4);
}
