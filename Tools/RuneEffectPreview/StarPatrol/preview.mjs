// Standalone baseline. Nothing here starts the HTML preview server.
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const here = dirname(fileURLToPath(import.meta.url));
const work = resolve(here, '../../../.vissandbox/star-patrol');
const { values } = parseArgs({ options: {
  tml: { type: 'string', default: process.env.TmlPath || 'D:/Steam/steamapps/common/tModLoader' },
  content: { type: 'string', default: process.env.TERRARIA_CONTENT || 'D:/Steam/steamapps/common/Terraria/Content' },
  check: { type: 'boolean' },
  frames: { type: 'string' },
  movie: { type: 'boolean' },
  python: { type: 'string', default: 'python' },
  ffmpeg: { type: 'string', default: 'ffmpeg' }
}});
const { check, frames, movie } = values;
if ([check, frames !== undefined, movie].filter(Boolean).length > 1) {
  throw Error('请只选 --check、--frames 或 --movie 其中一项');
}
const tml = resolve(values.tml), content = resolve(values.content);
const probes = ['44', '57', '96', '181', '445', '600', '659'];
const ticks = frames === undefined ? probes : frames.split(',');
if (!ticks.every(x => /^(0|[1-9][0-9]{0,2})$/.test(x) && Number(x) < 660)) {
  throw Error('帧号范围为 0 至 659，多个帧号用英文逗号分隔');
}
for (const path of [resolve(tml, 'Libraries/FNA/1.0.0/FNA.dll'), resolve(tml, 'Libraries/Native/Windows/FNA3D.dll'),
    resolve(content, 'Images/Armor_Head_5.xnb'), resolve(content, 'Images/Armor/Armor_5.xnb'),
    resolve(content, 'Images/Armor_Legs_5.xnb')]) {
  if (!existsSync(path)) throw Error('找不到 ' + path + '，请检查 --tml 和 --content');
}
mkdirSync(work, { recursive: true });
const project = resolve(work, 'StarPatrol.csproj');
copyFileSync(resolve(here, 'Original/StarPatrol.csproj.txt'), project);
const opt = { cwd: work, stdio: 'inherit', windowsHide: true, env: { ...process.env, TERRARIA_CONTENT: content } };
const run = (...args) => execFileSync('dotnet', [resolve(work, 'bin/Release/net8.0/StarPatrol.dll'), ...args], opt);
if (check) execFileSync(process.execPath, [resolve(here, 'Pixel/bake.mjs'), '--check'], opt);
execFileSync('dotnet', ['build', project, '-c', 'Release', '--nologo', '-p:TmlPath=' + tml], opt);
if (check || frames !== undefined) {
  if (check) run('check');
  run(...ticks);
  for (const t of ticks) {
    const png = readFileSync(resolve(work, 'F' + t + '.png'));
    if (png.readUInt32BE(16) !== 1920 || png.readUInt32BE(20) !== 1080) throw Error('导出失败 F' + t);
  }
  console.log('巡星已导出 ' + ticks.join(', ') + ' → ' + work);
} else if (movie) {
  execFileSync(values.python, [resolve(here, 'Original/Sound.py')], opt);
  run('movie', values.ffmpeg, 'fx.wav', 'StarPatrol.mp4');
  console.log(resolve(work, 'StarPatrol.mp4'));
} else run();
