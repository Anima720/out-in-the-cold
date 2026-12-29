"""Reproducible portable project. Include only the private editor, release
template, native source, clean offline dependencies, and verified R2 baseline.
"""
from pathlib import Path
import sys,shutil,zipfile,subprocess,os,json
from package import ROOT,QA,bundle,digest
from origin_check import check
STEM='WinterLight-R3'
DEST=ROOT/'Build/雪线之光-R3-Godot-工程.zip'
TOP=('移植约定.md','工程说明.md','启动工程.cmd','打开编辑器.cmd','重新打包脚本.cmd')
def files():
 for n in TOP:yield ROOT/n
 for n in ('Godot','Runtime','Native','Origin','Tools','Notices','Offscreen','Engine'):
  for p in sorted((ROOT/n).rglob('*')):
   key=p.relative_to(ROOT)
   if not p.is_file():continue
   if set(key.parts)&{'.git','.godot','__pycache__','.pytest_cache','.venv'}:continue
   if p.suffix in {'.pyc','.tmp','.log','.sqlite'}:continue
   if 'editor_data' in key.parts and 'export_templates' not in key.parts:continue
   if n=='Engine' and len(key.parts)>2 and p.name!='windows_release_x86_64.exe':continue
   assert not p.is_symlink(),key
   yield p
def cooked():
 app=ROOT/'Offscreen/resources/app'
 assert b'executeJavaScript' not in (app/'host.cjs').read_bytes()
 markup=(app/'game.html').read_bytes()
 assert b'winterInspect' not in markup and len(markup)>70000000
 return digest(app/'game.html')
def pack():
 check()
 bundle()
 stock=cooked()
 DEST.parent.mkdir(parents=True,exist_ok=True)
 paths=list(files())
 names={p.relative_to(ROOT).as_posix() for p in paths}
 assert len(names)==len(paths)
 assert all(n in names for n in ('Engine/_sc_','Engine/editor_data/export_templates/4.5.1.stable/windows_release_x86_64.exe','Godot/project.godot','Origin/index.html','Offscreen/electron.exe','Native/live.js','Origin/node_modules/@esbuild/win32-x64/esbuild.exe','Runtime/winter_clock.dll'))
 assert all(not n.startswith(('QA/','Build/')) for n in names)
 table={}
 draft=DEST.with_suffix('.new')
 with zipfile.ZipFile(draft,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=6) as z:
  for p in paths:
   key=p.relative_to(ROOT).as_posix()
   table[key]=digest(p)
   z.write(p,STEM+'/'+key)
  z.writestr(STEM+'/校验目录.json',json.dumps(table,indent=1,ensure_ascii=False))
 with zipfile.ZipFile(draft) as z:assert not z.testzip()
 draft.replace(DEST)
 print('Source kit',len(paths),'runtime',stock,'path',DEST,'size',DEST.stat().st_size,'sha256',digest(DEST),flush=True)
def extract(dest):
 dest=dest.resolve()
 dest.mkdir(exist_ok=False,parents=True)
 with zipfile.ZipFile(DEST) as z:
  for f in z.namelist():assert (dest/f).resolve().is_relative_to(dest)
  z.extractall(dest)
 home=dest/STEM
 for n,d in json.loads((home/'校验目录.json').read_text('utf8')).items():
  assert digest(home/n)==d,n
 return home
if __name__=='__main__':pack()
