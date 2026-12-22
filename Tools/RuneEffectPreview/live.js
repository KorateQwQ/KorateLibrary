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
      ready.set(reply.tick, {...reply, data:new Uint32Array(event.data)});
      if (reply.tick === tick && (!previousFrame || !playing || last == null)) draw(tick);
    };
  }
  function present() {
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
      for (;i<end;i++,p+=4) {
        const rgba=src[i], a=255-(rgba>>>24);
        dst[p]=(rgba&255)+base[p]*a/255;
        dst[p+1]=(rgba>>>8&255)+base[p+1]*a/255;
        dst[p+2]=(rgba>>>16&255)+base[p+2]*a/255;
      }
    }

    const cw=canvas.width, ch=canvas.height;
    x=Math.max(cw/(2*zoom),Math.min(cw-cw/(2*zoom),x));
    y=Math.max(ch/(2*zoom),Math.min(ch-ch/(2*zoom),y));
    ctx.save();
    ctx.imageSmoothingEnabled=false;
    ctx.setTransform(zoom,0,0,zoom,Math.round(cw/2-x*zoom),Math.round(ch/2-y*zoom));
    if (!previousFrame) backdrop(ctx,0,0,cw,ch);
    if (zoom===1) ctx.putImageData(output,dx,dy);
    else {
      paint.putImageData(output,0,0);
      ctx.drawImage(layer,dx,dy);
    }
    ctx.restore();
    previousFrame=current.folder+current.tick;
    updateTime(current.tick);
    $('loading').hidden=true;
  }
  function recent(tick, t) {
    if (!playing || last==null || !previousFrame || t<start() || t>=end()) return false;
    const distance=v=>loop ? (tick-v+end()-start())%(end()-start()) : tick-v;
    return distance(t)>0 && distance(t)<=3 && distance(t)<distance(current.tick);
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
  function draw(tick) {
    const folder=sceneKey(), ticks=wanted(tick);
    if (!playing || last==null) {
      frames=sample=0;
      const label=playing ? '实时' : '已暂停';
      if ($('rate').textContent!==label) $('rate').textContent=label;
    }
    for (const [t,frame] of ready) if (frame.folder!==folder || (!ticks.includes(t) && !recent(tick,t))) ready.delete(t);
    // 最多两个请求在途。先提交下一帧，再合成本帧，使 GPU 和浏览器并行处理。
    for (const t of ticks) {
      if (requests.length>=2 || socket.readyState!==WebSocket.OPEN) break;
      if ((current?.folder===folder && current.tick===t) || ready.has(t) ||
          requests.some(r=>r.folder===folder && r.tick===t)) continue;
      requests.push({folder,tick:t});
      socket.send(folder+t);
    }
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
      return behind===0 || (loop ? (behind+end()-start())%(end()-start()) : behind)<=3;
    }
    return false;
  }
  return {connect,draw};
}
