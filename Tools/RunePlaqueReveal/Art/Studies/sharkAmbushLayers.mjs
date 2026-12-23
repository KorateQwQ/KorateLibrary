// 独立试稿。在 KL 根目录运行 node Tools/RunePlaqueReveal/Art/Studies/sharkAmbushLayers.mjs
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {sharp} from '../../art.mjs';
import {sharkAmbush} from '../sharkAmbush.mjs';

const local=file=>fileURLToPath(new URL(file,import.meta.url));
const {data,info}=await sharp(local('../../../../RoguelikeSystem/RunePlaques/Assets/海洋铭牌.png'))
  .ensureAlpha().raw().toBuffer({resolveWithObject:true});
assert.deepEqual([info.width,info.height],[32,32]);
const sample=(x,y,alpha)=>[...data.subarray((32*y+x)*4,(32*y+x)*4+3),alpha];
const white=sample(15,9,255), mist=sample(15,9,136), sea=sample(12,8,153);
const raw={width:43,height:41,channels:4};
for(const [name,shaded] of [['sharkAmbushMist',false],['sharkAmbushShade',true]]) {
  const ink={w:white,s:shaded?sea:mist};
  const pixels=Buffer.alloc(raw.width*raw.height*4);
  sharkAmbush((x,y,key)=>{
    if(key==='.') return;
    assert(x>=0 && x<raw.width && y>=0 && y<raw.height);
    pixels.set(ink[key],(y*raw.width+x)*4);
  },shaded);
  await sharp(pixels,{raw}).png().toFile(local(name+'.png'));
}
