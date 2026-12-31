// 使用本机实时渲染。切换目标和镜头后逆序跳转，检查青焰喷射、停供残光与锁向重放。
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const out=path.resolve(__dirname,'../../../.vissandbox/draco/starfire');
const url='http://127.0.0.1:'+Number(process.argv[2]||53174)+'/?target=pass#dracoFlame';
fs.mkdirSync(out,{recursive:true});
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  const page=await browser.newPage({viewport:{width:1600,height:940},reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(/\.webp|\/frames\//.test(r.url())) errors.push(r.url());});
  await page.goto(url);
  const wait=(name,t)=>page.waitForFunction(([name,t])=>typeof previousFrame!=='undefined'&&
    previousFrame==='dracoFlame/'+name+'/'+t,[name,t]);
  await wait('pass',0);
  assert.equal(await page.evaluate(()=>zoom),1);
  const draw=async (t,z,bg,name)=>{
    await page.evaluate(([t,z,bg,name])=>{
      if(enemy.id!==name) selectEnemy(effect.enemies.find(e=>e.id===name));
      setView(z); setBackground(bg); seek(t);
    },[t,z,bg,name]);
    await wait(name,t);
    const data=await page.evaluate(()=>canvas.toDataURL());
    return Buffer.from(data.split(',')[1],'base64');
  };
  // 1× 原生像素，采样远离龙身的半屏。穿身结束时靶在另一侧，可单独检查消融。
  const probe=async left=>page.evaluate(left=>{
    const pixels=ctx.getImageData(left?0:1230,0,690,canvas.height).data;
    let pink=0,cyan=0,indigo=0,amber=0,lit=0,edge=0;
    for(let i=0;i<pixels.length;i+=4) {
      const r=pixels[i],g=pixels[i+1],b=pixels[i+2];
      if(r>220 && b>222 && g<220) pink++;
      if(b>200 && g>170 && r<130) cyan++;
      if(b>165 && g<100 && r<115) indigo++;
      if(r>210 && r>b+50) amber++;
      if(b>120) lit++;
      // 直接检查朝向一侧的画布边界，排除微弱外晕与白芯。
      const x=(i/4)%690;
      if(b>150 && b-r>60 && (x===(left?0:689) || i<690*4 || i>=pixels.length-690*4)) edge++;
    }
    return {pink,cyan,indigo,amber,lit,edge};
  },left);
  for(const id of ['group','fishron','pass']) {
    const frames=new Map();
    const key=(t,z,bg)=>[t,z,bg].join('/');
    let sustained=0;
    const shots=[[48,4,'浅色'],[60,4,'腐化'],[62,4,'腐化'],[66,2,'腐化'],[72,4,'深色'],
      [96,2,'深色'],[113,2,'腐化'],[132,2,'腐化'],[134,2,'深色'],[171,2,'腐化'],
      [205,4,'深色'],[209,2,'深色'],[220,2,'深色'],[250,2,'腐化'],[363,4,'腐化'],[424,1,'腐化'],[470,2,'深色']];
    if(id==='pass') shots.push([29,4,'深色'],[55,4,'深色'],[59,4,'浅色'],[68,4,'深色'],[358,4,'深色'],
      ...[56,58,64,67,85,96,107,135,206,213,218,225,235,396].map(t=>[t,1,'深色']));
    const diagonals=[71,119,171,371,419,471];
    shots.push(...diagonals.map(t=>[t,1,'深色']));
    for(const [t,z,bg] of shots) {
      const data=await draw(t,z,bg,id);
      if(z===1 && bg==='深色') {
        const {pink,cyan,indigo,amber,lit,edge}=await probe(t>=300);
        if(diagonals.includes(t)) assert(edge>75,id+' 斜喷未触及画面边缘 F'+t);
        if(id==='pass' && (t===96 || t===396)) {
          // 相对跟随镜头定位两次扫掠的嘴心，分别采样球心、上颌外空隙和鬃毛后方。
          const [core,halo,fire,mist,upper,lower,mane,near,shine]=await page.evaluate(t=>{
            const [x,y]=camera.track[t], sign=t===96?1:-1;
            const cx=Math.round(x+sign*30)+(sign>0?12:1), cy=Math.round(y)+(sign>0?19:26);
            const rgba=ctx.getImageData(cx-120,cy-90,241,116).data;
            let core=0,halo=0,fire=0,mist=0,upper=0,lower=0,mane=0,near=0,shine=0;
            for(let i=0;i<rgba.length;i+=4) {
              const dx=sign*(i/4%241-120),dy=Math.floor(i/4/241)-90;
              const r=rgba[i],g=rgba[i+1],b=rgba[i+2];
              if(dx*dx+dy*dy<100 && b>220 && b-r>90 && g>65) core++;
              // 蓝球有一部分被颌骨遮挡。两颌的暗边和后方金鬃必须同时可见。
              if(Math.abs(dx)<=10 && Math.abs(dy)<=11 && b<191 && g<124) {
                if(dy>0) lower++; else upper++;
              }
              // 固定口内和鬃毛区域，分别核对反射高光与经过近侧的火舌。
              if(Math.abs(dx)<12 && Math.abs(dy)<13 && b>225 && g>193 && r>145) shine++;
              if(dx< -20 && dx> -60 && Math.abs(dy)<26 && g>190 && b>220 && b-r>50) near++;
              if(dx< -12 && dx> -58 && Math.abs(dy)<25 && r>180 && g>125 && r-b>35) mane++;
              if(Math.abs(dx)<14 && dy< -17 && dy>=-36 && g>70 && b>100 && g-r>35 && b-r>55) halo++;
              if(dx< -80 && dy< -10 && dy>=-83) {
                if(g>130 && b>180 && b-r>70) fire++;
                if(g<100 && b>72 && b-r>43) mist++;
              }
            }
            return [core,halo,fire,mist,upper,lower,mane,near,shine];
          },t);
          assert(shine>(t===96?170:240),'颌骨与齿尖缺少喷口受光 F'+t+' '+shine);
          assert(near>270,'近侧焰流没有掠过鬃毛 F'+t+' '+near);
          assert(upper>13 && lower>25 && mane>155,'火球盖住两颌或回流盖住龙鬃 F'+t+' '+[upper,lower,mane]);
          assert(core>130 && core<235 && halo<50,'口内蓝球缺失或圆形蓝晕外溢 F'+t+' '+[core,halo]);
          assert(fire>10 && mist>120,'背向焰流或尾烟过短 F'+t+' '+[fire,mist]);
        }
        if(t===206) sustained=lit;
        if(t===56) assert(pink===0 && indigo===0,'白芯提前起射');
        if(t===58 || t===64) assert(pink>5000,'粉白起射缺失 F'+t);
        if(t===67 || t===71 || t===135 || t===396)
          assert(cyan>3000 && indigo>9000 && amber<100,'青焰、靛紫外焰或旧金线异常 F'+t);
        if(t===85 || t===107 || t===396) assert(lit>65000 && cyan>9000,'焰流远端宽度或长度不足 F'+t);
        if(t===206) assert(lit>55000,'收束前丢失主焰');
        if(t===213) assert(lit>sustained*.1 && lit<sustained*.3,'焰流未收细');
        if(t===218 || t===225) assert(lit>0 && lit<sustained*.035,'断裂余光异常 F'+t);
        if(t===235) assert.equal(lit,0,'消融后未清空');
      }
      const suffix=diagonals.includes(t) && z===1 ? '-wide' : '';
      fs.writeFileSync(path.join(out,id+'-'+t+suffix+'.png'),data);
      frames.set(key(t,z,bg),data);
    }
    for(const [t,z,bg] of shots.reverse()) {
      const replay=await draw(t,z,bg,id);
      if(!frames.get(key(t,z,bg)).equals(replay)) {
        fs.writeFileSync(path.join(out,id+'-'+t+'-replay.png'),replay);
        assert.fail(id+' 跳转错帧 '+key(t,z,bg));
      }
    }
  }
  // 从青焰球到白芯收细，以同一块龙口区域检查逐帧交接。
  for(let t=53;t<=71;t++) {
    await draw(t,1,'深色','pass');
    const [lit,root,tip]=await page.evaluate(()=>{
      const data=ctx.getImageData(690,710,130,145).data;
      let n=0;
      for(let i=0;i<data.length;i+=4) if(data[i+1]>160 && data[i+2]>210) n++;
      // 520.G 下侧主刺先铺开，蚀断从根部追到尖端。
      const fan=ctx.getImageData(795,855,150,81).data;
      let root=0,tip=0;
      for(let i=0;i<fan.length;i+=4) {
        if(fan[i]>210 && fan[i+1]>210 && fan[i+2]>220) {
          if(i/4%150<55) root++; else tip++;
        }
      }
      return [n,root,tip];
    });
    if(t===60) assert(root>180 && tip>180,'起喷时侧刺缺失');
    if(t===64) assert(root===0 && tip>40,'起喷侧刺未从根部蚀断');
    if(t===68) assert(root+tip===0,'喷口残留白刺');
    assert(lit>700,'球心至束根交接中断 F'+t+'，亮像素 '+lit);
  }
  await page.evaluate(()=>{setView(2);setBackground('腐化');setLoop(false);restart();});
  const stats=await page.evaluate(()=>new Promise(resolve=>{
    const t0=performance.now(),frames=new Set();
    let prev='',last=t0,worst=0;
    function sample(){
      const now=performance.now();
      if(previousFrame.startsWith(sceneKey())&&prev!==previousFrame){
        frames.add(previousFrame);prev=previousFrame;worst=Math.max(worst,now-last);last=now;
      }
      if(!playing||now-t0>14000) resolve([frames.size,Math.round(now-t0),Math.round(worst),previousFrame]);
      else requestAnimationFrame(sample);
    }
    sample();
  }));
  await wait('pass',599);
  await browser.close();
  console.log('星辰龙炎，三种目标倒序通过。原速不同帧数、耗时和最大间隔（毫秒）、末帧',stats);
  assert.deepEqual(errors,[]);
  assert(stats[0]>200 && stats[1]<12500);
})();
