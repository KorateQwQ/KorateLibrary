'use strict';

// 同一页保留本地导出入口。只有由 FNA 服务提供的网页才连接渲染器。
const online = location.protocol === 'http:';
const mode = document.getElementById('mode');
if (online) {
  mode.removeAttribute('href');
  mode.textContent = 'FNA 实时渲染';
  window.previewLive = createRenderer();
} else {
  mode.hash = location.hash;
}
const manifest = document.createElement('script');
manifest.src = online ? '/catalog.js' : '../../.vissandbox/rune-effect-preview/frames/catalog.js';
manifest.onload = () => {
  const player = document.createElement('script');
  player.src = 'viewer.js';
  document.head.append(player);
};
manifest.onerror = () => {
  document.getElementById('loading').hidden = true;
  const fault = document.getElementById('fault');
  fault.hidden = false;
  fault.textContent = '请双击「启动实时预览.cmd」打开网页。';
};
document.head.append(manifest);

function createRenderer() {
  const requests = [], ready = new Map();
  let socket, current, layer, paint, base, output, baseKey;
  let frames = 0, sample = 0;
  function connect() {
    socket = new WebSocket('ws://' + location.host + '/render');
    socket.binaryType = 'arraybuffer';
    socket.onclose = () => fail('实时渲染已断开。请重新运行「启动实时预览.cmd」。');
    window.addEventListener('pagehide', () => { socket.onclose = null; socket.close(); });
    window.addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
    socket.onmessage = event => {
      const reply = requests.shift();
      if (document.hidden || reply.folder !== sceneKey()) return;
      const tick = liveTick();
      if (!wanted(tick).includes(reply.tick) && !recent(tick, reply.tick)) return;
      // 手动冲刺改变了世界坐标。帧尾四个浮点数分别是布景滚动量和特写中心。
      let words = event.data.byteLength / 4;
      if (reply.folder.includes('@')) {
        const [x,y,u,v] = new Float32Array(event.data,event.data.byteLength-16);
        reply.scroll = [x,y,1];
        reply.track = [u,v];
        words -= 4;
      }
      ready.set(reply.tick, {...reply, data:new Uint32Array(event.data,0,words)});
      if (reply.tick === tick && (!previousFrame || !playing || last == null)) draw(tick);
      else if (playing && effect.width===canvas.width) prefetch(reply.folder,wanted(tick));
    };
  }
  // 每个区段只写一次。零覆盖率的辉光可以直接加色，由 Uint8ClampedArray 截到 255。
  function blend(dst,p,rgba) {
    if (!rgba) return;
    const a=255-(rgba>>>24);
    if (a===255) {
      dst[p]+=rgba&255;
      dst[p+1]+=rgba>>>8&255;
      dst[p+2]+=rgba>>>16&255;
    } else {
      dst[p]=(rgba&255)+dst[p]*a/255;
      dst[p+1]=(rgba>>>8&255)+dst[p+1]*a/255;
      dst[p+2]=(rgba>>>16&255)+dst[p+2]*a/255;
    }
  }
  function presentStatic() {
    const {width:w,height:h} = effect;
    const dx = (canvas.width-w)/2 + (effect.offsetX ?? 0), dy = (canvas.height-h)/2;
    const key = [current.folder,background].join('|');
    if (baseKey !== key) {
      layer = new OffscreenCanvas(w,h);
      paint = layer.getContext('2d',{alpha:false,willReadFrequently:true});
      paint.imageSmoothingEnabled = false;
      backdrop(paint,dx,dy,w,h);
      base = paint.getImageData(0,0,w,h).data;
      output = paint.createImageData(w,h);
      baseKey = key;
    }
    // 预乘色直接叠在底图上，保留 RGB > Alpha 的能量。只处理有内容的区段。
    const dst = output.data, src = current.data;
    dst.set(base);
    for (let i=0; i<src.length;) {
      let p=src[i++]*4;
      const count=src[i++], end=i+count;
      if (end>src.length || p+count*4>dst.length) fail('实时帧尺寸与当前演出不符。');
      for (;i<end;i++,p+=4) blend(dst,p,src[i]);
    }

    const cw=canvas.width, ch=canvas.height;
    ctx.save();
    ctx.imageSmoothingEnabled=!!effect.smooth;
    applyCamera(current.tick,current.track);
    if ((w<cw || h<ch) && (!previousFrame || zoom>2 && camera.track)) backdrop(ctx,0,0,cw,ch,current.tick);
    if (zoom===1) ctx.putImageData(output,dx,dy);
    else {
      paint.putImageData(output,0,0);
      ctx.drawImage(layer,dx,dy);
    }
    ctx.restore();
  }
  function presentChase() {
    const {width:w,height:h} = effect;
    const cw=canvas.width, ch=canvas.height;
    ctx.save();
    ctx.imageSmoothingEnabled=!!effect.smooth;
    applyCamera(current.tick,current.track);
    // 追逐镜头每帧都在动。只合成屏幕能看见的区域，边缘多取一个像素给线性采样。
    const view=ctx.getTransform();
    const left=Math.max(0,Math.floor(-view.e/zoom)-1);
    const top=Math.max(0,Math.floor(-view.f/zoom)-1);
    const width=Math.min(w,Math.ceil((cw-view.e)/zoom)+1)-left;
    const height=Math.min(h,Math.ceil((ch-view.f)/zoom)+1)-top;
    // 1× 直接写入画布。布景本身每格是 2×2 像素，按原生格读取后再与全分辨率剑光合成。
    const half=zoom===1;
    const key = [current.folder,background,width,height].join('|');
    if (baseKey !== key) {
      layer = new OffscreenCanvas(half ? width/2 : width,half ? height/2 : height);
      paint = layer.getContext('2d',{alpha:false,willReadFrequently:true});
      paint.imageSmoothingEnabled = false;
      output = paint.createImageData(width,height);
      baseKey = key;
    }
    paint.setTransform(half ? .5 : 1,0,0,half ? .5 : 1,-left,-top);
    backdrop(paint,0,0,w,h,current.tick,current.scroll);
    if (half) {
      const grid=new Uint32Array(paint.getImageData(0,0,width/2,height/2).data.buffer);
      const full=new Uint32Array(output.data.buffer);
      for(let y=0,i=0;y<height;y+=2) {
        const row=y*width;
        for(let x=row;x<row+width;x+=2) full[x]=full[x+1]=grid[i++];
        full.copyWithin(row+width,row,row+width);
      }
    } else output=paint.getImageData(0,0,width,height);
    // 区段可能跨行。按行裁到取景框，保留 RGB > Alpha 的加色光。
    const dst = output.data, src = current.data;
    for (let i=0; i<src.length;) {
      const start=src[i++];
      const count=src[i++], end=start+count;
      if (i+count>src.length || end>w*h) fail('实时帧尺寸与当前演出不符。');
      for (let row=Math.floor(start/w); row*w<end; ++row) {
        if(row<top || row>=top+height) continue;
        const x=row*w+left, first=Math.max(start,x), last=Math.min(end,x+width);
        let p=((row-top)*width+first-x)*4;
        for (let j=first;j<last;++j,p+=4) blend(dst,p,src[i+j-start]);
      }
      i+=count;
    }
    if (half) ctx.putImageData(output,0,0);
    else {
      paint.putImageData(output,0,0);
      ctx.drawImage(layer,left,top);
    }
    ctx.restore();
  }
  function present() {
    if (camera.scroll && background===backgrounds[0] && (zoom>1 || camera.scroll[current.tick])) presentChase();
    else presentStatic();
    previousFrame=current.folder+current.tick;
    updateTime(current.tick);
    $('loading').hidden=true;
  }
  // 全画幅演出在重负载时也按原速推进，允许显示迟到的近帧。暂停与定位仍只接收指定帧。
  const lagLimit=()=>effect.width===canvas.width && effect.height===canvas.height ? 8 : 3;
  function recent(tick, t) {
    if (!playing || last==null || !previousFrame || t<start() || t>=end()) return false;
    const distance=v=>loop ? (tick-v+end()-start())%(end()-start()) : tick-v;
    return distance(t)>0 && distance(t)<=lagLimit() && distance(t)<distance(current.tick);
  }
  function wanted(tick) {
    const ticks=[tick];
    if (playing) {
      const speed=Number($('speed').value);
      for (let i=1;i<=3;i++) {
        const t=Math.max(tick+i, Math.floor(position+i*speed+.01));
        if (t<end()) ticks.push(t);
        else if (loop) ticks.push(start()+(t-start())%(end()-start()));
      }
    }
    return ticks;
  }
  function prefetch(folder,ticks) {
    // 最多两个请求在途。先提交下一帧，再合成本帧，使 GPU 和浏览器并行处理。
    for (const t of ticks) {
      if (requests.length>=2 || socket.readyState!==WebSocket.OPEN) break;
      if ((current?.folder===folder && current.tick===t) || ready.has(t) ||
          requests.some(r=>r.folder===folder && r.tick===t)) continue;
      requests.push({folder,tick:t});
      socket.send(folder+t);
    }
  }
  function draw(tick) {
    const folder=sceneKey(), ticks=wanted(tick);
    if (!playing || last==null) {
      frames=sample=0;
      const label=playing ? '实时' : '已暂停';
      if ($('rate').textContent!==label) $('rate').textContent=label;
    }
    for (const [t,frame] of ready) if (frame.folder!==folder || (!ticks.includes(t) && !recent(tick,t))) ready.delete(t);
    prefetch(folder,ticks);
    if (ready.has(tick)) {
      current=ready.get(tick);
      ready.delete(tick);
    }
    else for (const [t,frame] of ready) if (recent(tick,t)) {
      current=frame;
      ready.delete(t);
    }
    if (current?.folder===folder && (current.tick===tick || (previousFrame && last!=null && playing))) {
      if (previousFrame!==folder+current.tick) {
        present();
        const now=performance.now();
        if (!sample) sample=now;
        else frames++;
        if (now-sample>=1000) {
          $('rate').textContent=Math.round(frames*1000/(now-sample))+' FPS';
          frames=0;
          sample=now;
        }
      }
      // 页面过载超过预取范围时，等当前请求追上，避免不断丢弃迟到的画面。
      const behind=tick-current.tick;
      return behind===0 || (loop ? (behind+end()-start())%(end()-start()) : behind)<=lagLimit();
    }
    return false;
  }
  return {connect,draw};
}
