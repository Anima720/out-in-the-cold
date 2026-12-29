"""Stone contact masks must begin under their actual meshes and stop at the office."""
from alpine_mesh import *
from struct import unpack_from
def check():
 b=(TEMP/'shadow_mine.dat')
 assert b.exists(),'No contact layer for the loose rock'
 raw=b.read_bytes()
 w,h=unpack_from('<II',raw)
 a=np.frombuffer(raw[8:],np.uint8).reshape(h,w)
 assert w==256 and h==4096 and not a[:24].any()
 def uv(x,z):return int((2-z)*40),int((4+x)*32)
 def sample(x,z):
  j,i=uv(x,z);return a[j,i]
 for z in (-2,-7,-12,-32,-47,-72,-87,-97):
  for x in (-3.25,3.25):
   assert sample(x,z)>188,(x,z,sample(x,z))
 assert not a[uv(0,-51)[0]:uv(0,-69)[0]].any(),'ghost shadows across the doorway'
 assert not a[:,104:152].any(),'altered central track'
 assert 0.024<(a>40).mean()<.2, (a>40).mean()
 assert np.count_nonzero((a>8)&(a<108))>10000,'hard edge'
 for off in (0,10,70,80):
  mesh=(TEMP/f'timber{(off//10)%2}.dat').read_bytes()
  n,_=unpack_from('<II',mesh)
  pts=np.frombuffer(mesh[8:],'<f4',3*n).reshape(-1,3)
  below=pts[(pts[:,1]<.0201)&(np.abs(pts[:,0])<3.25)]
  values=[sample(x,z-off) for x,_,z in below]
  assert len(values)>900 and np.mean(values)>135,(len(values),np.mean(values))
 print('PASS actual bed contact, clear centre & dispatch room,',round((a>40).mean()*100,1),'% footprint')
if __name__=='__main__':check()
