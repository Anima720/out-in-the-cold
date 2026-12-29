"""Take an immutable copy of a QA build while development continues."""
from gd import ROOT,QA,gd
import shutil,subprocess,os,re,sys
def regression(tag,items):
 if not re.fullmatch(r'[A-Za-z0-9_-]+',tag):raise ValueError(tag)
 parent=QA/'fixtures'/tag
 parent.mkdir(parents=True,exist_ok=False)
 for folder in ('Godot','Runtime','Offscreen'):
  shutil.copytree(ROOT/folder,parent/folder,ignore=shutil.ignore_patterns('.godot'))
 project=parent/'Godot'
 assert 'executeJavaScript' in (parent/'Offscreen/resources/app/host.cjs').read_text('utf8')
 assert not gd('prep_'+tag,['--headless','--import'],project=project)
 command=[sys.executable,'-u',str(ROOT/'Tools/series.py'),tag,*items]
 return subprocess.run(command,cwd=ROOT,env=dict(os.environ,WINTER_FIXTURE=str(project))).returncode
if __name__=='__main__':sys.exit(regression(sys.argv[1],sys.argv[2:]))
