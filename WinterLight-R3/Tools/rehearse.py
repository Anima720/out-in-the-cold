"""Run R2's own mission scripts against the actual Godot player.
The runner is external to res://. Only an explicit --qa bundle can speak to it.
Every test has private saves. Reload starts a new process using only those saves.
"""
import json,sys,time,os,shutil,re,threading,types,runpy,contextlib,traceback
from pathlib import Path
from urllib.parse import parse_qs
from gd import ROOT,QA,gd
code=lambda s:json.dumps(s,ensure_ascii=False)
MISSING=object()
class Locator:
 def __init__(self,page,selector,idx=0):self.page=page;self.selector=selector;self.idx=idx
 @property
 def obj(self):return 'document.querySelectorAll('+code(self.selector)+')['+str(self.idx)+']'
 def locator(self,sub):return Locator(self.page,self.selector+" "+sub)
 def nth(self,i):return Locator(self.page,self.selector,i)
 @property
 def first(self):return self.nth(0)
 @property
 def last(self):return self.nth(self.count()-1)
 def is_enabled(self):return self.eval("!!x&&!x.disabled")
 def is_disabled(self):return self.eval("!!(x&&x.disabled)")
 def eval(self,expr):return self.page.evaluate('()=>{const x='+self.obj+';return '+expr+'}')
 def count(self):return self.page.evaluate('document.querySelectorAll('+code(self.selector)+').length')
 def inner_text(self):return self.eval('x.innerText')
 def text_content(self):return self.eval('x.textContent')
 def get_attribute(self,k):return self.eval('x.getAttribute('+code(k)+')')
 def is_visible(self):return self.eval('!!(x&&x.offsetWidth&&x.offsetHeight)')
 def bounding_box(self):return self.eval('x?.getBoundingClientRect().toJSON()')
 def click(self,position=None,force=False,**kw):
  self.page.wait_for_function('()=>{let x='+self.obj+';return !!(x&&x.getBoundingClientRect().width>0)}',timeout=16000)
  if force:return self.eval('x.click()')
  self.eval('x.scrollIntoView({block:"nearest",inline:"nearest",behavior:"instant"})')
  rect=self.bounding_box()
  pos=position or {'x':rect['width']/2,'y':rect['height']/2}
  self.page.mouse.click(round(rect['x']+pos['x']),round(rect['y']+pos['y']))
 def evaluate(self,s,arg=MISSING):return self.eval('('+s+')(x'+('' if arg is MISSING else ','+code(arg))+')')
 def wait_for(self,state='visible',**kw):return self.page.wait_for_selector(self.selector,state,**kw)
 def focus(self):return self.eval('x.focus()')
 def input_value(self):return self.eval('x.value')
 def fill(self,v):
  return self.evaluate('x=>{x.focus();x.value='+code(str(v))+'; x.dispatchEvent(new Event("input",{bubbles:true}));x.dispatchEvent(new Event("change",{bubbles:true}));return x.value}')
 def select_option(self,v):return [self.fill(v)]
 def hover(self):
  r=self.bounding_box()
  self.page.mouse.move(round(r['x']+r['width']/2),round(r['y']+r['height']/2))
 def scroll_into_view_if_needed(self):return self.eval('x.scrollIntoView({block:"nearest",behavior:"instant"})')
class Keyboard:
 def __init__(self,p):self.p=p;self.held=set()
 def translate(self,k):
  if len(k)==1 and k.isalpha():return 'Key'+k.upper()
  if len(k)==1 and k.isdigit():return 'Digit'+k
  return {' ':'Space','Shift':'ShiftLeft','Control':'ControlLeft','Alt':'AltLeft'}.get(k,k)
 def emit(self,k,a):
  # R2 intentionally clears input in the first two priming draws. Unlike
  # Playwright's automatic waits, this bridge can submit during that curtain.
  if self.p.staging:
   frame(self.p,3)
   self.p.wait_for_function("!document.querySelector('.staging:not([hidden])')")
   self.p.staging=False
  parts=k.split('+')
  code=self.translate(parts[-1])
  events=[]
  for state in a:
   events.append([code,state,state and code in self.held,'Shift' in parts,'Control' in parts,'Alt' in parts])
   if state:self.held.add(code)
   else:self.held.discard(code)
  self.p.rpc(send={'key':events})
 def down(self,k):self.emit(k,[True])
 def up(self,k):self.emit(k,[False])
 def press(self,k,**kw):self.emit(k,[True,False])
class Mouse:
 def __init__(self,p):self.p=p;self.x=0;self.y=0
 def move(self,x,y,**kw):
  self.x=int(x);self.y=int(y)
  self.p.rpc(send={'input':[{'type':'mouseMove','x':self.x,'y':self.y}]})
 def event(self,types,button='left'):
  self.p.rpc(send={'input':[{'type':'mouse'+t,'button':button,'x':self.x,'y':self.y,'clickCount':1} for t in types]})
 def down(self,button='left',**kw):self.event(['Down'],button)
 def up(self,button='left',**kw):self.event(['Up'],button)
 def click(self,x,y,button='left',**kw):
  self.move(x,y)
  self.event(['Down','Up'],button)
  self.p.evaluate('void 0')
 def wheel(self,dx,dy):
  self.p.rpc(send={'input':[{'type':'mouseWheel','x':self.x,'y':self.y,'deltaX':-dx,'deltaY':-dy,'canScroll':True}]})
class Player:
 def __init__(self,name,width,height,params):
  self.timeout=45000;self.staging=False;self.handlers={};self.last_log=0
  self.seq=0;self.attempt=0;self.keyboard=Keyboard(self);self.mouse=Mouse(self)
  self.name=name;self.folder=QA/name;self.params=params;self.width=width;self.height=height
  self.folder.mkdir(parents=True,exist_ok=True)
  self.seq=max([int(f.stem) for f in self.folder.glob('?????.in')]+[0])
  self.launch()
 def launch(self):
  self.attempt+=1;self.rc=None
  def target():
   tag=self.name+'-'+str(self.attempt)
   opts=['--resolution',f'{self.width}x{self.height}','--disable-vsync','--script',str(ROOT/'Tools/runner.gd'),'--',str(self.seq+1)]
   self.rc=gd(tag,opts,580,profile=self.name,project=os.environ.get('WINTER_FIXTURE'),query=self.params)
  self.thread=threading.Thread(target=target)
  self.thread.start()
  args=parse_qs(self.params)
  q=args.get('q',['medium'])[0]
  god=args.get('god',['0'])[0]=='1'
  self.evaluate(f'()=>{{window.__freeze=true;__profile.setQuality({code(q)});__P.god={code(god)};}}')
  self.wait_for_function('window.__ready&&document.querySelector("#boot").classList.contains("done")')
  self.wait_for_selector('#boot',state='hidden')
  if os.environ.get('R2_MOTION')=='classic':
   # Exercise the nonzero exposure path via the original preference controls.
   self.click('[data-p=set]')
   self.click('[data-motion=classic]')
   self.keyboard.press('Escape')
   print('Initial motion mode: classic (chosen in R2 settings)')
 def on(self,event,callback):
  if event not in ['console','pageerror']:raise ValueError(event)
  self.handlers[event]=callback
 def dispatch_logs(self):
  log=self.folder/'Logic/runtime.log'
  if not self.handlers or not log.exists():return
  with log.open('rb') as fp:
   fp.seek(self.last_log)
   lines=fp.read().decode('utf8','replace').splitlines()
   self.last_log=fp.tell()
  for line in lines:
   if ' Console ' in line and 'console' in self.handlers:self.handlers['console'](types.SimpleNamespace(type='error',text=line.split(' Console ',1)[1]))
   if ' ERROR ' in line and 'pageerror' in self.handlers:self.handlers['pageerror'](RuntimeError(line))
 def rpc(self,**kw):
  self.seq+=1
  path=self.folder/f'{self.seq:05d}.in'
  tmp=path.with_suffix('.new')
  tmp.write_text(code(dict(kw,i=self.seq)),'utf8')
  tmp.replace(path)
  res=path.with_suffix('.out')
  t=time.monotonic()
  while not res.exists():
   if not self.thread.is_alive():raise RuntimeError(f'Stopped before {self.seq}')
   if time.monotonic()-t>85:raise TimeoutError('No answer '+str(self.seq)+' '+str(kw)[:120])
   time.sleep(.008)
  for attempt in range(30):
   try:
    reply=json.loads(res.read_text('utf8'));break
   except (OSError,json.JSONDecodeError):time.sleep(.008)
  else:raise RuntimeError("Cannot read "+str(res))
  self.dispatch_logs()
  if 'failure' in reply:raise RuntimeError(str(kw)[:260]+' > '+str(reply['failure'])[:750])
  return reply.get('value')
 def evaluate(self,s,arg=MISSING):
  s=re.sub(r'^(?:\s*//[^\n]*\n)+','',s.strip()).strip()
  arrow=bool(re.match(r'^(?:async\s*)?(?:\([^()]*\)|[a-zA-Z_$]\w*)\s*=>|^function\s*\(',s))
  if arrow:s='('+s.rstrip(';')+')('+('' if arg is MISSING else code(arg))+')'
  if not arrow and re.search(r'(?:^|;)\s*(?:window\.|__)\w+(?:\.\w+)*\s*=\s*(?:\([^;]+\)|\w+)\s*=>[^;]*;?\s*$',s):s+=';void 0'
  if not arrow and re.match(r'^(?:window\.|__)\w+(?:\.\w+)*\s*=\s*(?:async\s*)?(?:\([^;]*?\)|\w+)\s*=>\s*\{[\s\S]*\}\s*;?$',s):s+=';void 0'
  result=self.rpc(expression=s)
  if '__begin(' in s:self.staging=True
  return result
 def set_default_timeout(self,limit):self.timeout=limit
 def focus(self,s):return self.locator(s).focus()
 def inner_text(self,s):return self.locator(s).inner_text()
 def add_style_tag(self,content):
  return self.evaluate('s=>{const n=document.createElement("style");n.textContent=s;document.head.append(n)}',content)
 @contextlib.contextmanager
 def expect_download(self):
  # Observe the real PNG emitted by OS/Godot in the isolated photo directory.
  result=types.SimpleNamespace()
  photos=self.folder/'Photos'
  before=set(photos.glob('*.png'))
  yield result
  deadline=time.monotonic()+self.timeout/1000
  while time.monotonic()<deadline:
   new=set(photos.glob('*.png'))-before
   if new:
    f=max(new,key=lambda x:x.stat().st_mtime)
    if f.read_bytes()[-8:-4]==b'IEND':
     result.value=types.SimpleNamespace(suggested_filename=f.name,save_as=lambda dst:shutil.copyfile(f,dst))
     return
   time.sleep(.03)
  raise TimeoutError('Native PNG missing')
 def wait_for_function(self,s,arg=MISSING,timeout=None,**kw):
  timeout=self.timeout if timeout is None else timeout
  start=time.monotonic()
  # Playwright tests truth in the page. An AudioBufferSourceNode or DOM node is
  # truthy even though serializing that node across IPC yields {} or undefined.
  expression=s.strip().rstrip(';')
  if re.match(r'^(?:async\s*)?(?:\([^()]*\)|[a-zA-Z_$]\w*)\s*=>|^function\s*\(',expression):
   expression='('+expression+')('+('' if arg is MISSING else code(arg))+')'
  predicate='(async()=>!!(await ('+expression+')))()'
  while True:
   if self.evaluate(predicate):return True
   if time.monotonic()-start>timeout/1000:
    subject=self.evaluate('[__G.state,__G.lvl,__G.paused,__G.north?.phase,__input.waiting,__errors.slice(-1)]')
    raise TimeoutError((s[:140],subject))
   time.sleep(.018)
 def wait_for_selector(self,selector,state='visible',**kw):
  self.wait_for_function('()=>{const x=document.querySelector('+code(selector)+');return '+('!' if state in ('hidden','detached') else '')+'(x&&x.getClientRects().length&&getComputedStyle(x).visibility!=="hidden")}',**kw)
 def locator(self,s):return Locator(self,s)
 def click(self,s,**kw):return self.locator(s).click(**kw)
 def screenshot(self,path,**kw):
  assert self.rpc(save=Path(path).name)
  return (self.folder/Path(path).name).read_bytes()
 def set_viewport_size(self,wh):
  self.width=int(wh['width']);self.height=int(wh['height'])
  self.rpc(size=[self.width,self.height])
  self.wait_for_function(f'innerWidth==={self.width}&&innerHeight==={self.height}')
 def wait_for_timeout(self,ms):time.sleep(ms/1000)
 def close(self):
  if self.thread.is_alive():self.rpc(quit=True)
  self.thread.join(25)
  if self.rc!=0:raise RuntimeError(f'Godot exited with {self.rc}')
 def goto(self,url,**kw):
  prefix=(ROOT/'Origin/index.html').as_uri()
  if url.split('?')[0]!=prefix:raise ValueError('Only the sealed R2 profile is available')
  self.params=url.partition('?')[2]
  self.reload()
 def reload(self,**kw):
  self.close()
  self.launch()
counter=0
@contextlib.contextmanager
def game(width=960,height=540,params='q=low',url=None):
 global counter
 counter+=1
 name=base if counter==1 else base+'_'+str(counter)
 pg=Player(name,width,height,params)
 try:
  yield pg,pg.evaluate
  assert pg.evaluate('!window.__fatal&&window.__errors.length===0'),pg.evaluate('__errors')
 finally:pg.close()
def frame(pg,n=2):
 pg.evaluate('window.__qaFrame=(window.__frames||0)')
 pg.wait_for_function('window.__frames>=window.__qaFrame+'+str(n)+'||window.__errors.length>0')
 assert not pg.evaluate('window.__errors'),pg.evaluate('window.__errors')
if __name__=='__main__':
 base,test=sys.argv[1:3]
 assert re.fullmatch('[a-zA-Z0-9_\\-]+',base)
 (QA/base).mkdir(parents=True,exist_ok=True)
 tools=ROOT/'Origin/tools'
 sys.path.append(str(tools))
 sys.modules['qa_browser']=types.SimpleNamespace(game=game,frame=frame)
 sys.modules['runtime']=types.SimpleNamespace(SHOTS=QA/base,ROOT=ROOT/'Origin',DIST=(ROOT/'Origin/index.html').as_uri())
 sys.argv=sys.argv[2:]
 script=tools/('shot_hud.py' if test=='hud' else 'test_'+test+'.py')
 if not script.exists():script=ROOT/'Tools'/('test_'+test+'.py')
 print('R2 to Godot',script.name,'profile',base,flush=True)
 if test in ('ai','weapons','lean','blood_fence','crowd','hud'):
  from legacy_async import run
  run(script,QA/base,lambda w,h,p:Player(base,w,h,p))
 else:runpy.run_path(str(script),run_name='__main__')
 print('SUITE COMPLETE',test,flush=True)
