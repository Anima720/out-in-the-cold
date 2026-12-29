"""Live R2 call-for-fire tests. Inspect Godot lights and the second eye."""
from qa_browser import game,frame
with game(1216,684,'q=high&adaptive=0&profile=1&god=1') as (pg,ev):
 ev('__begin(90)')
 frame(pg,4)
 ev("""()=>{
   __sim(.52);__input.down.add('KeyZ');
   const s=__G.survival;
   s.phase='combat';
   window.battery=s.battery;
   window.observe=(name,t)=>{
     if(!battery.missions.length||battery.missions[0].kind!==name){
       battery.clear();
       if(!battery.call(name,{x:-4,z:-28}))throw Error(name);
     }
     battery.missions[0].t=t;
   };
 }""")
 def peek(name,t,tag=''):
  ev(f"observe('{name}',{t})")
  frame(pg,6)
  a=pg.rpc(report=True)
  assert a['pip'],a
  p=next(v for v in a['views'] if v['special'])
  meta=p.pop('special')
  meta['preference']=meta.pop('ao')
  p.update(meta)
  p['lens']=a['lenses'][2]
  print(name,t,p,flush=True)
  assert p['pixels']==p['res']
  if tag:
   pg.screenshot(path=tag+'.jpg')
   if p['mirror']['h']:
    count=pg.rpc(specular=[2,tag+'-mirror.jpg'])
    assert count>24,(count,p)
  return p
 field=peek('field',.28,'field')
 close=peek('field',.805,'close')
 next_gun=peek('field',1.84,'next')
 over=peek('naval',.32,'over')
 shot=peek('naval',1.32,'shot')
 after=peek('naval',2.73,'after')
 for v in (field,close,next_gun,over,shot,after):
  assert v['res']==[1440,810] and v['output']>940,v
  assert v['ao'] and v['ssil'] and v['shadows'] and v['casters']>10,v
  assert all(v['lens'][:2]),v
 assert close['focus'][0]>next_gun['focus'][0]>field['focus'][0]
 assert shot['focus'][0]>over['focus'][0]*3
 assert shot['flash']>.24 and close['flash']>.24 and after['flash']==0
 assert close['ring'][2]>0 and not field['ring'][2]
 assert shot['pressure'][0]>shot['pressure'][1]>0>shot['pressure'][2]
 assert not close['pressure'] and not close['mirror']['source']
 assert [v['mirror']['amount'] for v in (over,shot,after)]==[1,2,1]
 last=shot['mirror']['tex']
 assert last and over['mirror']['tex']==after['mirror']['tex']==last and after['mirror']['h']==360
 print('PASS field and ship, shadowed geometry, focus pulls, 3 pressure fronts, shared reflection target',flush=True)
 ev("__input.down.delete('KeyZ');__input.rmb=true")
 frame(pg,4)
 assert ev("document.querySelector('.battery-film').hidden")
 ev("__input.rmb=false")
 small=peek('field',.842,'small')
 assert small['output']<590
 for level in ['medium','low','high']:
  ev(f"__profile.setQuality('{level}')")
  frame(pg,4)
  current=peek('field',.925)
  assert current['res'][1]=={'medium':648,'low':396,'high':810}[level],current
  assert bool(current['ao'])==bool(current['shadows'])==(level!='low') and bool(current['ssil'])==(level=='high'),current
  if level=='low':assert current['focus'][2]==current['ring'][2]==0 and not any(current['lens'][:2])
  sea=peek('naval',1.36,level)
  assert sea['mirror']['h']=={'medium':216,'low':0,'high':360}[level],sea
  assert sea['mirror']['amount']==(0 if level=='low' else 2),sea
  if level!='low':assert last<sea['mirror']['tex']
  last=sea['mirror']['tex']
 ev('__begin(4)')
 frame(pg,5)
 assert ev("!__G.survival&&!document.querySelector('.battery-film')")
 assert not pg.rpc(report=True)['pip']
 print('PASS waterline and deck, ADS suppression, resize during fire, three presets and return to campaign',flush=True)

