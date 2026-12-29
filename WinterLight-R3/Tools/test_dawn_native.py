"""Watch victory/debrief. Observe the native 3D submission number around resize."""
from pathlib import Path
file=Path(__file__).resolve().parents[1]/'Origin/tools/test_daybreak.py'
src=file.read_text('utf8')
for old,new in [
 ('ev("__G.renderer.info.reset()")','frame(pg,3);initial=pg.rpc(report=True)["draw"]'),
 ('assert ev("__G.renderer.info.render.calls===0")','assert pg.rpc(report=True)["draw"]==initial'),
 ('assert ev("s.presented&&__G.renderer.info.render.calls>0&&document.activeElement.dataset.a===\'retry\'")','assert pg.rpc(report=True)["draw"]>initial and ev("s.presented&&document.activeElement.dataset.a===\'retry\'")')]:
 assert src.count(old)==1
 src=src.replace(old,new)
exec(compile(src,str(file),'exec'))

