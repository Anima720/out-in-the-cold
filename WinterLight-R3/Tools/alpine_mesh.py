"""Author the R3 static meshes in metres (Y up). No objects are colliders.
One indexed surface per spatial cell. Bake offline, no Python in the player.
Colour is stored as sRGB in vertex bytes. The two UV values hold finish and seed.
"""
from math import sin, cos, pi, sqrt, exp, floor, tau
from pathlib import Path
from struct import pack
from functools import lru_cache
from random import Random
import numpy as np
ROOT=Path(__file__).resolve().parents[1]
TEMP=ROOT/'QA'/'artwork'
STEEL,PAINT,WOOD,DRIFT,ICE,SHALE,CONCRETE,BEACON,BULB,GLASS,REED,BRASS,RUBBER,LINE,TRACK,SILT,CLOTH=range(17)
def plus(a,b):return (a[0]+b[0],a[1]+b[1],a[2]+b[2])
def sub(a,b):return (a[0]-b[0],a[1]-b[1],a[2]-b[2])
def scale(a,k):return (a[0]*k,a[1]*k,a[2]*k)
def dot(a,b):return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
def cross(a,b):return (a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0])
def norm(a):
 n=sqrt(dot(a,a))
 if n<1e-9:raise ValueError('zero normal')
 return scale(a,1./n)
def mix(a,b,k):return plus(a,scale(sub(b,a),k))
def smooth(a,b,t):
 u=max(0,min(1,(t-a)/(b-a)))
 return u*u*(3-2*u)
@lru_cache(None)
def rgb(col):return tuple((col>>q&255)/255 for q in (16,8,0))
@lru_cache(None)
def phase(n):return [(cos(tau*i/n),sin(tau*i/n)) for i in range(n)]
X,Y,Z=(1,0,0),(0,1,0),(0,0,1)
def axes(v):
 t=norm(v)
 u=norm(cross(t,X if abs(t[0])<.75 else Z))
 return t,u,cross(t,u)
class Mesh:
 def __init__(self,seed):
  self.rng=Random(seed);self.pos=[];self.normal=[];self.uv=[];self.c=[];self.index=[]
 def surface(self,points,col,kind,n=None,salt=None):
  # Submit clockwise-facing polygons in the Godot convention.
  cross_n=cross(sub(points[1],points[0]),sub(points[2],points[0]))
  if dot(cross_n,cross_n)<1.e-16:return
  n=norm(cross_n) if n is None else n
  offset=len(self.pos);count=len(points)
  self.pos.extend(points);self.normal.extend([n]*count)
  self.uv.extend([(kind,self.rng.random() if salt is None else salt)]*count)
  self.c.extend([rgb(col)]*count)
  direct=dot(cross_n,n)<0
  for i in range(1,count-1):
   self.index.extend((offset,offset+i,offset+i+1) if direct else (offset,offset+i+1,offset+i))
 def box(self,c,size,col,kind=STEEL,yaw=0,frame=None,bevel=0):
  u,v,w=frame or ((cos(yaw),0,-sin(yaw)),Y,(sin(yaw),0,cos(yaw)))
  a=[u,v,w];h=[x*.5 for x in size];b=min(bevel,.86*min(h))
  ax,ay,az=[scale(a[i],h[i]-b) for i in range(3)]
  def point(x,y,z):
   return (c[0]+x*ax[0]+y*ay[0]+z*az[0],c[1]+x*ax[1]+y*ay[1]+z*az[1],c[2]+x*ax[2]+y*ay[2]+z*az[2])
  p={(x,y,z):point(x,y,z) for x in (-1,1) for y in (-1,1) for z in (-1,1)}
  salt=self.rng.random()
  for i in range(3):
   j=(i+1)%3;k=(i+2)%3
   for sign in (-1,1):
    n=scale(a[i],sign)
    def corner(s,t,l=i):
     val=[0,0,0];val[i]=sign;val[j]=s;val[k]=t
     return plus(p[tuple(val)],scale(a[l],val[l]*b))
    self.surface([corner(-1,-1),corner(1,-1),corner(1,1),corner(-1,1)],col,kind,n,salt)
    if b:
     for s in [-1,1]:
      self.surface([corner(s,-1),corner(s,1),corner(s,1,j),corner(s,-1,j)],col,kind,norm(plus(n,scale(a[j],s))),salt)
  if b:
   for key,point0 in p.items():
    directions=[scale(a[d],key[d]) for d in range(3)]
    self.surface([plus(point0,scale(s,b)) for s in directions],col,kind,norm(plus(plus(*directions[:2]),directions[2])),salt)
 def bar(self,a,b,w,d,col,kind=STEEL):
  v=norm(sub(b,a))
  # Faces parallel to the line of sight stay exactly flush at the joints.
  u=norm(cross(v,Z if abs(v[2])<.92 else X))
  self.box(mix(a,b,.5),(w,sqrt(dot(sub(b,a),sub(b,a))),d),col,kind,frame=(u,v,cross(u,v)))
 def rod(self,a,b,r,col,kind=STEEL,n=8,end=None,caps=True):
  v=sub(b,a)
  if dot(v,v)<1e-12:return
  t,u,w=axes(v);r2=r if end is None else end
  p=[plus(scale(u,f),scale(w,g)) for f,g in phase(n)]
  pa=[plus(a,scale(x,r)) for x in p];pb=[plus(b,scale(x,r2)) for x in p]
  salt=self.rng.random()
  for j in range(n):
   normal=norm(plus(mix(p[j-1],p[j],.5),scale(t,(r-r2)/sqrt(dot(v,v)))))
   self.surface([pa[j-1],pa[j],pb[j],pb[j-1]],col,kind,normal,salt)
  if caps:
   self.surface(pa,col,kind,scale(t,-1),salt)
   self.surface(pb,col,kind,t,salt)
 def catenary(self,a,b,r,sag,col=0x272321,n=10,kind=LINE,sides=5):
  x=a
  for i in range(1,n+1):
   f=i/n;y=plus(mix(a,b,f),(0,-4*sag*f*(1-f),0))
   self.rod(x,y,r,col,kind,sides,caps=False);x=y
 def stone(self,c,scale3,col,kind=SHALE,n=6):
  r=self.rng.random;ang=tau*r()
  x,y,z=c;w,h,d=scale3
  if max(w,d)>.163:
   # Jointed wall rock. A large, slightly tilted fracture face is framed
   # by a chipped rolling edge and an irregular buried skirt. Keep broad
   # planes while softening their boundary normals a little.
   n=max(7,n);m=len(self.pos)
   shear=r()*tau;tip_x,tip_z=cos(shear)*.22,sin(shear)*.22
   facets=[];tilt=r()*.1+.032
   for i in range(n):
    t=ang+tau*(i+.29*r())/n
    a=cos(t)*(.76+.34*r());b=sin(t)*(.79+.285*r())
    facets.append((a,b,.056+.21*r(),(.78+.19*r()),.647+.115*r(),.344+.187*r()))
   for layer in range(4):
    for a,b,lip,side,shoulder,cap in facets:
     radius=[.947,1.,side*.875,cap][layer]
     slope=tilt*(.49*a-.73*b)
     y0=[-.55-.27*r(),lip,shoulder+slope,.948+slope*.667+.042*r()][layer]
     ox=radius*a+tip_x*y0;oz=radius*b+tip_z*y0
     self.pos.append((x+ox*w,y+y0*h,z+oz*d))
     self.normal.append(norm((a*h/w,max(.033,y0),b*h/d)))
     self.c.append(rgb(col));self.uv.append((kind,ang/tau))
   top=len(self.pos)
   self.pos.append((x+tip_x*w,y+h*1.016,z+tip_z*d))
   self.normal.append(Y);self.c.append(rgb(col));self.uv.append((kind,ang/tau))
   for row in range(4):
    for j in range(n):
     i=m+row*n+j;k=m+row*n+(j+1)%n
     if row<3:self.index.extend((i,k,i+n,k,k+n,i+n))
     else:self.index.extend((i,k,top))
   return
  a=[];b=[];ratio=.76+.2*r();tilt=(r()-.5)*w*.33
  for i in range(n):
   t=ang+tau*(i+.28*r())/n
   p=w*cos(t)*(.82+.34*r());q=d*sin(t)*(.86+.26*r())
   a.append((x+p,y-h*(.35+.36*r()),z+q))
   b.append((x+p*ratio+tilt,y+h*(.29+.52*r()),z+q*ratio))
  peak=(x+tilt,y+h,z)
  for j in range(n):
   self.surface([a[j-1],b[j-1],b[j],a[j]],col,kind)
   self.surface([b[j-1],peak,b[j]],col,kind)
 def snow(self,c,size,seed=0,n=14,kind=DRIFT,col=0xe2e9f3,rough=.12):
  # Irregular skirts, smooth full crown. Embed the foot in the real surface.
  rng=self.rng
  cx,cy,cz=c;w,h,d=size;m=len(self.pos);salt=rng.random()
  angles=[(j+.105*rng.random())*tau/n+seed for j in range(n)]
  radii=[1+rough*(.65*sin(3*a+seed)+.3*sin(6*a+seed)+.32*(rng.random()-.5)) for a in angles]
  for scale2,height in [(1,-.28),(.94,.17),(.7,.64),(.37,.922)]:
   for a,rad in zip(angles,radii):
    x,z=cos(a)*rad*scale2,sin(a)*rad*scale2
    y=height*(.99+rough*rng.uniform(-.28,.21))
    self.pos.append((cx+w*(x+height*.135),cy+y*h,cz+d*z))
    self.normal.append(norm((x*h/w,max(.12,y),z*h/d)))
    self.c.append(rgb(col));self.uv.append((kind,salt))
  apex=len(self.pos)
  self.pos.append((cx+.14*w,cy+h,cz));self.normal.append(Y);self.c.append(rgb(col));self.uv.append((kind,salt))
  for row in range(4):
   for j in range(n):
    i=m+row*n+j;k=m+row*n+(j+1)%n
    if row<3:self.index.extend((i,k,i+n,k,k+n,i+n))
    else:self.index.extend((i,k,apex))
 def dune(self,c,size,ground,n=17,rough=.19):
  """Wind-packed drift. Conform every vertex to the real triangle below it,
  taper the edges below the surface and preserve the local terrain gradient."""
  r=self.rng
  x,y,z=c;w,h,d=size
  start=len(self.pos);offset=r.uniform(-pi,pi);seed=r.random()
  angles=[tau*(j+r.uniform(-.11,.11))/n+offset for j in range(n)]
  extent=[1+rough*(sin(3*t+offset)*.56+cos(5*t)*.29+r.uniform(-.24,.24)) for t in angles]
  def vertex(px,lift,pz,sx,sz):
   ground_y=ground(px,pz)
   deltax=(ground(px+.03,pz)-ground(px-.03,pz))/.06
   deltaz=(ground(px,pz+.03)-ground(px,pz-.03))/.06
   self.pos.append((px,ground_y+y+lift,pz))
   self.normal.append(norm((sx-deltax,1.,sz-deltaz)))
   self.uv.append((17,max(0.,min(1.,lift/h))));self.c.append(rgb(0xd5e3ef))
  for radius in (1.,.887,.667,.43,.208):
   step=cos(radius*pi)*.5+.5
   for t,along in zip(angles,extent):
    p=radius*along*cos(t);q=radius*along*sin(t)
    drift=1+rough*(.71*sin(t*3.+offset*2)+.4*sin(5.*t+offset))*radius
    lift=step*h*drift-(.058 if radius==1 else 0)
    grad=h*pi*.5*sin(radius*pi)/along
    vertex(x+(p+.236*step)*w,lift,z+q*d,grad*cos(t)/w,grad*sin(t)/d)
  top=len(self.pos);vertex(x+.236*w,h,z,0.,0.)
  for i in range(5):
   for j in range(n):
    a=start+i*n+j;b=start+i*n+(j+1)%n
    if i<4:self.index.extend((a,b,a+n,b,b+n,a+n))
    else:self.index.extend((a,b,top))
 def weeds(self,pos,s=.45,points=11):
  r=self.rng
  for _ in range(points):
   start=plus(pos,(r.uniform(-.22,.22),-.078,r.uniform(-.12,.12)))
   dx=s*r.uniform(-.91,.99);dz=s*r.uniform(-.78,.78);dy=s*r.uniform(.49,1.04)
   top=plus(start,(dx,dy,dz));mid=plus(start,(dx*.31,dy*.69,dz*.37))
   tint=r.choice([0x91664a,0x856248,0xba966d,0xb1a078,0x655343])
   self.rod(start,mid,.009*s+.005,tint,REED,3,end=.007,caps=False)
   self.rod(mid,top,.007,tint,REED,3,end=.002,caps=False)
   if r.random()>.68:self.rod(mix(mid,top,.84),top,.014,0xeedeb3,REED,3,end=.009,caps=False)
 def write(self,name):
  TEMP.mkdir(exist_ok=True,parents=True)
  a=[np.asarray(s,dtype='<f4') for s in (self.pos,self.normal,self.c,self.uv)]
  assert all(np.isfinite(s).all() for s in a)
  n=len(a[0]);idx=np.array(self.index,dtype='<i4')
  assert n and idx.size%3==0 and np.min(idx)>=0 and np.max(idx)<n and all(len(t)==n for t in a)
  with (TEMP/(name+'.dat')).open('wb') as f:
   f.write(pack('<II',n,len(idx)))
   for buf in a+[idx]:f.write(buf.tobytes())
  print(name,n,'vertices',len(idx)//3,'triangles',flush=True)
