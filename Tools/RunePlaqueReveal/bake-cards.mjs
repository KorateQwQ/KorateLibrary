import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {papers} from './Art/cards.mjs';
import {paperArt} from './Art/paper.mjs';
import {sharp} from './art.mjs';

const here=dirname(fileURLToPath(import.meta.url));
const dest=resolve(here,'Textures'),review=resolve(here,'../../.vissandbox/rune-reveal');
const {pools}=JSON.parse(readFileSync(resolve(here,'../RunePlaqueBalance/environments.json'),'utf8'));
assert.deepEqual(papers.map(({theme,id})=>`${theme}:${id}`).sort(),Object.entries(pools).flatMap(([theme,entries])=>
  entries.map(({id})=>`${theme}:${id}`)).sort(),'像素稿与环境池不一致，未启用的效果也要有图标');
const masks=new Set(),themes=new Map(),index={},proof=[],details=[];
const columns=Math.max(...Object.values(pools).map(group=>group.length)),width=columns*320;
for(const dir of ['Icons','Frames','Cards','Stars']) mkdirSync(resolve(dest,dir),{recursive:true});
mkdirSync(review,{recursive:true});
const png=({data,raw})=>sharp(data,{raw}).png().toBuffer();
const zoom=(image,factor)=>sharp(image).resize({width:43*factor,kernel:'nearest'}).png().toBuffer();

for(const {id,place,theme} of papers) {
  const entry=pools[theme].find(c=>c.id===id);
  assert(entry && !index[id],`缺少效果或效果 ID 重复：${id}`);
  const frameFile=`Frames/${theme}.png`,iconFile=`Icons/${id}.png`,cardFile=`Cards/${id}.png`,starFile=`Stars/${theme}.png`;
  if(!themes.has(theme)) {
    const {data:item,info}=await sharp(resolve(here,`../../RoguelikeSystem/RunePlaques/Assets/${place}铭牌.png`))
      .ensureAlpha().raw().toBuffer({resolveWithObject:true});
    assert.deepEqual([info.width,info.height],[32,32]);
    const {frame,star,drawIcon}=paperArt(item,theme);
    const [plate,glint]=await Promise.all([png(frame),png(star)]);
    writeFileSync(resolve(dest,frameFile),plate);
    writeFileSync(resolve(dest,starFile),glint);
    themes.set(theme,{place,plate,glint,drawIcon});
  }
  const stock=themes.get(theme);
  assert.equal(place,stock.place,`${theme} 对应了不同的铭牌物品`);
  const {plate,glint}=stock,icon=stock.drawIcon(id);
  const alpha=icon.data.filter((_,offset)=>offset%4===3);
  assert(alpha.includes(255) && alpha.includes(0) && alpha.every(a=>a===0 || a===255),`${id} 轮廓异常`);
  const mask=alpha.toString('base64');
  assert(!masks.has(mask),`${id} 与另一张效果牌共用剪影`);
  masks.add(mask);
  const glyph=await png(icon);
  writeFileSync(resolve(dest,iconFile),glyph);
  const high=id==='divineSword'?13:23;
  const stamps=[{input:glyph,left:31,top:12}];
  for(const s of [-1,1]) stamps.push({input:glint,left:51+s*high,top:14},{input:glint,left:51+s*26,top:36});
  const flat=await sharp(plate).composite(stamps).png().toBuffer();
  writeFileSync(resolve(dest,cardFile),flat);
  index[id]={name:entry.name,theme,place,frame:frameFile,icon:iconFile,card:cardFile,star:starFile,high};

  // Review images stay out of the asset directory. Show true size, mirrored
  // silhouette, and an enlarged crop with the actual two-tone paper behind it.
  const row=Object.keys(pools).indexOf(theme),group=pools[theme];
  const left=(group.indexOf(entry)+(columns-group.length)/2)*320,top=row*310;
  const silhouette=Buffer.alloc(icon.data.length);
  alpha.forEach((a,k)=>{silhouette[k*4+3]=a;});
  proof.push({input:await zoom(glyph,4),left:left+74,top:top+12},
    {input:glyph,left:left+68,top:top+208},
    {input:await sharp(glyph).flop().png().toBuffer(),left:left+138,top:top+208},
    {input:await sharp(silhouette,{raw:icon.raw}).png().toBuffer(),left:left+208,top:top+208});
  details.push({input:await sharp(flat).extract({left:21,top:6,width:63,height:52})
    .resize(315,260,{kernel:'nearest'}).png().toBuffer(),left:left+2,top:row*265+2});
}
assert.deepEqual([...themes.keys()].sort(),Object.keys(pools).sort(),'环境覆盖不完整');
writeFileSync(resolve(dest,'index.json'),JSON.stringify(index,null,2)+'\n');
const board=height=>sharp({create:{width,height,channels:4,background:'#111327'}});
const light=await sharp({create:{width,height:95,channels:4,background:'#eee6d9'}}).png().toBuffer();
const rows=themes.size;
const strips=Array.from({length:rows},(_,i)=>({input:light,top:i*310+185,left:0}));
await board(rows*310-10).composite([...strips,...proof])
  .png().toFile(resolve(review,'marks-check.png'));
await board(rows*265).composite(details).png().toFile(resolve(review,'marks.png'));
console.log(`PASS ${themes.size} 个环境，${masks.size} 个独立剪影，${dest}`);
