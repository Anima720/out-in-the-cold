"""Check the actual native cameras, wingtip ribbons and pilot cutaway."""
from qa_browser import game,frame
with game(1440,810,'q=high&adaptive=0&god=1&profile=1') as (pg,ev):
 ev("__begin(90,'sortie')")
 frame(pg,5)
 previous=0
 last=0
 for t,label in [(2.4,'bow'),(5.2,'bridge'),(7.63,'visor'),(9.11,'salute'),(10.41,'tow'),(13.75,'catapult'),(16.82,'wheel'),(18.34,'rise'),(21.69,'pair'),(23.11,'wings')]:
  ev("dt=>{__sim(dt,.017)}",t-previous)
  previous=t
  frame(pg,6)
  v=pg.rpc(report=True)['views'][0]
  assert v['kind']=='carrier',v
  actual=v['at']
  assert abs(actual-t)<.2,(actual,t)
  m=v['mirror']
  if actual<19.45 and m['eye']>.025:
   assert m['source']=='apron' and m['amount']==2 and m['draws']>last,m
   assert abs(m['eye']+m['mirror'])<.002 and m['h']>=380,m
   last=m['draws']
  else:assert m['amount']==0,m
  if actual>20.3:assert v['vortices']==2,v
  pg.screenshot(path=label+'.jpg')
  print('PASS',label,round(actual,3),v['vortices'],m['source'],m['draws'],flush=True)
 ev("__sim(1.8,.017)")
 frame(pg,5)
 v=pg.rpc(report=True)['views'][0]
 assert v['kind']!='carrier' and v['mirror']['source']!='apron',v
 print('PASS deck released at handover')
