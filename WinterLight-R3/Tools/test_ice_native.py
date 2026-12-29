"""Adapt R2's ice optics checks to the native HDR reflection viewport."""
from qa_browser import game,frame
from pathlib import Path
original=(Path(__file__).resolve().parents[1]/'Origin/tools/test_ice_optics.py').read_text('utf8')
with game(1216,684,'q=high&god=1&adaptive=0&profile=1') as (pg,ev):
 ev('__begin(40)')
 frame(pg,5)
 ev("""()=>{
  window.released=new Set();
  window.marks=__G.coldRoad.iceMirror.ruts.uniforms;
  marks.wheelPath.value.addEventListener('dispose',()=>released.add('paths'));
 }""")
 def snap(js='',tag=''):
  if js:ev(js)
  frame(pg,5)
  view=pg.rpc(report=True)['views'][0]
  p=view['mirror']
  assert ev('(()=>{const m=__G.coldRoad.iceMirror;return m.ice.visible&&m.mist.visible&&__profile.W.snow.visible})()'),p
  print(tag or 'still',p,flush=True)
  if tag:
   pg.screenshot(path=tag+'.jpg')
   if p['h']:
    variations=pg.rpc(specular=[0,tag+'-mirror.jpg'])
    assert variations>24,(variations,p)
  return p
 start=snap('__sim(.56)','start')
 assert start['h']==296 and start['draws']>0 and abs(start['eye']+start['mirror'])<1e-5,start
 still=snap()
 assert still['draws']==start['draws'],(start,still)
 moved=snap("__sim(6.8);__input.down.add('KeyA');__sim(.41);__input.down.delete('KeyA');__sim(.3)",'swerve')
 assert moved['draws']>still['draws'] and moved['tex']==still['tex'],moved
 assert abs(moved['eye']+moved['mirror'])<1e-5
 js=original.split('assert ev("""')[1].split('"""')[0]
 assert ev(js)
 mid=snap("__profile.setQuality('medium')",'medium')
 assert mid['h']==215 and 0<mid['amount']<start['amount'] and mid['tex']!=start['tex'],mid
 low=snap("__profile.setQuality('low')",'low')
 assert low['h']==low['amount']==0 and not low['source'],low
 again=snap("__profile.setQuality('high')")
 assert again['h']==start['h'] and again['tex']!=start['tex']
 ev('__begin(41)')
 frame(pg,5)
 assert ev("released.has('paths')")
 restart=snap('__sim(.66)','restart')
 assert restart['draws'] and restart['tex']!=again['tex']
 ev('__begin(30)')
 frame(pg,5)
 assert ev("!__G.coldRoad.iceMirror")
 assert pg.rpc(report=True)['views'][0]['mirror']['h']==0
 print('PASS Godot reflected eye, actual planar texture, paused camera, steering tracks, presets, reload and cleanup',flush=True)

