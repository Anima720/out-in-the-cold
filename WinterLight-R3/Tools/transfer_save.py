"""Verify one-time R2 game saves using two isolated executable processes.
Never open, copy, or modify a real player profile during QA.
"""
from player_modes import shot,key,mouse
from package import check_player,EXE,digest
from play import play,QA
from pathlib import Path
import json,sys,time

def verify(tag,legacy,current=EXE):
 assert tag.isalnum()
 assert legacy.exists() and current.exists()
 check_player(current.parent)
 base=QA/tag
 assert not base.exists()
 base.mkdir()
 old=base/'OutInTheCold-GodotR2'
 new=base/'OutInTheCold-GodotR3'
 def run(where,exe,topic,steps):
  assert where.parent.resolve()==base.resolve()
  assert play(tag+topic,steps+[dict(after=10,quit=True)],dims='1920x1080',exe=exe,vsync=True,time=194,profile=str(where.relative_to(QA)))==0
  tel=(where/'telemetry.jsonl').read_text('utf8')
  rows=list(map(json.loads,tel.splitlines()))
  assert not any(r.get('err') or 'qa' in r for r in rows)
  (base/(topic+'.jsonl')).write_text(tel,'utf8')
  shots={s['save'][:-4]:[v for v in rows if v['step_number']==i][-1] for i,s in enumerate(steps) if 'save' in s}
  line=(where/'Logic/runtime.log').read_text('utf8')
  (base/(topic+'.log')).write_text(line,'utf8')
  for name,frame in shots.items():
   print(topic,name,frame.get('save'),frame['ck'],frame['stage'],frame['focus'],frame['quality'],flush=True)
  return shots,line
 def hashes(where):
  return {p.relative_to(where).as_posix():digest(p) for p in where.rglob('*') if p.is_file()}
 cases=[shot('new',72),mouse(368,845),shot('settings'),mouse(1680,170),mouse(1717,386),mouse(1680,446),mouse(1441,326),shot('fixed'),key('Escape'),shot('return',30),mouse(368,597),shot('chapters'),mouse(1465,578),shot('play',140),key('Escape'),shot('pause')]
 src,_=run(old,legacy,'original',cases)
 assert src['new']['save'] is None and src['play']['save']=='30' and src['pause']['paused']
 time.sleep(1.5)
 (old/'Photos').mkdir(exist_ok=True)
 (old/'Photos/qa.txt').write_text('photo marker')
 (old/'Logic/private.txt').write_text('must not copy')
 old_store=old/'Logic/Local Storage/leveldb'
 (old_store/'not-an-ldb.txt').write_text('must not copy')
 before=hashes(old_store)
 steps=[shot('saved',72),key('Enter'),shot('continued',155),key('Escape'),shot('paused',32)]
 for n in range(2):
  frames,log=run(new,current,'first' if n==0 else 'again',steps)
  assert ('copied local R2 campaign and preferences' if n==0 else 'existing local progress') in log,log[-400:]
  assert frames['saved']['save']=='30'
  for f in [frames['saved'],frames['continued']]:
   for attr in ['focus','adaptive','comfort','quality','difficulty','save']:
    assert f.get(attr)==src['play'].get(attr),(attr,f.get(attr),src['play'].get(attr))
  assert frames['continued']['ck']==30 and frames['continued']['stage']=='world'
  assert frames['continued']['audio']=='running' and frames['paused']['paused']
  assert not any((new/name).exists() for name in ['Photos/qa.txt','Logic/private.txt','Logic/Local Storage/leveldb/not-an-ldb.txt'])
  assert hashes(old_store)==before
  time.sleep(.8)
 print('PASS one-time copy and relaunch, isolated settings, unchanged original profile',flush=True)
if __name__=='__main__':
 verify(sys.argv[1],Path(sys.argv[2]).resolve() if len(sys.argv)>2 else EXE)
