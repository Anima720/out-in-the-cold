"""Verify the occlusion atlas at both the fixed props and the removable ones."""
from alpine_mesh import *
from struct import unpack_from
def check():
 s=TEMP/'field_shift.dat'
 assert s.is_file(),'No shift desk light layers'
 b=s.read_bytes()
 w,h=unpack_from('<II',b)
 a=np.frombuffer(b[8:],'u1').reshape(h,w,4)
 def read(x,z):
  i,j=int((x-6.9)*w/2.8),int((z+63.45)*h/1.75)
  return a[j,i].astype(int)
 for xy in [(7.38,-62.06),(7.147,-62.91),(9.384,-62.633),(8.87,-63.13)]:
  assert read(*xy)[0]>174,(xy,read(*xy))
 assert read(7.83,-62.11)[2]>191 and read(7.83,-62.11)[3]==0
 assert read(8.3,-62.61)[3]>188 and read(8.3,-62.61)[2]==0
 assert np.count_nonzero(a[:,:,2])<w*h*.073 and np.count_nonzero(a[:,:,3])<w*h*.173
 assert read(8.3,-62.61)[0]<51,'laptop ghost remains'
 assert read(7.83,-62.11)[0]<51,'radio ghost remains'
 # Between the cup and lamp there is light. On the opposite side a penumbra.
 assert read(7.202,-62.021)[1]>read(7.557,-62.118)[1]+50
 assert a[:,:,1].max()>195 and np.sum((a[:,:,1]>20)&(a[:,:,1]<240))>8000
 print('PASS static contact, sampled area-light penumbras, distinct radio and laptop channels')
if __name__=='__main__':check()
