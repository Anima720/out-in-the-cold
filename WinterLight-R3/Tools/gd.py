"""Run the private Godot 4.5.1 editor/export with isolated test data and no foreground window."""
import subprocess,os,sys,re,time
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
QA=ROOT/'QA'
engine=ROOT/'Engine/Godot_v4.5.1-stable_win64_console.exe'
def gd(tag,options,timeout=400,exe=None,profile=None,project=None,query=None):
 QA.mkdir(parents=True,exist_ok=True)
 work=(QA/(profile or tag)).resolve()
 work.mkdir(exist_ok=True)
 env=os.environ.copy()
 if query is not None:env['WINTER_QUERY']=query
 env.update(WINTER_QA=str(work),PYTHONUTF8="1")
 start=subprocess.STARTUPINFO()
 start.dwFlags|=subprocess.STARTF_USESHOWWINDOW
 start.wShowWindow=0
 log=QA/(tag+'.log')
 args=[str(exe or engine),'--log-file',str(QA/(tag+'.godot.log'))]
 if exe is None:args+=['--path',str(project or ROOT/'Godot')]
 if '--headless' not in options:args+=['--position','-7000,-4000','--audio-driver','Dummy']
 args+=options
 with log.open('wb') as out:
  run=subprocess.Popen(args,env=env,cwd=work,stdout=out,stderr=subprocess.STDOUT,startupinfo=start,creationflags=subprocess.CREATE_NO_WINDOW)
  try:rc=run.wait(timeout)
  except subprocess.TimeoutExpired:run.terminate();run.wait();rc=77
 text=log.read_text(encoding='utf-8',errors='replace')
 if not text and log.with_suffix('.godot.log').exists():text=log.with_suffix('.godot.log').read_text(encoding='utf-8',errors='replace')
 errors=[l for l in text.splitlines() if 'ERROR:' in l or 'SCRIPT ERROR' in l or 'FAILED ' in l or 'leaked' in l or 'crashed with signal' in l]
 print('exit',rc,'errors',len(errors),flush=True)
 if errors:print('\n'.join(errors[:6]))
 print('\n'.join(l for l in text.splitlines() if '%' not in l)[-1450:])
 return int(rc!=0 or bool(errors))
if __name__=='__main__':sys.exit(gd(sys.argv[1],sys.argv[2:]))

