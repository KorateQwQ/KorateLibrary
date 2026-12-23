// Hand-placed pixel clusters on a 43×41 grid. Dots leave paper (or a lower
// layer) untouched. '-' cuts through all layers. 'w' is light and 's' is shade.
// Pairs are written from the central column outwards.
export function tools(put) {
  function stamp(x,y,...rows) {
    rows.forEach((row,j)=>[...row].forEach((ink,i)=>put(x+i,y+j,ink)));
  }
  function pair(dx,y,...rows) {
    rows.forEach((row,j)=>[...row].forEach((ink,i)=>{
      put(21+dx+i,y+j,ink); put(21-dx-i,y+j,ink);
    }));
  }
  function line(ink,...v) {
    for(let i=2;i<v.length;i+=2) {
      const x=v[i-2],y=v[i-1],dx=v[i]-x,dy=v[i+1]-y,n=Math.max(Math.abs(dx),Math.abs(dy));
      if(!n) { put(x,y,ink); continue; }
      for(let j=0;j<=n;j++) put(x+Math.round(dx*j/n),y+Math.round(dy*j/n),ink);
    }
  }
  function shape(ink,...v) {
    const ys=v.filter((_,i)=>i%2);
    for(let y=Math.min(...ys);y<Math.max(...ys);y++) {
      const xs=[];
      for(let i=0,j=v.length-2;i<v.length;j=i,i+=2) {
        if((v[i+1]>y)!==(v[j+1]>y)) xs.push(v[i]+(y-v[i+1])*(v[j]-v[i])/(v[j+1]-v[i+1]));
      }
      xs.sort((a,b)=>a-b);
      for(let i=0;i<xs.length;i+=2) for(let x=Math.ceil(xs[i]);x<=xs[i+1];x++) put(x,y,ink);
    }
    line(ink,...v,v[0],v[1]);
  }
  // Draw one half in absolute coordinates, reflecting around the spine at 21.
  function mirror(ink,...v) {
    shape(ink,...v);
    shape(ink,...v.map((n,i)=>i%2 ? n : 42-n));
  }
  function oval(ink,cx,cy,rx,ry=rx) {
    for(let dy=-ry;dy<=ry;dy++) {
      const span=Math.floor((rx+.5)*Math.sqrt(1-(dy/(ry+.5))**2));
      for(let dx=-span;dx<=span;dx++) put(cx+dx,cy+dy,ink);
    }
  }
  function box(ink,x1,y1,x2,y2) {
    for(let y=y1;y<=y2;y++) for(let x=x1;x<=x2;x++) put(x,y,ink);
  }
  return {stamp,pair,line,shape,mirror,oval,box};
}
