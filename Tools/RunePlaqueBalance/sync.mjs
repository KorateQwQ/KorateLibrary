import { createHash, randomUUID } from 'node:crypto';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
// 常驻服务给同步器和校验规则传同一版本，避免只刷新上层模块，CLI 仍使用原路径。
const { attribute, condition, environmentLimit, environmentNames, format, mechanicDescription, mechanicGroups, mechanicNames, projectProblem, qualityOnlyStats, range, sampleLevels, slotBonus, stages, strength, value } =
  await import('./model.mjs' + new URL(import.meta.url).search);
export { environmentNames, mechanicGroups, mechanicNames, projectProblem };

export const root = fileURLToPath(new URL('../../', import.meta.url));
const md = s => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  .replaceAll('|', '&#124;').replace(/[\\`*_\[\]~]/g, '\\$&');
const row = cells => `| ${cells.join(' | ')} |`;
const decimal = n => Number(n.toFixed(2));

function examples(data, active) {
  const lines = [];
  const find = (stat, kind) => active.find(e => e.stat === stat && e.trigger.kind === kind);
  const power = find('damage', 'always'), kill = find('damage', 'kill');
  const focus = find('crit', 'repeatHit'), precision = find('crit', 'always');
  const q = Math.round((data.quality.min + data.quality.max) / 2);
  const good = Math.round((q + data.quality.max) / 2);
  if (power) {
    const steps = [2, 7, 12, 17].map(l => `${stages.get(l)}阶段 ${value(data, power, l, good)}%`);
    lines.push(`- **同一张牌能用多久？** 品质 ${good}% 的「${md(power.name)}」提供的全伤害加成：${steps.join('，')}。`);
  }
  if (power && kill) {
    const a = value(data, power, 7, q), b = value(data, kill, 7, q);
    const comparison = b > a ? `按均匀输出估算，后者在攻击期间的覆盖率超过 ${decimal(100*a/b)}% 才更划算。` : '当前数值下，后者即使全程生效也无法超过前者。';
    lines.push(`- **清怪还是打 Boss？** 7 级、品质 ${q}% 时，「${md(power.name)}」常驻加 ${a}% 伤害，「${md(kill.name)}」击杀后加 ${b}%。${comparison}`);
  }
  if (focus && precision) {
    const stack = i => value(data, focus, 7, q, i);
    const count = focus.trigger.stacks;
    const bonus = count > 8 ? `首层加 ${stack(1)}、满层加 ${stack(count)}` : `逐层加 ${Array.from({length:count}, (_,i)=>stack(i+1)).join('、')}`;
    lines.push(`- **怎样提高毒刺的触发频率？** 7 级、品质 ${q}% 时，「${md(precision.name)}」始终加 ${value(data, precision, 7, q)} 个百分点暴击率。「${md(focus.name)}」连续命中后${bonus} 个百分点，第 ${count+1} 次命中开始享受满层加成。`);
  }
  return lines.length ? ['### 试算与搭配', '', ...lines] : [];
}

export function section(data) {
  const active = data.effects.filter(e => e.enabled);
  const passive = active.filter(e => e.trigger.kind === 'always');
  const conditional = active.filter(e => e.trigger.kind !== 'always');
  const cap = data.growth.at(-1);
  const levels = sampleLevels(data);
  const points = [...new Set([...stages.keys(), ...data.growth.map(p=>p.level)])].filter(l=>l<=cap.level).sort((a,b)=>a-b);
  const { min, max } = data.quality;
  const lines = [
    `开局即可抽取全部 **${passive.length} 条常驻效果和 ${conditional.length} 条条件效果**。每张无相铭牌只有一条效果，每条概率为 1/${active.length}。品质独立抽取，${min}%～${max}% 之间每个整数百分比等概率，平均为 ${(min+max)/2}%。`,
    '', '### 无相共鸣强度', '',
    `相邻节点之间按等级线性插值。${data.growth.map(p=>`${p.level} 级 ${p.percent}%`).join('，')}。低于 1 级按首个节点计算，达到 ${cap.level} 级后按 ${cap.percent}% 计算。该上限只作用于无相铭牌。`, '',
    row(['共鸣等级', ...points]), row(['---', ...points.map(()=>'---:')]),
    row(['参考基质', ...points.map(l=>stages.get(l) ?? (l>17 ? '月后' : '其他'))]),
    row(['无相共鸣强度', ...points.map(l=>`${decimal(strength(data, l))}%`)]), '',
    '基准值按共鸣强度和品质均为 100% 时填写。每格是同级最低至最高品质的单张加成，取整后相同则只列一个数。条件效果按生效时计算，叠层效果列出满层加成。', '',
  ];
  for (const [title, group] of [['常驻效果',passive], ['条件效果',conditional]]) {
    if (!group.length) continue;
    lines.push(`### ${title}`, '');
    if (group === conditional) {
      lines.push('| 词条 | 何时生效 |', '| --- | --- |');
      for (const e of group) lines.push(row([md(e.name),md(condition(e))]));
      lines.push('');
    }
    lines.push(row(['词条','增加的属性','基准值', ...levels.map(l=>`${l} 级${l === cap.level ? '上限' : ''}`)]),
      row(['---','---','---:', ...levels.map(()=>'---:')]));
    for (const e of group) lines.push(row([md(e.name),md(attribute(data,e)),format(data,e,e.base), ...levels.map(l=>range(data,e,l))]));
    lines.push('');
  }
  return [...lines, ...examples(data,active)].join('\n').trimEnd();
}

export function environmentSection(data) {
  const {min,max} = data.quality;
  const lines = [
    `每个环境最多有 **${environmentLimit} 条**候选。每张牌只从本环境等概率抽取 **1 条**，再独立抽取品质（${min}%～${max}% 的整数等概率）。`, '',
    `将**表中粗体基准值**乘以品质，只有自带的追加伤害、召唤基础伤害和持续伤害再乘共鸣。${Object.values(qualityOnlyStats).join('、')}不乘共鸣。触发门槛、次数、范围、冷却和诅咒代价不变。`, '',
    '环境牌共鸣曲线按相邻节点线性插值，超出范围取最近的端点值。', '',
    row(['共鸣等级',...data.growth.map(p=>p.level)]),row(['---',...data.growth.map(()=>'---:')]),
    row(['基础伤害倍率',...data.growth.map(p=>`${p.percent}%`)]),
  ];
  for (const [key, name] of Object.entries(environmentNames)) {
    const active = data.pools[key].filter(e=>e.enabled);
    if (!active.length) {
      lines.push('', '#### ' + name + '（暂无候选）', '');
      continue;
    }
    lines.push('', `#### ${name}（${active.length} 选 1）`, '', '| 词条 | 触发条件 | 基准效果 |', '| --- | --- | --- |');
    for (const e of active) {
      const text = slotBonus(e) + md(mechanicDescription(e)).replace('{值}', `**${format(data,e,e.base)}**`);
      lines.push(row([md(e.name),md(condition(e)),text]));
    }
  }
  return lines.join('\n');
}

// 保持每条效果独占一行，便于审阅单条改动。字符串内部不做文本替换。
export function serialize(data) {
  const compact = obj => '{' + Object.entries(obj).map(([k,v]) => `${JSON.stringify(k)}: ${typeof v === 'object' ? compact(v) : JSON.stringify(v)}`).join(', ') + '}';
  const list = (arr,indent=4) => arr.map(o=>' '.repeat(indent)+compact(o)).join(',\n');
  const stats = Object.entries(data.stats).map(([key,v])=>`    ${JSON.stringify(key)}: ${compact(v)}`).join(',\n');
  const groups = data.pools ? Object.entries(data.pools).map(([key,effects])=>`    "${key}": [\n${list(effects,6)}\n    ]`).join(',\n') : null;
  const prismatic = data.prismatic ? `,\n  "prismatic": [\n${list(data.prismatic)}\n  ]` : '';
  return `{
  "version": ${data.version},
  "quality": ${compact(data.quality)},
  "growth": [
${list(data.growth)}
  ],
  "stats": {
${stats}
  },
  ${groups ? `"pools": {\n${groups}\n  }${prismatic}` : `"effects": [\n${list(data.effects)}\n  ]`}
}\n`;
}

function region(document, key) {
  const start = `<!-- ${key}:start -->`, end = `<!-- ${key}:end -->`;
  const first = document.indexOf(start), last = document.indexOf(end);
  if (first < 0 || last <= first || first !== document.lastIndexOf(start) || last !== document.lastIndexOf(end))
    throw new Error(`策划案中找不到唯一且顺序正确的 ${key} 起止标记。`);
  return {key, first:first+start.length, last};
}

export function readProject(dir = root) {
  const config = join(dir,'Tools/RunePlaqueBalance/formless.json');
  const envConfig = join(dir,'Tools/RunePlaqueBalance/environments.json');
  const plan = join(dir,'肉鸽系统策划案.md');
  const preview = join(dir,'Tools/RunePlaquePixel/formless.generated.js');
  const envPreview = join(dir,'Tools/RunePlaquePixel/environments.generated.js');
  const catalog = join(dir,'Tools/RunePlaqueWiki/catalog.generated.js');
  const source = readFileSync(config,'utf8');
  const envSource = readFileSync(envConfig,'utf8');
  const data = JSON.parse(source.replace(/^\uFEFF/,''));
  const environments = JSON.parse(envSource.replace(/^\uFEFF/,''));
  const error = projectProblem({data,environments});
  if (error) throw new Error(error);
  const document = readFileSync(plan,'utf8');
  const regions = ['formless','environments'].map(key=>region(document,key)).sort((a,b)=>b.first-a.first);
  if (regions[1].last >= regions[0].first) throw new Error('策划案的效果池标记不能相互嵌套或交叉。');
  const snapshot = existsSync(preview) ? readFileSync(preview,'utf8') : '';
  const envSnapshot = existsSync(envPreview) ? readFileSync(envPreview,'utf8') : '';
  const catalogSnapshot = existsSync(catalog) ? readFileSync(catalog,'utf8') : '';
  const blocks = regions.map(r=>document.slice(r.first,r.last));
  const revision = createHash('sha256').update(JSON.stringify([source,envSource,blocks,snapshot,envSnapshot,catalogSnapshot])).digest('hex');
  return { config, envConfig, plan, preview, envPreview, catalog, data, environments, document, regions, snapshot, envSnapshot, revision };
}

// 离线图鉴不从 file: 请求 JSON，也不另外实现成长、取整和魔力规则。未参加试抽的牌同样收录。
export function wikiCatalog(data, environments) {
  const levels = [...new Set([...sampleLevels(data), ...sampleLevels(environments), 7])].sort((a,b)=>a-b);
  const cards = [];
  const qualities = ({quality:{min,max}}) => [min, Math.min(max, Math.max(min, 100)), max];
  const special = qualities(environments), ordinary = qualities(data);
  function add(pool, group, effects) {
    const quality = pool === data ? ordinary : special;
    for (const e of effects) {
      const {id,name,trigger,stat} = e;
      const values = levels.map(level=>quality.map(q=>format(pool,e,value(pool,e,level,q))));
      const entry = {id,name,group,values,when:condition(e)};
      if (e.effectOnly) entry.effectOnly = true;
      if (trigger.kind === 'mechanic') {
        if (e.minionSlots) entry.passive = slotBonus(e);
        entry.text = mechanicDescription(e);
        if (id === 'manaSwarm') entry.witch = mechanicDescription(e,true);
      } else {
        entry.trigger = trigger;
        entry.stat = pool.stats[stat];
      }
      cards.push(entry);
    }
  }
  add(environments,'Prismatic',environments.prismatic ?? []);
  for (const key of Object.keys(environmentNames)) add(environments,key,environments.pools[key]);
  add(data,'Formless',data.effects);
  return {levels,special,ordinary,regions:environmentNames,cards};
}

export function outputs(project, data, environments = project.environments) {
  const error = projectProblem({data,environments});
  if (error) throw new Error(error);
  let {document} = project;
  const newline = document.includes('\r\n') ? '\r\n' : '\n';
  const sections = {formless:section(data), environments:environmentSection(environments)};
  // 从后往前替换，避免前一段长度变化使另一段的位置失效。
  for (const {key,first,last} of project.regions) {
    const block = `\n\n${sections[key]}\n\n`.replaceAll('\n',newline);
    document = document.slice(0,first) + block + document.slice(last);
  }
  const names = effects => effects.filter(e=>e.enabled).map(e=>e.name);
  const pool = {names:names(data.effects), quality:data.quality};
  const pools = Object.fromEntries(Object.entries(environmentNames).map(([key,name])=>[name,names(environments.pools[key])]));
  const {cards,...meta} = wikiCatalog(data,environments);
  const rows = cards.map(card=>'  '+JSON.stringify(card)).join(',\n');
  return [
    [project.plan, document],
    [project.preview, `// 由 RunePlaqueBalance/formless.json 生成。请通过编辑器或 sync.mjs 更新。\nconst formlessPool = ${JSON.stringify(pool)};\n`],
    [project.envPreview, `// 由 RunePlaqueBalance/environments.json 生成。请通过编辑器或 sync.mjs 更新。\nconst environmentPools = ${JSON.stringify({names:pools,quality:environments.quality})};\n`],
    [project.catalog, `// 由 RunePlaqueBalance/sync.mjs 生成。请通过编辑器或 sync.mjs 更新。\nconst catalog = {...${JSON.stringify(meta)}, cards:[\n${rows}\n]};\n`],
  ];
}

export function changes(project, data = project.data, environments = project.environments) {
  const files = outputs(project,data,environments);
  if (JSON.stringify(data) !== JSON.stringify(project.data)) files.push([project.config,serialize(data)]);
  if (JSON.stringify(environments) !== JSON.stringify(project.environments)) files.push([project.envConfig,serialize(environments)]);
  return files.filter(([path,content]) => !existsSync(path) || readFileSync(path,'utf8').replaceAll('\r\n','\n') !== content.replaceAll('\r\n','\n'));
}

export function writeChanges(files) {
  // 各文件先在原目录写好再替换，配置最后落盘。失败时保留原始错误。
  const staged = files.map(([path,text]) => {
    const temp = `${path}.${randomUUID()}.tmp`;
    writeFileSync(temp, text, {flag:'wx'});
    return [temp,path];
  });
  for (const [temp,path] of staged) renameSync(temp,path);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.length > 3 || (process.argv[2] && process.argv[2] !== '--check')) throw new Error('用法 node sync.mjs [--check]');
  const p = readProject();
  const files = changes(p);
  if (process.argv[2] === '--check' && files.length) throw new Error('以下文件待同步\n' + files.map(([path])=>path).join('\n'));
  writeChanges(files);
  for (const [path] of files) console.log(`已更新 ${path}`);
  const counts = Object.values(p.environments.pools).map(pool=>pool.filter(e=>e.enabled).length);
  console.log(`已核对 ${p.data.effects.filter(e=>e.enabled).length} 条无相效果、${counts.length} 个环境池共 ${counts.reduce((a,b)=>a+b)} 条候选，策划案、网页试抽与图鉴一致。`);
}
