import numpy as np, wave
import argparse
parser = argparse.ArgumentParser()
parser.add_argument("--extended", action="store_true", help="Add missile and boost effects from the later sound draft")
extended = parser.parse_args().extended
sr=48000
mix=np.zeros((11*sr,2));rng=np.random.default_rng(118)
def sound(frame,sec,amp,f0=0,f1=0,noise=0,pan=0,attack=.002,curve=1.5,sweep=4):
 n=round(sr*sec);t=np.arange(n)/sr;u=t/sec
 env=np.minimum(1,t/attack)*np.maximum(0,1-u)**curve
 freq=f1+(f0-f1)*np.exp(-sweep*u)
 snd=np.sin(2*np.pi*np.cumsum(freq)/sr) if f0 else np.zeros(n)
 if noise:
  r=rng.normal(0,1,n);v=np.convolve(r,np.ones(noise)/np.sqrt(noise),'same');v-=np.convolve(v,np.ones(160)/160,'same')
  snd+=v*.46
 snd*=amp*env
 for delay,gain,x in [(0,1,pan),(.085,.14,-pan),(.165,.074,pan*.5),(.265,.038,-pan)]:
  a=round(sr*(frame/60+delay));b=min(len(mix),a+n)
  if b>a:mix[a:b]+=snd[:b-a,None]*gain*np.sqrt([.5-.47*x,.5+.47*x])
for frame in (37,350,274,549):
 sound(frame-16,.55,.19,0,0,25,0,.24,.8)
 sound(frame,.53,.25,137,36,45);sound(frame,.19,.13,3000,289,2);sound(frame+1,.92,.085,535,1760,0,-.2,.047,2,2.2)
 for i in range(3):
  for s in [-1,1]:
   t=frame+3*i+(s+1)*.4;sound(t,.08,.16,1130,162,4,.68*s);sound(t+1,.59,.054,2670+i*80,2600+i*80,0,.7*s,.005,3)
for frame in [101,395,252,526]:
 for j in range(3):
  for s in [-1,1]:
   t=frame+8*j+(s+1);x=.75*s;sound(t,.4,.16,385+80*j,73,24,x,.025,1.8);sound(t+2,.49,.165,0,0,10,x,.1,1.4);sound(t+28,.1,.15,1470,176,4,x*.37+.32)
for frame in [155,195,234,453,491]:sound(frame,.38,.17,0,0,16,.36,.075,1.5)
for i,frame in enumerate(list(range(39,235,15))+list(range(352,503,15))):
 sound(frame-10,.115,.21,175,48,6,-.55);sound(frame-10,.047,.094,834,134,1,-.55);sound(frame,.14,.105,125,37,9,.51)
 for j in range(2):
  at=frame+2+j*5;out=128<at<260 or 428<at<526;x=(-.04 if j==0 else .72) if out else (-.62+j*.61)
  sound(at,.135,.095,2020+310*j,292+i%3*51,2,x);sound(at,.085,.094,375,93,0,x);sound(at+(4 if out else 10),.19,.117,240,55,4,.49)
for j in range(6):
 for i in range(3):
  t=442+j*12+i*(1 if extended else 3);x=[.35,0,.82][i];sound(t,.22,.143,2650-170*i,165,4,x,.001,2,6);sound(t,.25,.19,129,35,22,.4)
for t in [301,610]:
 sound(t,.47,.148,810,98,21,-.1,.03,1.5);sound(t+23,.123,.16,440,64,4);sound(t+25,.26,.05,1678,1587)
if extended:
 for start,interval in [(76,4),(374,3)]:
  for n in range(6):
   t=start+n*interval;x=(-.78 if n%2==0 else .22)
   sound(t,.18,.168,538,137,10,x);sound(t,.35,.18,0,0,18,x,.06,1.3);sound(t+3,.32,.07,2200,780,0,x,.04,2)
 for t in (139,119,140,123,142,129,438,415,435,417,436,421):
  sound(t,.36,.21,85,31,54,.43);sound(t,.19,.16,0,0,12,.4)
 sound(572,.92,.32,0,0,34,-.45,.29,.69);sound(575,.83,.19,105,42,64,-.4,.18,.83);sound(578,.71,.08,461,1920,0,.34,.27,1.6,2)
mix=np.tanh(mix*(1.24 if extended else 1.36))*.86
with wave.open('fx.wav','wb') as w:
 w.setparams((2,2,sr,0,'NONE',''));w.writeframes(np.int16(mix*32767).tobytes())
