"""Run isolated suites one at a time on the laptop GPU."""
import subprocess,sys,os
from gd import ROOT,QA
def run(key,what,extra):
 env=dict(os.environ,PYTHONDONTWRITEBYTECODE='1')
 # R2's fieldcraft script explicitly asserts a nonzero flash overlay.
 # Pick its classic preset through the menu. A separate steady test asserts
 # the same exposure and reaction logic with the default overlay disabled.
 if what=='fieldcraft':env.setdefault('R2_MOTION','classic')
 logfile=QA/(key+'.txt')
 cmd=[sys.executable,'-u',str(ROOT/'Tools/rehearse.py'),key,what,*extra]
 with logfile.open('wb') as f:
  rc=subprocess.run(cmd,cwd=ROOT,env=env,stdout=f,stderr=subprocess.STDOUT).returncode
 lines=logfile.read_text(encoding='utf8',errors='replace').splitlines()
 passed=[s for s in lines if s.startswith('PASS')]
 print(key,rc,len(passed),lines[-1][:280] if lines else 'empty',flush=True)
 return not rc
if __name__=='__main__':
 errors=[]
 for item in sys.argv[2:]:
  args=item.split(':')
  if not run(args[0]+sys.argv[1],args[0],(['--images'] if 'i' in args else [])+(['--morph'] if 'm' in args else [])+(['--endurance'] if 'long' in args else [])+(['--restart'] if 'r' in args else [])+(['--high'] if 'h' in args else [])):errors.append(item)
 if errors:print('Check',errors);sys.exit(1)

