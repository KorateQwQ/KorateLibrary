// 只生成一次布景。追逐镜头把天幕、远山和近景分层缓存，按实际显示帧移动。
function corruptionValley(grounded,worldWidth,worldHeight,canvas=document.createElement('canvas'),layers=null) {
  const w = canvas.width = worldWidth/2, h = canvas.height = worldHeight/2;
  let c = canvas.getContext('2d', {alpha:false,willReadFrequently:!!layers});
  // 布景一格占两个世界像素。保留中央战斗区的落脚点，向四周延伸峡谷。
  const left=240-w/2, top=128-h/2, right=left+w, bottom=top+h;
  c.translate(-left,-top);
  function nextLayer() {
    if (!layers) return;
    const tile = document.createElement('canvas');
    tile.width=w; tile.height=h;
    layers.push(tile);
    c=tile.getContext('2d',{willReadFrequently:true});
    c.translate(-left,-top);
  }
  let seed = 1619;
  const rand = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
  const roll = n => Math.floor(rand() * n);
  function rect(x,y,b,d,color) {
    c.fillStyle = color;
    c.fillRect(Math.round(x),Math.round(y),Math.round(b),Math.round(d));
  }
  function oval(x,y,rx,ry,color) {
    for(let j=-ry; j<=ry; ++j) {
      const v = Math.round(rx * Math.sqrt(1-j*j/(ry*ry)));
      rect(x-v,y+j,v*2+1,1,color);
    }
  }
  function stroke(points, width, color, tip=1) {
    const last = points.length - 2;
    for(let j=0;j<last;j+=2){
      const [x,y,u,v] = points.slice(j,j+4), n = Math.max(1,Math.abs(x-u),Math.abs(y-v));
      for(let k=0;k<=n;k++) {
        const t = k/n, a = Math.max(1, Math.round(width + (tip-width)*(j+2*t)/last));
        rect(x+(u-x)*t-a/2, y+(v-y)*t-a/2, a, a, color);
      }
    }
  }
  function vertical(start, end, colors) {
    const g = c.createLinearGradient(0,start,0,end);
    for(const [offset,value] of colors) g.addColorStop(offset,value);
    return g;
  }
  const sky=vertical(top,200,[[0,'#100f28'],[.32,'#211d43'],[.54,'#51477a'],[.73,'#9371a9'],[.92,'#df92ae'],[1,'#534375']]);
  rect(left,top,w,h,sky);
  for(let i=0;i<625;i++) {
    const x=left+roll(w),y=top+roll(102-top);
    rect(x,y,1,1,'#e8d4ff86');
    if(i%15===0){rect(x-1,y,3,1,'#eadfff77');rect(x,y-2,1,5,'#eadfff66');}
  }
  // 低垂的月牙和云带。
  const mx=144,my=52;
  const halo=c.createRadialGradient(mx,my,7,mx,my,59);
  halo.addColorStop(0,'#ffceeb40');halo.addColorStop(1,'#ffbee400');
  rect(0,0,w,h,halo);
  for(let x=-19;x<=19;x++) for(let y=-19;y<=19;y++) {
    const r=x*x+y*y;
    if(r>19*19 || (x-7)**2+(y+7)**2<17*17)continue;
    rect(mx+x,my+y,1,1,r>17*17?'#f6c4d6':roll(11)?'#ffe8db':'#fcd9d6');
  }
  for(let i=0;i<115;i++){
    const x=left+roll(w),y=top+roll(119-top)+14;
    for(let k=0;k<6;k++) rect(x-18+roll(31),y+roll(6),roll(46)+4,1+roll(2),i%3?'#f7bbd50a':'#241b4d0c');
  }
  nextLayer();
  // 远处裂谷的岩柱与雾带。细节集中在两侧，保证暗色虫身有足够的衬底。
  for(let layer=0;layer<3;layer++) {
    const col=['#826199','#64538b','#493e73'][layer];
    const edge=['#a575a5','#81659a','#614d83'][layer];
    const base=150+layer*24;
    for(let x=left-8;x<right+10;x++) {
      const y=base+8*Math.sin(x/23+layer*3)+5*Math.sin(x/9+layer)+roll(3);
      rect(x,y,1,h,col);
    }
    for(let k=0;k<63;k++) {
      const x=left+roll(w), tall=(roll(56)+13)*(.32+Math.abs(x-247)/264), width=4+roll(13), drift=roll(32)-16;
      for(let j=0;j<tall+20;j++){
        const f=j/tall,a=width*Math.pow(f,.85)+roll(3),p=x+drift*(1-f)**2,y=base-tall+j;
        rect(p-a,y,2*a+1,1,col);
        if(j<tall*.8&&roll(3))rect(p-a,y,1+roll(2),1,edge);
      }
    }
    for(let t=0;t<94;t++) {
      const x=left+roll(w), y=base+7*Math.sin(x/23+layer*3), size=8+roll(22);
      const dx=roll(13)-6;
      stroke([x,y+5,x-2,y-7,x+dx,y-size],3,col);
      for(const side of [-1,1])stroke([x-1,y-6,x+5*side,y-9,x+side*6,y-12-roll(7)],2,col);
      if(roll(4))for(let n=0;n<5;n++)oval(x+dx+roll(15)-7,y-size+roll(7),roll(6)+2,roll(4)+1,col);
    }
    const fog=c.createLinearGradient(0,base-46,0,base+14);
    fog.addColorStop(0,'#f89bad00');fog.addColorStop(1,['#efafc283','#c796c06a','#b081b146'][layer]);
    rect(left,base-46,w,h,fog);
  }
  const depth=vertical(199,bottom,[[0,'#291f4a00'],[.5,'#291f4ab0'],[1,'#17112e']]);
  rect(left,199,w,bottom-199,depth);
  for (let layer=0;layer<2;layer++) {
    const color=layer?'#231b40':'#382c5b';
    for (let x=left;x<right;x+=2) {
      const low=298+layer*48+Math.sin(x/28)*10-Math.abs(250-x)*.22;
      rect(x,low+roll(6),2,h,color);
      if(!roll(5))stroke([x,low+4,x-4,low-7,x+roll(12)-6,low-roll(26)-12],6,color);
    }
  }
  function hanging(x,y,n,col) {
    let a=x;
    for(let i=0;i<n;i++){
      if(i%6===0)a+=roll(3)-1;
      rect(a,y+i,1,2,col);
      if(!roll(4))rect(a-1,y+i,3,2,col);
    }
  }
  function canopy(x,y,r,colors) {
    for(let j=0;j<34;j++) {
      const a=j*2.4,d=rand()*r,px=x+Math.cos(a)*d,py=y+Math.sin(a)*d*.62;
      const v=roll(7)+3;
      oval(px,py,v+2,Math.ceil(v*.72),colors[0]);
      if(!roll(4)) hanging(px,py,8+roll(21),colors[0]);
      for(let k=0;k<9;k++)rect(px-v+roll(v*2), py-5+roll(8),2+roll(5),1+roll(4),colors[1+roll(2)]);
    }
  }
  function tree(x,y,scale,side,shade,light,leaf) {
    const point=(a,b)=>[x+Math.round(a*scale*side),y+Math.round(b*scale)];
    const branch=(coords,n,color=shade)=>stroke(coords.flatMap(([a,b])=>point(a,b)),n*scale,color);
    branch([[0,8],[10,-38],[-3,-74],[5,-108],[0,-143],[15,-163]],20);
    branch([[6,-41],[38,-68],[43,-93],[64,-104],[72,-120]],9);
    branch([[34,-65],[50,-67],[58,-80],[72,-81]],5);
    branch([[1,-85],[-22,-108],[-28,-137]],9);
    branch([[4,-95],[26,-111],[21,-128],[34,-145]],7);
    branch([[38,-69],[34,-80],[36,-89]],4);
    branch([[9,-4],[15,-36],[6,-70],[11,-98]],3,light);
    branch([[2,-10],[8,-35],[0,-70]],2,light);
    branch([[13,-44],[39,-67],[42,-84]],2,light);
    for(const [a,b,r] of [[13,-157,32],[37,-143,22],[72,-122,15],[-17,-120,27]])
      canopy(...point(a,b),r*scale,leaf);
    for(const [a,b] of [[53,-98],[43,-84],[25,-110],[69,-119],[24,-143]])
      hanging(...point(a,b),roll(29)+12,shade);
  }
  nextLayer();
  const back=['#322854','#493569','#423265'];
  const groves=layers ? [[-148,185,.86,1],[-75,194,.79,-1],[571,215,.95,1],[642,187,.73,-1]] :
    [[-200,185,1.35,1],[-120,185,1.04,-1],[-40,194,1.34,1],[532,218,1.36,1],[640,184,1.06,-1]];
  for (const [x,y,size,d] of groves)
    tree(x,y,size,d,'#30264d','#46335b',back);
  tree(40,188,.7,1,'#30264d','#46335b',back);
  tree(488,221,.88,-1,'#302653','#493566',back);
  const near=['#201937','#322250','#41275d'];
  tree(-146,151,layers ? .92 : 1.72,1,'#211734','#382350',near);
  tree(617,167,layers ? 1.06 : 1.65,-1,'#1b172f','#30204a',near);
  tree(15,178,layers ? .81 : 1.25,1,'#1e1834','#382350',near);
  tree(516,207,layers ? 1.03 : 1.42,-1,'#1b172f','#30204a',near);
  function ledge(left,right,top,depth) {
    const middle=(right+left)/2, base=(right-left)/2;
    for(let y=0;y<depth;y++){
      const radius=base*(1-.5*y/depth)+roll(4);
      rect(middle-radius,top+y,2*radius,1,'#19152d');
    }
    for(let i=0;i<base*3;i++){
      const y=roll(depth),x=middle+(rand()*2-1)*(base-5)*(1-.5*y/depth);
      const a=3+roll(8),b=3+roll(5),color=['#231b3e','#2a1e44','#372453','#201938'][roll(4)];
      rect(x,y+top,a,b,color);rect(x-1,y+top+1,a+2,b-2,color);
      rect(x,y+top,a-2,1,'#58377755');
    }
    for(let x=left;x<=right;x++){
      const y=top+roll(3);
      rect(x,y,2,6+roll(10),'#35204e');
      rect(x,top,1,3+roll(6),'#5b307b');
      rect(x,top-1-roll(2),1,3+roll(2),'#8954ad');
      rect(x,top-1-roll(3),1,1+roll(2),roll(2)?'#bf73d5':'#a461c5');
      if(!roll(8))hanging(x,y+6,6+roll(34),'#472860');
      if(!roll(5)){
        const v=3+roll(8),k=roll(10)-5;
        stroke([x,y-2,x+k,y-v,x+k+roll(4)-2,y-v-2],2,roll(3)?'#603082':'#ad5cc0');
      }
    }
  }
  ledge(-78,150,178,255);
  ledge(415,623,207,225);
  if(grounded) ledge(238,360,165,257);
  ledge(left-160,-26,151,268);
  ledge(531,right+160,166,260);
  function thorn(x,y,side,n) {
    const points=[x,y];
    for(let i=1;i<=n;i++) {
      const px=x+side*Math.floor(5*i+6*Math.sin(i)),py=y-6*i;
      points.push(px,py);
      const d=i%2===0?1:-1;
      stroke([px,py,px+side*d*7,py-2,px+side*d*9,py-7],4,'#151128');
    }
    stroke(points,8,'#151128');
  }
  for(let i=0;i<245;i++) {
    const x=left+roll(w),y=210+roll(bottom-210);
    rect(x,y,2,1,roll(3)?'#c07bd3':'#895cba');
  }
  for(const [x,y,d,n] of [[-8,191,1,9],[49,183,-1,6],[466,211,-1,8],[-94,156,1,9],[580,170,-1,9]])thorn(x,y,d,n);
  const floor=x=>bottom-28+Math.sin(x/24)*8-Math.abs(x-240)*.17;
  for(let x=left;x<right;x++) {
    rect(x,floor(x)+roll(9),1,h,'#120f22');
    if (!roll(33)) thorn(x,floor(x)+12,roll(2)?1:-1,4+roll(10));
  }
  for(const [x,y] of [[-187,149],[-168,148],[-74,148],[58,174],[66,176],[134,175],[422,204],[439,204],[451,199],[577,163],[658,162]]){
    const v=4+roll(7);
    rect(x-1,y-v,2,v,'#c592c6');oval(x,y-v,5,3,'#501d6b');
    oval(x-1,y-v-1,4,2,'#ae54b5');rect(x-3,y-v-2,3,1,'#eea8cf');
  }
  return canvas;
}
// 相邻谷地在边界镜像拼接，横移时树冠和地表没有断缝。月亮和星空保持远景。
function movingValley(width,height) {
  const layers=[];
  const sky=corruptionValley(false,width,height,undefined,layers);
  return (context,[x,y,scale])=>{
    context.save();
    context.imageSmoothingEnabled=false;
    context.drawImage(sky,0,0,width,height);
    function strip(tile,parallax) {
      const dx=2*Math.round(x*parallax/2), dy=2*Math.round(y*parallax/2);
      const z=1+(scale-1)*parallax;
      const margin=width*(1/z-1)/2;
      const first=Math.floor((dx-margin)/width), last=Math.ceil((dx+width+margin)/width);
      for(let i=first;i<last;++i) {
        context.save();
        context.translate(width/2,height/2);
        context.scale(z,z);
        context.translate(i*width-dx-width/2,-dy-height/2);
        if(i%2) { context.translate(width,0); context.scale(-1,1); }
        context.drawImage(tile,0,0,width,height);
        // 镜头拉远时，沿下沿的地表颜色补齐远山和谷底。
        const extra=Math.ceil(height*(1/z-1)/2+dy);
        if (extra>0) context.drawImage(tile,0,tile.height-1,tile.width,1,0,height,width,extra);
        context.restore();
      }
    }
    strip(layers[0],.2);
    strip(layers[1],1);
    context.restore();
  };
}
if (typeof module !== 'undefined') module.exports = corruptionValley;
