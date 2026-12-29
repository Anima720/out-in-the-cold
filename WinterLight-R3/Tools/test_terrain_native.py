"""Preserve all R2 terrain assertions, sample Godot instead of the former canvas."""
from pathlib import Path
file=Path(__file__).resolve().parents[1]/'Origin/tools/test_watch_terrain.py'
src=file.read_text('utf8')
assert src.count('ev("inspectSnow()")')==1
src=src.replace('ev("inspectSnow()")','pg.rpc(snow=True)')
src=src.replace('stats.append([dark,streak,bright])',"""stats.append([dark,streak,bright])
            pg.screenshot(path='roof-%d.jpg'%len(stats))""")
src=src.replace('assert ev("s.building?.valid===false&&s.stock[11]&&!s.covers?.length")',"""frame(pg,2)
        pg.screenshot(path='guide.jpg')
        assert ev("s.building?.valid===false&&s.stock[11]&&!s.covers?.length")""")
exec(compile(src,str(file),'exec'))

