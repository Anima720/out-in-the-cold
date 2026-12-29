"""Follow physical step events. Pixels, contacts, lifetime and map reset."""
from qa_browser import game,frame
from io import BytesIO
from PIL import Image
import numpy as np
with game(1536,864,'q=high&adaptive=0&god=1') as (pg,ev):
 pg.add_style_tag(content='#ui{visibility:hidden!important}')
 def stats():return pg.rpc(report=True)['treads']
 def snap(key,mask=''):
  pg.rpc(lighting=mask);frame(pg,9)
  return np.asarray(Image.open(BytesIO(pg.screenshot(path=key+'.png'))),dtype=float)[:,:,:3]
 ev('__begin(4);__sim(.6,.02)')
 frame(pg,12)
 base=stats()
 print('Arrival',base[:5],ev('__P.pos.toArray()'),flush=True)
 ev("""__P.yaw=0;__P.pitch=-.28;__input.down.add('KeyW');__sim(2.25,.02);
  __input.down.delete('KeyW');__P.yaw=Math.PI;__P.pitch=-.78;__WP.hidden=true;__sim(.33,.02)""")
 frame(pg,14)
 row=stats()
 print('Walk',ev('__P.pos.toArray()'),row[:5],row[5][-8:],flush=True)
 on=snap('walk');off=snap('bare','treads');repeat=snap('again')
 diff=abs((on+repeat)*.5-off)
 pixels=int((diff.max(axis=2)>16).sum())
 print('First-person step pixels',pixels,flush=True)
 assert len(row[4]) and row[1]-row[2]>=3 and pixels>320,(row[:5],pixels)
 assert stats()[1]==row[1]
 print('PASS actual steps, no extra prints when paused',flush=True)
 ev('__begin(10);__sim(4,.025)');frame(pg,9)
 assert stats()[1]==0 and not stats()[4],stats()[:5]
 print('PASS no traces underground',flush=True)
 ev('__begin(0);__sim(.28,.02)');frame(pg,7)
 for k in range(19):
  ev('__sim(.14,.02)');frame(pg,2)
 mates=stats()
 print('Squad',mates[:5],mates[5][-3:],flush=True)
 snap('rail')
 assert mates[2]>0 and mates[3]>0
 print('PASS moving squad contacts',flush=True)
 ev('__begin(8);__sim(.5,.02);__input.down.add("KeyW");__sim(1.31,.016);__input.down.clear();__P.yaw+=Math.PI;__P.pitch=-.85;__sim(.26,.02)')
 frame(pg,9);snap('keeper')
 new=stats()
 print('Keeper',new[:5],new[5][:3],flush=True)
 assert new[0]!=mates[0] and new[1]-new[2]>0 and new[4]
 print('PASS parallel story and area reset',flush=True)
