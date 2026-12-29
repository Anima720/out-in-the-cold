"""Run R2's full air-support input and damage suite. Check the corresponding
live Godot film thermal flag every time the old test asks about WebGL."""
from pathlib import Path
file=Path(__file__).resolve().parents[1]/'Origin/tools/test_sortie.py'
src=file.read_text('utf8')
needle="__profile.PP.film.uniforms.uThermal.value"
assert src.count(needle)>=4
src=src.replace("        def capture(label):",'''        original=ev
        def ev(expression,*args):
            if "__profile.PP.film.uniforms.uThermal.value" in expression:
                frame(pg,3)
                state=pg.rpc(report=True)["thermal"]
                assert type(state) is bool
                expression=expression.replace("__profile.PP.film.uniforms.uThermal.value",str(int(state)))
            return original(expression,*args)
        def capture(label):''')
exec(compile(src,str(file),'exec'))

