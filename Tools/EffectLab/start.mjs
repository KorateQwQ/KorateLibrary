import {execFileSync, spawn} from 'node:child_process';
import {copyFileSync, mkdirSync, openSync, closeSync, readFileSync, writeFileSync, statSync, readdirSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
import {linkBloom} from '../RuneEffectPreview/bloom.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..'), work = resolve(root, '.vissandbox/effect-lab');
const url = 'http://127.0.0.1:53175/';
const crown = 'Tools/RuneEffectPreview/PrismCrown/';
const files = [ ...readdirSync(here).filter(f=>f.endsWith('.txt')).map(f=>'Tools/EffectLab/'+f),
  ...readdirSync(resolve(root,crown)).filter(f=>f.endsWith('.cs.txt') || f==='Optics.png').map(f=>crown+f),
  'Tools/RuneEffectPreview/Bloom.cs.txt','Tools/RuneEffectPreview/bloom.mjs',
  ...['DrawSystem','LayerDrawRequestSystem','DrawHelper.Effects','RenderHelper'].map(f=>'Drawing/'+f+'.cs'),
  'Effects/Content/Bloom.xnb','Effects/Content/ReColor.xnb',
  ...readdirSync(resolve(here,'Assets')).filter(f=>/\.(png|xnb)$/i.test(f)).map(f=>'Tools/EffectLab/Assets/'+f)];
const revision = files.map(f => statSync(resolve(root, f)).mtimeMs).join('-');
const info = async () => {
  const res = await fetch(url+'info',{signal:AbortSignal.timeout(2000)}).catch(e=>{
    if (e.cause?.code !== 'ECONNREFUSED') throw e;
    return null;
  });
  if (res === null) return null;
  const data = await res.json();
  if (data.name !== 'KL.EffectLab') throw Error('53175 已被其他程序占用');
  return data;
};
mkdirSync(work, {recursive:true});
const running = await info();
if (running && (running.revision !== revision || process.argv.includes('--stop'))) {
  writeFileSync(resolve(work,'stop'),'');
  const end = Date.now()+6000;
  while (await info()) {
    if (Date.now() > end) throw Error('上一个预览尚未退出');
    await delay(150);
  }
}
if (process.argv.includes('--stop')) process.exit(0);
if (running?.revision !== revision) {
  copyFileSync(resolve(here,'Preview.csproj.txt'),resolve(work,'Preview.csproj'));
  linkBloom(root,work);
  execFileSync('dotnet',['build','Preview.csproj','-c','Release','--nologo'],{cwd:work,windowsHide:true,stdio:'inherit'});
  const log = resolve(work,'server.log'), fd = openSync(log,'w');
  const host = spawn('dotnet',['bin/Release/net8.0/Preview.dll',root,work,revision],
    {cwd:work,windowsHide:true,detached:true,stdio:['ignore',fd,fd]});
  closeSync(fd);
  host.unref();
  const end = Date.now()+30000;
  while (!(await info())) {
    if (host.exitCode !== null || Date.now()>end) throw Error(readFileSync(log,'utf8'));
    await delay(120);
  }
}
console.log(url);
