"""R2 optics. Compare the actual Godot attachment on the frozen original animation."""
from qa_browser import frame,game
with game(1072,603,"q=high&adaptive=0&profile=1&god=1") as (pg,ev):
 pg.click('[data-p=set]')
 assert pg.locator('[data-pref=occlusion]').is_enabled()
 pg.locator('[data-pref=focus]').fill('100')
 pg.locator('[data-pref=occlusion]').fill('110')
 pg.click('[data-q=low]')
 assert pg.locator('[data-pref=occlusion]').is_disabled()
 assert pg.locator('[data-pref=focus]').is_disabled()
 pg.click('[data-q=high]')
 assert pg.locator('[data-pref=occlusion]').input_value()=='110'
 assert pg.locator('[data-pref=focus]').input_value()=='100'
 pg.keyboard.press('Escape')
 ev('__begin(10)')
 frame(pg,3)
 ev('__sim(1.67,.03)')
 def shot(k=''):
  frame(pg,5)
  r=pg.rpc(report=True)
  v=next(v for v in r['views'] if v['kind']=='hands')
  if k:pg.screenshot(path=k+'.jpg')
  print(k,'eye',r['lens'],'near',v['handLens'],'contact',v['contact'],'active',v['armed'],flush=True)
  return r,v
 def change(k,x):
  pg.keyboard.press('Escape')
  pg.locator(f'[data-pref={k}]').fill(str(x))
  pg.click('[data-a=resume]')
  pg.wait_for_function('!__input.waiting&&!__G.paused')
  frame(pg,3)
 def pair(effect='lens'):
  v=pg.rpc(gearPair=effect)
  print('GPU response',v,flush=True)
  assert not v['top']
  return v
 r,v=shot('wake')
 assert r['lens'][1]>0 and r['views'][0]['ao'] and v['ao'] and abs(v['contact']-1.1)<.001
 ev('__sim(6.1,.03)')
 r,v=shot('rest')
 assert v['armed'] and not r['lens'][1] and not v['handLens'][2]
 assert pair('contact')['changed']>75
 change('occlusion',0)
 r,v=shot('ambient')
 assert not r['views'][0]['ao'] and not v['ao'] and not v['armed']
 print('PASS settings persistence, wake and independent receiver relief',flush=True)
 change('occlusion',100)
 ev("__input.pressed.add('KeyI');__sim(.94,.02)")
 r,v=shot('inspect')
 assert v['handLens'][3]==2 and v['handLens'][2]>2 and r['lens'][2]>2 and not r['lens'][3]
 assert pair()['changed']>360
 change('focus',0)
 r,v=shot('flat')
 assert not v['handLens'][2] and not r['lens'][2]
 print('PASS inspection focus changes',flush=True)
 ev('__sim(3.81,.03)')
 change('focus',100)
 ev('__input.rmb=true;__sim(.71,.02)')
 r,v=shot('aim')
 assert ev('__WP.adsT>.95') and v['handLens'][3]==1 and r['lens'][3]==1
 p=pair()
 assert p['changed']>100 and not p['centre']
 assert r['views'][0]['armed']
 sky=pg.rpc(guard=True)
 print('World HDR response',sky,flush=True)
 assert sky['changed']>130 and not sky['centre']
 print('PASS ADS, clear centre and near forearm',flush=True)
 ev('__input.rmb=false')
 change('focus',85)
 ev("__sim(.64);__WP.ammo=10;__input.pressed.add('KeyR');__sim(.66,.017)")
 r,v=shot('reload')
 assert v['handLens'][3]==3 and v['handLens'][2]>.8
 assert pair()['changed']>80
 print('PASS focus follows the reload',flush=True)
 pg.set_viewport_size({'width':937,'height':531})
 for name in ('medium','low','high'):
  ev(f"__profile.setQuality('{name}')")
  r,v=shot()
  assert bool(v['handLens'][2])==(name!='low') and bool(v['contact'])==(name=='high')
  assert v['armed']==(name!='low')
 ev('__begin(90);__sim(.25)')
 r,v=shot()
 assert ev('!!__G.survival') and not r['lens'][2] and not v['handLens'][2]
 print('PASS quality and level switches clear focus')
 ev('__begin(7);__sim(.78,.02)')
 frame(pg,6)
 assert abs(pg.rpc(report=True)['veil'][1]-.72)<.01
 ev('__G.showTitle()')
 frame(pg,3)
 assert not ev('__fin.on') and not pg.rpc(report=True)['veil']
 ev("__begin(90,'sortie');__sim(2.41)")
 frame(pg,6)
 assert not pg.rpc(report=True)['veil'] and ev('!__fin.on&&!__G.renderer.domElement.style.filter')
 pg.screenshot(path='deck.jpg')
 print('PASS resolving finale treatment while leaving mid-scene')
