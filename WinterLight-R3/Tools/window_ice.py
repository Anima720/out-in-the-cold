"""An edge-grown ice film. Transparent centre, directional roots. Linear RGBA."""
from alpine_mesh import *
from snow_crust import store,blur,limit
from PIL import Image,ImageDraw
from scipy.ndimage import map_coordinates
def bake():
 w,h=864,992;sg=2
 rng=Random(54779)
 art=Image.new('L',(w*sg,h*sg))
 pen=ImageDraw.Draw(art)
 def segment(x,y,t,length,depth,opacity):
  width=max(.4,.019*length+.31)
  dx=cos(t)*length;dy=sin(t)*length
  nx=x+dx;ny=y+dy
  width*=sg
  pen.line((x*sg,y*sg,nx*sg,ny*sg),fill=int(opacity),width=max(1,round(width)))
  if depth:
   n=max(3,min(13,int(length*.122)))
   for j in range(n):
    a=(j+rng.uniform(.3,.84))/n
    s=1 if j%2==0 else -1
    angle=t+s*rng.uniform(.665,1.08)
    extent=length*rng.uniform(.18,.365)*(.239+1-a)
    segment(x+dx*a,y+dy*a,angle,extent,depth-1 if extent>11. else 0,opacity*rng.uniform(.738,.97))
 for edge in [1,3,2,0]:
  # Each frond starts on a gasket. A higher proportion of bottom fronds
  # have two generations of lateral branches.
  for _ in range([176,109,67,111][edge]):
   offset=rng.random()
   x,y=[(offset*w,h),(0,offset*h),(offset*w,0),(w,offset*h)][edge]
   a=[-pi/2.,0,pi/2.,pi][edge]+rng.uniform(-1.04,.969)
   l=5+rng.random()**3*[131,84,49,93][edge]
   segment(x,y,a,l,2 if l>61 else 1,rng.uniform(146,255))
  for _ in range([1509,877,514,731][edge]):
   offset=rng.random()
   x,y=[(offset*w,h),(0,offset*h),(offset*w,0),(w,offset*h)][edge]
   a=[-pi/2.,0,pi/2.,pi][edge]+rng.uniform(-1.28,1.28)
   d=rng.random()**2.86*42
   segment(x+cos(a)*d,y+sin(a)*d,a,1+15*rng.random()**2,0,rng.uniform(116,219))
 flake=np.asarray(art.resize((w,h),Image.Resampling.LANCZOS),'f')/255
 v,u=np.indices((h,w),dtype='f');v/=h;u/=w
 state=np.random.default_rng(315)
 def noise(x,y=None):
  y=y or x
  return map_coordinates(state.standard_normal((y,x),dtype='f'),(v*(y-1),u*(x-1)),order=3)
 cloud=noise(12)+.676*noise(31)+.461*noise(69)+.22*noise(191)
 fog=limit(1.-np.minimum.reduce((u/.063,(1-u)/.075,v/.042,(1-v)/.109))+.18*cloud)
 dust=limit(noise(411)*.54+.852*noise(752)+.13)
 run=limit((noise(324,11)+.62*noise(111,4)-1.07)*.734)
 runoff=run*(.08+.53*blur(fog,17.))
 knots=limit(1.43*flake+1.24*blur(flake,1.749)+.38*blur(flake,4.09))
 stray=limit(4.*noise(327)-9.)*.088
 frost=np.clip((.413+.485*dust)*fog+runoff*.196+.836*knots+stray,0,1)
 dy,dx=np.gradient(.43*frost+.27*knots+.154*runoff)
 mask=np.stack((.5+dx*1.64,.5+dy*1.64,knots,frost),axis=-1)
 store('rime',mask)
if __name__=='__main__':bake()
