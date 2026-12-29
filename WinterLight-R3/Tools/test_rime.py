"""Keep the aiming area of the station clear with a mip-safe frost border."""
from alpine_mesh import *
from struct import unpack_from
def check():
 path=TEMP/'field_rime.dat'
 assert path.exists(),'no edge crystal map for the station panes'
 b=path.read_bytes()
 w,h=unpack_from('<II',b)
 assert w>=736 and h>=832
 a=np.frombuffer(b[8:],'u1').reshape(h,w,4)/255
 v,u=np.indices(a.shape[:2],dtype=float)/np.array([h,w]).reshape(2,1,1)
 extent=np.maximum(abs(u-.5),abs(v-.5))
 centre=a[extent<.297]
 assert np.percentile(centre[:,3],99)<.06 and centre[:,3].mean()<.022
 mean=a[extent>.476][:,3].mean()
 assert .28<mean<.93,mean
 assert a[v>.90][:,3].mean()>a[v<.10][:,3].mean()+.061,'ice is heavier on the lower rail'
 assert (a[:,:,2]>.68).sum()>3426,'no large dendrites'
 print('PASS hoarfrost','mean edge',round(mean,3),'centre',round(centre[:,3].mean(),4))
if __name__=='__main__':check()
