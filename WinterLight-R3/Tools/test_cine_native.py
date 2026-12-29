"""Same forced pause, shot bins and audio cue checks as R2. Sample every
Godot-requested frame, since Chromium itself does not drive this project."""
from gd import ROOT
import os
path=ROOT/'Origin/tools/test_cine_warmup.py'
source=path.read_text('utf8')
assert source.count("requestAnimationFrame(track)")==3
source=source.replace('requestAnimationFrame(track)','nextDraw(track)')
source=source.replace('          const r=__G.renderer, c=__cine;',"""          const r=__G.renderer, c=__cine;
          const queue=[], nextDraw=f=>queue.push(f);
          const old=window.winterInspect;
          window.winterInspect=()=>{ for(const f of queue.splice(0))f();return old() };""")
source=source.replace("            assert name in log['spoken'], (name,log['spoken'])","""            assert name in log['spoken'], (name,log['spoken'])
        print('PASS timing and cues',mode,log['skew'],log['maxStep'],log['maxFrame'],log['seeks'],flush=True)""")
os.environ.setdefault('NATIVE_GPU','high')
os.environ.setdefault('FILM','campaign')
exec(compile(source,str(path),'exec'))
