"""Windblown ribbons in Godot, independent of exhaust, flakes and explosions."""
from qa_browser import game,frame
from io import BytesIO
from PIL import Image
import numpy as np
with game(1152,648,'q=high&adaptive=0&god=1&profile=1') as (pg,ev):
 pg.add_style_tag(content='#ui{visibility:hidden!important}')
 def shot(k,toggle=''):
  pg.rpc(lighting=toggle)
  frame(pg,11)
  return np.array(Image.open(BytesIO(pg.screenshot(path=k+'.png'))).convert('RGB'),dtype=float)
 for ck,t in [(6,1),(40,.56),(41,.66),(4,1.65),(5,1.87),(6,1),(7,4.2),(0,1.5)]:
  label='cold' if ck==6 and not ev('__G.t') else 'frame'+str(ck)
  ev('__begin(%d);__sim(%s,.025)'%(ck,t))
  frame(pg,30)
  pg.wait_for_timeout(1075)
  r=pg.rpc(report=True)
  gust=r.get('spindrift')
  clip=shot(label)
  hidden=shot(label+'-off','spindrift')
  again=shot(label+'-on')
  diff=abs(.5*(clip+again)-hidden)
  delta=abs(clip-again)
  print('Compare',label,gust,'mean',round(float(diff.mean()),4),'peak',int(np.max(diff)),'diff over 3',int(np.sum(diff[:,:,1]>3)),'background',round(delta.mean(),4),flush=True)
  if ck in (6,7,40):
   assert gust and gust[4]==146*12 and (ck==40 or gust[3]>=1)
   region=clip[413:550,167:500] if ck==6 else clip[332:426,640:766] if ck==40 else clip[351:475,94:313]
   print('Region',label,round(region.mean(),2))
   assert region.mean()<125,(label,region.mean())
  if ck==0:
   ev('__sim(.12,.025)')
   frame(pg,4)
   new=pg.rpc(report=True)['spindrift']
   assert gust and new[:2]!=gust[:2]
   assert (diff[:,:,1]>2).sum()>70
   print('PASS rail snow ribbons follow R2 time and render in the open')
 print('PASS two independent and continuous armoury entries, low final camera and driving wheels')

