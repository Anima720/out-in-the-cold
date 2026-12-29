"""Test the source smoke event against the Godot HDR buffer and real opaque depth."""
from qa_browser import game,frame
from pathlib import Path
original=(Path(__file__).resolve().parents[1]/'Origin/tools/test_blast_light.py').read_text('utf8')
with game(1280,720,'q=high&adaptive=0&profile=1&god=1') as (pg,ev):
 ev('__begin(90)')
 frame(pg,5)
 ev(original.split('ev("""')[1].split('window.sampleGas')[0]+'}')
 def sample(js,tag):
  if js:ev(js)
  frame(pg,5)
  r=pg.rpc(hdr=True)
  x=r.pop("pixels")
  assert len(x)==576,r
  r['energy']=sum(x)
  print(tag,r,flush=True)
  if tag in ['free','lit','blocked','old']:pg.screenshot(path=tag+'.jpg')
  return r,x
 control,a=sample('','control')
 blocked,b=sample('emit()','blocked')
 assert blocked['smoke'] and max(abs(x-y) for x,y in zip(a,b))<.003,(control,blocked)
 free,c=sample('wall.position.copy(atDepth(15));void 0','free')
 assert free['energy']>36 and free['smoke']['steps']>=16 and all(x>0 for x in c),free
 old,d=sample('emit(.584)','old')
 assert old['soot']==1,old
 lit,e=sample('__G.fx.flash(atDepth(8),0xff8933,352,12,.23,0);void 0','lit')
 assert lit['energy']>old['energy']*1.16,(old,lit)
 print('PASS native HDR 576 pixels, wall occlusion, exposure, blast shadow and emitted light',flush=True)
 ev("wall.removeFromParent();wall.geometry.dispose();wall.material.dispose();__profile.setQuality('medium')")
 frame(pg,5)
 medium,_=sample('emit()','medium')
 assert medium['smoke']['steps']==12 and not medium['soot'],medium
 low,_=sample("__profile.setQuality('low')",'low')
 assert not low['smoke'] and not low['soot'],low
 ev("__profile.setQuality('high')")
 frame(pg,5)
 final,_=sample("emit();__begin(4)",'clear')
 assert not final['soot'] and not final['smoke'] and not ev('__G.fx.clouds.pending.length')
 print('PASS quality fallback and clearing after return to campaign',flush=True)

