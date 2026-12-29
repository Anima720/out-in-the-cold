"""Continuous chapter handoffs using the actual R2 browser QA drivers.

Load only the test bodies from the sealed copy. Leave all campaign transitions
to the game. The other fixture at the bottom is a separate checkpoint restart.
The original scripts explicitly use god mode, time skips, repositioning, test
damage and scripted inputs. This is integration coverage, not human gameplay.
"""
from qa_browser import game,frame
from gd import ROOT as PROJECT
from pathlib import Path
import textwrap,json,sys
ROOT=PROJECT/'Origin'
src=ROOT/'tools'
LIMIT=420
logs=[]
def driver(name,start,stop='        await assert_clean'):
 body=(src/('playtest_'+name+'.py')).read_text('utf8')
 i=body.index('        '+start);j=body.index(stop,i)
 return textwrap.dedent(body[i:j]).replace('async def ','def ').replace('await ','')
def execute(code,name):
 exec(compile(code,name,'exec'),globals())
def snap(path):
 frame(pg,4)
 if '--images' in sys.argv:pg.screenshot(path=Path(path).name)
def stable_shot(p,n):snap(n)
def bridge_to_station(script):
 # Yield at key interactions so Godot can render the intermediate states too.
 code=script[script.index('() => {'):].replace('() => {','function*(){',1)
 for mark,key in [('phase(\'read\');','map'),('shoot(tank);','fire'),("phase('lift');",'lift'),("phase('board');",'board'),("phase('rollout');",'rollout'),("phase('chase');",'chase'),("phase('ridge');",'ridge')]:
  assert code.count(mark)==1
  code=code.replace(mark,mark+"yield '"+key+"';")
 code=code.replace('advance(.06666);',"advance(.06666);if(n%75===0)yield 'route-'+n;")
 ev("window.bridgeTest=("+code+")();void 0")
 for j in range(60):
  answer=ev('bridgeTest.next()')
  if answer['done']:return answer['value']
  snap("p4_"+answer['value']+'.png')
  print("WINTER",answer['value'],ev("[__D.ck,__D.phase,__G.coldRoad?.phase,__G.s]"),flush=True)
 raise RuntimeError('unexpected number of winter keyframes')
mine=driver('mine_surface','S =','        # Fast kill')
train=driver('train','await ev("__begin(0)")')
train=train.replace('ev("__begin(0)"); ','').replace('winter=ev(route)','winter=bridge_to_station(route)')
train=train.replace('phases.append((s[\'ph\'],T));','phases.append((s[\'ph\'],T)); snap("rail_"+s["ph"]+".png");')
last=driver('last_stand','async def st(tag):').replace('ev("__begin(4)"); ','')
assert '__begin' not in train+last
print('ACCELERATED campaign with original checkpoints 10 -> 7 -> epilogue, no chapter selection')
with game(1366,768,'q=medium&profile=1&god=1') as (pg,ev):
 ev("window.__P.god=true")
 execute(mine,'R2/mine_surface')
 snap('rail_entry.png')
 print('PASS two chapters to train',ev('[__D.ck,__D.phase,__G.stats.shots,__P.god]'),flush=True)
 execute(train,'R2/train')
 print('PASS train, south bank and winter road to station',ev('[__D.ck,__D.phase,__G.stats.shots,__P.god]'),flush=True)
 execute(last,'R2/last_stand')
 print('PASS station to epilogue',ev('[__D.ck,__D.phase,__G.state,__G.stats.shots,__P.god]'),flush=True)
 if '--restart' in sys.argv:
  execute(driver('mine_surface','# Fast kill'),'R2/restart')
