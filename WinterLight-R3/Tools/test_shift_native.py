"""Check quick B pickup, F fold, cancel, repeat and retry using the real game state."""
from qa_browser import game,frame
from scene_book import desk
from PIL import Image,ImageStat,ImageChops
import json
from io import BytesIO
with game(1440,810,'q=medium&adaptive=0&profile=1&god=1') as (pg,ev):
 def shot(name,bits):
  frame(pg,9)
  report=pg.rpc(survey=True)
  assert not ev('__errors.length'),ev('__errors')
  image=Image.open(BytesIO(pg.screenshot(path=name+'.png'))).convert('RGB')
  print(name,'checkpoint',report['step'],'props',report.get('objects'),'expected',bits,flush=True)
  assert report.get('objects')==bits,(name,report)
  return image
 def return_to_desk():ev('(()=>{__begin(10);__sim(7,.02);'+desk+'})()')
 return_to_desk()
 a=shot('shift',3)
 ev('__input.pressed.add("KeyB");__sim(.085,.015);__input.pressed.clear()')
 b=shot('collected',1)
 ev('__input.down.add("KeyF");__sim(.91,.017)')
 assert .1<ev('__D.cv.fold')<.99
 shot('partial',1)
 ev('__input.down.clear();__sim(.82,.017)')
 assert ev('__D.cv.fold')<.02
 shot('cancel',1)
 ev('__input.down.add("KeyF");__sim(1.83,.016);__input.down.clear();__sim(2.20,.017)')
 assert ev('__D.ck===11 && __D.cv.intel')
 c=shot('empty',0)
 def metric(x,y,box):return sum(ImageStat.Stat(ImageChops.difference(x,y).crop(box)).mean)/3.
 assert metric(a,b,(381,495,552,621))>5,'radio did not disappear'
 assert metric(b,c,(650,371,793,483))>6,'laptop did not disappear'
 ev('__begin(11);__sim(.45,.02)')
 shot('retry',0)
 return_to_desk()
 shot('again',1)
 ev('__P.pos.set(7.481,0,-61.345);__P.vel.setScalar(0);__P.pitch=-.719;__P.yaw=.107;__sim(.37,.02)')
 shot('tea',1)
 ev('__P.pos.set(9.133,0,-61.248);__P.vel.setScalar(0);__P.pitch=-.5;__P.yaw=-.06;__sim(.34,.02)')
 shot('lamp',1)
 ev('__begin(0);__sim(.44,.02)')
 shot('exit',0)
 print('PASS desk, radio pickup, laptop interrupt and collect, restart, rail exit')
