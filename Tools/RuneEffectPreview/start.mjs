import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, openSync, closeSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { Socket } from 'node:net';
import { liveInputs } from './liveInputs.mjs';

const dir = dirname(fileURLToPath(import.meta.url));
const work = resolve(dir,'../../.vissandbox/rune-effect-live');
const url = 'http://127.0.0.1:53174/';
const inputs = liveInputs(dir);
const listening = () => new Promise(resolve => {
  const socket = new Socket();
  socket.once('error', error => {
    if (error.code !== 'ECONNREFUSED') throw error;
    resolve(false);
  });
  socket.connect(53174,'127.0.0.1',()=>{ socket.end(); resolve(true); });
});
async function verify() {
  const response=await fetch(url+'catalog.js',{signal:AbortSignal.timeout(3000)});
  if (!response.ok || !(await response.text()).startsWith('window.previewCatalog = '))
    throw new Error('端口已被其他程序使用 '+url);
  return response.headers.get('X-KL-Preview-Inputs');
}
if (await listening() && (await verify() !== inputs || process.argv.includes('--restart'))) {
  console.log('正在重新构建实时预览…');
  writeFileSync(resolve(work,'live/stop'),'');
  const deadline=Date.now()+5000;
  while (await listening()) {
    if (Date.now()>deadline) throw new Error('上次预览仍未退出');
    await delay(100);
  }
}
if (!await listening()) {
  mkdirSync(work,{recursive:true});
  const log=resolve(work,'server.log');
  const fd=openSync(log,'w');
  const child=spawn(process.execPath,['run.mjs','--live'],{
    cwd:dir,windowsHide:true,detached:true,stdio:['ignore',fd,fd]
  });
  closeSync(fd);
  child.unref();
  const deadline=Date.now()+60000;
  while (!await listening()) {
    if (child.exitCode!==null || Date.now()>deadline) {
      if (existsSync(log)) console.error(readFileSync(log,'utf8'));
      throw new Error('启动失败，请查看 '+log);
    }
    await delay(150);
  }
}
if (await verify() !== inputs) throw new Error('启动期间预览输入发生变化，请重新运行启动实时预览。');
console.log(url);
