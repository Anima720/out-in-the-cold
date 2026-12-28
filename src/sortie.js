import { G, THREE as T, clamp, damp } from './core.js';
import { prefs } from './preferences.js';
import { input, key, hit, clearInput } from './input.js';
import { P } from './player.js';
import { WP } from './weapon.js';
import { W } from './world.js';
import { HUD } from './hud.js';
import { SHOP } from './survival-rules.js';
import { readyFlight, fly, relative, CENTRE_Z } from './sortie-flight.js';
import { transfer, UP, DOWN } from './sortie-transfer.js';
import { ground5 } from './station.js';
import { operatorWeapons, groundPoint } from './sortie-weapons.js';
import { markable } from './sortie-intercept.js';
import { flightSound } from './wing-sound.js';
import { sortiePanel } from './sortie-ui.js';

const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const command=(a,b)=>Number(key(a))-Number(key(b));
const tap=n=>hit('Digit'+n)||hit('Numpad'+n);
const centre=v(0,1,CENTRE_Z);
function trackTarget(f){
  if(f.tracked&&markable(9,f.weapon,f.tracked)&&!f.extend)return f.tracked.h.pos;
  let best=null,d=Infinity;
  for(const e of G.survival.targets()){
    if(!markable(9,f.weapon,e))continue;
    const p=e.h.pos;
    const dist=relative(f,p.x,p.z,1);
    // Prioritize hostiles in front, then those closest to the defended area.
    const cost=Math.abs(dist.x)*.85+Math.max(0,-dist.y)*.7+Math.hypot(p.x,p.z-CENTRE_Z)*.43;
    if(cost<d){best=e;d=cost;}
  }
  f.tracked=best;
  return best?.h.pos||centre;
}
function guidedView(mode,f,dt){
  const cam=G.camera;
  const a=mode===10?.31+.096*f.time:0;
  const ca=Math.cos(a),sa=Math.sin(a);
  const factor=mode===8?1:.91;
  const w=dt>0?input.mdx*input.sens*.151:0,h=dt>0?input.mdy*input.sens*.151:0;
  const vx=(w+(command('KeyD','KeyA')+command('ArrowRight','ArrowLeft'))*62*dt)*factor*f.zoom;
  const vz=(h+(command('KeyS','KeyW')+command('ArrowDown','ArrowUp'))*62*dt)*factor*f.zoom;
  const p=f.focus;
  p.x=clamp(p.x+vx*ca+vz*sa,-98,98);
  p.z=clamp(p.z-vx*sa+vz*ca,-121,83);
  if(hit('KeyR'))p.copy(centre);
  p.y=ground5(p.x,p.z)+.16;
  if(mode===8){
    // The run stays on the bearing chosen by the operator between passes.
    f.runAxis=(f.runAxis+command('KeyE','KeyQ')*1.21*dt+Math.PI*2)%(Math.PI*2);
    cam.position.set(p.x*.55,149,p.z*.55-7+6.4*Math.sin(f.time*.28));
    // North stays up. Tilting the sight past the vertical must never flip it.
    cam.up.set(0,0,-1);
    cam.lookAt(p);cam.up.set(0,1,0);
    cam.fov=54*f.zoom;
  }else{
    cam.position.set(151*sa,165+Math.sin(f.time*.46)*4,CENTRE_Z+151*ca);
    cam.lookAt(p);cam.fov=[37,32,27][f.weapon]*f.zoom;
  }
  f.range=cam.position.distanceTo(p);f.alt=cam.position.y;f.heading=a*180/Math.PI;
}
function flyView(f,dt){
  const cam=G.camera;
  const rejoin=key('KeyR');
  if(!rejoin)f.tracked=null;
  if(dt>0)fly(f,{
    mouseX:input.mdx*input.sens*.0026,mouseY:input.mdy*input.sens*.0026,
    right:command('KeyD','KeyA')+command('ArrowRight','ArrowLeft'),
    up:command('ArrowUp','ArrowDown'),rudder:command('KeyE','KeyQ'),
    thrust:command('KeyW','KeyS'),rejoin,track:rejoin?trackTarget(f):null,
  },dt);
  cam.position.set(f.x,f.alt,f.z);
  // Only the view is stabilized. Navigation still uses the real bank.
  cam.rotation.set(f.pitch,-f.heading*Math.PI/180,-f.bank*(prefs.steady?.2:1),'YXZ');
  cam.fov=78*f.zoom;
}
function preserve(){
  const c=G.camera,things=[W.snow,W.mtn,...(W.drift||[])].filter(Boolean);
  const state=things.map(o=>o.visible),fog=W.fogDensity,oldScale=W.sky.scale.clone();
  const player={enabled:P.enabled,lockLook:P.lockLook,noCrowd:P.noCrowd,shield:P.shield};
  const pose={eye:c.position.clone(),rot:c.quaternion.clone(),fov:c.fov,near:c.near,far:c.far};
  const hidden=WP.hidden;
  const lod=W.sky.material.uniforms.uFog.value;
  for(const o of things)o.visible=false;
  W.sky.scale.setScalar(1.34);
  c.far=2830;c.near=.61;
  P.enabled=false;P.lockLook=P.shield=P.noCrowd=WP.hidden=true;
  HUD.show(false);HUD.setThreat(null);HUD.setPrompt(null);HUD.root.classList.add('airborne');
  clearInput();
  return ()=>{
    things.forEach((o,i)=>{o.visible=state[i];});W.sky.scale.copy(oldScale);
    W.fogDensity=G.scene.fog.density=fog;W.sky.material.uniforms.uFog.value=lod;
    Object.assign(P,player);WP.hidden=hidden;
    c.position.copy(pose.eye);c.quaternion.copy(pose.rot);c.fov=pose.fov;c.near=pose.near;c.far=pose.far;
    c.updateProjectionMatrix();c.updateMatrixWorld(true);
    HUD.root.classList.remove('airborne');
    HUD.show(true);clearInput();
  };
}

export function launchSortie(s,mode){
  if(WP.throwT>=0||WP.tb?.held)return false;
  if(![8,9,10].includes(mode)||s!==G.survival||G.sortie||G.paused||!P.alive||s.phase==='dead')return false;
  const duration=SHOP[mode-1].duration,root=new T.Group();
  root.name='Operator flight';
  const f=Object.assign(readyFlight(),{mode,duration,time:0,left:duration,dt:0,zoom:1,
    focus:groundPoint(0,-27),contacts:[],exit:0,infrared:mode===10});
  const sound=flightSound();
  const pilot=mode===9;
  const cut=transfer(mode),restore=preserve();
  let horizon,cockpit,systems,panel,engine,bed,recall,active=true,contactAt=0,alert=-8;
  const dot=v();
  const cam=G.camera;
  let travel=0,five=false,armed=true;
  f.phase='enter';f.transition=0;
  const op=G.sortie={mode,f,stop,render,update,pause:cut.pause,complete:goHome};
  try{
    G.scene.add(root);
    ({horizon,cockpit}=s.flightRig.attach(root,pilot));
    engine=sound.turbine();
    bed=sound.bed('wind');
    panel=sortiePanel(mode,f,s);
    systems=operatorWeapons(s,mode,f,root,sound);
    panel.show(false);cut.start(false);
    recall=s.takeWatch(duration+UP+DOWN+.36);
    s.radio?.('air-up',{mode});
    update(0);sound.cue('ui',{vol:.5,rate:.86});
    return true;
  }catch(e){
    stop();console.error(e);return false;
  }
  function airPose(){
    cam.near=.61;
    if(pilot)flyView(f,0);else guidedView(mode,f,0);
    horizon?.update(cam.position,f.time);
  }
  function goHome(){
    if(!active||f.phase==='return')return;
    f.phase='return';f.transition=0;f.exit=0;travel=0;
    panel.show(false);
    // In-flight bombs continue under the same clock as the ground battle.
    systems?.dispose(s.phase!=='dead');systems=null;
    cut.start(true);clearInput();s.radio?.('air-down',{mode});
    transit(0);
  }
  function transit(dt){
    const back=f.phase==='return';
    travel+=dt;
    const skip=dt>0&&hit('Space');
    const u=f.transition=skip?1:Math.min(1,travel/(back?DOWN:UP));
    cut.update(u,dt,airPose);
    if(cut.airborne)engine?.set(cam,cam.position,pilot?.22:.086,.78);
    if(u<1-1e-6)return;
    if(back){stop(true);return;}
    armed=!key('Space')&&!input.lmb;
    clearInput();cut.hide();panel.show(true);f.phase='active';f.transition=1;
    s.radio?.('air-control',{mode});update(0);
  }
  function update(dt){
    if(!active)return;
    if(f.phase!=='active'){transit(dt);return;}
    if(!armed&&!key('Space')&&!input.lmb)armed=true;
    f.time=Math.min(duration,f.time+dt);f.left=Math.max(0,duration-f.time);f.dt=dt;
    f.exit=key('KeyF')?f.exit+dt:0;
    if(f.left<=1e-5||f.exit>=.68){goHome();return;}
    if(!five&&f.left<=5.14){
      five=true;s.radio?.('air-final',{mode});
    }
    if(dt>0){
      if(!pilot&&hit('KeyH'))f.infrared=!f.infrared;
      let pick=f.weapon;
      if(mode!==8){
        if(input.wheel)pick=(pick+Math.sign(input.wheel)+3)%3;
        for(let n=1;n<=3;n++)if(tap(n))pick=n-1;
      }
      if(pick!==f.weapon){
        f.weapon=pick;sound.cue('ui',{vol:.28,rate:1.1+.18*pick});
      }
      f.zoom=damp(f.zoom,input.rmb?(pilot?.69:.49):1,12,dt);
    }
    W.fogDensity=G.scene.fog.density=pilot?.00064:.00255;
    W.sky.material.uniforms.uFog.value=.55;
    if(pilot)flyView(f,dt);else guidedView(mode,f,dt);
    cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
    horizon?.update(cam.position,f.time);
    if(f.time>=contactAt){
      contactAt=f.time+.079;
      f.contacts.length=0;
      for(const e of G.survival.targets())if(markable(mode,f.weapon,e)){
        const p=e.h.pos;
        f.contacts.push(relative(f,p.x,p.z));
      }
    }
    systems.update(dt,armed&&dt>0&&(input.lmbPressed||hit('Space')),armed&&dt>0&&(input.lmb||key('Space')));
    if(pilot){
      dot.copy(f.sight).project(cam);
      f.targetX=f.inside?dot.x:0;f.targetY=f.inside?dot.y:0;
    }
    if(f.warning&&f.time-alert>1.25&&!key('KeyR')){
      alert=f.time;sound.cue('lock',{vol:.32,rate:.76});
    }
    engine?.set(cam,cam.position,pilot?.31:mode===8?.067:.16,pilot?.76+f.throttle*.36:.71);
    bed?.set(pilot?.13:.054,pilot?.64+f.speed*.005:.72);
  }
  function render(renderer){
    if(!active)return;
    if(f.phase!=='active'){
      if(cut.airborne)cockpit?.render(renderer,f);
      cut.render(renderer);return;
    }
    cockpit?.render(renderer,f);
    panel.draw();
  }
  function stop(finish=false){
    if(!active)return;
    active=false;
    if(G.sortie===op)G.sortie=null;
    if(typeof recall==='function')recall();
    systems?.dispose(finish&&s.phase!=='dead');
    cut.dispose();s.flightRig.detach();panel?.dispose();sound.dispose();
    root.removeFromParent();
    restore();
    s.marked=null;
    if(finish&&s.phase!=='dead'){
      f.kills+=f.late.kills;f.hits+=f.late.hits;
      HUD.toast('已交回地面指挥　·　击杀 '+f.kills+(f.late.pending?'　·　仍有弹药在途':''));
      s.ui.render();
    }
  }
}
G.launchSortie=launchSortie;
