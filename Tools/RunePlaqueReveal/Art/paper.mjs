import {marks} from './marks.mjs';

// Pick each ink from the actual item, using the roles of draw_rune_plaques.py.
// Some sprites do not use one of the highlight/shadow inks at all.
const points={ // a, b, c, x, y, w
  Corruption:[[16,12],[12,9],[14,8],[15,16],[15,14],[19,10]],
  Hallow:[[15,22],[14,11],[15,8],[8,13],[8,11],[12,15]],
  Crimson:[[20,14],[13,11],[11,11],[14,9],[15,8],[15,14]],
  Jungle:[[11,15],[20,13],[10,13],[16,9],[15,8],[15,12]],
  Blizzard:[[8,12],[13,9],[15,8],[8,14],[21,14],[15,15]],
  Sandstorm:[[18,9],[18,8],[12,8],[13,10],[14,10],null],
  Underworld:[[9,16],[16,9],[15,8],[15,13],[15,15],[15,17]],
  Ocean:[[15,12],[17,10],[12,8],[19,16],[18,15],[15,9]],
  Dungeon:[[20,11],[17,9],[14,8],[13,15],[12,15],null],
  Sky:[null,[15,9],[8,10],[16,13],[15,10],[15,14]]
};

export function paperArt(item,theme) {
  const sample=(x,y)=>item.subarray((32*y+x)*4,(32*y+x+1)*4);
  const inks={o:sample(7,1),d:sample(23,12),f:sample(10,3),m:sample(10,4),g:sample(7,2),h:sample(15,2)};
  points[theme].forEach((xy,i)=>{if(xy) inks['abcxyw'[i]]=sample(...xy);});
  const swatches=Object.values(inks);
  if(item.length!==32*32*4 || swatches.some(p=>p[3]!==255) || new Set(swatches.map(p=>p.toString('hex'))).size!==swatches.length)
    throw new Error(`${theme} 物品色板或布局变化，请重新核对取色点`);

  function grid(width,height,draw,id=theme) {
    const data=Buffer.alloc(width*height*4);
    const put=(x,y,key)=>{
      if(key==='.') return;
      if(!Number.isInteger(x) || !Number.isInteger(y) || x<0 || x>=width || y<0 || y>=height) throw new RangeError(`${id}: ${x}, ${y}`);
      if(!inks[key]) throw new Error(`${id}: 缺少色号 ${key}`);
      inks[key].copy(data,4*(x+width*y));
    };
    draw(put);
    return {data,raw:{width,height,channels:4}};
  }

  const frame=grid(105,139,put=>{
    for(let y=0;y<139;y++) for(let x=0;x<105;x++) {
      const i=Math.min(x,104-x),j=Math.min(y,138-y),edge=Math.min(i,j,i+j-4);
      if(edge>=0) put(x,y,edge===0?'o':edge===1?'g':x+2*y<141?'f':'d');
    }
    // All four corner stamps and the two hanging diamond seals share one grid.
    for(const sx of [1,-1]) for(const sy of [1,-1]) {
      const stamp=(x,y,keys)=>[...keys].forEach((key,i)=>put(sx>0?x+i:104-x-i,sy>0?y:138-y,key));
      stamp(4,1,'hhhhhhhhhhhh');
      stamp(3,2,'hhhhhhhhg');
      stamp(2,3,'hhhg');
      stamp(1,4,'hhhg');
      stamp(1,5,'hhg');
      for(let y=6;y<16;y++) stamp(1,y,y<10?'hh':'h');
      for(let j=0;j<5;j++) {
        stamp(8+j,4+j,'m'); stamp(4+j,8+j,'m');
        stamp(16+j,4+j,'m'); stamp(4+j,16+j,'m');
      }
      stamp(9,9,'mgm');stamp(10,8,'m');stamp(10,10,'m');
      stamp(46,1,'gggghhh');stamp(45,2,'ggggghg');stamp(44,3,'g....gh');
      stamp(43,4,'g....g.h');stamp(42,5,'m....g..h');stamp(46,6,'m...g.y');
      stamp(45,7,'m....gh');stamp(51,8,'gh');stamp(52,9,'g');
    }
    // Leave room for four-character tags without altering the approved sword.
    const gap=theme==='Hallow'?10:13;
    for(const side of [-1,1]) {
      const mark=(dx,y,c)=>put(52+side*dx,y,c);
      for(let dx=gap+3;dx<=38;dx++) mark(dx,73,dx<27?'g':'m');
      for(let dx=5;dx<=41;dx++) mark(dx,118,dx<9?'g':'m');
      for(const [dx,y] of [[gap,73],[41,73],[3,118]]) {
        mark(dx-1,y,'g');mark(dx,y-1,'g');mark(dx,y,'h');mark(dx,y+1,'g');mark(dx+1,y,'g');
      }
      for(const [dx,y] of [[31,12],[40,36],[25,51],[37,47],[24,19],[35,31]]) mark(dx,y,'m');
    }
    put(52,118,'y');
  });

  function divineSword(put) {
    // Distance from the spine, not absolute x. The split feather tips and the
    // hole in the guard must show the actual paper behind them on either side.
    function pair(y,x,keys) {
      [...keys].forEach((c,i)=>{put(21+x+i,y,c);put(21-x-i,y,c);});
    }
    const feathers=[
      [20,'y'],[19,'yy'],[17,'yyyx'],[15,'yyyyyx'],[12,'yyyyyyxx'],
      [9,'yyyyyyyxxx'],[6,'yyyyyyyyxxx'],[6,'yyyyyxxxx'],[7,'yxxxx'],
      [14,'yyy'],[9,'yyyyyyx'],[7,'yyyyyyxx'],[6,'yyyyyxx'],[6,'yxxx'],
      [8,'yy'],[5,'yyyx'],[5,'yxx']
    ];
    feathers.forEach(([x,keys],i)=>pair(i+5,x,keys));
    const guard=['c','cb','whb','cb','cb','cb','cb','cb','wcb','.hcb','..hcb','...hcb',
      '....hcb','y....wcb','wy....hcb','y....wcb','....hcb','...hcb','..hcb','.hcb','cb'];
    guard.forEach((row,y)=>pair(y,0,row));
    const blade=['w.....b','ww...hb',...Array(8).fill('www.hhb'),...Array(6).fill('wwwchhb'),
      '.wwchb.','.wwcbb.','..wcb..','..wba..','...a...'];
    blade.forEach((line,y)=>[...line].forEach((key,i)=>put(18+i,20+y,key)));
  }

  function drawIcon(id) {
    const draw=id==='divineSword'?divineSword:marks[id];
    if(!draw) throw new Error(`${theme}: ${id} 缺少独立像素稿`);
    return grid(43,41,draw,id);
  }
  const star=grid(3,5,put=>{
    ['.g.','.h.',inks.w?'hwh':'hch','.h.','.g.'].forEach((line,y)=>
      [...line].forEach((key,x)=>put(x,y,key)));
  });
  return {frame,drawIcon,star};
}
