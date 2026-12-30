import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// 只比较宿主编译或载入时固定的内容。网页按请求读取，录像、对照图不参与重启。
export function liveInputs(dir) {
  const files = readdirSync(dir,{recursive:true}).map(p=>p.replaceAll('\\','/')).filter(p=>
    /\.(cs\.txt|png|json|xnb)$/i.test(p) && !/(^|\/)(Reference|Examples|Shader)\//.test(p) &&
    !p.endsWith('.source.json') && p!=='StarPatrol/Original/Host.cs.txt');
  files.push('Preview.csproj.txt','run.mjs','bloom.mjs','liveInputs.mjs',
    '../EffectLab/FlameJet.cs.txt','../EffectLab/FlameGather.cs.txt','../EffectLab/Assets/JetFlow.png',
    '../EffectLab/Assets/FlameJet.xnb','../EffectLab/Assets/FlameGather.xnb',
    '../EffectLab/ImpactSpikes.cs.txt','../EffectLab/Assets/ImpactStreaks.png','../EffectLab/Assets/ImpactSpikes.xnb',
    '../../Drawing/DrawSystem.cs','../../Drawing/RenderHelper.cs','../../Drawing/DrawHelper.Effects.cs',
    '../../Drawing/LayerDrawRequestSystem.cs','../../RoguelikeSystem/RunePlaques/RunePlaqueVisual.cs',
    '../../RoguelikeSystem/RunePlaques/Assets/RunePlaqueParticles.png',
    '../../RoguelikeSystem/RunePlaques/Assets/腐化铭牌.png',
    '../../Effects/Content/Bloom.xnb','../../Effects/Content/ReColor.xnb','../../Effects/Tex/PerlinX.png',
    '../../Effects/Tex/Trail/T_Trail73.PNG','../../Effects/Tex/Trail/T_VFX_Trail_1.PNG',
    '../../Effects/Tex/Sparkle/Cross.png','../../Effects/Tex/Burst/T_Circle_03.PNG','../../Effects/Tex/Burst/144839pgy7wrtr2g79w2g2.png');
  const hash=createHash('sha256');
  for (const name of files.sort()) {
    const data=readFileSync(resolve(dir,name));
    hash.update(`${name}\0${data.length}\0`).update(data);
  }
  return hash.digest('hex');
}
