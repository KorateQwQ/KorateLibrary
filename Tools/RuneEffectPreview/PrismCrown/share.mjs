// 从本机 FNA 渲染器取得和播放器一致的预乘帧。只合成底色，不另画特效。
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { createRequire } from 'node:module';

const {values:args} = parseArgs({options:{
  target:{type:'string',default:'fishron'}, port:{type:'string',default:'53174'}, light:{type:'boolean'}, movie:{type:'boolean'},
  valley:{type:'boolean'},detail:{type:'boolean'},review:{type:'boolean'},wings:{type:'boolean'},
  fan:{type:'boolean'}, frames:{type:'string'}, ffmpeg:{type:'string',default:'ffmpeg'}
}});
if (args.wings && (args.fan || args.detail || args.movie || args.review || args.frames))
  throw new Error('--wings 固定截取展翼、过肩和收翼，不能与其他选段或镜头选项共用');
const dst = fileURLToPath(new URL(`../../../.vissandbox/${args.fan?'prism-fan':'prism-crown'}/${args.wings?'wings':'share'}/`,import.meta.url));
mkdirSync(dst,{recursive:true});
const origin = 'http://127.0.0.1:'+Number(args.port);
const catalog = JSON.parse((await (await fetch(origin+'/catalog.js')).text()).trim()
    .replace(/^window.previewCatalog = /,'').replace(/;$/,''));
const scene = catalog.effects.find(e=>e.id==='prismCrown');
if (!scene) throw new Error('运行中的预览器没有虹冕，请先重建实时预览。');
const target = scene.enemies.find(t=>t.id===args.target);
if (!target) throw new Error('--target 请选择 fishron 或 group');
const {width,height} = scene;
const segment = name=>scene.shots.find(s=>s.name===name);
const fan=segment('折射'),snow=segment('雪崩'),link=segment('串联');
const offset=args.fan ? fan.start : 0, length=args.fan ? fan.end-fan.start : scene.length;
const cuts = args.fan ? [[0,length]] : [[114,152],[231,335],[fan.start,fan.end],
    [snow.start+158,snow.end],[link.start+160,link.end-60]];
const frames = args.frames ?? (args.fan ? '30,39,64,103,172' : `52,124,267,${fan.start+85},${snow.start+209},${link.start+237}`);
const movie = args.movie || args.review;
const ticks = args.wings ? [...Array.from({length:105},(_,i)=>i), ...Array.from({length:61},(_,i)=>length-61+i)] :
  args.review ? cuts.flatMap(([a,b])=>Array.from({length:b-a},(_,i)=>i+a)) :
  args.movie ? Array.from({length},(_,i)=>i) : frames.split(',').map(Number);
if (ticks.some(t=>!Number.isInteger(t) || t<0 || t>=length)) throw new Error('帧号越界');
const socket = new WebSocket(origin.replace('http:', 'ws:')+'/render',{headers:{Origin:origin}});
socket.binaryType = 'arraybuffer';
const queue = [];
socket.onmessage = event => queue.shift()(new Uint32Array(event.data));
socket.onerror = e => {throw new Error(e.message)};
await once(socket,'open');
const [r,g,b] = args.light ? [197,196,207] : [25,26,36];
const suffix = (target.id==='group' ? '-group' : '')+(args.valley ? '-valley' : args.light ? '-light' : '')+(args.review ? '-review' : args.detail ? '-2x' : '');
const file = movie ? (args.fan?'Refraction':'PrismPlaque')+suffix+'.mp4' : 'sample'+suffix+'-%03d.png';
const base = new Uint32Array(width*height);
base.fill((255<<24)|(b<<16)|(g<<8)|r);
if (args.valley) {
  const require = createRequire(import.meta.url);
  const {Canvas} = require('skia-canvas');
  const valley = require('../landscape.js')(false,width,height,new Canvas(width/2,height/2));
  const ctx = new Canvas(width,height).getContext('2d');
  ctx.imageSmoothingEnabled=false;
  ctx.drawImage(valley,0,0,width,height);
  base.set(new Uint32Array(ctx.getImageData(0,0,width,height).data.buffer));
}
const rgba = new Uint32Array(base.length);
const encoder = spawn(args.ffmpeg,['-v','error','-y','-f','rawvideo','-s',`${width}x${height}`,
  '-framerate',String(catalog.fps/(args.review ? 4 : 1)),'-pix_fmt','rgba','-i','pipe:0','-an',
  ...(args.wings ? ['-vf','crop=640:360:480:296'] : args.detail ? ['-vf',`crop=iw/2:ih/2,scale=${width}:${height}:flags=bilinear`] : []),
  ...(movie ? ['-c:v','libx264','-crf','15','-preset','veryfast','-pix_fmt','yuv420p','-movflags','+faststart']
                 : ['-start_number','0','-compression_level','4']),join(dst,file)],
  {windowsHide:true,stdio:['pipe','ignore','inherit']});
const complete = once(encoder,'close');
const start = performance.now();
for (let i=0;i<ticks.length;i++) {
  const waiting = new Promise(resolve=>queue.push(resolve));
  socket.send(`${scene.id}/${target.id}/${offset+ticks[i]}`);
  const src = await waiting;
  rgba.set(base);
  for (let k=0;k<src.length;) {
    let j=src[k++];
    const n=src[k++], stop=k+n;
    if (stop>src.length || j+n>rgba.length) throw new Error('实时帧长度异常');
    while (k<stop) {
      const pixel=src[k++], m=1-(pixel>>>24)/255, bg=base[j];
      rgba[j++]=Math.min(255,(pixel&255)+Math.round((bg&255)*m)) |
          Math.min(255,(pixel>>>8&255)+Math.round((bg>>>8&255)*m))<<8 |
          Math.min(255,(pixel>>>16&255)+Math.round((bg>>>16&255)*m))<<16 | (255<<24);
    }
  }
  await new Promise((resolve,reject)=>encoder.stdin.write(new Uint8Array(rgba.buffer),err=>err?reject(err):resolve()));
  if (!movie) console.log(`${i} → ${ticks[i]}`);
}
socket.close();
encoder.stdin.end();
const [code] = await complete;
if (code!==0) throw new Error('FFmpeg 导出失败 '+code);
console.log(join(dst,file), `${ticks.length} 帧，${Math.round(performance.now()-start)} ms`);
