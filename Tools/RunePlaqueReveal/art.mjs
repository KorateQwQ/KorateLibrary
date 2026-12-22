// Only the preview host loads these layers. All typography and motion stay in FNA.
import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { homedir } from 'node:os';

const runtime = resolve(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node');
const require = createRequire(existsSync(resolve(runtime,'node_modules/sharp')) ? resolve(runtime,'package.json') : import.meta.url);
export const sharp = require('sharp');

// A native-size crop of the FNA comparison, not a separately composed mock-up.
export async function cropComparison(output) {
  await sharp(resolve(output,'compare-1920-1.png')).extract({left:340,top:180,width:1240,height:748})
    .png().toFile(resolve(output,'compare.png'));
}

const svg = (w,h,body,scale=2) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w*scale}" height="${h*scale}" viewBox="0 0 ${w} ${h}">${body}</svg>`);
const many = (n,draw) => Array.from({length:n},(_,i)=>draw(i)).join('');
const glint = 'M0 -10Q1 -1 8 0 1 1 0 10 -1 1 -8 0 -1 -1 0 -10Z';
function random(seed) {
  return () => ((seed = Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}

function landscape() {
  const r=random(82);
  let scene=`<defs>
    <linearGradient id="sky" x2="0" y2="1"><stop stop-color="#050a20"/><stop offset=".37" stop-color="#213c71"/><stop offset=".63" stop-color="#8c78ae"/><stop offset=".7" stop-color="#e9a0a3"/><stop offset=".71" stop-color="#4f5185"/><stop offset="1" stop-color="#080f25"/></linearGradient>
    <radialGradient id="mist"><stop stop-color="#58ccff" stop-opacity=".42"/><stop offset="1" stop-color="#53aaff" stop-opacity="0"/></radialGradient>
    <linearGradient id="veil" x2="0" y2="1"><stop stop-color="#70c3ff" stop-opacity="0"/><stop offset=".7" stop-color="#8f80ff" stop-opacity=".045"/><stop offset="1" stop-color="#57eff7" stop-opacity=".16"/></linearGradient>
  </defs><rect width="960" height="540" fill="url(#sky)"/><ellipse cx="616" cy="216" rx="450" ry="150" fill="url(#mist)"/>`;
  for(let i=0;i<5;i++) scene+=`<path transform="translate(${i*12} ${i*8})" d="M-80 0H960V${50+i*12}C680 180 750 40 440 194S72 30 -80 143Z" fill="url(#veil)"/>`;
  scene+=many(1250,()=>`<circle fill="#e3ecff" opacity="${.14+.59*r()}" cx="${960*r()}" cy="${r()*320}" r="${r()**4+.32}"/>`);
  for(let i=0;i<4;i++) {
    const level=[256,288,326,354][i];let ridge='';
    for(let x=-12;x<=980;x+=4){
      const y=level-54*Math.cos(x*.013+i)+19*Math.cos(x*.035+i)-26*Math.sin(x*.006+3*i)+r()*8;
      ridge+=`${x},${Math.min(380,Math.round(y))} `;
    }
    scene+=`<polygon points="0,383 ${ridge} 960,383" fill="${['#585584','#3a4376','#263763','#172849'][i]}"/>`;
  }
  scene+=`<ellipse cx="480" cy="395" rx="450" ry="110" fill="url(#mist)"/>`;
  scene+=many(830,()=>{const y=r()**2*142;return `<rect x="${r()*960}" y="${y+383}" width="${r()*35+2}" height="1" fill="#bce4fc" opacity="${.16*r()+.02}"/>`});
  for(const side of [false,true]) {
    scene+=`<g${side?' transform="translate(960) scale(-1 1)"':''}>`;
    for(let i=0;i<3;i++) {
      let shore='', trees='';
      const end=367-i*49+(side?37:0);
      for(let x=-5;x<end;x+=2+Math.floor(r()*5)) {
        const u=x/end;
        const y=280+58*i+u*(112-9*i)+(1-u)*Math.sin(x*.035-i+(side?2:0))*17+r()*3;
        const h=(1-u*.93)*(28+r()**2*(65+i*34));
        shore+=`${x},${y} `;
        trees+=`M${x} ${y-h}l${h*.085} ${h*.48} -${h*.04} -${h*.02} ${h*.092} ${h*.34} -${h*.055} -${h*.02} ${h*.09} ${h*.27}H${x-h*.17}l${h*.09} -${h*.27} -${h*.055} ${h*.02} ${h*.09} -${h*.34} -${h*.04} ${h*.02}Z `;
      }
      scene+=`<g fill="${['#172447','#0d1934','#080f24'][i]}"><path d="${trees}"/><polygon points="${shore} ${end+25},${400+i*49} ${end-110},${409+i*49} ${end-204},540 0,540"/></g>`;
    }
    scene+='</g>';
  }
  scene+=`<linearGradient id="falloff" x2="0" y2="1"><stop stop-color="#090e23" stop-opacity="0"/><stop offset="1" stop-color="#05091b" stop-opacity=".95"/></linearGradient><rect y="350" width="960" height="190" fill="url(#falloff)"/>`;
  return svg(960,540,scene,1);
}

function plate(tint,deep,back=false) {
  const r=random(37);
  const rim='M23 2H361L382 23V489L361 510H23L2 489V23Z';
  const corners=many(4,i=>`<g transform="translate(${i%2?384:0} ${i>1?512:0}) scale(${i%2?-1:1} ${i>1?-1:1})">
    <path d="M10 99V27L27 10H100M15 57V30L30 15H56M12 139V119" fill="none" stroke="url(#edge)" stroke-width="1.2"/>
    <path d="M10 69 7 61 10 42 13 61ZM69 10 61 7 42 10 61 13ZM18 18 38 6 22 22 6 38Z" fill="${tint}"/>
    <path transform="translate(28 28) scale(.6)" d="${glint}" fill="#fff7e5"/></g>`);
  const stars=many(back?170:90,()=>`<circle cx="${16+r()*352}" cy="${16+r()*(back?480:187)}" r="${r()**2*1.25+.45}" fill="white" opacity="${.18+r()*.48}"/>`);
  const lines=many(12,i=>`<path d="M${28+i*5} 40Q192 ${294-i*7} ${356-i*5} 40" fill="none" stroke="${tint}" opacity=".048"/>`);
  const gem=`<path d="M97 10H164L192 24 220 10H287M166 10 192 18 218 10" fill="none" stroke="${tint}" stroke-width="1"/><path fill="${tint}" d="M182 10 192 3 202 10 192 19Z"/><path fill="white" d="M187 10 192 6 197 10 192 14Z"/>`;
  const bottom=back?`<g transform="translate(192 256)">
    <path d="M0 -205 160 0 0 205 -160 0Z M0 -186 143 0 0 186 -143 0Z" fill="none" stroke="${tint}" opacity=".48"/>
    <circle r="102" stroke="${tint}" stroke-width="2" fill="none"/>
    <path d="${glint}" transform="scale(12 17)" fill="url(#edge)"/><path d="${glint}" transform="scale(9 13)" fill="#151935"/>
    <path d="${glint}" transform="scale(5 7)" fill="url(#edge)"/></g>`:
    `<path d="M45 445H339 M48 271H139M245 271H336" stroke="url(#line)"/><path d="M137 271l6 -3 6 3 -6 3ZM235 271l6 -3 6 3 -6 3Z" fill="${tint}"/>`;
  return svg(384,512,`<defs>
    <linearGradient id="fill" x2="0" y2="1"><stop stop-color="${deep}"/><stop offset=".58" stop-color="#101429"/><stop offset=".83" stop-color="#0e1327"/><stop offset="1" stop-color="${deep}"/></linearGradient>
    <radialGradient id="glow"><stop stop-color="${tint}" stop-opacity=".32"/><stop offset="1" stop-color="${tint}" stop-opacity="0"/></radialGradient>
    <linearGradient id="edge" x2=".68" y2="1"><stop stop-color="#fff3c3"/><stop offset=".29" stop-color="${tint}"/><stop offset=".51" stop-color="#d6c5ff"/><stop offset=".78" stop-color="${tint}"/><stop offset="1" stop-color="#fff3c3"/></linearGradient>
    <linearGradient id="line"><stop stop-color="${tint}" stop-opacity="0"/><stop offset=".5" stop-color="${tint}" stop-opacity=".8"/><stop offset="1" stop-color="${tint}" stop-opacity="0"/></linearGradient>
    <clipPath id="body"><path d="${rim}"/></clipPath></defs>
    <path d="${rim}" fill="url(#fill)" stroke="url(#edge)" stroke-width="2.5"/>
    <g clip-path="url(#body)"><ellipse cx="192" cy="${back?256:116}" rx="208" ry="${back?308:135}" fill="url(#glow)"/>${stars}${back?'':lines}</g>
    <path d="M26 10H358L374 26V486L358 502H26L10 486V26Z" stroke="${tint}" opacity=".36" fill="none"/>
    ${corners}${gem}<g transform="translate(0 512) scale(1 -1)">${gem}</g>${bottom}`);
}

export async function bake(dir,output) {
  const save=(name,source,size)=>{
    const image=sharp(source);
    if(size) image.resize(size,size);
    return image.png().toFile(resolve(output,name+'.png'));
  };
  await save('sky',landscape());
  for(const [id,tint,deep] of [['violet','#d3acff','#322453'],['amber','#ffd087','#432738'],['azure','#86edff','#133454'],['back','#abcaff','#242448']])
    await save(id,plate(tint,deep,id==='back'));
  for(const icon of ['crown','eclipse','twins','flame','lens','wingedSword']) {
    const file=resolve(dir,icon==='wingedSword'?'../RunePlaqueWiki/art':'Art',icon+'.svg');
    await save(icon,readFileSync(file),288);
  }
  await save('glow',svg(128,128,`<defs><radialGradient id="halo"><stop stop-color="white"/><stop offset=".26" stop-color="white" stop-opacity=".48"/><stop offset=".6" stop-color="white" stop-opacity=".1"/><stop offset="1" stop-color="white" stop-opacity="0"/></radialGradient></defs><circle cx="64" cy="64" r="64" fill="url(#halo)"/>`));
  await save('star',svg(40,40,`<path transform="translate(20 20) scale(2)" fill="white" d="${glint}"/>`));
  await save('orbit',svg(192,192,`<g transform="translate(96 96)" fill="none" stroke="white">
    <circle r="75" opacity=".45"/><circle r="81" stroke-dasharray="43 20.62"/>
    ${many(8,i=>`<g transform="rotate(${45*i})"><path d="M0 -71 3 -80 0 -90 -3 -80Z" fill="white"/>${i%2?'':'<path d="M-20 -83Q0 -95 20 -83M-13 -81 0 -95 13 -81"/>'}</g>`)}</g>`));
  await save('rule',svg(640,48,`<defs><linearGradient id="a"><stop stop-color="white" stop-opacity="0"/><stop offset=".5" stop-color="white"/><stop offset="1" stop-color="white" stop-opacity="0"/></linearGradient></defs><path d="M0 24H277L298 19 308 24 298 29 277 24M640 24H363L342 19 332 24 342 29 363 24" fill="none" stroke="url(#a)" stroke-width="1.5"/><path d="${glint}" transform="translate(320 24) scale(1.8 2)" fill="white"/>`));
  await save('button',svg(260,58,`<path d="M1 29 19 2H241L259 29 241 56H19Z" stroke="white" stroke-width="2" fill="white" fill-opacity=".92"/><path d="M13 29 20 23 27 29 20 35ZM247 29 240 23 233 29 240 35Z" fill="#756048"/>`));
}
