"""Assemble the Windows player independently of any test bundle."""
from pathlib import Path
from gd import ROOT,QA,gd
import hashlib,shutil,subprocess,sys,os,json,zipfile
import win_resources
DEST=ROOT/'Build/WinterLight'
EXE=DEST/'弃于寒冬.exe'
VERSION='3.0.0.0'
def digest(p):
 h=hashlib.sha256()
 with p.open('rb') as f:
  while b:=f.read(1024*1024):h.update(b)
 return h.hexdigest()
def bundle(player=False,qa=False):
 assert not (player and qa)
 env=os.environ.copy()
 env.pop('WINTER_QA',None)
 env.update(ELECTRON_RUN_AS_NODE='1')
 args=[str(ROOT/'Offscreen/electron.exe'),str(ROOT/'Tools/bundle.cjs')]
 if player:args.append('--player')
 if qa:args.append('--qa')
 subprocess.run(args,cwd=ROOT,env=env,check=True,creationflags=subprocess.CREATE_NO_WINDOW)
def check_player(folder=DEST):
 app=folder/'Offscreen/resources/app'
 required=['弃于寒冬.exe','弃于寒冬.pck','Runtime/winter_clock.gdextension','Runtime/winter_clock.dll','Offscreen/electron.exe','Notices/Godot-LICENSE.txt','Offscreen/LICENSE','Offscreen/LICENSES.chromium.html','开始游戏.txt']
 for n in required:assert (folder/n).is_file(),n
 assert sorted(p.name for p in app.iterdir())==['carry.cjs','game.html','host.cjs','isolate.cjs','package.json','panels.cjs']
 js=(app/'host.cjs').read_text(encoding='utf8')
 assert 'executeJavaScript' not in js and 'WINTER_COMPARE' not in js
 content=(app/'game.html').read_bytes()
 assert len(content)>70_000_000 and not any(x in content for x in [b'winterInspect',b'winterQA',b'__WINTER_QA__'])
 assert not any(f.name.lower().endswith(('.log','.in','.out','.tmp','.sqlite')) for f in folder.rglob('*') if f.is_file())
 win_resources.check(folder/'弃于寒冬.exe')
 return {str(p.relative_to(folder)).replace(chr(92),'/'):digest(p) for p in sorted(folder.rglob('*')) if p.is_file()}
def copytree(src,dst,ignore=None):
 shutil.copytree(src,dst,ignore=ignore,dirs_exist_ok=True)
def build():
 DEST.mkdir(parents=True,exist_ok=True)
 QA.mkdir(parents=True,exist_ok=True)
 assert not gd('release_import',['--headless','--import'],timeout=140)
 assert not gd('release_export',['--headless','--export-release','Windows Desktop',str(EXE)],timeout=250)
 win_resources.stamp(EXE,VERSION)
 copytree(ROOT/'Offscreen',DEST/'Offscreen',ignore=shutil.ignore_patterns('app'))
 copytree(ROOT/'Runtime',DEST/'Runtime')
 copytree(ROOT/'Notices',DEST/'Notices')
 shutil.copyfile(ROOT/'Tools/开始游戏.txt',DEST/'开始游戏.txt')
 bundle(player=True)
 inventory=check_player()
 (QA/'player-files.json').write_text(json.dumps(inventory,ensure_ascii=False,indent=2),'utf8')
 print('Checked',len(inventory),'files',EXE,'exe',digest(EXE),'pck',digest(EXE.with_suffix('.pck')))
def pack():
 assert check_player()==json.loads((QA/'player-files.json').read_text('utf8'))
 path=DEST.parent/'雪线之光-R3-Godot-Windows-x64.zip'
 with zipfile.ZipFile(path,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=6) as z:
  for f in sorted(DEST.rglob('*')):
   if f.is_file():z.write(f,f.relative_to(DEST.parent))
 with zipfile.ZipFile(path) as z:assert not z.testzip()
 print(path,path.stat().st_size,digest(path),flush=True)
if __name__=='__main__':
 if '--zip-only' not in sys.argv:build()
 if '--zip' in sys.argv or '--zip-only' in sys.argv:pack()
