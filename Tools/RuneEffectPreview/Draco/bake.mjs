// 一个字符对应一格原画。留出一格深色外轮廓，按巡星的 2×2 世界像素写入 PNG。
import {readFileSync,writeFileSync} from 'node:fs';
import {crc32,deflateSync,inflateSync} from 'node:zlib';
import assert from 'node:assert/strict';
const file = name => new URL(name,import.meta.url);
const {inks,parts}=JSON.parse(readFileSync(file('pixels.json'),'utf8'));
function bake(name,parts,width,height,lights) {
  const stride=width*4+1, raw=Buffer.alloc(height*stride);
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
  if(lights) {
    for(let j=0;j<56;j++) for(let i=0;i<56;i++) {
      const d=((i-27.5)**2+(j-27.5)**2)/(28**2);
      pixel(200+i,4+j,'ffffff',Math.round(255*Math.max(0,Math.exp(-5.5*d)-.005)));
    }
    // 取中心一像素放大成星点，外围一圈保证线性采样不会混入透明色。
    for(let y=0;y<3;y++) for(let x=197;x<200;x++) pixel(x,y,'ffffff');
  }
  const dword=n=>{ const b=Buffer.alloc(4); b.writeUInt32BE(n); return b; };
  function chunk(tag,body){
    const bytes=Buffer.concat([Buffer.from(tag),body]);
    return Buffer.concat([dword(body.length),bytes,dword(crc32(bytes))]);
  }
  const png=Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),
    chunk('IHDR',Buffer.concat([dword(width),dword(height),Buffer.from([8,6,0,0,0])])),
    chunk('IDAT',deflateSync(raw,{level:9})),chunk('IEND',Buffer.alloc(0))]);
  if(process.argv.includes('--check')) {
    const saved=readFileSync(file(name));
    assert(saved.subarray(0,33).equals(png.subarray(0,33)));
    assert(inflateSync(saved.subarray(41,41+saved.readUInt32BE(33))).equals(raw));
  } else writeFileSync(file(name),png);
  console.log(name,Object.keys(parts).length,'件像素部件',width,height);
}
bake('Draco.png',parts,256,136,true);
// 每张画共用同一组额角和眼睛。先拼原画再描外轮廓，鼻梁接缝处不描边。
const {crown,frames}=JSON.parse(readFileSync(file('cannon.json'),'utf8'));
const heads={};
assert.equal(crown.length,32);
assert.equal(frames.length,12);
assert.equal(new Set(frames.map(f=>f.rows.join('/'))).size,frames.length);
for(const [i,frame] of frames.entries()) {
  const rows=[...crown,...frame.rows];
  assert.equal(rows.length,42);
  assert(rows.every(r=>r.length<=33));
  assert(!Object.hasOwn(heads,frame.name));
  // 37×46 格，四周在描边外各留一格，避免旋转时采到相邻帧。
  heads[frame.name]={at:[1+i*37,1],rows};
}
bake('Cannon.png',heads,74*frames.length,92,false);

// 终点的拇爪完全藏在掌后，只有三枚主爪需要独立于指节绘制。
const poses=['claw.json','claw-palm.json'];
const order=['wrist','far','thumb','middle','near','palm'];
const turned=[...order,'farNail','middleNail','nearNail'];
const hand={};
for(const [row,source] of poses.entries()) {
  const pieces=JSON.parse(readFileSync(file(source),'utf8'));
  const parts=row===0 ? order : turned;
  assert.deepEqual(Object.keys(pieces).sort(),[...parts].sort());
  if(row===1) {
    // 落爪时刀光遮住指背，在合成前核对金爪的露出量。
    const area=name=>pieces[name].rows.join('').replaceAll('.','').length;
    assert(!/[dogyj]/.test(pieces.thumb.rows.join('')),'收势时拇爪藏在掌后，只保留蓝色指节');
    const near=area('nearNail');
    assert(near>0 && near<Math.min(area('farNail'),area('middleNail'))*.7,'近指只从指节侧面露出一小截金爪');
  }
  for(const [i,name] of parts.entries()) {
    const {at:[x,y],rows}=pieces[name];
    assert(x>=2 && y>=2 && x+Math.max(...rows.map(r=>r.length))<=66 && y+rows.length<=58);
    hand[source+'/'+name]={at:[68*i+x-1,60*row+y-1],rows};
  }
}
bake('Claw.png',hand,136*turned.length,120*poses.length,false);
