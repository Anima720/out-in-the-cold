// The station and mountains stay in the live scene. At the opaque part of
// the cloud bank the camera changes rigs, without interpolating through a
// wall, putting an aircraft underneath the player, or spending flight time.
import { G, THREE as T, clamp, lerp, smooth, V3 } from './core.js';
import { W } from './world.js';
import { HUD } from './hud.js';
import { crossingClouds } from './watch-clouds.js';
import { prefs } from './preferences.js';

export const UP=3.6, DOWN=2.6;
const missions=['舰载机引导','舰载机驾驶','空中炮艇'];
const bands=['目标指示','编队接管','火控接管'];
export function transfer(mode){
  const camera=G.camera,anchor=camera.position.clone(),origin=camera.quaternion.clone();
  const oldFov=camera.fov,near=camera.near,airFog=mode===9?.00064:.00255;
  const point=V3(),delta=V3();
  const shared=G.survival?.flightRig?.clouds;
  const clouds=shared||crossingClouds(mode,G.renderQuality||'medium');
  shared?.reset(mode);
  const overlay=document.createElement('div');
  overlay.className='watch-transfer';
  overlay.innerHTML=`<div class="transfer-tape"><small></small><strong></strong><i></i></div>
    <div class="transfer-alt"><span></span><b></b><em>m</em></div><div class="transfer-skip"><kbd>空格</kbd> 跳过</div>`;
  HUD.root.append(overlay);
  const $=s=>overlay.querySelector(s);
  const letter=$('small'),label=$('strong'),alt=$('b'),sector=$('span'),line=$('i');
  const bearing=mode===9?-.58:mode===10?.87:.43;
  let lastAltitude=-1,airborne=false,returning=false;
  let toHeight=0;
  function start(back){
    toHeight=(back?camera.position.y:[149,152,165][mode-8])-anchor.y;
    returning=back;overlay.hidden=false;
    letter.textContent=back?'空地交接　 /　返航':'长夜守望　 /　'+bands[mode-8];
    label.textContent=back?'雷达站防区':missions[mode-8];
    sector.textContent=back?'下降':'爬升';
  }
  function update(u,dt,air){
    const p=returning?1-u:u;
    airborne=p>=.5;
    const sweep=smooth(Math.min(1,u*6,(1-u)*6));
    overlay.style.opacity=String(sweep);
    overlay.style.setProperty('--letterbox',(sweep*6.25).toFixed(2)+'vh');
    line.style.transform='scaleX('+u.toFixed(3)+')';
    clouds.update(u,returning,dt);
    if(airborne){
      // Settle onto the live sight, or peel away from the current course.
      // Frame zero uses a fresh base pose on every render, even while paused.
      air();
      const back=smooth((1-p)*2);
      const roll=mode===10?-.21:.12;
      camera.fov=lerp(camera.fov,81,back);
      if(!prefs.steady)camera.rotateZ(roll*back);
      if(mode===9){
        camera.translateZ(144*back);camera.position.y+=28*back;
        camera.rotateX(-.055*back);
      }else{
        camera.position.y+=128*back;camera.rotateX(-.13*back);
      }
      W.fogDensity=G.scene.fog.density=airFog+.002*back;
    }else{
      camera.near=near;
      // Match cut from eye level to an exterior crane directly above the
      // roof. The first few frames are safe from inside any station room.
      if(p<.115){
        const a=smooth(p/.115);
        camera.position.copy(anchor);camera.position.y+=a*.123;
        camera.quaternion.copy(origin);
        if(!prefs.steady){camera.rotateX(.48*a);camera.rotateZ(-.064*a);}
        camera.fov=lerp(oldFov,prefs.steady?71:92,a);
      }else{
        const z=clamp((p-.115)/.385,0,1);
        const k=.066*z+.934*z*z;
        const angle=bearing+z*.571;
        const rad=7.6+44*k;
        point.set(anchor.x*(1-z),1.58,-8*z+anchor.z*(1-z));
        delta.set(rad*Math.sin(angle),8.13+173*k,rad*Math.cos(angle));
        camera.position.copy(point).add(delta);
        camera.lookAt(point);if(!prefs.steady)camera.rotateZ(-.065-.129*z);
        camera.fov=71+(prefs.steady?10:18)*smooth(z);
      }
      const fog=lerp(.0128,.00225,smooth(p*2.1));
      W.fogDensity=G.scene.fog.density=fog;
      W.sky.material.uniforms.uFog.value=.55;
    }
    const h=Math.max(0,Math.round(toHeight*smooth((p-.03)/.94)));
    if(h!==lastAltitude){alt.textContent=String(h).padStart(3,'0');lastAltitude=h;}
    camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  }
  function hide(){
    clouds.update(1,returning,0);overlay.hidden=true;
    W.fogDensity=G.scene.fog.density=airFog;
  }
  function dispose(){
    overlay.remove();
    if(shared){clouds.pause(false);clouds.update(1,true,0);}
    else clouds.dispose();
  }
  return {start,update,hide,dispose,get airborne(){return airborne;},render:clouds.render,pause:clouds.pause};
}
