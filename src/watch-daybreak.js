// The last wave is driven by actual dispatches. A full enemy roster can
// stall the queue for minutes; never play the last push over the opening.
import { G,THREE as T,V3,smooth,lerp } from './core.js';
import { A,play } from './audio.js';
import { swell } from './battle-audio.js';
import { screenAt,clearScreens } from './field-screen.js';
import { W } from './world.js';
import { HUD } from './hud.js';
import { S,setPower,ground5 } from './station.js';
import { WP } from './weapon.js';
import { hit } from './input.js';

const point=V3();
function screen(x,z){
  point.set(x,ground5(x,z)+.06,z);
  screenAt(point,.7);
  play('snap',{pos:point,ref:13,vol:.53,rate:.79});
}
function power(on){
  if(S.powered===on)return;
  setPower(on);
  A.genLoop?.setVol(on?.21:0);
  play(on?'ignition':'stall',{pos:S.genPos,ref:18,vol:.96,rate:on?.91:.84});
  play('breaker',{pos:S.genPos,ref:13,vol:.89,rate:on?.96:.86});
}
export function closingWave(s){
  if(!s.plan.final)return;
  if(s.phase==='prepare'){
    if(!s.close||s.close.sent){
      s.close={};power(true);
    }
    const c=s.close;
    const elapsed=20-s.timer;
    S.column.update(smooth(elapsed/14),smooth((elapsed-1)/4));
    if(s.timer<=7.4&&!c.warned){
      c.warned=true;s.radio('ridge');swell(A,'RIDGE',.93,true);
    }
    return;
  }
  if(s.phase!=='combat')return;
  const c=s.close??={};
  c.sent=s.sent;
  if(S.column.node.visible)S.column.update(1,1-smooth(s.waveTime/4));
  if(s.sent>=12&&!c.smoke){
    c.smoke=true;
    screen(-18.1,-14.4);screen(9.3,-24.3);
  }
  if(s.sent>=32&&!c.failed){
    c.failed=true;c.gridAt=s.waveTime+11.6;
    power(false);
    s.radio('blackout');
    HUD.toast('雷达站断电　·　备用电源启动中');
    point.copy(S.genPos).y+=1.26;
    G.fx?.impact?.(point,V3(0,1,0),'metal');
  }
  if(c.gridAt&&s.waveTime>=c.gridAt){
    power(true);c.gridAt=0;
  }
  if(s.sent>=s.plan.units.length-17&&!c.push){
    c.push=true;s.radio('last-push');
    screen(17.82,-12.26);screen(-6.83,-21.6);
    swell(A,'ROLL',.78,true);
  }
}
const tones=[
  [0x385570,0xb6937b],[0x081c36,0x365673],[0x465e78,0xe58d52],
  [0xa6cfff,0xffbf77],[0x93beec,0xc2dbfc],[0x6e89ad,0x94735e]
].map(([a,b])=>[new T.Color(a),new T.Color(b)]);
const look=V3();
function firstLight(s,t){
  const sky=W.sky.material.uniforms;
  const k=smooth((t-2.51)/5.86),sunrise=smooth((t-3.74)/6.08);
  const handoff=smooth((t-1.23)/.937),air=smooth((t-1.53)/3.05);
  s.sunrise.air=air;
  s.night=(s.sunrise.night??.78)*(1-k);
  const ramp=(dest,i)=>dest.lerpColors(s.sunrise.colors?.[i]??tones[i][0],tones[i][1],k);
  ramp(W.fogColor,0);ramp(sky.top.value,1);ramp(sky.bot.value,2);
  G.scene.fog.color.copy(W.fogColor);G.scene.background.copy(W.fogColor);
  ramp(W.sun.color,3);ramp(W.hemi.color,4);ramp(W.hemi.groundColor,5);
  // Bring the mist below the crest before the three jets pass. They
  // keep the same atmospheric extinction as the forest underneath.
  W.fogTarget=W.fogDensity=lerp(s.sunrise.fog,.00552,smooth((t-2.03)/4.22));
  const elevation=lerp(.524,.064+.177*sunrise,handoff);
  W.sunDir.set(lerp(.395,.282-.046*sunrise,handoff),elevation,lerp(-.78,-1,handoff)).normalize();
  sky.sunDir.value.copy(W.sunDir);
  W.sun.intensity=lerp(1.035,.62,air)+1.86*sunrise;
  W.hemi.intensity=.51+.183*k;
  G.scene.environmentIntensity=.34+.376*k;
  W.snowWind.set(2.55-1.86*k,-1.92,.34);
}
export function prepareDawn(s){
  const el=document.createElement('div');
  el.className='watch-dawn';
  el.style.visibility='hidden';
  el.innerHTML='<section><div>雪隼小队 <i></i> 雷达站</div><b>天　明</b><span>防线坚守至最后一波</span></section><small><kbd>空格</kbd> 结算</small>';
  HUD.root.appendChild(el);s.titleCard=el;
}
export function standDown(s){
  S.column.update(0,0);power(true);clearScreens();
  s.wing.standDown();
  const sky=W.sky.material.uniforms;
  s.sunrise={night:s.night,fog:W.fogDensity,air:0,colors:[W.fogColor,sky.top.value,sky.bot.value,W.sun.color,W.hemi.color,W.hemi.groundColor].map(c=>c.clone()),fov:G.camera.fov,root:WP.root.position.clone(),visible:!WP.hidden};
  for(const m of s.squad){
    const h=m.h;
    if(!h.alive||h.removed||h.sit)continue;
    h.vel.setScalar(0);h.aimTarget=0;h.crouchT=m.wounded?.84:.04;
    h.aim.y=-.45;h.aim.normalize();
  }
  s.sunrise.caption=s.titleCard;s.titleCard.style.visibility='visible';
  HUD.root.classList.add('letterbox');
  // The fade must follow the simulation clock, including a paused game.
  HUD.fadeEl.style.transition='none';HUD.fadeEl.style.background='#060b10';
}
export function daybreak(s){
  const t=s.debrief,sun=s.sunrise;
  if(!sun)return true;
  firstLight(s,t);
  const fade=smooth((t-1.02)/.69)*(1-smooth((t-1.76)/.93));
  HUD.fadeEl.style.opacity=fade;
  if(t<1.72){
    WP.root.position.y=sun.root.y-.24*smooth(t/1.42);
  }else{
    WP.hidden=true;
    const k=smooth((t-1.69)/9.8);
    const cam=G.camera;
    // Leave the player's eye under a fade, even if the last kill was
    // from inside the house, ADS, a stairwell or a recalled flight.
    cam.position.set(-5.04+4.5*k,5.86+3.85*k,-4.82-3.17*k);
    // Pan up as the formation crosses the roof, then settle on the
    // sunlit pass. Follow a point on its heading to hold the V in frame.
    const pitch=5.71+11.25*k+14.6*smooth((t-3.52)/2.94)*(1-smooth((t-6.49)/2.46));
    look.set(cam.position.x+9.27,pitch,-58.7);
    cam.lookAt(look);
    cam.fov=64-14.3*k+6.3*smooth((t-4.3)/1.9)*(1-smooth((t-6.76)/1.97));cam.updateProjectionMatrix();
  }
  if(!sun.flight&&t>=3.36){sun.flight=true;s.wing.flyover();}
  if(!sun.radio&&t>=6.08){sun.radio=true;s.radio('first-light');}
  const title=smooth((t-7.75)/1.29);
  sun.caption.style.setProperty('--arrival',String(title));
  return t>=11.95||t>.36&&(hit('Space')||hit('Enter')||hit('NumpadEnter'));
}
export function endDawn(s){
  s.titleCard?.remove();s.titleCard=null;
  const sun=s.sunrise;
  if(!sun)return;
  s.sunrise=null;
  HUD.root.classList.remove('letterbox');
  HUD.fadeEl.style.opacity=0;
  G.camera.fov=sun.fov;G.camera.updateProjectionMatrix();
  WP.root.position.copy(sun.root);WP.hidden=!sun.visible;
}
