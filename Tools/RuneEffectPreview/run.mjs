import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { linkBloom } from './bloom.mjs';

const { values } = parseArgs({ options: {
  tml: {type:'string', default:'D:/Steam/steamapps/common/tModLoader'},
  content: {type:'string', default:'D:/Steam/steamapps/common/Terraria/Content'},
  mask: {type:'string'},
  probe: {type:'boolean', default:false}
}});
const dir = dirname(fileURLToPath(import.meta.url));
const root = resolve(dir,'../..');
const work = resolve(root,'.vissandbox/rune-effect-preview');
const project = resolve(work,'Preview.csproj');
const mode = values.probe ? 'probe' : 'frames';
mkdirSync(work,{recursive:true});
copyFileSync(resolve(dir,'Preview.csproj.txt'),project);
linkBloom(root, work);
function dotnet(...args) {
  execFileSync('dotnet', args, {cwd:root, stdio:'inherit', windowsHide:true});
}
dotnet('build',project,'-c','Release','-p:TmlPath='+resolve(values.tml),'--nologo');
dotnet(resolve(work,'bin/Release/net8.0/Preview.dll'), root, resolve(values.content), resolve(work,mode), mode,
    ...(values.mask ? [resolve(values.mask)] : []));
if (!values.probe) await import('./bundle.mjs');
