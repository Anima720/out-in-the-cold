"""R2 lamps and interactions. Check the actual Godot lights in world space."""
from pathlib import Path
file=Path(__file__).resolve().parents[1]/'Origin/tools/test_mine_lighting.py'
s=file.read_text('utf8')
s=s.replace('__profile.PP.scene.resolve.uniforms.mineHeads.value===grid.field&&','')
s=s[:s.index('        ev("""window.lampTracked')]+'''        def tracked():
            p=ev("grid.heads[1].at.toArray()")
            nodes=pg.rpc(report=True)['views'][0]['omni']
            print('lit socket',p,'lamps',nodes[:12],flush=True)
            return any(abs(q[2]+16)<.01 and q[3]>.001 for q in nodes)
        assert tracked()
'''+s[s.index('        before=ev'):]
s=s.replace('assert not ev("lampTracked()")','assert not tracked()')
exec(compile(s,str(file),'exec'))

