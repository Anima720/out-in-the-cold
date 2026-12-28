// The radio log, evacuation, winder and cave-in run on one pausable clock.
// These are independent sets. Nothing here can alter the checkpoint, random
// encounter stream, player camera, lighting state or collision volumes.
import { G, THREE as T, smooth } from './core.js';
import { prefs, shockScale } from './preferences.js';
import { renderSunScene } from './sunlight.js';
import { buildTransportHeli } from './rotorcraft.js';
import { buildQuarry } from './opening-quarry.js';
import { openingSound } from './opening-sound.js';
import { blizzard, plumes, lens } from './opening-fx.js';
import { surfaceBlasts } from './opening-blasts.js';
import { tunnel } from './opening-tunnel.js';
import { broadcast, BULLETIN } from './opening-radio.js';

const duration=BULLETIN+15.6;
const focus=new T.Vector3();

function exterior(scene,gas){
  scene.environment=G.scene.environment;
  scene.environmentIntensity=.57;
  scene.fog=new T.FogExp2(0x708498,.00335);
  const sun=new T.DirectionalLight(0xffd7ad,2.67);
  sun.position.set(-76,47,-68);
  scene.add(sun,new T.HemisphereLight(0xb3d3f7,0x6a7582,.99));
  sun.castShadow=G.renderer.shadowMap.enabled;
  sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera,{left:-82,right:82,top:72,bottom:-72,near:.5,far:255});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias=.098;sun.shadow.bias=-.0003;
  // The rolling sheaves, rising clamps and banking hull have to move in
  // the light's view too. The last cut is wholly inside the shaft.
  sun.shadow.autoUpdate=false;sun.shadow.needsUpdate=true;
  const yard=buildQuarry(scene);
  const air=blizzard(scene,yard.stacks),blasts=surfaceBlasts(scene,gas);
  const bird=buildTransportHeli();
  scene.add(bird);
  bird.traverse(o=>{o.castShadow=o.isMesh&&o.name==='coat';});
  // The default depth material is also mutated by the player's spotlight
  // while the gameplay camera is primed. Isolate the cinematics' mapped and
  // untextured casters so the first wheel shadow reuses the prepared program.
  const depths=new Map();
  scene.traverse(o=>{
    if(!o.castShadow||!o.isMesh||o.customDepthMaterial||!o.material||Array.isArray(o.material))return;
    const m=o.material;
    if(m.alphaTest>0||m.displacementMap)return;
    const key=[m.side,m.map?.channel??'-',o.isInstancedMesh?1:0].join(':');
    if(!depths.has(key))depths.set(key,new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map:m.map||null}));
    o.customDepthMaterial=depths.get(key);
  });
  const flares=plumes(bird,4,true);
  return {
    bird,sun,
    update(t){
      yard.update(t);air(t);blasts(t);
      sun.shadow.needsUpdate=t<9.24;
      bird.visible=t<6.6;
      if(!bird.visible)return;
      // Nose points down local -Z. The ship first clears the headframe,
      // banks into the wind and swings past the left edge of the lens.
      const bank=smooth((t-1.6)/3.7);
      bird.position.set(28.9+2.3*t-.971*t*t,37+1.51*Math.sin(t*.91),-71+24.9*t);
      bird.rotation.set(-.046+.078*bank,Math.PI+Math.atan2(2.3-1.942*t,24.9),.043-.206*bank,'YXZ');
      bird.userData.rotor.rotation.y=t*22.64;
      bird.userData.tail.rotation.x=t*61.2;
      flares.set(0,-1.43,.68,2.74,1.01,2.4,.16,.034,.88);
      flares.set(1,1.43,.68,2.74,.96,.03,2.1,1.3,.88);
      flares.set(2,0,2.21,2.11,1.83,3.7,.04,.01,Math.pow(Math.max(0,Math.sin(6.8*t)),18));
      flares.set(3,.61,-.88,-4.83,2.15,1.84,1.37,.83,.84);
      flares.flush();
    },
    release(){
      // The transport is a clone of a shared aircraft. Never dispose its kit.
      yard.dispose();bird.removeFromParent();
      flares.mesh.geometry.dispose();flares.mesh.material.dispose();
      for(const m of depths.values())m.dispose();
      depths.clear();sun.shadow.dispose();
    }
  };
}

function cameraMove(c,t,aspect){
  let lens,roll;
  const p=c.position;
  const shock=(at,k)=>t<at?0:Math.exp(-(t-at)*k);
  const shake=shockScale()*(.002+.009*shock(4.8,3)+.042*shock(5.26,5)+.032*shock(5.79,4)+.012*shock(7.04,7)+.018*shock(7.7,4)+.068*shock(8.8,2.2)
    +.024*shock(11.69,5)+.113*shock(12.5,1.7)+.036*shock(13.19,2));
  if(t<6.6){
    const f=t/6.6,track=smooth((t-.8)/3.21),leave=smooth((t-4.68)/1.21);
    p.set(55-27*f,42-17*f,95-38*f);
    focus.set(-9+23*track-20*leave,17+22.3*track-24.4*leave,2+24*track-26*leave);
    lens=37+5.45*track-4*leave;roll=.025-.047*track+.031*leave;
  }else if(t<9.24){
    const f=(t-6.6)/2.64,dip=smooth((t-8.69)/.82);
    p.set(.6+2.3*f,31.4-3.36*f,12.22-7.63*f);
    focus.set(-4.78+1.94*f,29.69-2.56*f-7*dip,1.85-.81*f);
    lens=36.5+12*f;roll=.076-.136*f-.18*dip;
  }else if(t<10.5){
    // Cut on the jolt. Keep the lens between the descending hoist ropes.
    const f=(t-9.24)/1.26;
    p.set(1.54-.48*f,23-26*f-55*f*f,.32-.55*f);
    // A fixed downward direction prevents an apparent spin as the crane
    // crosses the shaft. Keep the scripted descent and the cut intact.
    if(prefs.steady)focus.set(p.x-1,p.y-12,p.z-.85);
    else focus.set(.26,p.y-12,-.75);
    lens=prefs.steady?68:61+15*f;roll=.26-.68*f;
  }else{
    const f=t-10.5,hit=smooth((t-12.46)/.735);
    p.set(-.78+.36*f+.23*hit,.39+.23*f-.58*hit,-2.1+2.15*f+.84*hit);
    focus.set(.14-.46*f,2.04+1.38*smooth(f/1.4)-1.84*hit,-11+1.13*f);
    lens=48+6*f;roll=-.083+.039*f+.28*hit;
  }
  p.x+=shake*Math.sin(71.5*t);
  p.y+=shake*Math.sin(47.7*t);
  c.lookAt(focus);
  c.rotateX(shake*.43*Math.cos(t*38));
  c.rotateZ((prefs.steady?0:roll)+shake*.76*Math.sin(t*56));
  c.fov=Math.min(110,360/Math.PI*Math.atan(Math.tan(lens*Math.PI/360)*Math.max(1,1.62/aspect)));
  c.aspect=aspect;c.updateProjectionMatrix();c.updateMatrixWorld(true);
}

function freeScene(scene){
  const owned=new Set();
  scene.traverse(o=>{
    if(o.isInstancedMesh)owned.add(o);
    if(o.geometry)owned.add(o.geometry);
    if(o.material)owned.add(o.material);
  });
  for(const o of owned)o.dispose();
  scene.clear();
}

export function mineOpening(renderer){
  const radio=broadcast(),sound=openingSound(),layers=[];
  let time=0,skipped=false,post,yard,fall,ready=false;
  function releaseSets(){
    if(!post)return;
    yard?.release();
    for(const view of layers.slice(0,2))freeScene(view.scene);
    post.dispose();layers.length=0;
    post=yard=fall=null;
  }
  const film={
    layers,duration,get time(){return time;},get skipped(){return skipped;},
    get black(){return time>=BULLETIN+13.86;},
    skip(){skipped=true;radio.hide();},
    cut(){if(!skipped&&time<BULLETIN){time=BULLETIN;radio.cut();}},
    prepare(){
      if(skipped||ready)return '';
      if(!post)post=lens(renderer);
      const layer=()=>({scene:new T.Scene(),camera:new T.PerspectiveCamera(48,1,.07,595),target:post.target});
      if(!yard){
        const view=layer();layers.push(view);yard=exterior(view.scene,post.gas);
        return '准备提升井架';
      }
      if(!fall){
        const view=layer();layers.push(view);fall=tunnel(view.scene);
        layers.push(post.layer);
        return '准备井下坍塌';
      }
      ready=true;
      return '';
    },
    advance(dt){
      if(skipped)return true;
      if(!ready)return false;
      if(!time)radio.reveal();
      time=Math.min(duration,time+dt);
      if(time>=duration-1e-6)return true;
      if(dt>0){
        radio.update(time);
        if(time>=BULLETIN)sound.update(time-BULLETIN);
        // Retire the independent sets under black, well before the first
        // live frame. A quality change during the blackout rewarms only play.
        if(film.black)releaseSets();
      }
      return false;
    },
    draw(t=time-BULLETIN){
      if(!ready||skipped||!post)return;
      if(t<0||t>13.84){
        renderer.setRenderTarget(null);renderer.clear();return;
      }
      post.resize();
      const inside=t>=10.5,{scene,camera,target}=layers[inside?1:0];
      post.gas.begin();
      if(inside)fall(t);else yard.update(t);
      cameraMove(camera,t,post.size.x/post.size.y);
      renderer.setRenderTarget(target);renderer.clear();
      renderSunScene(renderer,scene,camera,inside?null:yard.sun);
      post.finish(t,smooth(t/.88)*(1-smooth((t-13.45)/.36)),camera,yard.bird,scene);
    },
    stop(){
      radio.stop();sound.stop();releaseSets();
    }
  };
  return film;
}
