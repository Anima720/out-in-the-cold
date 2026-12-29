"""Adapter for the three original async Playwright-based R2 test modules.
Executes their authored JS and assertions against an isolated native player.
The exercise uses no browser window and sends no events to the desktop.
"""
import sys,asyncio,types,runpy,shutil
from pathlib import Path
class AsyncPlayer:
 def __init__(self,p,w,h):self.p=p;self.w=w;self.h=h;self.listeners={}
 def on(self,name,callback):self.listeners[name]=callback
 async def goto(self,url,**kw):
  self.pg=self.p.create(self.w,self.h,url.partition('?')[2])
 async def evaluate(self,*a,**kw):
  res=self.pg.evaluate(*a,**kw)
  if '__begin(' in a[0]:
   from qa_browser import frame
   frame(self.pg,3)
   self.pg.wait_for_function("!document.querySelector('.staging:not([hidden])')")
   self.pg.staging=False
  return res
 async def wait_for_function(self,*a,**kw):return self.pg.wait_for_function(*a,**kw)
 async def screenshot(self,*a,**kw):return self.pg.screenshot(*a,**kw)
 async def wait_for_timeout(self,ms):return self.pg.wait_for_timeout(ms)
 async def set_viewport_size(self,*a,**kw):return self.pg.set_viewport_size(*a,**kw)
class Browser:
 def __init__(self,create):self.chromium=self;self.pg=None;self.maker=create
 def create(self,w,h,p):
  self.pg=self.maker(w,h,p)
  return self.pg
 async def start(self):return self
 async def stop(self):await self.close()
 async def __aenter__(self):return self
 async def __aexit__(self,*args):await self.close()
 async def launch(self,**kw):return self
 async def new_page(self,viewport,**kw):return AsyncPlayer(self,viewport['width'],viewport['height'])
 async def close(self):
  if self.pg:
   page=self.pg;self.pg=None
   try:assert not page.evaluate('__errors||window.__fatal'),page.evaluate('window.__errors')
   finally:page.close()
async def check(pg,logs=()):
 v=await pg.evaluate("({tracking:Array.isArray(window.__errors),errors:window.__errors,fatal:window.__fatal||null})")
 assert v['tracking'] and not v['fatal'] and not v['errors'] and not [x for x in logs if x.startswith("PAGEERR:")],v
async def hold(pg):await pg.evaluate("window.__freeze=true")
async def shot(pg,name):
 await hold(pg)
 await pg.evaluate('window.__measureStart=window.__frames||0')
 await pg.wait_for_function('__frames>=__measureStart+3')
 await check(pg)
 await pg.screenshot(path=name)
def run(script,base,make):
 path=base/'tests'/script.name
 path.parent.mkdir(parents=True,exist_ok=True)
 (base/'shots').mkdir(exist_ok=True)
 shutil.copyfile(script,path)
 (base/'tools').mkdir(exist_ok=True)
 if (script.parent/'b_harness.py').is_file():
  shutil.copyfile(script.parent/'b_harness.py',path.parent/'b_harness.py')
  sys.path.insert(0,str(path.parent))
 for aux in script.parent.glob('*_probe.js'):shutil.copyfile(aux,base/'tools'/aux.name)
 rt=sys.modules['runtime']
 rt.ARGS=[]
 rt.CHROME=None
 rt.hold=hold;rt.shot=shot;rt.assert_clean=check
 sys.modules['playwright.async_api']=types.SimpleNamespace(async_playwright=lambda:Browser(make))
 return runpy.run_path(str(path),run_name='__main__')

