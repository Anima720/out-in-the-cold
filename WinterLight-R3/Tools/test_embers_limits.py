"""Stress and level transitions under an isolated Godot profile."""
from runtime import SHOTS
from qa_browser import game,frame
import json
records=[]
with game(1280,720,'q=high&adaptive=0&profile=1&god=1') as (pg,ev):
 ev("__begin(4);__sim(2,.02)")
 frame(pg,4)
 ev("""()=>{
  window.fanBurst=()=>{
   const F=__G.fx,T=__THREE;
   const p=new T.Vector3(1,0,-12.5),n=new T.Vector3(0,1,0);
   __P.pos.set(1,0,-10);__P.pitch=-.5;__P.yaw=0;__sim(.42,.02);
   const far=F.fragments.n;
   F.impact(new T.Vector3(62,0,-132),n,'snow');
   if(F.fragments.n!==far)throw Error('Far microgeometry');
   for(let j=0;j<39;j++){
     p.x=.04+j%9*.23;p.z=-12.96+Math.floor(j/9)*.34;
     F.impact(p,n,j%3?'snow':'gravel');
   }
   __sim(.07,.014);
   return {quality:__G.renderQuality,cap:F.fragments.n,rows:F.fragments.rows.length,finite:F.fragments.rows.every(Number.isFinite),lights:F.lights.length,
    particles:F.alpha.n,marked:F.alpha.medium.subarray(0,F.alpha.n).filter(t=>t>0).length};
  }
 }""")
 for q,limit in [('high',24),('medium',16),('low',8)]:
  ev("__profile.setQuality('"+q+"')")
  frame(pg,3)
  state=ev('fanBurst()')
  print(q,state,flush=True)
  assert state['cap']==limit and state['lights']==3 and state['finite'] and state['marked']>50,state
  frame(pg,4)
  pg.screenshot(path=q+'.png')
  records.append(state)
  ev('__sim(1.5,.02)')
  assert ev('__G.fx.fragments.n===0')
 ev('__begin(10);__sim(7.8,.02);')
 frame(pg,5)
 assert ev('__G.fx.fragments.n===0')
 result=ev("""()=>{
   const P=__P,G=__G,F=G.fx,T=__THREE;
   for(const pitch of [-.29,-.54,-.8,-1]){
    for(const yaw of [1.53,-1.53,0]){
      P.pitch=pitch;P.yaw=yaw;__sim(.19,.019);
      const h=__phys.raycast(G.camera.position,G.camera.getWorldDirection(new T.Vector3()),10,null,{factionSkip:'us',noCorpse:true,noGlass:true});
      if(h&&!h.ent&&['rock','wood','concrete','metal','snow'].includes(h.mat)){
        const before=G.stats.shots;
        __input.lmb=__input.lmbPressed=true;__sim(.01,.01);__input.lmb=false;__sim(.08,.01);
        return {target:h.mat,fire:G.stats.shots-before,near:F.fragments.n}
      }
    }
   }
 }""")
 print('mine',result,flush=True)
 assert result and result['fire']==1 and result['near']>0
 frame(pg,5)
 pg.screenshot(path='mine.png')
 ev('__begin(5);__sim(.12,.015)')
 assert ev('__G.fx.fragments.n===0')
 frame(pg,5)
 (SHOTS/'limits.json').write_text(json.dumps([records,result],indent=2),'utf8')
 print('PASS quality caps, finite buffers, private lifetimes, mine player shot and level reset',flush=True)

