import { execFileSync, fork } from 'node:child_process';
import { once } from 'node:events';
import { closeSync, mkdirSync, openSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { editorServer } from './server.mjs';
import { root } from './sync.mjs';

const { values } = parseArgs({
  args: process.argv.slice(2).map(arg => arg.replace(/^-Port$/i, '--port').replace(/^-NoBrowser$/i, '--no-browser')),
  options: { port: { type: 'string', default: '8776' }, 'no-browser': { type: 'boolean' }, compare: { type: 'boolean' } },
});
const port = Number(values.port);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('端口必须是 1～65535 的整数。');
const url = 'http://127.0.0.1:' + port + '/';

if (process.send) {
  // 让服务直接绑定端口，两个启动器同时打开也只会保留一个服务。
  const server = editorServer();
  server.once('error', error => {
    if (error.code !== 'EADDRINUSE') throw error;
    process.send('occupied');
  });
  server.listen(port, '127.0.0.1', () => process.send('ready'));
} else {
  const dir = join(root, '.vissandbox/rune-plaque-balance');
  mkdirSync(dir, { recursive: true });
  const log = join(dir, port + '.error.log');
  const fd = openSync(log, 'a');
  const child = fork(new URL(import.meta.url), process.argv.slice(2), {
    detached: true, windowsHide: true, stdio: ['ignore', 'ignore', fd, 'ipc'],
  });
  closeSync(fd);
  const [status] = await Promise.race([once(child, 'message'), once(child, 'exit')]);
  if (status !== 'ready' && status !== 'occupied') throw new Error('启动失败，请查看 ' + log);
  child.disconnect();
  child.unref();

  const response = await fetch(url + 'api/info', { redirect: 'error', signal: AbortSignal.timeout(3000) });
  const info = response.ok && response.headers.get('content-type')?.startsWith('application/json') && await response.json();
  if (info.tool !== 'kl-rune-plaque-balance' || resolve(info.root) !== resolve(root))
    throw new Error('端口 ' + port + ' 已被其他程序占用，请用 -Port 指定其他端口。');
  const page = values.compare ? url+'compare' : url;
  if (values.compare && !(await fetch(page,{redirect:'error',signal:AbortSignal.timeout(3000)})).ok)
    throw new Error('当前端口仍在运行旧版编辑器，请重启服务或用 -Port 指定其他端口。');
  console.log(page);
  if (!values['no-browser']) execFileSync('rundll32.exe', ['url.dll,FileProtocolHandler', page], { windowsHide: true });
}
