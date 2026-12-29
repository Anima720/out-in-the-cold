"""Drive production menu, side story, survival and chapter selection through the real input paths."""
from pathlib import Path
from play import play,QA
from package import EXE,check_player
from bench import pct
import sys,json
def shot(name,after=40,**kw):return dict(save=name+'.jpg',after=after,**kw)
def mouse(x,y):return dict(click=[x,y],after=3)
def key(k,d=None,after=3):return dict(key=k,after=after,**({} if d is None else dict(down=d)))
CHAPTERS={'collapse':(10,277),'hoist':(20,368),'rail':(0,471),'bridge':(30,578),'river':(40,681),'station':(4,799)}
def profile(which):
 steps=[shot("title",70)]
 if which=='modes':
  steps += [mouse(368,597),shot('chapters'),key('Escape'),shot('back',25),mouse(368,783),shot('album'),key('Right'),shot('second'),key('Escape'),shot('closed',21),
   mouse(368,845),shot('settings'),mouse(1680,170),shot('classic',23),mouse(1472,170),shot('steady',23),mouse(1717,386),shot('high',26),mouse(1680,446),shot('fixed',26),mouse(1472,446),shot('dynamic',26),mouse(1579,386),shot('medium',26),key('Escape'),shot('done',25)]
 elif which=='keeper':
  steps+=[mouse(368,659),shot('log'),mouse(1269,410),shot('platform',106),key('Tab',True),shot('book',45),key('Tab',False),shot('back',25),key('F3'),key('W',True),key('W',False,70),shot('walk',32),dict(motion=[180,-46]),shot('turn',22),dict(ms=8500),shot('night',5),key('Escape'),shot('pause',33),key('Escape'),shot('return',35)]
 elif which=='watch':
  steps+=[mouse(368,721),shot('watch'),mouse(1683,440),shot('veteran',25),mouse(1465,870),shot('deck',106),key('Space'),shot('yard',117),key('B'),shot('shop',45),key('B'),shot('back',34),key('Tab',True),shot('orders',33),key('Tab',False),key('F3'),shot('meter',32),dict(ms=8500),shot('defend',4),key('Escape'),shot('pause',34),key('Escape'),shot('return',40)]
 elif which in CHAPTERS:
  ck,y=CHAPTERS[which]
  steps+=[mouse(368,597),shot('chapters'),mouse(1465,y)]
  if ck==10:steps+=[shot('bulletin',95),key('Enter'),shot('quarry',94),key('Space')]
  steps+=[shot('field',135),key('F3'),shot('meter',24),dict(ms=8500),shot('train' if ck==0 else 'action',3),key('Escape'),shot('pause'),key('Escape'),shot('return',36)]
 elif which=='movie':
  steps+=[mouse(368,597),shot('chapters'),mouse(1238,891),shot('epilogue',124),shot('dawn',30,ms=10300),key('Space'),shot('flight',107),shot('chopper',30,ms=8900),key('Space'),shot('credits',92),key('Space'),shot('outro',115),key('Space'),shot('return',86)]
 else:raise ValueError(which)
 return steps+[dict(after=6,quit=True)]
def inspect(tag,which):
 path=QA/tag; steps=profile(which)
 frames=[json.loads(line) for line in (path/'telemetry.jsonl').read_text('utf8').splitlines()]
 states={};stats={}
 for j,s in enumerate(steps):
  if 'save' not in s and 'ms' not in s:continue
  group=[f for f in frames if f['step_number']==j]
  assert group,(tag,s,j)
  f=group[-1]
  if 'ms' in s:
   ms=[r['fresh_ms'] for r in group[7:]]
   stats.update(fps=round(1000*len(ms)/sum(ms),2),p95=pct(ms),p99=pct(ms,.99),peak=round(max(ms),2),n=len(ms))
   print('METER',which,stats)
   continue
  assert (path/s['save']).stat().st_size>20000
  k=s['save'][:-4]; states[k]=f
  print(k,*(f.get(n,'') for n in ['stage','state','ck','north','watch','sortie','lock','paused','quality','adaptive','comfort','audio','save','dpr']),flush=True)
 (path/'summary.json').write_text(json.dumps({'fields':states,'meter':stats},ensure_ascii=False,indent=2),'utf8')
 assert not any(f.get('err') or 'qa' in f for f in frames)
 assert states['title']['stage']=='menu' and states['title']['dims']==[1920,1080]
 assert all(f['clock_ok'] for f in states.values())
 if which=='modes':
  assert states['title']['comfort'] and states['title']['quality']=='medium'
  assert not states['classic']['comfort'] and states['steady']['comfort']
  assert states['high']['quality']=='high' and not states['fixed']['adaptive']
  assert states['dynamic']['adaptive'] and states['medium']['quality']=='medium'
  assert (path/'album.jpg').read_bytes()!=(path/'second.jpg').read_bytes()
 elif which=='movie':
  assert states['return']['stage']=='menu' and states['flight']['stage']!='menu'
  assert all(states[k]['views'] and states[k]['primitives']>10000 and states[k]['state']=='cine' for k in ['dawn','chopper'])
 else:
  assert states['pause']['paused'] and not states['pause']['lock']
  p=states['return'];assert p['stage']=='world' and p['lock'] and not p['paused']
  ck=CHAPTERS[which][0] if which in CHAPTERS else {'keeper':8,'watch':90}[which]
  assert p['ck']==ck,(p['ck'],ck)
  if which in CHAPTERS:
   assert p['primitives']>10000 and p['views'] and p['save']==str(ck),(p['primitives'],p['views'],p['save'])
   assert p['quality']=='medium' and p['comfort'] and p['adaptive']
  assert p['audio']=='running' and states['pause']['audio']=='suspended'
  if which=='keeper':
   assert states['platform']['north']=='rail'
   assert states['walk']['position']!=states['back']['position']
   assert states['walk']['look']!=states['turn']['look']
  if which=='watch':
   assert states['deck']['stage']=='carrier' and states['yard']['watch']=='prepare'
   assert states['shop']['paused'] and not states['back']['paused']
 print('PASS Windows release input path',which)
def suite(tag,modes,verify_only=False,exe=EXE):
 check_player(exe.parent)
 errors=[]
 for name in modes:
  key=tag+name
  try:
   if not verify_only:
    assert not (QA/key/'telemetry.jsonl').exists(),key+' must use a fresh save'
    assert play(key,profile(name),dims='1920x1080',exe=exe,time=175,vsync=True)==0
   inspect(key,name)
  except Exception:
   import traceback
   traceback.print_exc(); errors.append(name)
 if errors:raise RuntimeError(errors)
if __name__=='__main__':
 modes=[s for s in sys.argv[2:] if not s.startswith('-')] or ['modes',*CHAPTERS,'keeper','watch','movie']
 suite(sys.argv[1],modes,'--inspect' in sys.argv)
