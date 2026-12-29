"""Real R2 room, shallow/wet floor, moving observer, ripple and lamp probes."""
from qa_browser import game,frame
with game(1440,810,'q=high&adaptive=0&god=1') as (pg,ev):
 def read(tag):
  frame(pg,10)
  pg.screenshot(path=tag+'.jpg')
  r=pg.rpc(poolShot=tag)
  print(tag,r,flush=True)
  assert r['source']=='pump' and r['draws']>0
  assert r['expected']==len(r['geom'])>2 and r['raw'][2]>10
  data=r['surface']
  assert abs(data['waterY']-data['plane'])<.001
  assert data['mirrorMode']==1
  assert abs(sum(r['camera'][0:2])-2*data['waterY'])<.002
  assert r['passes']['sodium']>0 and r['passes']['pumpsteel']>10
  return r
 ev("__begin(8,'intake');__sim(1.5,.025)")
 frame(pg,9)
 a=read('flood')
 print('PASS main valves and water geometry',flush=True)
 ev("__input.down.add('KeyW');__sim(1.3,.02);__input.down.clear();__P.pitch=-.4;__sim(.17,.02)")
 b=read('wake')
 assert b['draws']>a['draws'] and b['surface']['pulse']!=a['surface']['pulse']
 assert any(0<=b['surface']['clock']-p[2]<1.4 for p in b['surface']['rings'])
 print('PASS camera parallax, alarm cycle and waves',flush=True)
 ev("__begin(8,'locker');__sim(1.2,.02)")
 c=read('vent')
 assert c['surface']['waterY']<a['surface']['waterY']*.7 and c['surface']['pulse']<=.17
 ev("__begin(8,'ridge1');__sim(.79)")
 frame(pg,9)
 out=pg.rpc(poolShot='closed')
 print('Ridge',out,flush=True)
 assert out['source']=='' and out['passes']['pennants'] and out['passes']['ridgemist']
 print('PASS drainage, ridge wind and mirror disposal')
