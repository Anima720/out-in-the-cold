"""Regression checks for visible native scenery at the original checkpoints."""
from qa_browser import game,frame
from PIL import Image,ImageStat,ImageChops
from io import BytesIO
import json
with game(1440,810,'q=high&adaptive=0&profile=1&god=1') as (pg,ev):
 report=[]
 def sample(name,zone=None,shot=True):
  frame(pg,10)
  result=pg.rpc(survey=True)
  report.append([name,result])
  (pg.folder/'survey.json').write_text(json.dumps(report,indent=2),'utf8')
  assert result['zone']==([] if not zone else [zone]),(name,result)
  if zone!='rail':assert not result['pieces']
  assert not ev('__errors.length'),ev('__errors')
  if zone!='post':
   assert result['bulbs']==0 and not result['halo']
  if shot:pg.screenshot(path=name+'.jpg',quality=95)
  print('PASS',name,result['step'],result['zone'],'rack count',len(result['pieces']),'lamps',result['bulbs'],flush=True)
  return result
 def capture(name):
  frame(pg,6)
  return Image.open(BytesIO(pg.screenshot(path=name+'.png'))).convert('RGB')
 def light(im):
  # Two front windows, without aiming dot or the hands.
  w,h=im.size
  def rect(a,b,c,d):return im.crop((int(w*a),int(h*b),int(w*c),int(h*d))).convert('L')
  score=sum(ImageStat.Stat(rect(*r)).mean[0] for r in [(.294,.413,.44,.511),(.553,.413,.682,.511)])
  return round(score*.5,2)
 ev('__begin(10);__sim(6.66,.024)')
 sample('mine','mine')
 ev('__P.pos.set(-1.997,0,-7.1);__P.pitch=-.71;__P.yaw=.64;__sim(.34,.018)')
 sample('drips','mine')
 ev('__begin(20);__sim(.34)')
 sample('hoist')
 ev('__begin(0);__sim(.4,.02)')
 r=sample('line','rail')
 assert 4<=len(r['pieces'])<=44 and abs(r['route']-r['z'])<.001
 ev('__begin(3);__sim(.64,.023)')
 r=sample('crossing','rail')
 assert abs(r['route']-r['z'])<.001
 if r['cut'] is not None:
  for name,z,width in r['pieces']:
   if name.startswith('bank'):continue
   span=6.5 if name.startswith('way') else .65 if name=='joint1' else 1.95
   assert -z+span<=r['cut']+.002 or -z>=r['cut']+90-.002,(name,-z,r['cut'])
 ev('__begin(4);__sim(1.63,.021)')
 sample('day','relay')
 ev('__begin(90);__sim(8.8,.023)')
 sample('watch','relay')
 ev("__begin(8,'start');__sim(.659,.02)")
 lit=sample('power','post')
 assert lit['bulbs']==2 and lit['halo'] and lit['power']
 a=capture('warm')
 hold=sample('still','post',False)
 assert lit['time']==hold['time']
 b=capture('hold')
 still=ImageStat.Stat(ImageChops.difference(a,b).crop((290,95,1080,450))).mean
 assert max(still)<2.1,still
 print('PASS held mission clock, temporal image error',still)
 ev("__profile.setQuality('low')")
 low=sample('economy','post')
 assert low['power'] and not low['bulbs'] and not low['halo']
 ev("__profile.setQuality('high');__begin(8,'wire');__P.pos.set(15.97,0,32.48);__P.yaw=.111;__P.camY=0;__P.pitch=0;__P.vel.set(0,0,0);__sim(.44,.02)")
 dark=sample('failed-line','post')
 assert not dark['bulbs'] and not dark['power'] and not dark['halo']
 c=capture('blackout')
 assert light(a)-light(c)>9.,(light(a),light(c))
 print('PASS window power affects rendered facade',light(a),light(c))
 ev("__begin(8,'power');__sim(.35,.02)")
 sample('yard','yard')
 ev("__begin(8,'intake');__sim(.54,.02)")
 sample('pump')
 ev('__begin(10);__sim(6.4,.02)')
 sample('return','mine')
 pg.keyboard.press('Escape')
 frame(pg,4)
 m=sample('paused','mine',False)
 assert ev('__G.paused')
 pg.keyboard.press('p')
 photo=sample('shutter','mine')
 assert photo['stage']=='photo' and abs(m['time']-photo['time'])<.0001
 print('PASS photography keeps the actual mine in place')
