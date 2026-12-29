"""Persistent progress in shipping scripts across separate exe processes.
Only keyboard and pointer actions. Use a brand-new profile inside QA.
"""
from player_modes import shot,key,mouse
from package import check_player,EXE
from play import play,QA
from pathlib import Path
import json,sys,shutil,os
def verify(tag,exe=EXE):
 assert tag.isalnum()
 check_player(exe.parent)
 path=QA/tag
 assert not path.exists(),path
 def drive(label,steps):
  target=tag+label
  assert play(target,steps+[dict(after=8,quit=True)],dims='1920x1080',exe=exe,vsync=True,time=156,profile=tag)==0
  trace=path/'telemetry.jsonl'
  values=list(map(json.loads,trace.read_text('utf8').splitlines()))
  shots={s['save'][:-4]:[v for v in values if v['step_number']==i][-1] for i,s in enumerate(steps) if 'save' in s}
  assert all(not r.get('err') and 'qa' not in r for r in values)
  shutil.copyfile(trace,path/(label+'.jsonl'))
  for k,v in shots.items():print(k,v['save'],v['ck'],v['state'],v['stage'],v['focus'],v['quality'],v['adaptive'],v.get('difficulty'),flush=True)
  return shots
 before=drive('Start',[shot('empty',68),mouse(368,845),shot('preferences'),mouse(1680,170),mouse(1717,386),mouse(1680,446),mouse(1441,326),shot('custom'),key('Escape'),shot('home',30),mouse(368,597),shot('chapters'),mouse(1465,578),shot('bridge',140),key('Escape'),shot('pause')])
 assert before['empty']['save']==None
 assert before['bridge']['save']=='30' and before['bridge']['ck']==30
 assert before['pause']['paused']
 def same(v):
  assert v['save']=='30' and v['quality']=='high' and not v['adaptive']
  assert v['focus']==85 and not v['comfort']
  if 'difficulty' in v:assert v['difficulty']=='recruit'
 same(before['bridge'])
 # The title now includes Continue and the focus must follow that insertion.
 again=drive('Read',[shot('saved',70),key('Enter'),shot('continued',135),key('Escape'),shot('repeatPause',30)])
 same(again['saved']);same(again['continued'])
 assert again['continued']['ck']==30 and again['continued']['stage']=='world' and again['continued']['audio']=='running'
 assert again['repeatPause']['paused']
 print('PASS cross-process chapter, input, quality, fixed render scale, motion and settings')
if __name__=='__main__':verify(sys.argv[1],Path(sys.argv[2]).resolve() if len(sys.argv)>2 else EXE)
