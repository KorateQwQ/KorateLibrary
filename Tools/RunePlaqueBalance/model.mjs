// 环境键与 RuneEnvironment 对齐。无相和棱彩不占环境池的位置。
export const environmentNames = {
  Corruption:'腐化', Hallow:'神圣', Crimson:'猩红', Jungle:'丛林', Blizzard:'暴风雪',
  Sandstorm:'沙尘暴', Underworld:'地狱', Ocean:'海洋', Dungeon:'地牢', Sky:'高空',
};
export const environmentLimit = 6;

// 棱彩只在编辑器中与环境牌共用机制模板和试算曲线，不属于任何环境或试抽池。
export const mechanicNames = {...environmentNames, Prismatic:'棱彩'};
export function mechanicGroups(data) {
  return {...data.pools, Prismatic:Object.hasOwn(data,'prismatic') ? data.prismatic : []};
}

// 环境牌和棱彩只有自带的三类基础伤害吃共鸣。新增属性默认不放大。
export const damageStats = new Set(['strike','summon','dot']);
export const qualityOnlyStats = {
  heal: '直接治疗量',
  afflictionSpeed: '异常结算速度加成', broodBonus: '临时召唤数量加成',
  hybridDamage: '复合增伤', distanceDamage: '距离增伤', dotPulseRatio: '额外结算的单跳比例',
  brandRatio: '烙印每秒伤害占比', meleePerDefense: '每点防御换取的近战增伤',
  damage: '伤害加成', echo: '命中伤害占比', crit: '暴击率加成',
  dotConversion:'直伤转化比例', dotPerKind:'持续伤害增幅', critRoll:'暴击追加倍率',
  bloodStorage:'储血比例', maxAttackSpeed:'攻速上限加成', penetration:'护甲穿透',
  maxVulnerability:'易伤上限', potionHealing:'药水治疗加成', magicSummonDamage:'魔法与召唤增伤', movement:'移速加成',
};

// 编辑器与策划案生成器共用。数值均以面板单位录入，例如 5% 填 5。
export const units = {
  percent: { label: '百分比', suffix: '%', scale: 10 },
  chance: { label: '百分点', suffix: '', scale: 1 },
  points: { label: '点', suffix: '', scale: 1 },
  rate: { label: '点 / 秒', suffix: '', scale: 10 },
  seconds: { label: '秒', suffix: ' 秒', scale: 100 },
};

export const triggers = {
  always: { label: '常驻', fields: [], describe: () => '常驻' },
  kill: { label: '击杀敌人', fields: ['seconds'], describe: t => `击杀敌人后的 ${t.seconds} 秒内` },
  hurt: { label: '受击', fields: ['seconds'], describe: t => `受到敌人伤害后的 ${t.seconds} 秒内` },
  crit: { label: '暴击', fields: ['seconds'], describe: t => `造成暴击后的 ${t.seconds} 秒内` },
  lowLife: { label: '低生命', fields: ['threshold'], describe: t => `生命低于上限的 ${t.threshold}% 时` },
  repeatHit: {
    label: '连续命中', fields: ['stacks', 'seconds'],
    describe: t => `每次命中后叠 1 层，最多 ${t.stacks} 层，仅对当前目标生效。换目标从 1 层重新累积，${t.seconds} 秒未命中清空`,
  },
  nextHit: {
    label: '下一次命中', fields: ['seconds'],
    describe: t => `连续 ${t.seconds} 秒未命中敌人后强化下一次命中，多目标只计首个命中`,
  },
  chargedAttack: {
    label: '下一次攻击', fields: ['seconds'],
    describe: t => `随时间逐渐蓄势，${t.seconds} 秒蓄满。下次出手时消耗全部蓄势，按蓄势比例强化整次攻击，包括所有弹幕和范围伤害`,
  },
  outOfCombat: {
    label: '脱离战斗', fields: ['seconds'],
    describe: t => `连续 ${t.seconds} 秒未对敌人造成伤害且未受伤，直至再次造成伤害或受伤`,
  },
  custom: { label: '自定义条件', fields: ['description'], describe: t => t.description },
  mechanic: { label: '环境机制', fields: ['when', 'description'], describe: t => t.when },
};

export const stages = new Map([
  [1, '史莱姆王'], [2, '克眼'], [4, '蜂王'], [7, '血肉墙'], [10, '毁灭者'],
  [12, '世纪之花'], [17, '月亮领主'], [22, '月后'],
]);

const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const idPattern = /^[a-z][a-zA-Z0-9_]{0,63}$/;
const validId = id => typeof id === 'string' && idPattern.test(id) && !Object.hasOwn(Object.prototype, id);
const text = (s, limit) => typeof s === 'string' && s.length > 0 && s.trim() === s && s.length <= limit && !/[\x00-\x1f]/.test(s);
const positive = (n, max, digits = 0) => Number.isFinite(n) && n > 0 && n <= max && Number(n.toFixed(digits)) === n;
const exactKeys = (obj, keys) => record(obj) && Object.keys(obj).length === keys.length && keys.every(k => Object.hasOwn(obj, k));

// 返回可直接定位的第一个输入错误。命令行、保存接口、页面预览均在计算前调用。
export function problem(data, environmental = false) {
  const keys = ['version', 'quality', 'growth', 'stats', environmental ? 'pools' : 'effects'];
  if (environmental && record(data) && Object.hasOwn(data,'prismatic')) keys.push('prismatic');
  if (!exactKeys(data,keys) || data.version !== 1)
    return `需要版本 1 的${environmental ? '环境' : '无相'}铭牌配置，请检查文件字段。`;
  const { quality, growth, stats } = data;
  if (!exactKeys(quality, ['min', 'max']) || !positive(quality.min, 1000) || !positive(quality.max, 1000) || quality.min > quality.max)
    return '品质应为 1～1000 的整数，下限不能大于上限。';
  if (!Array.isArray(growth) || growth.length < 2 || growth[0]?.level !== 1) return '共鸣曲线需要从 1 级开始，至少设置两个节点。';
  for (const [i, point] of growth.entries()) {
    if (!exactKeys(point, ['level', 'percent']) || !positive(point.level, 1000) || !positive(point.percent, 10000))
      return `共鸣节点 ${i + 1} 的等级和强度须为正整数，最高 1000 级、10000%。`;
    if (i && (point.level <= growth[i-1].level || point.percent < growth[i-1].percent))
      return `共鸣节点 ${i + 1} 的等级须递增，强度不能降低。`;
  }
  if (!record(stats) || !Object.keys(stats).length) return '请至少定义一种属性。';
  const labels = new Set();
  for (const [id, stat] of Object.entries(stats)) {
    if (!validId(id) || !exactKeys(stat, ['label', 'unit']) || !text(stat.label, 30) || typeof stat.unit !== 'string' || !Object.hasOwn(units, stat.unit))
      return `请检查属性 ${id} 的标识、名称和单位。`;
    if (labels.has(stat.label)) return `属性名「${stat.label}」重复。`;
    labels.add(stat.label);
  }
  if (environmental && !exactKeys(data.pools, Object.keys(environmentNames)))
    return '环境池必须与 RuneEnvironment 的十种环境一一对应。';
  const ids = new Set(), names = new Set();
  const pools = environmental ? mechanicGroups(data) : {Formless:data.effects};
  for (const [key, effects] of Object.entries(pools)) {
    const error = poolProblem(effects, stats, environmental, ids, names);
    if (error) return `${mechanicNames[key] ?? '无相'}池：${error}`;
    if (key === 'Prismatic' && effects.some(e=>e.enabled)) return '棱彩效果仅供试算，暂不参与抽取。';
  }
  return '';
}

function poolProblem(effects, stats, environmental, ids, names) {
  if (!Array.isArray(effects)) return '效果列表必须为数组。';
  if (!environmental && !effects.length) return '无相效果池不能为空。';
  for (const [i, effect] of effects.entries()) {
    const at = `第 ${i + 1} 条`;
    const fields = ['id','name','stat','base','trigger','enabled'];
    if (environmental && record(effect) && Object.hasOwn(effect,'effectOnly')) {
      fields.push('effectOnly');
      if (effect.effectOnly !== true) return `${at}仅录入效果时标记 effectOnly: true，完成图稿后移除该字段。`;
    }
    if (environmental && record(effect) && Object.hasOwn(effect,'minionSlots')) {
      fields.push('minionSlots');
      if (!Number.isSafeInteger(effect.minionSlots) || effect.minionSlots < 0)
        return `${at}额外仆从栏须为非负整数。`;
    }
    if (!exactKeys(effect, fields) || typeof effect.enabled !== 'boolean')
      return `${at}效果字段不完整或含有未知字段。`;
    const { id, name, stat, base, trigger: t } = effect;
    if (!validId(id)) return `${at} ID 须以小写字母开头，可用英文字母、数字和下划线，最长 64 位。`;
    if (ids.has(id)) return `效果 ID「${id}」重复。`;
    if (!text(name, 32)) return `${at}名称须为 1～32 个字符，请去掉首尾空格。`;
    if (names.has(name)) return `效果名「${name}」重复。`;
    ids.add(id);
    names.add(name);
    if (typeof stat !== 'string' || !Object.hasOwn(stats, stat)) return `「${name}」未指定有效属性。`;
    if (!positive(base, 10000, 2)) return `「${name}」基准值须大于 0 且不超过 10000，最多两位小数。`;
    if (!record(t) || typeof t.kind !== 'string' || !Object.hasOwn(triggers, t.kind) || !exactKeys(t, ['kind', ...triggers[t.kind].fields]))
      return `「${name}」触发条件与参数不匹配。`;
    if (environmental !== (t.kind === 'mechanic')) return `「${name}」触发类型不适用于该池。`;
    if ('seconds' in t && !positive(t.seconds, 3600, 2)) return `「${name}」时间须大于 0 且不超过 3600 秒，最多两位小数。`;
    if ('threshold' in t && !positive(t.threshold, 100, 2)) return `「${name}」生命阈值须大于 0 且不超过 100%。`;
    if ('stacks' in t && !positive(t.stacks, 100)) return `「${name}」层数须为 1～100 的整数。`;
    if ('description' in t && !text(t.description, 240)) return `请为「${name}」填写 1～240 字的单行说明。`;
    if (environmental && !text(t.when, 60)) return `请为「${name}」填写 1～60 字的触发条件。`;
    if (environmental && !/^[^{}]*\{值\}[^{}]*$/.test(t.description))
      return `「${name}」的效果说明必须且只能包含一个 {值}。`;
  }
  const count = effects.filter(e => e.enabled).length;
  if (!environmental && !count) return '无相池至少要保留一条启用的效果。';
  if (environmental && count > environmentLimit) return `最多启用 ${environmentLimit} 条效果。`;
  return '';
}

export function projectProblem({data, environments}) {
  const error = problem(data) || problem(environments, true);
  if (error) return error;
  const ids = new Set(data.effects.map(e => e.id));
  for (const [key, effects] of Object.entries(mechanicGroups(environments))) {
    const duplicate = effects.find(e => ids.has(e.id));
    if (duplicate) return `${mechanicNames[key]}池：效果 ID「${duplicate.id}」与无相池重复。`;
  }
  return '';
}

export function strength(data, level) {
  const points = data.growth;
  if (level <= points[0].level) return points[0].percent;
  for (let i = 1; i < points.length; i++) {
    const a = points[i-1], b = points[i];
    if (level <= b.level) return a.percent + (b.percent-a.percent) * (level-a.level) / (b.level-a.level);
  }
  return points.at(-1).percent;
}

function scaledValue(data, effect, resonance, quality, amount, total) {
  const { scale } = units[data.stats[effect.stat].unit];
  const scaled = effect.base * resonance * quality * scale * amount / (10000 * total);
  // 保持中间精度，只修正半点附近的二进制浮点舍入误差。
  return Math.round(scaled + Number.EPSILON * scaled * 4) / scale;
}

// 蓄势放大已有攻击，只乘品质。一次出手取一个比例，弹幕数和受击目标数不参与分摊。
export function chargedAttackBonus(data, effect, quality, elapsedSeconds) {
  const { seconds } = effect.trigger;
  return scaledValue(data,effect,100,quality,Math.min(seconds,Math.max(0,elapsedSeconds)),seconds);
}

// 恒星的保底比例和双子星的单次时长只读编辑器基准值。
export function isFixedMechanic(effect) {
  return effect.trigger.kind === 'mechanic' &&
    (effect.stat === 'conditionalFloor' || effect.stat === 'starlightDuration');
}

export function value(data, effect, level, quality, stacks = effect.trigger.stacks ?? 1) {
  if (effect.trigger.kind === 'chargedAttack')
    return chargedAttackBonus(data,effect,quality,effect.trigger.seconds);
  if (isFixedMechanic(effect))
    return scaledValue(data,effect,100,100,1,1);
  if (effect.trigger.kind === 'mechanic' && !damageStats.has(effect.stat))
    return scaledValue(data,effect,100,quality,1,1);
  return scaledValue(data,effect,strength(data,level),quality,stacks,effect.trigger.stacks ?? 1);
}

export function format(data, effect, n) {
  return `${n}${units[data.stats[effect.stat].unit].suffix}`;
}

export function conditionalFloor(percentPerKind, count) {
  return Math.min(100,Math.round(percentPerKind*10)*count/10);
}

// 与 ManaSwarmRules 对照。额外传入最大魔力时模拟灰之魔女，基质只影响整轮上限。
const swarmCap = 400, swarmHalfRate = 200, swarmStep = 5;
const vanillaPercent = 20, witchPercent = 10;
export function manaSwarm(roundCap, current, specialMax = null) {
  const available = Math.min(current,swarmCap);
  const cost = specialMax === null ? (current > 0 ? Math.max(1,Math.floor(available*vanillaPercent/100)) : 0)
    : Math.min(specialMax,swarmCap)*witchPercent/100;
  if (cost <= 0 || current < cost) return { paid:0, count:0, damage:0 };
  const mana = Math.max(swarmStep,Math.floor(available/swarmStep)*swarmStep);
  return { paid:cost, count:current < 150 ? 2 : current < 200 ? 3 : 4,
    damage:roundCap*(mana+Math.min(mana,swarmHalfRate))/(swarmCap+swarmHalfRate) };
}

export function range(data, effect, level) {
  const min = value(data, effect, level, data.quality.min);
  const max = value(data, effect, level, data.quality.max);
  return (min === max ? '' : `${min}～`) + format(data, effect, max);
}

export function attribute(data, effect) {
  const stat = data.stats[effect.stat];
  const unit = stat.unit === 'chance' ? '（百分点）' : stat.unit === 'rate' ? '／秒' : '';
  return (effect.trigger.stacks ? '满层' : '') + stat.label + unit;
}

export function condition(effect) {
  return triggers[effect.trigger.kind].describe(effect.trigger);
}

export function slotBonus(effect) {
  return effect.minionSlots ? `仆从栏上限提高 ${effect.minionSlots}。` : '';
}

export function mechanicDescription(effect, witch = false) {
  const description = effect.trigger.description;
  if (effect.id !== 'manaSwarm') return description;
  const percent = witch ? witchPercent : vanillaPercent;
  return `吞噬${witch ? '最大' : '当前'}魔力的 ${percent}%（最多 ${swarmCap*percent/100} 点）。` + description;
}

export function mechanicText(data, effect, n, witch = false) {
  return mechanicDescription(effect,witch).replace('{值}', format(data, effect, n));
}

export function sampleLevels(data) {
  const cap = data.growth.at(-1).level;
  return [...new Set([1, 7, 12, 17, cap])].filter(l => l <= cap);
}
