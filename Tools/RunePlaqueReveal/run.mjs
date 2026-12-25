import {execFileSync} from 'node:child_process';
import {mkdirSync,readFileSync,writeFileSync,copyFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';
import {value,format,slotBonus} from '../RunePlaqueBalance/model.mjs';
import {bake,cropComparison} from './art.mjs';
import {papers} from './Art/cards.mjs';

const {values}=parseArgs({options:{play:{type:'boolean'},video:{type:'string'},tml:{type:'string',default:'D:/Steam/steamapps/common/tModLoader'},scale:{type:'string',default:'1'}}});
if(values.play && values.video) throw new Error('播放与导出不能同时进行');
const dir=dirname(fileURLToPath(import.meta.url)), root=resolve(dir,'../..');
const output=resolve(root,'.vissandbox/rune-reveal');
const app=resolve(output,'play'), art=resolve(app,'Art');
mkdirSync(art,{recursive:true});
const data=JSON.parse(readFileSync(resolve(dir,'../RunePlaqueBalance/environments.json'),'utf8'));
const level=7, quality=100;
function sample(pool,id,icon,palette,kind,place,lines){
  const item=pool.find(e=>e.id===id);
  if(!item) throw new Error(`找不到铭牌 ${id}`);
  const amount=format(data,item,value(data,item,level,quality));
  const text=lines.replace('{值}',amount).split('|');
  if(item.minionSlots) text.unshift(slotBonus(item));
  return {Name:item.name,Icon:icon,Palette:palette,Kind:kind,Place:place,Lines:text};
}
// 固定同一轮倒影与地点以对照动效，不调用抽取接口，不影响试抽池。
const prism=(...args)=>sample(data.prismatic,...args);
const textures=JSON.parse(readFileSync(resolve(dir,'Textures/index.json'),'utf8'));
const prints=papers.map(({theme,place,id,kind,lines})=>{
  const record=textures[id];
  if(record?.theme!==theme || record.place!==place) throw new Error(`请重新烘焙 ${id} 的贴图`);
  return {...sample(data.pools[theme],id,id,theme,kind,place,lines),StarOffset:record.high};
});
const trial=(id,Icon,Palette,Kind)=>{
  const card=prints.find(c=>c.Icon===id);
  return {...card,Icon,Palette,Kind:Kind??card.Kind};
};
const sampleData={Level:level,Quality:quality,Papers:prints,Prism:[
  prism('loneKing','crown','violet','召唤','地牢','献祭 8 只新召出的临时召唤物，|唤来骸骨君王作战 15 秒。|每剑造成 {值} 点召唤伤害。'),
  prism('blackSun','eclipse','amber','魔法追击','地狱','武器命中为黑日充能，|触发折光棱镜或雪崩时额外充能。|满 12 点射出贯穿光束，|每 0.25 秒造成 {值} 点魔法伤害。'),
  prism('twinStars','twins','azure','机动','高空','按下铭牌技能键消耗 1 颗伴星，|化作星光自由飞行 {值}，|免疫敌人和弹幕的伤害。|每 10 秒恢复 1 颗，最多 2 颗。')
],Environment:[
  trial('prismaticLens','lens','violet'),
  trial('divineSword','wingedSword','azure'),
  trial('glazedFlame','flame','amber','持续伤害')
]};
writeFileSync(resolve(art,'cards.json'),JSON.stringify(sampleData,null,2));
await bake(dir,art);
const project=resolve(output,'Preview.csproj');
copyFileSync(resolve(dir,'Preview.csproj.txt'),project);
const dotnet=(...args)=>execFileSync('dotnet',args,{cwd:root,stdio:'inherit',windowsHide:true});
dotnet('build',project,'-c','Release','-o',app,'-p:TmlPath='+resolve(values.tml),'--nologo');
// Only the explicit --play path may show a window. Use the same apphost as Explorer.
if(values.play) execFileSync(resolve(app,'RunePlaqueReveal.exe'),['--play',values.scale],{stdio:'inherit',windowsHide:false});
else {
  dotnet(resolve(app,'RunePlaqueReveal.dll'),'--check',values.scale,...(values.video?[resolve(values.video)]:[]));
  await cropComparison(output);
}
