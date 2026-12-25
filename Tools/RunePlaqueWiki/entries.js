'use strict';

// 只维护阅读顺序、短文案与关联。牌名、完整机制、成长数值和收录范围来自编辑器。
const sections = {
  prismatic: { title: '棱彩铭牌', source: '进入困难模式后，寻找星陨留下的三道倒影，任选其一。探索时也有极小概率遇到棱彩奇遇。' },
  environment: { title: '环境铭牌', source: '进入困难模式后，在{环境}中击败敌怪可使铭牌显现，探索新区域能加快进度。离开该环境后，铭牌仍然生效。' },
  ordinary: { title: '普通铭牌', source: '探索时打开天然宝箱，有机会获得无相铭牌。' },
};

const themes = {
  召唤: 'loneKing manaSwarm beehive wildInstinct honeyBrew sharkAmbush spiritCall',
  强化: 'fixedStar parasitism bloodEdge poisonwood frostErosion forbiddenPages powerPact power insight momentum reserve valor boilingBlood',
  机动: 'twinStars returningGeese tailwind agility reflex',
  持续伤害: 'hungryFlame manyAfflictions barbedBriars glazedFlame frostbite springAwakening embers searingBrand',
  暴击: 'divineSword bitterCold sirenSong precision focus',
  追加攻击: 'blackSun prismaticLens judgmentSpear fleshHeart iceTrail avalanche stormEye moltenCore flameBurst tideTorpedo nightsEdge starRain goldenScatter starPatrol',
  生存: 'bloodChalice toughness vitality adversity',
  治疗: 'boneCrown longTide returningTide regeneration recovery',
  增伤: 'windScour closeQuarters eagleEye',
  诅咒: 'soulburnPact smeltArmor forbiddenGrimoire',
};
const themeOf = new Map(Object.entries(themes).flatMap(([label,ids]) => ids.split(' ').map(id=>[id,label])));

// | 只指定牌面断行。每行留出数值增长的空间，完整机制仍由编辑器提供。
const brief = {
  starPatrol: '远程命中时，6 枚兵装轮流夹击。|每 0.2 秒最多发射 2 枚光弹，|每枚造成 {值} 点远程伤害。|潮雷、星之雨、流沙弹追加两轮半伤。',
  goldenScatter: '远程命中时扇形射出 7 枚流沙弹，|每枚造成 {值} 点远程伤害。|可集中命中。冷却 1.25 秒。',
  loneKing: '献祭 8 只新召出的临时召唤物，|召来骸骨君王作战 15 秒。|每剑造成 {值} 点召唤伤害。',
  fixedStar: '每装备一种有触发条件的无相铭牌，|所有这类铭牌即使未触发，|最低生效比例也会提高 {值}，|最多达到 100%。',
  blackSun: '武器命中为黑日充能，|触发折光棱镜或雪崩时额外充能。|满 12 点射出贯穿光束，|每 0.25 秒造成 {值} 点魔法伤害。',
  twinStars: '按下铭牌技能键消耗 1 颗伴星，|化作星光自由飞行 {值}，|免疫敌人和弹幕的伤害。|每 10 秒恢复 1 颗，最多 2 颗。',
  spiritCall: '武器首次命中时唤出 4 只幽魂，|依次扑向目标，每只造成 {值} 点|召唤伤害。冷却 3 秒。',
  manaSwarm: '武器首次命中或指挥仆从时，|耗魔孵出虫群，持续 6 秒。|每轮最多造成 {值} 点召唤伤害。',
  hungryFlame: '武器命中点燃诅咒焰，持续 6 秒，|每秒造成 {值} 点持续伤害。|每吞噬其他减益 1 秒，|额外灼烧一次。',
  manyAfflictions: '目标每受到一种你施加的持续伤害，|你对它造成的持续伤害就提高 {值}，|最多计入 3 种。',
  barbedBriars: '武器命中使腐棘缠绕目标 6 秒，|每秒造成 {值} 点持续伤害。|目标每移动 8 格，额外撕裂一次。',
  divineSword: '武器暴击时随机追加伤害，|最多为普通命中伤害|× 本次暴击率 × {值}。|超过 100% 的暴击率也计入上限。',
  prismaticLens: '武器暴击时，目标周围随机|出现一面棱镜，向目标射出|贯穿虹光，造成 {值} 点魔法伤害。|所有目标共享 0.25 秒冷却。',
  glazedFlame: '武器暴击点燃一层琉璃火，|最多 5 层。每层持续 4 秒，|每秒造成 {值} 点持续伤害。',
  judgmentSpear: '每 1.5 秒凝聚一柄光矛，最多 4 柄。|武器暴击时，所有光矛齐射，|每柄对沿途敌人造成|{值} 点近战伤害。',
  bloodChalice: '献血或受伤时，储存所失生命的 {值}。|储血达到生命上限的 10% 后，|可耗尽储血抵挡一次致命伤，|恢复等量生命。冷却 90 秒。',
  fleshHeart: '武器命中 10 格内的敌人时，|献出当前生命的 4% 释放冲击。|满血时造成 {值} 点近战伤害，|命中恢复已损生命的 4%。冷却 2 秒。',
  boilingBlood: '每缺少 5% 生命，攻速提高一层。|生命降至一半时达到 10 层，|攻击速度共提高 {值}。',
  boneCrown: '战斗中每受 20 点治疗，骨冠叠 1 层。|满 30 层时，护甲穿透提高 {值} 点。|每溢出 1 点穿透，|对目标的伤害提高 0.2%。',
  beehive: '临时召唤物的数量提高 {值}。|每占用 1 个仆从栏，|再提高 5 个百分点，最多计入 3 栏。',
  wildInstinct: '仆从和临时召唤物可以暴击，|并享受通用暴击率加成。|暴击率额外提高 {值} 个百分点。',
  honeyBrew: '每受 5 点治疗（含溢出）储备 1 只蜂，|最多 5 只。下次武器命中时全部放出，|每只造成 {值} 点召唤伤害。',
  springAwakening: '武器命中 500 码内的敌人时，|你对它施加的每种持续伤害|立即额外发作一次，|伤害为平时的 {值}。冷却 4 秒。',
  iceTrail: '武器首次命中获得 24 格铺冰路程。|跑动或飞行时沿途留下冰带，|接触的敌人受到 {值} 点魔法伤害|并短暂减速。',
  frostbite: '武器命中使敌人冻伤 6 秒，|每秒造成 {值} 点持续伤害。|再次命中延长 2 秒，|剩余时间最多 12 秒。',
  bitterCold: '武器命中减速或冻结的敌人时，|本次攻击的暴击率|提高 {值} 个百分点。',
  avalanche: '武器命中积累积雪，|每 0.25 秒最多 1 层。|积满 8 层引发雪崩，对目标和|周围敌人造成 {值} 点魔法伤害。',
  stormEye: '武器首次命中掀起沙尘暴，|持续 4 秒，随你移动。|距你 10～20 格的敌人|每 0.1 秒受到 {值} 点伤害。',
  windScour: '每命中同一敌人 5 次，|叠加 1 层风蚀。满 5 层时，|目标受到的伤害提高 {值}。|铭牌的额外攻击也能叠层。',
  closeQuarters: '对 500 码内的敌人|造成的直接伤害提高 {值}。',
  flameBurst: '每 0.5 秒积蓄 1 层火焰，最多 4 层。|武器命中时引爆全部火焰，|每层对目标及周围敌人|造成 {值} 点魔法伤害。',
  moltenCore: '武器命中时埋入熔核，|8 秒后爆炸，对目标和周围敌人|造成 {值} 点伤害。|饥饿之炎能让它提前引爆。',
  embers: '将武器命中伤害的 {值} 转为余火，|在 3 秒内造成转化量 2 倍的|持续伤害。余火可以叠加。',
  soulburnPact: '你受到的治疗量降低 40%。|你施加的持续伤害和延时引爆|加快 {值}，持续时间相应缩短。',
  searingBrand: '武器造成伤害时留下烙印，持续 4 秒。|每秒造成相当于此次直接伤害|{值} 的持续伤害。|每个敌人只保留最强的烙印。',
  smeltArmor: '熔去自身 25% 的防御，最多 25 点。|每熔去 1 点防御，|近战伤害提高 {值}。',
  longTide: '治疗药水的治疗量提高 {值}，|改为在 10 秒内逐渐恢复。',
  returningTide: '将武器伤害的 1% 存为潮能。|消耗 30 点潮能，为你和 30 格内的|友军各恢复 {值} 点生命。|每 10 秒最多治疗一次。',
  sharkAmbush: '武器首次命中召来潜鲨，冷却 3 秒。|每条造成 {值} 点召唤伤害，|潜游每秒增伤 15%，最多提高 60%。',
  sirenSong: '每受到 10 点治疗，获得 1 秒潮歌，|最多积存 10 秒。溢出治疗也计入。|潮歌期间，暴击率|提高 {值} 个百分点。',
  tideTorpedo: '武器造成远程伤害时发射追踪鱼雷，|命中后爆炸，对目标和附近敌人|造成 {值} 点远程伤害。冷却 2.5 秒。',
  forbiddenPages: '每消耗 20 点魔力，获得 1 层禁忌知识。|满 10 层时，魔法和召唤伤害|各提高 {值}。连续 8 秒未消耗魔力后，|每秒失去 1 层。',
  forbiddenGrimoire: '生命上限降低 10%。|持续伤害可以暴击，|基础暴击率为 {值}%，另享受所有|伤害类型中最高的暴击率加成。',
  nightsEdge: '武器造成近战伤害时，|定期对目标附近的多个敌人|发动永夜斩击，|每道造成 {值} 点近战伤害。',
  powerPact: '将第二高的职业专属伤害加成|全部转给最高的一项，|转化效率为 {值}。',
  returningGeese: '每飞行 20 格或临时召唤物|自然退场时，留下一枚风羽。|相距 24 格时风羽飞回，|对沿途敌人造成 {值} 点伤害。',
  tailwind: '飞行或骑乘时，|移动速度上限提高 {值}。',
  starRain: '武器造成远程伤害时，|从上空射下 6 道贯穿脉冲激光。|每道重新瞄准目标，造成|{值} 点远程伤害。冷却 3 秒。',
  eagleEye: '对相距至少 800 码的敌人|造成的直接伤害提高 {值}。',
};

// 小牌按语义分成三行，核心数值仍从当前档位读取。完整条件和上限见大牌与详情。
const compact = {
  starPatrol: '浮游兵装协同追击|每枚光弹造成|{值} 点远程伤害',
  goldenScatter: '远程命中扇形射出|7 枚流沙弹，每枚|造成 {值} 点远程伤害',
  loneKing: '献祭 8 只临时召唤物|君王每剑 {值} 点伤害',
  fixedStar: '每种条件无相铭牌|使这类铭牌的|最低生效比例 +{值}',
  blackSun: '武器命中和追击充能|光束每 0.25 秒造成|{值} 点魔法伤害',
  twinStars: '按技能键消耗伴星|自由飞行 {值}|免疫敌人和弹幕伤害',
  spiritCall: '命中唤出 4 只幽魂|每只 {值} 点召唤伤害',
  manaSwarm: '耗魔孵出噬魂虫|每轮至多 {值} 点伤害',
  hungryFlame: '命中点燃诅咒焰|每秒 {值} 点伤害|吞噬减益追加灼烧',
  manyAfflictions: '目标每多一种|你施加的持续伤害|持续伤害提高 {值}',
  barbedBriars: '命中使腐棘缠绕敌人|每秒 {值} 点伤害|移动时额外撕裂',
  parasitism: '召唤伤害和持续伤害|各提高 {值}',
  divineSword: '暴击随机追加伤害|上限为普通命中伤害|× 本次暴击率 × {值}',
  prismaticLens: '暴击射出贯穿虹光|造成 {值} 点魔法伤害|冷却 0.25 秒',
  glazedFlame: '暴击点燃琉璃火|每层每秒 {值} 点伤害|最多 5 层',
  judgmentSpear: '武器暴击时光矛齐射|每柄造成|{值} 点近战伤害',
  bloodChalice: '将所失生命的 {值}|存入圣杯，储血足够|可抵挡致命伤并回血',
  fleshHeart: '近距离命中献血|释放冲击，满血时|造成 {值} 点近战伤害',
  boilingBlood: '生命越少，攻速越快|至多提高 {值}',
  boneCrown: '战斗中受治疗叠骨冠|满层护甲穿透 +{值} 点|溢出穿透转为增伤',
  bloodEdge: '近战伤害和持续伤害|各提高 {值}',
  beehive: '临时召唤物数量 +{值}|每占 1 栏再加 5 个百分点',
  wildInstinct: '仆从与临时召唤物|可以暴击，暴击率 +{值}%',
  honeyBrew: '受疗备蜂，命中放蜂|每只 {值} 点召唤伤害',
  springAwakening: '近距离命中时|持续伤害额外发作|伤害为平时的 {值}',
  poisonwood: '远程伤害和持续伤害|各提高 {值}',
  iceTrail: '命中后移动铺冰|敌人接触时减速|并受 {值} 点魔法伤害',
  frostbite: '命中使敌人冻伤|每秒 {值} 点持续伤害|再次命中延长冻伤',
  bitterCold: '敌人减速或冻结时|对其攻击的暴击率|提高 {值} 个百分点',
  avalanche: '命中积雪，满层雪崩|对范围内敌人造成|{值} 点魔法伤害',
  frostErosion: '魔法伤害和持续伤害|各提高 {值}',
  stormEye: '命中掀起沙尘暴|距你 10～20 格的敌人|每 0.1 秒受 {值} 点伤害',
  windScour: '反复命中叠加风蚀|满层时目标受到的|伤害提高 {值}',
  closeQuarters: '对 500 码内的敌人|直接伤害提高 {值}',
  flameBurst: '最多积蓄 4 层火焰|命中引爆，每层造成|{值} 点魔法伤害',
  moltenCore: '命中埋入熔核|8 秒后爆炸，造成|{值} 点范围伤害',
  embers: '命中伤害的 {值}|转为余火，在 3 秒内|造成转化量 2 倍伤害',
  soulburnPact: '持续伤害和延时引爆|加快 {值}|受到的治疗降低 40%',
  searingBrand: '命中留下烙印|每秒造成此次直伤|{值} 的持续伤害',
  smeltArmor: '熔去 25% 自身防御|每熔去 1 点|近战伤害提高 {值}',
  longTide: '治疗药水效果 +{值}|改为 10 秒内逐渐恢复',
  returningTide: '武器伤害积攒潮能|消耗 30 点为自己和|附近友军回血 {值} 点',
  sharkAmbush: '武器命中召来潜鲨|每条 {值} 点召唤伤害',
  sirenSong: '受治疗获得潮歌|期间暴击率|提高 {值} 个百分点',
  tideTorpedo: '远程命中发射鱼雷|爆炸对附近敌人造成|{值} 点远程伤害',
  forbiddenPages: '消耗魔力叠加知识|满层魔法和召唤伤害|各提高 {值}',
  forbiddenGrimoire: '持续伤害可暴击|基础暴击率 {值}%|生命上限降低 10%',
  nightsEdge: '近战命中引发斩击|每道斩击造成|{值} 点近战伤害',
  powerPact: '第二高的职业增伤|转给最高的一项|转化效率 {值}',
  returningGeese: '飞行或临时召唤物|退场时留下风羽|飞回造成 {值} 点伤害',
  tailwind: '飞行或骑乘时|移速上限提高 {值}',
  starRain: '远程命中射下 6 道|贯穿激光，每道|造成 {值} 点远程伤害',
  eagleEye: '与敌人相距至少|800 码时|直接伤害提高 {值}',
};

function overviewLines(card,value) {
  if (!card.trigger) {
    if (!compact[card.id]) throw new Error(card.id+' 缺少小牌简述，请在 entries.js 的 compact 中补齐');
    const lines = compact[card.id].replace('{值}',value).split('|');
    if (card.passive) lines.unshift(card.passive);
    return lines;
  }
  const {kind,stacks,seconds,threshold} = card.trigger;
  const {label,unit} = card.stat;
  const bonus = unit==='rate' ? [`每秒恢复 ${value} 点生命`] :
    unit==='chance' ? [label,`提高 ${value} 个百分点`] : [`${label} +${value}${unit==='points'?' 点':''}`];
  if (kind==='always') return bonus;
  if (kind==='repeatHit') return [`连击同一目标满 ${stacks} 层`,...bonus];
  if (kind==='chargedAttack') return [`蓄势 ${seconds} 秒后`,'下次攻击伤害',`最多提高 ${value}`];
  if (kind==='outOfCombat') return [`连续 ${seconds} 秒未造成`,'伤害且未受伤时',...bonus];
  if (kind==='lowLife') return [`生命低于上限的 ${threshold}% 时`,...bonus];
  return [card.when,...bonus];
}

// 关联按能一起用的机制编排，允许从任一张牌回看同组的其他铭牌。
const pairings = [
  'starPatrol tideTorpedo starRain goldenScatter', 'goldenScatter closeQuarters windScour',
  'avalanche frostErosion iceTrail',
  'loneKing manaSwarm beehive honeyBrew', 'loneKing sharkAmbush beehive spiritCall',
  'fixedStar reserve focus valor', 'fixedStar momentum reflex adversity recovery',
  'blackSun prismaticLens avalanche forbiddenPages frostErosion', 'frostbite barbedBriars hungryFlame manyAfflictions springAwakening',
  'twinStars returningGeese iceTrail tailwind', 'iceTrail bitterCold avalanche',
  'manaSwarm forbiddenPages parasitism wildInstinct', 'returningGeese sharkAmbush',
  'hungryFlame moltenCore soulburnPact', 'manyAfflictions glazedFlame embers forbiddenGrimoire',
  'prismaticLens wildInstinct precision', 'precision divineSword focus glazedFlame',
  'judgmentSpear nightsEdge smeltArmor precision sirenSong', 'bloodChalice fleshHeart boilingBlood vitality',
  'fleshHeart nightsEdge smeltArmor toughness', 'boneCrown longTide sirenSong regeneration',
  'powerPact smeltArmor forbiddenPages',
  'returningTide honeyBrew recovery', 'stormEye windScour avalanche',
  'closeQuarters sharkAmbush springAwakening', 'starRain tideTorpedo eagleEye poisonwood',
  'searingBrand reserve bloodEdge', 'frostErosion frostbite forbiddenPages',
  'agility tailwind returningGeese', 'insight power momentum',
].map(group=>group.split(' '));

function ordinaryLines({when,trigger,stat}, value) {
  const {kind,stacks,seconds}=trigger;
  const bonus = stat.unit==='rate' ? `每秒恢复 ${value} 点生命` :
    `${stat.label}提高 ${value}${stat.unit==='chance' ? ' 个百分点' : stat.unit==='points' ? ' 点' : ''}`;
  if (kind==='always') return [bonus+'。'];
  if (kind==='repeatHit') return ['连续命中同一目标时，',`每次命中后叠加 1 层。满 ${stacks} 层时，`,`${bonus}。`,`换目标重新叠加，${seconds} 秒未命中则清空。`];
  if (kind==='chargedAttack') return ['两次出手间隔越久，','下一次攻击的伤害越高。',`${seconds} 秒蓄满，整次攻击的伤害`,`最多提高 ${value}。`];
  if (kind==='outOfCombat') return [`连续 ${seconds} 秒未造成伤害也未受伤时，`,`${bonus}，`,'直至再次造成伤害或受伤。'];
  return [when+'，',bonus+'。'];
}

function describe(card, levelIndex, qualityIndex, witch) {
  const value = card.values[levelIndex][qualityIndex];
  if (card.trigger) {
    const lines = ordinaryLines(card,value);
    const full = lines.join('');
    return {summary:full,lines,full};
  }
  const effect = (witch && card.witch ? card.witch : card.text).replace('{值}',value);
  const full = (card.passive ?? '') + (card.when==='常驻' ? effect : `${card.when}，${effect}`);
  const lines = brief[card.id]?.replace('{值}',value).split('|');
  if (lines && card.passive) lines.unshift(card.passive);
  return {summary:lines?.join('') ?? full,lines,full};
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
