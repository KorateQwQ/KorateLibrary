// 只编译指定的预览材质，不改正式游戏的 Shader。
import {execFileSync} from 'node:child_process';
import {copyFileSync, mkdirSync, readdirSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const dir = dirname(fileURLToPath(import.meta.url));
const stage = resolve(dir,'../../.vissandbox/rune-effect-preview/compiler');
const effects = resolve(dir,'../../Effects');
mkdirSync(stage,{recursive:true});
for (const item of readdirSync(effects).filter(s => s.endsWith('.dll') || s==='XNBCompiler.exe'))
  copyFileSync(resolve(effects,item),resolve(stage,item));
const compile = resolve(stage,'BuildWave.exe');
const options = {cwd:stage, stdio:'inherit', windowsHide:true, timeout:30000};
execFileSync(resolve(process.env.WINDIR,'Microsoft.NET/Framework/v4.0.30319/csc.exe'),
    ['/nologo','/platform:x86','/out:'+compile,resolve(dir,'Shader/BuildWave.cs.txt')],options);
const sources = process.argv.includes('--impact') ? ['../EffectLab/Assets/ImpactSpikes'] :
  process.argv.includes('--gather') ? ['../EffectLab/Assets/FlameGather'] :
  process.argv.includes('--jet') ? ['../EffectLab/Assets/FlameJet'] :
  process.argv.includes('--cannon') ? ['Draco/CannonPulse'] :
  process.argv.includes('--draco') ? ['../EffectLab/Assets/FlameGather','../EffectLab/Assets/FlameJet'] : ['BiteWave','BlackSun'];
for (const name of sources) {
  execFileSync(compile,[resolve(stage,'XNBCompiler.exe'),resolve(dir,name+'.fx'),stage],options);
  copyFileSync(resolve(stage,name.split('/').at(-1)+'.xnb'),resolve(dir,name+'.xnb'));
  console.log('已编译预览 Shader，输出 '+name+'.xnb');
}
