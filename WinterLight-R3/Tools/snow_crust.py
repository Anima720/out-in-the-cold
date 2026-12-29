"""Procedural relief maps packed for linear sampling. No photography.
RG = gradient, B = compacted mineral, A = snow cover.
"""
from alpine_mesh import *
from scipy.ndimage import map_coordinates as sample, gaussian_filter as blur

def store(name,data):
 TEMP.mkdir(parents=True,exist_ok=True)
 size=data.shape[1],data.shape[0]
 with (TEMP/('field_'+name+'.dat')).open('wb') as fp:
  fp.write(pack('<II',*size))
  data=np.uint8(np.clip(data*255+.5,0,255))
  fp.write(data.tobytes())
 print(name,size,'inner range',np.percentile(data,[3,97],axis=(0,1)))
def normalise(a,k=1):return .5+k*(a-a.mean())/max(a.std(),1e-6)/5
def limit(x):
 f=np.clip(x,0,1)
 return f*f*(3-2*f)
def packed(height,loss,powder,gain):
 dx=np.roll(height,-1,1)-np.roll(height,1,1);dz=np.roll(height,-1,0)-np.roll(height,1,0)
 return np.stack([.5-dx*gain,.5-dz*gain,loss,powder],axis=2)
def ice_crust(n=1024):
 rng=np.random.default_rng(721)
 v,u=np.indices((n,n),dtype='f')/n
 def perlin(w,h=None,x=u,y=v):
  h=h or w
  noise=rng.standard_normal((h,w),dtype='f')
  return sample(noise,(h*y,w*x),order=3,mode='grid-wrap')
 def stack(w,h=None,x=u,y=v,levels=5):
  return sum(.56**i*perlin(w*2**i,(h or w)*2**i,x,y) for i in range(levels))
 # Layer long wind grooves with a ridged crust and brittle fragments.
 field=stack(6);bend=u+.017*field+.008*stack(4,13)
 fold=perlin(24,6,bend,v);rim=perlin(53,13,bend,v)
 shelf=limit(.53+fold*.64+.20*rim+.063*field)
 shards=stack(103,52,bend,v,3)
 facets=perlin(256)+.7*perlin(485)+.54*perlin(1024)
 ridge=1.-np.abs(2*limit(.38+.21*shards+.15*facets)-1.)
 flow=stack(29,15,bend,v,4)+.49*shards
 h=field*.11+.33*shelf+fold*.065+rim*.025+flow*.027+.018*shards+.026*ridge+.009*facets
 store('crust',packed(h,normalise(facets+.8*shards+.39*ridge),normalise(.96*field+.63*flow+1.1*shelf+.12*facets),3.245))
def wirebrush(n=512):
 rng=np.random.default_rng(4681)
 def field(w,z):
  a=rng.standard_normal((z,w),dtype='f')
  v,u=np.indices((n,n),dtype='f')/n
  return sample(a,(v*z,u*w),order=3,mode='grid-wrap')
 oxide=sum((.68**i)*field(4*2**i,6*2**i) for i in range(7))
 cuts=field(293,6);peel=limit((oxide+.52*cuts+field(512,512)*.4-1.24)*1.67)
 h=.086*peel+.014*field(512,512)+.031*field(145,182)+.018*cuts+.013*oxide
 store('grain',packed(h,normalise(oxide*.43+.38*cuts+peel),normalise(field(212,7)+.74*cuts+.48*field(512,512)),3.85))
if __name__=='__main__':
 ice_crust()
 wirebrush()
