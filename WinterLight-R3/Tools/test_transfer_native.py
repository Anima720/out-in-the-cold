"""The hand-off has to remain covered even when the scene, pilot and horizon swap."""
from qa_browser import game,frame
with game(1280,720,'q=high&adaptive=0&profile=1') as (pg,ev):
 def setup(k):
  ev("""__begin(90);__sim(.17);window.s=__G.survival;
  __P.pos.set(1.5,4.3,-3.1);__P.yaw=0;__P.pitch=-.18;__sim(.21,.05);
  window.key=(k)=>{__input.pressed.add(k);__sim(.034,.017)};
  if(%s===5){key("Enter");__sim(.54)}s.stock[%s]=true;key("Digit%s");"""%(k,k,k%10))
  frame(pg,3)
 def step(label,t,is_return=False):
  u=ev('__G.sortie.f.transition')
  ev(f'__sim({(t-u)*(2.6 if is_return else 3.6)},.0125)')
  frame(pg,5)
  r=pg.rpc(report=True)
  p=r['passage']
  print(label,ev('__G.sortie.f.transition'),r['crossing'],p,flush=True)
  assert p and r['crossing'] and p['samples']==11
  assert abs(t-ev('__G.sortie.f.transition'))<.006
  if .45<t<.55:assert p['shutter']==1
  if abs((1-t if is_return else t)-.115)<.005:assert p['count']==479 and p['squall'][0]>.98
  pg.screenshot(path=label+'.jpg')
 for k in [9,8,10]:
  setup(k)
  assert ev('__G.sortie.f.phase==="enter"')
  prefix=str(k)+'-'
  step(prefix+'snow',.115)
  step(prefix+'under',.49)
  step(prefix+'over',.51)
  step(prefix+'rise',.746)
  ev('__sim(1.04)')
  frame(pg,3)
  assert ev('__G.sortie.f.phase==="active"') and not pg.rpc(report=True)['crossing']
  pg.screenshot(path=prefix+'flying.jpg')
  ev("__input.down.add('KeyF');__sim(.73);__input.down.clear()")
  assert ev('__G.sortie.f.phase==="return"')
  step(prefix+'descending',.28,True)
  step(prefix+'handoff',.50,True)
  step(prefix+'back',.885,True)
  ev('__sim(.48)')
  frame(pg,4)
  assert ev('!__G.sortie&&__P.enabled&&!s.relief') and not pg.rpc(report=True)['crossing']
  print('PASS transfer',k,flush=True)
 for k in [5,7]:
  setup(k)
  ev('__sim(.61)')
  for i,t in enumerate([0,1.6,1.47,.63]):
   if t:ev(f'__sim({t},.037)')
   frame(pg,4)
   r=pg.rpc(report=True)
   monitor=next((v for v in r['views'] if v['monitor']),None)
   print('monitor',k,i,monitor,flush=True)
   assert r['pip'] and monitor and monitor['pixels']==monitor['monitor']['res']==[512,288]
   pg.screenshot(path=f'feed{k}-{i}.jpg')
   if i==0:
    ev('__input.rmb=true;__sim(.15)')
    frame(pg,4)
    assert not pg.rpc(report=True)['pip']
    ev('__input.rmb=false')
  ev('__sim(2)')
  frame(pg,4)
  assert not pg.rpc(report=True)['pip']
  print('PASS observer',k,flush=True)
