"""Check real geometry for boulders large enough to be visible beside the mine rails."""
from alpine_mesh import Mesh,SHALE
import numpy as np
def check():
 for i in range(24):
  m=Mesh(902+i)
  m.stone((2.91,.021,-8.27),(.236,.158,.296),0x615e57,SHALE,7)
  p=np.array(m.pos);faces=np.array(m.index).reshape(-1,3);n=np.array(m.normal)
  assert p[:,1].min()<-.026,'stone does not enter the bed'
  assert np.max(abs(np.linalg.norm(n,axis=1)-1))<.001
  crown=np.unique(p[p[:,1]>.107,:],axis=0)
  assert len(crown)>=6,'top collapses into one spike'
  assert np.linalg.norm(np.ptp(crown[:,[0,2]],axis=0))>.133,'insufficient crown width'
  assert np.ptp(crown[:,1])>.008,'flat tops'
  a,b,c=(p[faces[:,j]] for j in (0,1,2))
  tris=np.cross(b-a,c-a)
  assert np.all((n[faces].mean(axis=1)*tris).sum(axis=1)<0),'incorrect face winding'
  assert not np.any(np.linalg.norm(tris,axis=1)<1e-9)
 print('PASS 24 rock variants, embedded rims, off-axis crowns, non-degenerate outward faces')
if __name__=='__main__':check()
