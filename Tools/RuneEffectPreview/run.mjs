import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { linkBloom } from './bloom.mjs';
import { liveInputs } from './liveInputs.mjs';

const { values } = parseArgs({ options: {
  tml: {type:'string', default:'D:/Steam/steamapps/common/tModLoader'},
  content: {type:'string', default:'D:/Steam/steamapps/common/Terraria/Content'},
  mask: {type:'string'},
  live: {type:'boolean', default:false},
  wings: {type:'boolean', default:false},
  probe: {type:'boolean', default:false}
}});
if (values.wings && (values.live || values.probe || values.mask)) throw new Error('--wings 需要单独运行');
if (values.live && (values.probe || values.mask)) throw new Error('--live 不能和 --probe 或 --mask 一起使用');
const dir = dirname(fileURLToPath(import.meta.url));
const root = resolve(dir,'../..');
const work = resolve(root,values.live ? '.vissandbox/rune-effect-live' : '.vissandbox/rune-effect-preview');
const project = resolve(work,'Preview.csproj');
const mode = values.live ? 'live' : values.wings ? 'wings' : values.probe ? 'probe' : 'frames';
if (values.live) process.env.KL_RUNE_PREVIEW_INPUTS = liveInputs(dir);
mkdirSync(work,{recursive:true});
copyFileSync(resolve(dir,'Preview.csproj.txt'),project);
linkBloom(root, work);
function dotnet(...args) {
  execFileSync('dotnet', args, {cwd:root, stdio:'inherit', windowsHide:true});
}
dotnet('build',project,'-c','Release','-p:TmlPath='+resolve(values.tml),'--nologo');
dotnet(resolve(work,'bin/Release/net8.0/Preview.dll'), root, resolve(values.content), resolve(work,mode), mode,
    ...(values.live ? ['http://127.0.0.1:53174'] : values.mask ? [resolve(values.mask)] : []));
if (mode === 'frames') await import('./bundle.mjs');
