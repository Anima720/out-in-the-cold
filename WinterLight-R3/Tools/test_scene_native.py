"""Six local HDR probes under real quality and environment transitions."""
from qa_browser import game,frame
with game(1104,621,'q=high&adaptive=0&god=1&profile=1') as (pg,ev):
 def expect(n,bound=True):
  frame(pg,14)
  r=pg.rpc(report=True)['probe']
  print('Native probe',n,r,flush=True)
  assert r['n']==n and r['bound']==bound and not r['active']
  if bound:
   assert r['width']==192 and r['faces']==6 and r['format'] in (10,11,14,15) and r['brightness']>0
  else:assert not r['brightness']
 ev('__begin(10);__sim(6)')
 expect(1)
 ev("__input.pressed.add('KeyI');__sim(.86)")
 expect(1)
 ev("__profile.setQuality('medium')")
 expect(1,False)
 ev("__profile.setQuality('high')")
 expect(2)
 ev("__begin(20)")
 expect(3)
 assert ev("__G.scene.environmentIntensity<.19 && __G.hoist.lights[1].position.y<-59 && !__profile.W.sky.visible")
 ev("__sim(10.3,.023)")
 expect(3)
 assert ev("__G.hoist.lights[1].position.y<-40 && __G.hoist.lights[1].color.b>.6")
 ev("__sim(12.7,.023)")
 expect(4)
 assert ev("__G.scene.environmentIntensity>.73 && __G.hoist.lights[1].position.y>5 && __profile.W.sky.visible")
 ev("__begin(1);__sim(.23)")
 expect(5)
 assert ev("__G.hoist===null")
 ev("__begin(90);__sim(2)")
 expect(6)
 ev("""window.sweep=__G.scene.environmentIntensity;
      __G.scene.environmentIntensity=.66;__P.yaw+=.84;__sim(.04)""")
 expect(6)
 ev("__G.scene.environmentIntensity=sweep;__profile.setQuality('low')")
 expect(6,False)
 ev("__begin(10);__sim(1.9)")
 expect(6,False)
 print('PASS 6 cubemaps, 36 HDR faces, cage both light states, train, station, inspection, tier fallback')
