import test from 'node:test';
import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { environmentNames, mechanicText, problem, projectProblem, range, strength, value } from './model.mjs';
import { changes, environmentSection, readProject, root, section, serialize, writeChanges } from './sync.mjs';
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

test('实际项目可往返保存，文档和试抽已同步',()=>{
  const p=readProject();
  assert.deepEqual(JSON.parse(serialize(p.data)),p.data);
  assert.deepEqual(JSON.parse(serialize(p.environments)),p.environments);
  assert.deepEqual(changes(p).map(([file])=>file),[]);
});

test('环境池逐一对应游戏的铭牌类型，试抽仅含本池启用词条',()=>{
  const items=readFileSync(join(root,'Items/刻印牌/RunePlaque.cs'),'utf8');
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
