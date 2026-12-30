// 从当前清单选取帧，目录中上轮残留的文件不会出现在单文件版里。
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const dir = dirname(fileURLToPath(import.meta.url));
const root = '../../.vissandbox/rune-effect-preview/frames/';
const read = file => readFileSync(resolve(dir, file), 'utf8');
const urls = {};
function include(path) {
  const mime = path.endsWith('.webp') ? 'image/webp' : 'image/png';
  const data = readFileSync(resolve(dir, path));
  if (!data.length) throw new Error('空资源 '+path);
  urls[path] = 'data:'+mime+';base64,'+data.toString('base64');
}
const source = read(root+'catalog.js').trim();
const catalog = JSON.parse(source.slice(source.indexOf('=')+1,-1));
for (const target of catalog.targets) include(root+target.id+'.png');
for (const entry of catalog.effects) include('../../RoguelikeSystem/RunePlaques/Assets/'+entry.icon+'.png');
for (const effect of catalog.effects.flatMap(entry => entry.acts ?? [entry])) {
  const targets = effect.targets ? (effect.enemies ?? catalog.targets).map(t => t.id) : ['idle'];
  for (const target of targets) for (const variant of effect.variants ?? [null]) {
    const base = root+effect.id+'/'+target+(variant ? '-'+variant.id : '')+'/';
    const pages = Math.ceil(effect.length / ((effect.columns ?? catalog.columns) * catalog.rows));
    for (let i=0; i<pages; i++) include(base+i+'.webp');
  }
}
const scripts = [source,'window.previewFiles = '+JSON.stringify(urls)+';',read('landscape.js'),read('viewer.js')];
const html = read('index.html')
  .replace(/<a id="mode".*?<\/a>/,'FNA 离线预览')
  .replace(/<link rel="icon" href="([^"]+)">/, (_,path) => '<link rel="icon" href="'+urls[path]+'">')
  .replace('<link rel="stylesheet" href="viewer.css">', () => '<style>'+read('viewer.css')+'</style>')
  .replace(/ *<script [^>]*src="[^"]+"><\/script>/g,'')
  .replace('</body>', () => scripts.map(code => '<script>'+code+'</script>').join('\n')+'\n</body>');
const destination = resolve(dir,root,'../肉鸽特效预览.html');
writeFileSync(destination,html);
console.log('单文件预览 '+destination+'  '+(Buffer.byteLength(html)/1048576).toFixed(1)+' MiB');
