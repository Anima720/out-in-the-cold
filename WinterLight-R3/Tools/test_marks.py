"""R2 dynamic hit decals use the shared 96-slot atlas. Verify the
instance parameters and pixel footprint even if the transform is static."""
from qa_browser import game,frame
from io import BytesIO
from PIL import Image
import numpy as np
with game(1152,648,'q=high&adaptive=0&god=1') as (pg,ev):
 ev('__begin(4);__P.pitch=-.61;__sim(.51,.02);__WP.hidden=true')
 pg.add_style_tag(content='#ui{visibility:hidden!important}')
 frame(pg,13)
 pg.wait_for_timeout(1100)
 def grab(k,filter=''):
  pg.rpc(lighting=filter);frame(pg,8)
  return np.array(Image.open(BytesIO(pg.screenshot(path=k+'.png'))).convert('RGB'),dtype=float)
 assert ev('''()=>{window.sl=__G.fx.bloodPool(__P.pos.clone().add(new __THREE.Vector3(-.44,.15,-2.28)),.51);
  __sim(.08,.02);return sl>=0}''')
 def visible(key):
  frame(pg,5)
  count,marks=pg.rpc(report=True)['marks']
  numbers=ev('Array.from(__blood.aB.array.slice(sl*4,sl*4+3))')
  matrix=ev('__blood.mesh.instanceMatrix.version')
  assert count==96
  slot=next(row for row in marks if row[0]==ev('sl'))
  assert max(abs(x-y) for x,y in zip(numbers,slot[1:]))<.0003,(slot,numbers)
  scene=grab(key)
  clean=grab(key+'-off','marks')
  restored=grab(key+'-on')
  delta=abs(.5*(scene+restored)-clean)
  relevant=np.where(delta[:,:,1]>25)
  footprint=len(relevant[0])
  print('Surface',key,'state',slot,'matrix',matrix,'pixels',footprint,flush=True)
  return numbers,footprint,matrix
 before=visible('start')
 ev('__sim(3.88,.02)')
 after=visible('late')
 assert .02<before[0][0]<.36 and after[0][0]>.96
 assert after[1]>max(before[1]*2,300)
 print('PASS coverage and original atlas cells update independently from poses',flush=True)
 ev('__blood.inst[sl].t=84.92;__sim(.14,.02)')
 half=visible('fading')
 assert .41<half[0][1]<.56 and 0<half[1]<after[1]*1.6
 ev('__blood.inst[sl].t=89.96;__sim(.11,.02)')
 frame(pg,5)
 assert not any(m[0]==ev('sl') for m in pg.rpc(report=True)['marks'][1])
 print('PASS fade and retirement',flush=True)

