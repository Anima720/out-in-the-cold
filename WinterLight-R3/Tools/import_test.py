import shutil,sys
from gd import ROOT,QA,gd
for name in sys.argv[1:]:
 tag="fresh"+name
 folder=QA/tag/'Godot'
 folder.parent.mkdir(exist_ok=True)
 shutil.copytree(ROOT/'Godot',folder,ignore=shutil.ignore_patterns('.godot','native' if name.startswith('plain') else 'unused'))
 if name.startswith('clean'):shutil.copyfile(QA/'native/winter_clock.dll',folder/'native/winter_clock.dll')
 rc=gd(tag,['--headless','--import'],project=folder,timeout=90)
 print('IMPORT',tag,rc,flush=True)

