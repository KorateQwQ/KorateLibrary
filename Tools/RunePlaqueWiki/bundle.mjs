// 生成可单独发送的离线页。项目内的 index.html 不需要构建或本地服务。
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { changes, readProject } from '../RunePlaqueBalance/sync.mjs';

const project = readProject();
if (changes(project).some(([path])=>path===project.catalog))
  throw new Error('铭牌数据已改变，请先运行 node Tools/RunePlaqueBalance/sync.mjs');

const here = dirname(fileURLToPath(import.meta.url));
const read = file => readFileSync(resolve(here,file),'utf8');
const imageData = file => `data:image/${file.endsWith('.svg') ? 'svg+xml' : 'png'};base64,`+readFileSync(resolve(here,file)).toString('base64');
const icons = '../../RoguelikeSystem/RunePlaques/Assets/';
const files = [
  ...readdirSync(resolve(here,'art')).filter(f=>/\.(png|svg)$/.test(f) && !['horizon.png','emblems.png','book.png'].includes(f)).map(f=>'art/'+f),
  ...readdirSync(resolve(here,icons)).filter(f=>f.endsWith('铭牌.png')).map(f=>icons+f),
  '../../Drawing/Snippets/Icons/IceIcon.png',
];
const images = Object.fromEntries(files.map(file=>[file,imageData(file)]));
const scripts = [`window.codexImages = ${JSON.stringify(images)};`];
const html = read('index.html')
  .replaceAll('art/book.png',imageData('art/book.png'))
  .replace(/<link rel="stylesheet" href="([^"]+)">/g, (_,file)=>
    '<style>'+read(file).replace(/url\((art\/\w+\.png)\)/g,(_,file)=>'url('+imageData(file)+')')+'</style>')
  .replace(/<script defer src="([^"]+)"><\/script>/g,(_,file)=>{ scripts.push(read(file)); return ''; })
  .replace('</body>',()=>scripts.map(code=>`<script>${code.replaceAll(/<\/script/gi,'<\\/script')}</script>`).join('\n')+'\n</body>');
const out = resolve(here,'../../.vissandbox/rune-wiki/铭牌图鉴.html');
mkdirSync(dirname(out),{recursive:true});
writeFileSync(out,html);
console.log(`离线单页：${out} (${Math.ceil(Buffer.byteLength(html)/1024)} KiB)`);
