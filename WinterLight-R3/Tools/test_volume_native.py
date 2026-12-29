"""Lighting toggles act on Godot itself. Original R2 viewpoints, unaltered screenshots."""
from qa_browser import game,frame
from io import BytesIO
from PIL import Image
import numpy as np
with game(1152,648,'q=high&adaptive=0&god=1&profile=1') as (pg,ev):
 ev("""window.pose=(x,y,z,a,p)=>{__P.pos.set(x,y,z);__P.camY=y;__P.vel.setScalar(0);
 __P.yaw=a;__P.pitch=p;__sim(.42,.016)};
 __begin(10);__sim(6.44,.03)""")
 pg.add_style_tag(content='#ui{visibility:hidden!important}')
 def grab(k,toggle=''):
  pg.rpc(lighting=toggle)
  frame(pg,18)
  r=pg.rpc(report=True)
  print('Shot',k,round(r['air'],3),r['volume'],r['energy'],r['overhang'],r['probe']['key'],flush=True)
  return np.array(Image.open(BytesIO(pg.screenshot(path=k+'.png'))).convert('RGB'),dtype=float),r
 def delta(a,b,box):
  x,y,w,h=[int(p*s) for p,s in zip(box,[1152,648,1152,648])]
  d=a[y:h,x:w]-b[y:h,x:w]
  return round(float(abs(d).mean()),4),round(float(np.maximum(d,0).mean()),4)
 _,r=grab('mine')
 assert not r['air'] and r['volume'] and not r['overhang']
 ev('__begin(1);pose(.1,1.45,17.81,-.81,.119)')
 sun,r=grab('forest')
 assert r['air']>.53 and r['volume']
 flat,_=grab('flat','ambient')
 contrast=delta(sun,flat,(.27,.04,.618,.46))
 print('Forest scatter',contrast,flush=True)
 ev('__begin(20);__sim(22,.02);pose(2,.04,.39,1.36,.073);__sim(.39)')
 dark,r=grab('house')
 key,_=grab('key','outside')
 weapon=delta(dark,key,(.46,.612,.838,.985))
 wall=delta(dark,key,(.051,.08,.368,.537))
 print('Shadow hands / wall',weapon,wall,flush=True)
 off,_=grab('inside','ambient')
 ext=delta(dark,off,(.239,.086,.466,.361))
 print('Wall scatter',ext,flush=True)
 ev("""pose(0,.03,-7,0,0);__input.pressed.add('KeyI');__sim(.86,.016)""")
 engraved,_=grab('forearm')
 clean,_=grab('no-forearm','self')
 recess=delta(engraved,clean,(.264,.298,.991,.979))
 sky=delta(engraved,clean,(.021,.021,.867,.196))
 ev("""__sim(3);__WP.ammo=8;__input.pressed.add('KeyR');__sim(.772,.016)""")
 grabbed,_=grab('moving-hand')
 free,_=grab('free','self')
 reload=delta(grabbed,free,(.327,.4,.952,.984))
 print('Forearm / sky / reload',recess,sky,reload,flush=True)
 ev("__sim(2.3,.03);pose(2,.04,.39,1.36,.073)")
 for q in ['medium','low','high','medium','high','low','medium','high']:
  ev(f"__profile.setQuality('{q}')")
  frame(pg,7)
  r=pg.rpc(report=True)
  assert bool(r['air'])==(q!='low') and r['volume']==(q!='low')
  if q=='low':assert not r['overhang']
 ev('__begin(90);__sim(4,.03)')
 _,r=grab('night')
 assert .0<r['air']<.6
 ev('__begin(10);__sim(5,.03)')
 _,r=grab('back')
 assert not r['air'] and r['volume'] and not r['overhang']
 print('PASS underground, daylight, moon, tier changes and leak-free return',flush=True)
 assert 2<contrast[0]<38 and ext[1]<.33 and ext[0]<contrast[0]*.36
 print('PASS depth-limited sun scattering and wall occlusion')
 assert 1.4<weapon[0]<24 and wall[0]<.15
 print('PASS scene shadows reach independent arms camera')
 assert .29<recess[0]<17 and sky[0]<.18 and .22<reload[0]<18
 print('PASS arm depth and moving hands')
