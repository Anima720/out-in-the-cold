"""Re-enter the real pause camera repeatedly after mode changes and resizes."""
from qa_browser import game,frame
from PIL import Image
with game(1024,576,'q=high&adaptive=0&profile=1') as (pg,ev):
 def ready():
  pg.wait_for_function("document.querySelector('.field-print')?.dataset.ready==='1'||window.__errors.length")
  assert ev("!!__G.photo&&__G.paused&&__errors.length===0")
 def save(w,h):
  with pg.expect_download() as capture:
   pg.keyboard.press('s')
  with Image.open(pg.folder/'Photos'/capture.value.suggested_filename) as im:
   assert im.format=='PNG' and im.size==(w,h)
   assert max(x[1]-x[0] for x in im.convert('RGB').getextrema())>70
 def shot(n,w,h):
  pg.keyboard.press('Escape')
  pg.wait_for_selector('[data-a=photo]')
  before=ev("freezeStamp()")
  pg.locator('[data-a=photo]').click()
  ready()
  assert ev('freezeStamp()')==before
  if n%4==1:
   pg.locator('.field-print select').click()
   pg.wait_for_selector('.wl-stocks [role=option]')
   pg.keyboard.press('End');pg.keyboard.press('Enter')
   pg.wait_for_function('__G.photo.settings.stock===3')
   assert ev("!document.querySelector('.wl-stocks')")
   ready()
  if n%4==0:
   w+=44;h+=26
   pg.set_viewport_size({'width':w,'height':h})
   ready()
   save(w,h)
  pg.keyboard.press('p' if n%2 else 'Escape')
  pg.wait_for_function('!__G.photo&&__G.paused')
  assert ev('freezeStamp()')==before
  pg.locator('[data-a=resume]').click()
  ev('__sim(.07)')
  assert ev('!__G.photo&&!__G.paused&&!__input.lmb&&!__input.rmb')
  print('PASS',n,w,h,ev('[__D.ck,__G.renderQuality,!!__G.survival,__G.t]'),flush=True)
 ev("""window.freezeStamp=()=>JSON.stringify([__G.t,__D.ck,__P.pos.toArray(),__P.health,__P.yaw,__P.pitch,__WP.ammo]);
 __begin(10);__sim(7.)""")
 frame(pg,5)
 shot(0,1024,576)
 for n in range(1,13):
  w,h=[(640,360),(960,540),(1366,768)][(n-1)%3]
  pg.set_viewport_size({'width':w,'height':h})
  if n in (1,5,9):
   ev("__profile.setQuality('low');__begin(90)")
   frame(pg,5)
   ev('__sim(1.3)')
  elif n in (4,8,12):
   ev("__profile.setQuality('medium');__begin(10);__sim(7.1)")
   frame(pg,4)
  shot(n,w,h)

