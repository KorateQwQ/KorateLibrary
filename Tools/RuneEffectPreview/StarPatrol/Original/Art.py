from PIL import Image, ImageDraw
import numpy as np, random, math, os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
r=random.Random(374)
R=r.random
S=math.sin
C=math.cos
def canvas(w,h):
 global im,d
 im=Image.new('RGBA',(w,h));d=ImageDraw.Draw(im)
def save(n):im.save('art/'+n+'.png')
def p(c,*a):d.polygon(a,'#'+c)
def l(c,*a):d.line(a,'#'+c)
def b(c,*a):d.rectangle(a,'#'+c)
def dot(c,x,y):d.point((x,y),'#'+c)
W,H=800,450
y,x=np.mgrid[0:H,0:W]; z=(y+11*np.sin(x/106.)+np.cos(x/34)*2)/H
pal=['070c21','10183a','1e2c56','344b78','6279a0','eba094','354368','111a30']
colors=np.array([list(bytes.fromhex(c)) for c in pal]); stops=[0,.25,.45,.587,.675,.725,.75,1]
bg=np.stack([np.interp(z,stops,a) for a in colors.T],2)
for i in range(4):
 h=80+55*i+np.sin(x/120+i)*45-x*.12+np.sin(x/60)*12
 bg+=np.exp(-np.abs(y-h)[:,:,None]/(6+12*i))*np.array([1,5,11])
bg+=np.exp(-((x-500)**2+(y-120)**2)/8500.)[:,:,None]*[14,21,28]
for i in range(1450):
 a=r.randrange(W);q=r.randrange(245);e=R()**5
 bg[q,a]+=np.array([133,176,192])*e
 if e>.92:
  bg[q-1:q+2,a]+=32;bg[q,a-1:a+2]+=32
im=Image.fromarray(np.clip(bg,0,255).astype('uint8'));d=ImageDraw.Draw(im)
for j in range(-29,30):
 for i in range(-29,30):
  if i*i+j*j<=810 and (i-10)**2+(j+6)**2>745:dot('a7d1de',381+i,102+j)
for k in range(58):
 a=r.randrange(W);q=r.randrange(118,305);w=r.randint(10,83)
 col=np.array(im.getpixel((a,q)),dtype=float)
 for j in range(18):
  xx=a+r.randrange(-w,w); yy=q+int((xx-a)*.06)-int(R()**2*(w-abs(xx-a))*.16);v=r.randrange(3,w//2+2)
  d.rectangle((xx,yy,xx+v,yy+r.randrange(2)),tuple(np.minimum(col+[5,7,12],255).astype(int)))
def terrain(base,amp,seed):
 a=np.arange(W);z=base
 for f,v in [(90,1),(37,.54),(14,.22),(5,.094),(1,.037)]:
  t=np.arange(-seed%f-f,W+f,f);z=z+np.interp(a,t,[R()-.5 for _ in t])*amp*v
 return z.astype(int)
def pine(x,y,h,c):
 l(c,x,y,x,y-h)
 for j in range(1,6):
  yy=y-h+j*h//6;w=int(h*(.033+j*.02));p(c,x,yy-h//4,x-w,yy+2,x+w,yy+2)
for k,(base,amp,c,m) in enumerate([(276,145,'33456c','657e9e'),(308,100,'233659','3c5280'),(334,60,'142847','254064')]):
 u=terrain(base,amp,13*k)
 for i,t in enumerate(u):
  l(c,i,t,i,362)
  if u[max(i-9,0)]>t+2:l(m,i,t,i,t+int((u[max(i-9,0)]-t)*R()*1.7))
  if k==2:pine(i,t+3,r.randint(3,16),c)
 if k==1:
  for a in [120,139,163,334,348,351,362,378,644,656,685,687,710]:
   t=int(u[a]);w=r.randrange(3,8);h=r.randrange(7,36)
   b(c,a-w,t-h,a+w,t+12);p(c,a-w-2,t-h,a,t-h-w*2,a+w+2,t-h)
   l(c,a,t-h-w*3,a,t);dot('c69280',a,t-h-w*3)
   for j in range(5):dot('efa881',a+r.randrange(-w,w),t-r.randrange(h))
for i in range(362,H):
 l('20385a',0,i,W,i)
 for j in range(48):
  a=r.randrange(W);l(r.choice(['172d50','284264','345175']),a,i,a+r.randrange(2,22),i)
for a in range(W):
 t=int(417-69*(abs(a-415)/390)**3+S(a/22)*4+R()*4)
 l('091628',a,t,a,H)
 if R()<.5:pine(a,t+6,int((11+R()*64)*(abs(a-415)/390)**2+R()*14),'0c1b32')
 if R()<.15:pine(a,t+17,int((15+R()*85)*(abs(a-415)/390)**3),'071124')
save('sky')
for n in ['soft','streak','plume']:
 y,x=np.mgrid[-1:1:128j,-1:1:256j];q=x*x+y*y
 if n=='soft':a=(np.exp(-q*4)*.48+np.exp(-q*24)*.52)*np.clip(1-q,0,1)
 if n=='streak':a=(np.exp(-abs(y)*5)*.63+np.exp(-abs(y)*33)*.37)*np.clip(1-y*y,0,1)
 if n=='plume':a=np.clip(1-abs(y),0,1)**2*np.clip((x+1)*.5,0,1)**1.6
 im=Image.fromarray(np.uint8(np.repeat(a[:,:,None],4,axis=2)*255));save(n)
N='070f25';D='172039';B='334265';M='6683a1';A='a9c9da';W='effcff';T='62ffda';V='0c9e9a';G='ffca74'
canvas(50,20)
p(N,1,7,8,3,16,7,22,4,23,1,30,1,31,4,43,4,46,6,50,6,50,10,43,10,38,13,27,13,25,17,22,17,19,12,10,16,3,14)
p(B,3,7,8,5,17,8,35,6,47,7,47,9,31,10,23,12,10,13);p(W,17,7,22,5,42,5,38,8,21,8);l(T,25,9,48,7);b(M,23,2,29,3);b(G,29,2,30,3);p(M,2,8,7,5,15,8,10,13,4,12);p(W,2,7,6,4,13,6,10,9,4,9);l(T,4,11,9,11);p(A,12,13,21,9,22,12,16,14);b(G,22,7,23,9);l(A,29,11,36,11);save('gun')
canvas(62,62)
for rad,col in [(30,'100f29'),(27,'4b2a50'),(24,'97546b'),(22,'201731'),(17,'0d1029'),(14,'75294f'),(12,'e04362'),(9,'ff815f')]:
 d.polygon([(31+rad*C(i*math.pi/6),31+rad*S(i*math.pi/6)) for i in range(12)],fill='#'+col)
for i in range(12):
 t=i*math.pi/6;l('ff9169',31+20*C(t),31+20*S(t),31+25*C(t),31+25*S(t))
p('fff4c1',31,19,34,29,41,31,34,33,31,43,28,33,21,31,28,29);save('core')
canvas(50,32)
p('100e26',0,16,10,2,22,1,45,3,31,9,48,14,37,21,41,26,15,30,4,25)
p('542852',2,17,13,4,39,4,25,10,42,15,30,21,36,25,12,27)
p('ad586b',2,15,11,3,39,3,24,9,13,8);p('e89786',6,10,11,3,37,3,16,5)
p('231a39',3,16,14,10,22,11,29,19,39,16,32,21,15,26);p('ee465e',3,16,15,13,24,16,15,19);l('ffbf81',5,16,18,15);p('94516b',6,22,15,26,35,22,33,25,15,28);save('fin')

# Independent rail units. The hinge is at the left, the lance points right.
for j in range(3):
 canvas(148,42)
 p('050d2c',1,21,15,11,33,10,48,4,78,7,86,11,131,12,147,20,119,26,86,29,65,36,33,30,18,31)
 p('183972',3,21,27,12,51,6,79,8,90,15,139,18,124,22,44,31,22,27)
 p('226ace',8,20,51,7,72,10,91,16,131,16,143,19,68,20,38,26)
 p('619ff2',10,19,54,6,76,9,57,10,39,15)
 p('0e1c4a',10,24,33,23,43,19,82,22,140,19,108,26,82,27,62,34,29,28)
 p('264693',18,24,38,24,67,20,77,23,113,22,68,28,51,30)
 p('057abe',38,16,56,12,77,15,85,19,133,17,85,22,69,18)
 p('53f4ff',41,17,57,14,71,15,84,19,133,18,85,21,70,17)
 l('f0ffff',50,16,63,15,83,20,117,19)
 p('162054',3,21,24,13,35,18,21,26);p('13ffff',5,20,17,17,25,20,16,23);p('ffffff',8,20,16,18,21,20)
 p('0d1340',25,27,43,25,72,31,101,41,62,36,42,34);p('30428f',31,27,47,27,88,37,62,34,40,31);l('5d8ce1',41,26,73,32)
 p('edf9ff',24,16,31,12,47,11,37,15);l('ffc86e',11,24,19,26,24,25);b('ffdd94',15,24,17,26)
 if j==1:
  p('a9c9ed',18,18,56,9,94,10,132,17,104,25,67,30,37,24);p('f2fcff',24,18,62,10,95,12,125,17,80,23,44,22);p('6492d3',47,24,118,18,93,26,62,27);l('1e3869',99,17,114,17)
 if j==2:
  p('111b4c',5,22,32,18,48,21,89,20,129,20,84,27,55,32,16,26);p('2662b0',37,23,60,26,104,22,57,30);p('eeffff',25,18,42,12,56,14,40,20);l('19ddff',55,25,100,21)
 save('pod'+str(j))
canvas(44,92)
p('070e30',2,12,12,2,23,17,34,1,41,17,38,58,42,74,25,91,9,79,4,51)
p('162d66',5,15,13,7,21,23,33,6,36,20,32,56,39,71,25,86,12,78)
p('236cc7',10,12,18,29,16,58,23,72,12,67,7,38);p('499be9',11,15,15,27,13,49,8,25)
p('091638',18,24,27,14,34,19,30,59,37,71,26,86,22,65,16,51)
p('297bdb',24,24,33,11,36,25,31,56,25,63);l('7cdfff',33,14,34,28,30,50)
for k in range(5):
 b('a86632',18,27+6*k,22,31+6*k);b('fff9ab',18,27+6*k,20,29+6*k)
p('020d2e',8,65,20,58,43,67,21,78);p('47ffed',13,65,21,62,40,67,22,73);p('f6ffff',16,65,21,64,33,67,23,68);save('hub')
canvas(38,14)
p('251932',0,0,10,3,29,2,37,6,29,12,10,11,0,13,4,7)
p('ff7924',3,2,11,4,30,4,35,6,30,10,9,10,4,11);b('ffcc42',6,4,30,7);b('fff8cf',7,4,28,5);b('fffefa',18,4,20,9);p('653428',28,3,31,3,36,6,30,9);l('ffde81',33,5,35,6,32,8);save('missile')
canvas(92,68)
p('060d26',1,35,16,27,36,25,13,1,31,5,61,24,76,27,91,34,71,43,45,42,22,62,13,63,26,42)
p('18417c',18,5,30,8,58,29,42,30);p('335eb9',18,5,29,9,38,17);l('54c8ff',28,8,47,21)
p('151f52',33,38,57,39,19,60);l('3889cd',20,58,42,39)
p('3762a4',5,35,31,26,67,27,78,33,43,39);p('152951',10,36,42,34,68,28,88,34,63,41,43,39);p('53d7ff',8,35,35,30,65,32,46,35);p('e2f5ff',16,33,39,28,55,30,26,34);l('65f4ff',47,36,83,34);b('bcfafa',74,31,78,37);save('drone')
