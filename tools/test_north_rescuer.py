"""Play both North Gate arrivals with the packaged audio and the real actors."""
import json
from qa_browser import game, frame
from runtime import SHOTS

APPROACH = """() => {
  const n=__G.north, d=n.driver.h, p=__P, dv=d.pos;
  p.pos.set(.79,0,-39.28);p.vel.set(0,0,0);p.pitch=-.12;
  p.yaw=Math.atan2(p.pos.x-dv.x,p.pos.z-dv.z);
  let gap=100, wave=0;
  for(let i=0;i<1100&&!n.arrived;i++) {
    __sim(1/30,1/30);
    for(const a of [n.anya,n.kolya])if(!a.h.hidden)gap=Math.min(gap,d.pos.distanceTo(a.h.pos));
    wave=Math.max(wave,d.j[7].y);
  }
  return {name:d.name,mesh:d.av.model.name,crew:d.av.crew,grips:!!d.grips,arrived:n.arrived,
    gap,wave,position:d.pos.toArray(),cue:n.lines.at(-1),route:n.phase,weapon:!d.noWeapon,
    head:d.j[0].toArray(),goal:n.goal.toArray(),actors:__G.humans.map(h=>h.name)};
}"""
SAMPLE = """async cue=>{
  const n=__G.north,h=n.driver.h,A=__A,mesh=h.av.mesh;
  const result={cue,frames:[],error:0,held:false,bystander:0};
  await A.ctx.resume();
  window.driverSamples=result;
  const start=performance.now();
  while(performance.now()-start<5600) {
    __sim(1/60,1/60);
    const active=A.speaking, m=mesh.morphTargetInfluences;
    result.bystander=Math.max(result.bystander,n.anya.h.av.mesh.morphTargetInfluences[1],
      n.kolya.h.av.mesh.morphTargetInfluences[1]);
    if(active?.id===cue&&active.started) {
      if(active.performer!==h||active.emitter!==h||!active.pan||active.radio)result.error++;
      result.frames.push([A.ctx.currentTime-active.started,m[1],m[3],m[4],h.j[7].y,h.j[8].y]);
      if(m[1]>.54) {
        await A.ctx.suspend();
        result.held=true;
        return result;
      }
    } else if(result.frames.length)break;
    await new Promise(requestAnimationFrame);
  }
  return result;
}"""
FINISH = """async ()=>{
  const result=driverSamples, n=__G.north,h=n.driver.h,A=__A;
  await A.ctx.resume();
  let t=performance.now();
  while(A.speaking?.id===result.cue&&performance.now()-t<6200) {
    __sim(1/60,1/60);
    const m=h.av.mesh.morphTargetInfluences;
    if(A.speaking?.id!==result.cue)break;
    result.frames.push([A.ctx.currentTime-A.speaking.started,m[1],m[3],m[4],h.j[7].y,h.j[8].y]);
    await new Promise(requestAnimationFrame);
  }
  __sim(.16);
  result.rest=h.av.mesh.morphTargetInfluences.slice(1);
  result.readyForInput=n.phase;
  result.gl=__G.renderer.getContext().getError();
  return result;
}"""

# Use the game's actual skin, animation, stage lighting and post process.
# This temporary lens only changes the view for the two proof stills.
LENS = """() => {
  const h=__G.north.driver.h, r=__G.renderer, draw=r.render;
  const c=__G.camera.clone(), v=h.j[0].clone();
  v.y-=.018;
  c.position.copy(v).addScaledVector(h.headFwd,.68);
  c.position.x+=.06;c.lookAt(v);c.fov=27;c.updateProjectionMatrix();c.updateMatrixWorld();
  r.render=function(s,camera,...args){
    if(s===__G.scene&&!s.overrideMaterial)camera=c;
    return draw.call(this,s,camera,...args);
  };
  const hidden=__WP.hidden;
  __WP.hidden=true;
  window.leaveLens=()=>{r.render=draw;__WP.hidden=hidden};
}"""

def main():
    out=SHOTS/'north-rescuer'
    out.mkdir(exist_ok=True)
    rows=[]
    with game(1280,720,params='q=medium') as (pg,ev):
        pg.set_default_timeout(35000)
        ev("__begin(8,'power')")
        frame(pg,2)
        gpu=ev("""()=>{const gl=__G.renderer.getContext(),d=gl.getExtension('WEBGL_debug_renderer_info');
            return d&&gl.getParameter(d.UNMASKED_RENDERER_WEBGL)}""")
        print('GPU',gpu,flush=True)
        radio=ev("""() => {__sim(.06);const a=__A.speaking;
            return [a?.id,a?.radio,!!a?.emitter,!!a?.performer]}""")
        print('Radio',radio,flush=True)
        assert radio==['N_Y02',True,False,False]
        for step,cue in [('escort1','N_Y28'),('escort2','N_Y27')]:
            ev('s=>__begin(8,s)',step)
            frame(pg,2)
            ev('async id=>{await __A.preloadVoice(id)}',cue)
            report=ev(APPROACH)
            print(step,report,flush=True)
            assert report['name']=='RESCUER' and report['mesh']=='mm01' and report['crew']
            assert report['arrived'] and report['gap']>.84 and report['grips'] and not report['weapon']
            assert report['cue']==cue,report
            sample=ev(SAMPLE,cue)
            print('Captured',sample['held'],len(sample['frames']),flush=True)
            frame(pg)
            pg.screenshot(path=str(out/(cue+'-gate.png')))
            ev("""() => {
                const p=__P,d=__G.north.driver.h.pos;
                p.pos.set(1.49,0,-40.52);p.vel.set(0,0,0);p.yaw=Math.atan2(p.pos.x-d.x,p.pos.z-d.z);
                p.pitch=-.06;__sim(.22);
            }""")
            frame(pg)
            pg.screenshot(path=str(out/(cue+'-close.png')))
            ev("""() => {
                const p=__P,d=__G.north.driver.h.pos;
                p.pos.set(.79,0,-39.28);p.vel.set(0,0,0);p.yaw=Math.atan2(p.pos.x-d.x,p.pos.z-d.z);
                p.pitch=-.12;__sim(.28);
            }""")
            ev(LENS)
            frame(pg)
            pg.screenshot(path=str(out/(cue+'-vowel.png')))
            ev('leaveLens()')
            sample=ev(FINISH)
            ev(LENS)
            frame(pg)
            pg.screenshot(path=str(out/(cue+'-quiet.png')))
            ev('leaveLens()')
            rows.append(dict(branch=report,voice=sample,gpu=gpu))
            (out/'results.json').write_text(json.dumps(rows,indent=1),encoding='utf8')
            maximum=max(row[1] for row in sample['frames'])
            print('Jaw',maximum,'samples',len(sample['frames']),'rest',sample['rest'],flush=True)
            assert maximum>.5 and not sample['error'] and sample['readyForInput']=='escort'
            assert sample['bystander']<=.056
            assert not sample['gl'] and not any(sample['rest'][i] for i in (0,2,3))
            ev("__input.down.add('KeyF');__sim(1.24);__input.down.delete('KeyF')")
            assert ev('__G.north.phase')==('radioVan' if step=='escort1' else 'crossing')
        ev("__begin(8,'ridge2')")
        assert ev("!__G.north.driver && !__G.humans.some(h=>h.name==='RESCUER')")
        print('PASS both local lines, radio separation, branch inputs and release',flush=True)

if __name__=='__main__':main()
