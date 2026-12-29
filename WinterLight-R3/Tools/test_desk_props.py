from alpine_mesh import *
from struct import unpack_from
def check():
 def read(name,limit):
  file=TEMP/(name+'.dat')
  assert file.exists(),'missing '+name
  b=file.read_bytes()
  n,k=unpack_from('<II',b)
  assert 0<k//3<=limit,(name,k//3)
  xyz=np.frombuffer(b,'<f4',3*n,8).reshape(n,3)
  assert np.isfinite(xyz).all()
  print(name,k//3,'triangles')
  return xyz
 a=read('shift_items',18700)
 glass=read('shift_optics',250)
 assert np.min(glass[:,1])>.851
 cup=a[(a[:,0]>7.294)&(a[:,0]<7.457)&(np.abs(a[:,2]+62.06)<.079)]
 assert len(cup)>110 and 1.007<cup[:,1].max()<1.028
 # Keep the replacement radio volume and the whole rotating laptop lid clear.
 for lo,hi in [((7.668,.85,-62.219),(7.99,1.23,-62.004)),((8.049,.846,-62.946),(8.554,1.26,-62.401))]:
  assert not np.any(np.all((a>lo)&(a<hi),axis=1)),'item occupies interactive prop space'
 assert a[:,1].min()>=.822
 wall=read('shift_wall',16500)
 assert np.min(wall[:,1])>.024 and np.max(wall[:,1])<3.189
 assert not np.any((wall[:,0]<4.)&(wall[:,2]>-63.7)&(wall[:,2]<-59.2))
 print('PASS lamp, cup, lenses, trim, props, doorway and hinge clear')
if __name__=='__main__':check()
