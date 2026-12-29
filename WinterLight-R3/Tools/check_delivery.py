"""Unpack both deliverables, check against manifests and launch away from the build tree.
The two modes support a headless rebuild while GPU timing is running and live checks later.
"""
from pathlib import Path
import sys,os,zipfile,subprocess,json,argparse
from gd import ROOT,QA,gd
from kit import extract,STEM,DEST as kit_path
from package import check_player,digest,EXE
from player_test import verify,boot
from play import play

def locate(tag):
 if not tag.isalnum() or len(tag)>24:raise ValueError(tag)
 sample=(QA/('异地解压 '+tag)).resolve()
 assert sample.parent==QA and sample.is_relative_to(ROOT)
 return sample,sample/'玩家'/EXE.parent.name,sample/'工程'/STEM
def testpath(base,archive):
 assert not base.exists()
 with zipfile.ZipFile(archive) as z:
  assert z.testzip() is None
  for n in z.namelist():
   assert (base/n).resolve().is_relative_to(base)
  z.extractall(base)
def invoke(args,cwd):
 env=os.environ.copy()
 for k in ['WINTER_QUERY','WINTER_QA','WINTER_FIXTURE','ELECTRON_RUN_AS_NODE','ESBUILD_BINARY_PATH']:
  env.pop(k,None)
 env['PYTHONUTF8']='1'
 return subprocess.run(args,check=True,env=env,cwd=cwd,timeout=320,stdin=subprocess.DEVNULL,creationflags=subprocess.CREATE_NO_WINDOW)
def stage(tag):
 sample,player,home=locate(tag)
 assert not sample.exists(),'Choose a new tag'
 pack=ROOT/'Build/雪线之光-R3-Godot-Windows-x64.zip'
 testpath(player.parent,pack)
 expected=check_player()
 assert check_player(player)==expected
 print('PASS game archive contents',len(expected),'files',digest(pack),flush=True)
 assert extract(home.parent)==home
 print('PASS project archive contents',digest(kit_path),flush=True)
 assert not (home/'QA').exists() and not (home/'Godot/.godot').exists()
 app=home/'Offscreen/resources/app/game.html'
 initial=digest(app)
 assert initial==digest(player/'Offscreen/resources/app/game.html')
 # Run the bundled CMD with its original relative paths in a directory
 # containing spaces and Chinese characters. No terminal window or prompts.
 invoke([os.environ['COMSPEC'],'/d','/c','重新打包脚本.cmd'],home)
 assert digest(app)==initial
 print('PASS rebuilt script bundle is byte-identical',initial,flush=True)
 invoke([sys.executable,'Tools/origin_check.py'],home)
 invoke([sys.executable,'Tools/package.py'],home)
 fresh=check_player(home/'Build/WinterLight')
 assert fresh.keys()==expected.keys()
 diffs=[n for n in fresh if fresh[n]!=expected[n]]
 assert set(diffs)<=set(['弃于寒冬.exe','弃于寒冬.pck']),diffs
 print('PASS complete re-export from extracted kit. Binary differences',diffs,flush=True)
 record={'player':digest(pack),'kit':digest(kit_path),'runtime':initial,'copy':expected,'rebuild':fresh}
 (sample/'manifest.json').write_text(json.dumps(record,ensure_ascii=False,indent=2),'utf8')

def check(tag):
 sample,player,home=locate(tag)
 record=json.loads((sample/'manifest.json').read_text('utf8'))
 assert record['player']==digest(ROOT/'Build/雪线之光-R3-Godot-Windows-x64.zip')
 assert record['kit']==digest(kit_path)
 assert check_player(player)==record['copy'] and check_player(home/'Build/WinterLight')==record['rebuild']
 verify(tag+'Moved',player/EXE.name)
 boot(tag+'Reexport',home/'Build'/player.name/EXE.name)
 # Launch the extracted project's own editor binary in game mode.
 key=tag+'Engine'
 editor=home/'Engine/Godot_v4.5.1-stable_win64.exe'
 path=home/'Godot'
 options=['--path',str(path),'--resolution','1280x720','--quit-after','780']
 assert not gd(key,options,timeout=113,exe=editor)
 log=(QA/key/'Logic/runtime.log').read_text('utf8')
 assert 'DOM and simulation loaded' in log and 'ERROR' not in log
 print('PASS private engine, template, game and re-export all launched',flush=True)
if __name__=='__main__':
 cmd=argparse.ArgumentParser()
 cmd.add_argument('tag')
 mode=cmd.add_mutually_exclusive_group()
 mode.add_argument('--stage',action='store_true')
 mode.add_argument('--check',action='store_true')
 args=cmd.parse_args()
 if not args.check:stage(args.tag)
 if not args.stage:check(args.tag)

