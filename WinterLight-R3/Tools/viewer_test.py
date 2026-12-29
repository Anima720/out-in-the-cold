from pathlib import Path
import sys, json, hashlib, math
from playwright.sync_api import sync_playwright
from compare import DEST,QA
def inspect(tag,page=DEST):
 shots=QA/tag
 shots.mkdir(parents=True,exist_ok=True)
 with sync_playwright() as w:
  b=w.chromium.launch(channel='chrome',headless=True,args=['--mute-audio','--disable-gpu','--disable-background-networking'])
  ctx=b.new_context(offline=True,viewport={'width':1440,'height':900})
  p=ctx.new_page()
  p.set_default_timeout(9000)
  errors=[]
  ext=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.on('request',lambda req:ext.append(req.url[:100]) if req.url.startswith(('http:','https:')) else None)
  p.goto(page.as_uri(),timeout=70000)
  def until(expression):
   # Poll via DevTools. Playwright's wait_for_function injects eval, which
   # conflicts with the offline viewer's Content Security Policy.
   for _ in range(100):
    if p.evaluate('()=>('+expression+')'):return
    p.wait_for_timeout(40)
   raise AssertionError(expression)
  def steady():
   p.evaluate("async()=>{await Promise.all([document.getElementById('old').decode(),document.getElementById('new').decode()]); await document.fonts.ready; await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))}")
  def check(k):
   assert p.evaluate("current.key")==k,k
   steady()
   assert p.evaluate("['new','old'].every(s=>document.getElementById(s).naturalWidth===1920)")
   assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
   assert not errors and not ext,(errors,ext)
  def snap(n):
   steady();p.wait_for_timeout(240);p.screenshot(path=str(shots/(n+'.jpg')),quality=93)
  check('mine');snap('desktop')
  a=p.locator('#frame').bounding_box()
  p.mouse.move(a['x']+a['width']*.5,a['y']+a['height']*.5)
  p.mouse.down()
  p.mouse.move(a['x']+a['width']*.76,a['y']+.5*a['height'],steps=6)
  p.mouse.up()
  assert abs(int(p.locator('#frame').get_attribute('aria-valuenow'))-76)<=1
  for key,expected in [('1','a'),('3','b'),('2','split')]:
   p.keyboard.press(key)
   assert p.locator('#frame').get_attribute('data-mode')==expected
  p.locator('.nav [data-dir="1"]').click();check('inspect')
  p.locator('.tabs button').nth(2).click();check('lamp')
  p.keyboard.press('ArrowRight');check('treads')
  p.keyboard.press('ArrowRight');check('anya')
  for k in ['intake','summit','radio']:
   p.keyboard.press('ArrowRight');check(k)
  p.locator('.tabs button').nth(3).click();check('flight')
  p.locator('[data-key="catapult"] button').click();check('catapult')
  p.locator('#full').click()
  until('!!document.fullscreenElement')
  snap('full')
  p.locator('#close').click()
  until('!document.fullscreenElement')
  p.locator('.tabs button').nth(4).click()
  assert p.locator('dialog').is_visible() and p.evaluate('!showEnd')
  p.keyboard.press('Escape')
  until('!document.querySelector("dialog").open')
  check('catapult')
  p.locator('.tabs button').nth(4).click()
  p.locator('button[value="yes"]').click()
  until('showEnd')
  check('manual')
  p.locator('.tabs button').first.click()
  assert p.evaluate('takes.length')==40
  for i in range(40):
   key=p.evaluate('i=>takes[i].key',i)
   p.locator(f'[data-key="{key}"] button').click();check(key)
  p.set_viewport_size({'width':390,'height':844})
  p.locator('.tabs button').nth(3).click()
  check('flight')
  p.locator('[data-key="catapult"] button').click()
  p.evaluate('window.scrollTo(0,0)')
  snap('mobile');check('catapult')
  for w,h in [(1024,620),(1366,768),(1920,1080),(820,1180),(320,640)]:
   p.set_viewport_size({'width':w,'height':h});check('catapult')
   if w==1366:snap('laptop')
  assert not errors and not ext,(errors,ext)
  b.close()
  print('PASS offline A/B first page, 40 pairs, fullscreen, spoilers, keyboard, drag and widths 320–1920. External requests',len(ext))
if __name__=='__main__':inspect(sys.argv[1],Path(sys.argv[2]).resolve() if len(sys.argv)>2 else DEST)

