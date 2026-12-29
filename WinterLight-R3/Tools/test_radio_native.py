"""R2 carrier radio suite. Observe the native eye instead of WebGLRenderer.render."""
from pathlib import Path
file=Path(__file__).resolve().parents[1]/'Origin/tools/test_watch_radio.py'
# The authored final check is a truthiness test. The survival object owns
# functions and WebAudio nodes that cannot be sent by structured clone.
src=file.read_text('utf8').replace('!__G.wingFilm&&__G.survival"', '!__G.wingFilm&&!!__G.survival"')
for old,new in [
 ('const r=__G.renderer,draw=r.render;', 'const r=window.winter3d,draw=r.view;'),
 ('r.render=function(scene,camera)', 'r.view=function(scene,camera)')]:
 assert src.count(old)==1
 src=src.replace(old,new)
# Observe each real Godot frame. The Chromium compositor ticks on a
# different clock from the game and is intentionally not its frame driver.
src=src.replace('requestAnimationFrame(', 'onFrame(')
src=src.replace("window.preparing=[];", """window.preparing=[];
          window.pendingTicks=[];
          window.onFrame=cb=>pendingTicks.push(cb);
          const inspect=window.winterInspect;
          window.winterInspect=()=>{for(const cb of pendingTicks.splice(0))cb(performance.now());return inspect()};""")
src=src.replace('stages=ev("preparing")','stages=ev("preparing");print("Godot preparation draws",len(stages),ev("firstDeckDraw"),flush=True)')
exec(compile(src,str(file),'exec'))

