"""Inputs only. Launch the actual EXE/PCK with its shipping script archive."""
from pathlib import Path
import json,sys
from package import EXE,check_player
from play import play,QA
from gd import gd
from routes import mouse
def menu_path():
 steps=mouse()
 plan=[]
 for s in steps:
  if 'send' in s:
   plan.append({'ms':6900,'after':320,'key':'F3'})
  else:plan.append(s)
 plan+=[{'after':12,'quit':True}]
 return plan
def verify(tag,exe=EXE,check=True):
 if check:check_player(exe.parent)
 result=play(tag,menu_path(),exe=exe,time=185)
 assert result==0
 return inspect(tag,exe)
def inspect(tag,exe=EXE):
 path=QA/tag
 def sample(key):return json.loads((path/(key+'.json')).read_text('utf8'))
 names=['menu','difficulty','news','quarry','wake','mine','moved','shot','pause','photo','print','resume','play']
 rows=[sample(k) for k in names]
 for k,f in zip(names,rows):
  assert not f.get('err') and 'qa' not in f
  print(k,f['stage'],f['state'],f['ck'],f['paused'],f['lock'],f.get('save'),f.get('audio'))
 assert rows[0]['stage']=='menu' and rows[1]['stage']=='menu'
 assert rows[5]['stage']=='world' and rows[5]['ck']==10 and rows[5]['lock']
 assert abs(rows[5]['position'][2]-rows[6]['position'][2])>.1
 assert rows[5]['audio']=='running' and rows[8]['audio']=='suspended' and rows[12]['audio']=='running'
 assert rows[8]['paused'] and not rows[8]['lock']
 assert rows[9]['photo'] and rows[10]['photo'] and rows[11]['paused']
 assert not rows[12]['paused'] and rows[12]['lock']
 assert any(p.stat().st_size>200000 for p in (path/'Photos').glob('*.png'))
 print('PLAYER PASS',str(exe))
def boot(tag,exe=EXE):
 rc=gd(tag,['--resolution','1152x648','--quit-after','700'],timeout=74,exe=exe)
 log=QA/tag/'Logic/runtime.log'
 assert rc==0 and log.is_file()
 text=log.read_text('utf8')
 assert 'DOM and simulation loaded' in text and 'ERROR' not in text
 print('LAUNCH PASS',str(exe))
if __name__=='__main__':
 fn=boot if '--boot' in sys.argv else verify
 fn(sys.argv[1],Path(sys.argv[2]).resolve() if len(sys.argv)>2 and sys.argv[2]!='--boot' else EXE)

