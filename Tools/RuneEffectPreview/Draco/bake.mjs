// 一个字符对应一格原画。留出一格深色外轮廓，按巡星的 2×2 世界像素写入 PNG。
import {readFileSync,writeFileSync} from 'node:fs';
import {crc32,deflateSync,inflateSync} from 'node:zlib';
import assert from 'node:assert/strict';
const file = name => new URL(name,import.meta.url);
const {inks,parts}=JSON.parse(readFileSync(file('pixels.json'),'utf8'));
const width=256, height=136, stride=width*4+1, raw=Buffer.alloc(height*stride);
const occupied = new Set();
function pixel(x,y,ink,alpha=255) {
  assert(x>=0&&x<width&&y>=0&&y<height&&!occupied.has(y*width+x));
  occupied.add(y*width+x);
  const at=y*stride+1+x*4;
  raw.writeUIntBE(parseInt(ink,16),at,3);
  raw[at+3]=alpha;
}
for(const {at:[x,y],rows} of Object.values(parts)) {
  const w=Math.max(...rows.map(r=>r.length));
  const at=(a,b)=>rows[b]?.[a]??'.';
  for(let j=-1;j<=rows.length;j++) for(let i=-1;i<=w;i++) {
    let key=at(i,j);
    if(key==='.'&&[at(i+1,j),at(i-1,j),at(i,j+1),at(i,j-1)].some(k=>k!=='.')) key='k';
    if(key==='.') continue;
    assert(inks[key],key);
    for(let v=0;v<2;v++) for(let u=0;u<2;u++) pixel(2*(x+i+1)+u,2*(y+j+1)+v,inks[key]);
  }
}
// 辉光供独立的叠色层使用，不参与实体采样。
for(let j=0;j<56;j++) for(let i=0;i<56;i++) {
  const d=((i-27.5)**2+(j-27.5)**2)/(28**2);
  pixel(200+i,4+j,'ffffff',Math.round(255*Math.max(0,Math.exp(-5.5*d)-.005)));
}
pixel(197,0,'ffffff');
const dword=n=>{ const b=Buffer.alloc(4); b.writeUInt32BE(n); return b; };
function chunk(tag,body){
  const bytes=Buffer.concat([Buffer.from(tag),body]);
  return Buffer.concat([dword(body.length),bytes,dword(crc32(bytes))]);
}
const png=Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),
  chunk('IHDR',Buffer.concat([dword(width),dword(height),Buffer.from([8,6,0,0,0])])),
  chunk('IDAT',deflateSync(raw,{level:9})),chunk('IEND',Buffer.alloc(0))]);
if(process.argv.includes('--check')) {
  const saved=readFileSync(file('Draco.png'));
  assert(saved.subarray(0,33).equals(png.subarray(0,33)));
  assert(inflateSync(saved.subarray(41,41+saved.readUInt32BE(33))).equals(raw));
} else writeFileSync(file('Draco.png'),png);
console.log('天龙座',Object.keys(parts).length,'件像素部件',width,height);
