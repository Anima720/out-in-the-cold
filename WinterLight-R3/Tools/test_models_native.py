"""The source equipment lineup using the QA-only Godot lens override.
Keep models on the rotating exhibit alive during the real rail firefight."""
from gd import ROOT
path=ROOT/'Origin/tools/test_field_models.py'
src=path.read_text('utf8')
# Only the static porting exhibit is invulnerable. The camera, grips, skeleton,
# numbered models, LOD choice and tolerances are identical to the original.
src=src.replace("  h.pos.set(-.19,1.45,26.25);","  h.invuln=true; h.pos.set(-.19,1.45,26.25);")
src=src.replace("            assert obs,(opt,'no matching submitted instance')","""            if not obs:
                print('exhibit state',ev('[man.alive,man.hidden,man.slot,man.j[15].toArray(),man.primaryDetail,man.carryFit?.key,man.down]'))
            assert obs,(opt,'no matching submitted instance')
            frame(p,3)
            drawn=p.rpc(report=True)
            assert drawn['triangles']>30000
            assert obs['id'] in drawn['equipment'],(obs['id'],drawn['equipment'])
""")
exec(compile(src,str(path),'exec'))
