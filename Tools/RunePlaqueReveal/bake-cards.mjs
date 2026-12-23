import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {papers} from './Art/cards.mjs';
import {paperArt} from './Art/paper.mjs';
import {sharp} from './art.mjs';

const here=dirname(fileURLToPath(import.meta.url));
const assets=resolve(here,'../../RoguelikeSystem/RunePlaques/Assets');
const dest=resolve(here,'Textures'),review=resolve(here,'../../.vissandbox/rune-reveal');
const data=JSON.parse(readFileSync(resolve(here,'../RunePlaqueBalance/environments.json'),'utf8'));
// 仅录入效果的条目没有图稿。其余条目仍须严格通过资源完整性检查。
const withArt=items=>items.filter(e=>!e.effectOnly);
const pools=Object.fromEntries(Object.entries(data.pools).map(([key,items])=>[key,withArt(items)]));
const prismatic=withArt(data.prismatic??[]);
const {effects}=JSON.parse(readFileSync(resolve(here,'../RunePlaqueBalance/formless.json'),'utf8'));
assert.deepEqual(papers.map(({theme,id})=>`${theme}:${id}`).sort(),Object.entries(pools).flatMap(([theme,entries])=>
  entries.map(({id})=>`${theme}:${id}`)).sort(),'像素稿与环境池不一致，未启用的效果也要有图标');
const groups={...pools,Prismatic:prismatic,Formless:effects};
const masks=new Set(),themes=new Map(),index={},proof=[],details=[];
const columns=5,width=columns*320;
// F4 与环境牌压缩包沿用原顺序。图鉴另收录棱彩、无相，包括未启用的效果。
const cards=[...papers];
for(const [theme,place] of [['Prismatic','棱彩'],['Formless','无相']]) {
  for(const {id} of groups[theme]) cards.push({theme,place,id});
}
const rowsOf=group=>Array.from({length:Math.ceil(group.length/columns)},(_,n)=>group.slice(n*columns,(n+1)*columns));
const environmentRows=Object.values(pools).flatMap(rowsOf);
const rows=[...environmentRows,...rowsOf(prismatic),...rowsOf(effects)];
for(const dir of ['Icons','Frames','Cards','Stars']) mkdirSync(resolve(dest,dir),{recursive:true});
mkdirSync(review,{recursive:true});
mkdirSync(resolve(assets,'Icons'),{recursive:true});
const png=({data,raw})=>sharp(data,{raw}).png().toBuffer();
const zoom=(image,factor)=>sharp(image).resize({width:43*factor,kernel:'nearest'}).png().toBuffer();

// Match FNA's integer Color.FromNonPremultiplied and AlphaBlend on the opaque
// paper. Generic straight-alpha PNG composition can round either channel by 1.
function stamp(frame,layer,left,top,blank) {
  const {width,height}=layer.raw;
  for(let y=0;y<height;y++) for(let x=0;x<width;x++) {
    const src=4*(y*width+x),dst=4*((y+top)*frame.raw.width+x+left);
    const a=layer.data[src+3];
    if(!a) continue;
    // 闪星只能落在未印图案的底色上，含不进入 F4 的棱彩和无相。
    if(blank) assert.equal(frame.data.readUInt32BE(dst),blank.data.readUInt32BE(dst),'闪星遮住了图案');
    assert.equal(frame.data[dst+3],255,'图案应落在不透明的牌底内');
    for(let c=0;c<3;c++) frame.data[dst+c]=Math.floor(layer.data[src+c]*a/255)
      +Math.round(frame.data[dst+c]*(255-a)/255);
  }
}

for(const {id,place,theme} of cards) {
  const entry=groups[theme].find(c=>c.id===id);
  assert(entry && !index[id],`缺少效果或效果 ID 重复：${id}`);
  const palette=theme==='Prismatic'?'Prismatic-'+id:theme;
  const frameFile=`Frames/${palette}.png`,iconFile=`Icons/${id}.png`,cardFile=`Cards/${id}.png`,starFile=`Stars/${palette}.png`;
  if(!themes.has(palette)) {
    const {data:item,info}=await sharp(resolve(assets,`${place}铭牌.png`))
      .ensureAlpha().raw().toBuffer({resolveWithObject:true});
    assert.deepEqual([info.width,info.height],[32,32]);
    const {frame,star,drawIcon,iconInks}=paperArt(item,theme,id);
    const [plate,glint]=await Promise.all([png(frame),png(star)]);
    writeFileSync(resolve(dest,frameFile),plate);
    writeFileSync(resolve(dest,starFile),glint);
    themes.set(palette,{place,frame,star,drawIcon,iconInks});
  }
  const stock=themes.get(palette);
  assert.equal(place,stock.place,`${theme} 对应了不同的铭牌物品`);
  const {frame,star,iconInks}=stock,icon=stock.drawIcon(id);
  const colors=new Set();
  for(let i=0;i<icon.data.length;i+=4) colors.add(icon.data.readUInt32BE(i));
  assert.deepEqual(colors,new Set(Object.values(iconInks).map(c=>c.readUInt32BE())),id+' 只能用亮色、暗面和透明镂空，三者都要保留');
  if(id==='sharkAmbush') {
    const reference=await sharp(resolve(here,'Art/Studies/sharkAmbushShade.png')).raw().toBuffer();
    assert(icon.data.equals(reference),'鲨鱼伏击必须与已选青色暗面稿一致');
  }
  const alpha=icon.data.filter((_,offset)=>offset%4===3);
  const coverage=alpha.map(a=>a>0?255:0);
  const mask=coverage.toString('base64');
  assert(!masks.has(mask),`${id} 与另一张效果牌共用剪影`);
  masks.add(mask);
  const glyph=await png(icon);
  // Ship the same bytes as the portable texture set. Tools/ is excluded by build.txt.
  writeFileSync(resolve(assets,iconFile),glyph);
  writeFileSync(resolve(dest,iconFile),glyph);
  const high=id==='divineSword'?13:23;
  const card={raw:frame.raw,data:Buffer.from(frame.data)};
  stamp(card,icon,31,12);
  for(const s of [-1,1]) {
    stamp(card,star,51+s*high,14,frame);
    stamp(card,star,51+s*26,36,frame);
  }
  const flat=await png(card);
  writeFileSync(resolve(dest,cardFile),flat);
  index[id]={name:entry.name,theme,place,frame:frameFile,icon:iconFile,card:cardFile,star:starFile,high};

  // Review images stay out of the asset directory. Show true size, mirrored
  // silhouette, and an enlarged crop with the actual two-tone paper behind it.
  const row=rows.findIndex(r=>r.includes(entry)),group=rows[row];
  const left=(group.indexOf(entry)+(columns-group.length)/2)*320,top=row*310;
  const silhouette=Buffer.alloc(icon.data.length);
  coverage.forEach((a,k)=>{silhouette[k*4+3]=a;});
  proof.push({input:await zoom(glyph,4),left:left+74,top:top+12},
    {input:glyph,left:left+68,top:top+208},
    {input:await sharp(glyph).flop().png().toBuffer(),left:left+138,top:top+208},
    {input:await sharp(silhouette,{raw:icon.raw}).png().toBuffer(),left:left+208,top:top+208});
  details.push({input:await sharp(flat).extract({left:21,top:6,width:63,height:52})
    .resize(315,260,{kernel:'nearest'}).png().toBuffer(),left:left+2,top:row*265+2});
}
assert.deepEqual(Object.keys(index).sort(),Object.values(groups).flat().map(c=>c.id).sort(),'铭牌覆盖不完整');
writeFileSync(resolve(dest,'index.json'),JSON.stringify(index,null,2)+'\n');
const board=height=>sharp({create:{width,height,channels:4,background:'#111327'}});
const light=await sharp({create:{width,height:95,channels:4,background:'#eee6d9'}}).png().toBuffer();
const strips=rows.map((_,i)=>({input:light,top:i*310+185,left:0}));
await board(rows.length*310-10).composite([...strips,...proof])
  .png().toFile(resolve(review,'marks-check.png'));
// 保留环境牌资源包独立的图标总览。
await board(environmentRows.length*265).composite(details.slice(0,papers.length)).png().toFile(resolve(review,'marks.png'));
await board(rows.length*265).composite(details).png().toFile(resolve(review,'marks-all.png'));
console.log(`PASS ${Object.keys(pools).length} 个环境、棱彩和无相，${masks.size} 个独立剪影，${dest}`);
