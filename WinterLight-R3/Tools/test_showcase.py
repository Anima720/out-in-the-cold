"""Exercise the portable comparison in Chrome with no network, microphone or audible output."""
import os,sys,json
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
src=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else root/'Build/雪线之光-R3-声画对照.html'
qa=root/'QA'
assert src.is_file(),'offline comparison has not been built'
with sync_playwright() as pw:
 b=pw.chromium.launch(headless=True,channel="chrome",args=['--mute-audio','--disable-background-networking','--disable-gpu'])
 try:
  page=b.new_page(viewport={'width':1536,'height':960},offline=True)
  errors=[];external=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.on('request',lambda r:external.append(r.url[:74]) if not r.url.startswith(('data:','file:','blob:','about:')) else None)
  page.goto(src.as_uri(),wait_until='load',timeout=60000)
  page.wait_for_selector('#newView')
  page.set_default_timeout(12000)
  def until(expr):
   for _ in range(160):
    if page.evaluate(expr):return
    page.wait_for_timeout(66)
   raise AssertionError((expr,errors,page.locator('#status').inner_text()))
  def ready():
   until("['oldView','newView'].every(k=>{const p=document.getElementById(k);return p.complete&&p.naturalWidth>=1280})")
  def fits():
   assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
   assert page.evaluate("Math.max(...Array.from(document.querySelectorAll('[data-tab]'),x=>x.clientHeight))<60"),'wrapped tab'
   assert page.evaluate("Array.from(document.querySelectorAll('[data-tab],button[aria-label]')).filter(el=>el.offsetWidth).every(el=>el.scrollWidth<=el.clientWidth+2)")
  ready();fits()
  page.screenshot(path=str(qa/'survey-desktop.png'),full_page=True)
  # The picture itself, including well above the handle, is a drag surface.
  box=page.locator('#slide').bounding_box()
  for start,finish,h in [(.67,.22,.25),(.36,.78,.83)]:
   def point(v):return (box['x']+v*box['width'],box['y']+h*box['height'])
   page.mouse.move(*point(start));page.mouse.down()
   page.mouse.move(*point(finish),steps=7);page.mouse.up()
   actual=float(page.locator('#slide').input_value())
   assert abs(actual-finish*100)<1.5,(finish,actual)
  page.keyboard.press('1')
  assert page.locator('#slide').input_value()=='100','shortcut while slider is focused'
  page.keyboard.press('2')
  assert page.locator('#slide').input_value()=='0'
  page.locator('#split').click()
  seen=set()
  for i in range(3):
   page.locator('[data-tab]').nth(i).click()
   buttons=page.locator('[data-frame]')
   n=buttons.count()
   assert n>=2
   for j in range(n):
    key=buttons.nth(j).get_attribute('data-frame')
    buttons.nth(j).click()
    ready()
    assert key not in seen
    seen.add(key)
    assert page.evaluate("oldView.src!==newView.src&&oldView.naturalWidth===newView.naturalWidth")
    assert page.locator('#frameTitle').inner_text().strip()
  page.locator('#slide').focus()
  page.keyboard.press('Home')
  assert page.locator('#slide').input_value()=='0'
  page.keyboard.press('End')
  assert page.locator('#slide').input_value()=='100'
  page.locator('#split').click()
  assert page.locator('#slide').input_value()=='50'
  page.locator('#audioTab').click()
  tracks=page.locator('[data-take]')
  received=tracks.count()
  assert received==6
  for i in range(received):
   tracks.nth(i).click()
   page.locator('#listen').click()
   until("document.getElementById('listen').getAttribute('aria-pressed')==='true' && +document.getElementById('timeLine').value>.03")
   page.locator('#oldMix').click()
   assert page.locator('#oldMix').get_attribute('aria-pressed')=='true'
   t=float(page.locator('#timeLine').input_value())
   page.locator('#newMix').click()
   assert page.locator('#newMix').get_attribute('aria-pressed')=='true'
   assert float(page.locator('#timeLine').input_value())>=t-.01
   page.locator('#listen').click()
   assert page.locator('#listen').get_attribute('aria-pressed')=='false'
   page.locator('#timeLine').focus()
   page.keyboard.press('1')
   assert page.locator('#oldMix').get_attribute('aria-pressed')=='true'
   page.keyboard.press('2')
   assert page.locator('#newMix').get_attribute('aria-pressed')=='true'
  page.screenshot(path=str(qa/'survey-sound.png'),full_page=True)
  for w,h in [(1280,720),(390,844),(360,800),(768,1024)]:
   page.set_viewport_size({'width':w,'height':h})
   for i in [3,0,1,2]:
    page.locator('[data-tab]').nth(i).click()
    fits()
    if w==390 and i in (0,3):page.screenshot(path=str(qa/('survey-mobile%d.png'%i)),full_page=True)
  assert not errors and not external,(errors,external)
  print('PASS',len(seen),'pairs,',received,'synchronized R2/R3 tracks, 5 screen sizes, offline',flush=True)
 finally:b.close()
