// The old station checkpoint remains #4. Both new chapters can be entered
// straight from a save and never assume the train was played in this tab.
import { G, THREE as T, reseed } from './core.js';
import { D } from './director.js';
import { clear5 } from './part5.js';
import { W, clearGorge } from './world.js';
import { setIndoor, indoorScene, IN } from './indoor.js';
import { P, resetPlayer } from './player.js';
import { HUD } from './hud.js';
import { clearInput } from './input.js';
import { A } from './audio.js';
import { gorge } from './physics.js';
import { Mate } from './ai.js';
import { Human } from './humans.js';
import { prep, mateCustom } from './raider.js';
import { T as train, GUN_PIVOT } from './train.js';
import { WP } from './weapon.js';
import { southGround } from './south-bank.js';
import { buildRoadTruck } from './road-truck.js';
import { startBank } from './south-mission.js';
import { startIce } from './ice-run.js';

const gunStart=GUN_PIVOT.clone();
const flat=()=>0;
function lightRoad(ice){
  const sky=W.sky.material.uniforms,scene=G.scene;
  const saved={fog:W.fogColor.clone(),top:sky.top.value.clone(),bottom:sky.bot.value.clone(),
    sun:W.sun.color.clone(),power:W.sun.intensity,density:W.fogTarget,
    hemi:W.hemi.color.clone(),ground:W.hemi.groundColor.clone(),bounce:W.hemi.intensity,
    exp:G.renderer.toneMappingExposure,env:scene.environmentIntensity};
  const set=(fog,top,bottom,sun,power,density,hemi,ground,bounce,exp,env)=>{
    W.fogColor.set(fog);scene.fog.color.set(fog);scene.background.set(fog);
    W.fogTarget=W.fogDensity=scene.fog.density=density;
    sky.top.value.set(top);sky.bot.value.set(bottom);
    W.sun.color.set(sun);W.sun.intensity=power;W.hemi.color.set(hemi);
    W.hemi.groundColor.set(ground);W.hemi.intensity=bounce;
    G.renderer.toneMappingExposure=exp;scene.environmentIntensity=env;
  };
  W.sky.visible=W.snow.visible=true;
  if(W.mtn)W.mtn.visible=true;
  if(ice)set(0xbfc9d2,0x46637c,0xe7c6aa,0xffdeb7,2.19,.0079,0xacc9ed,0x899ba7,1.42,1.02,.47);
  else set(0xabb7c4,0x384f6b,0xc8b5aa,0xffd6ae,1.83,.0091,0xacc4e3,0x7d8b9b,1.35,1,.49);
  return ()=>set(saved.fog,saved.top,saved.bottom,saved.sun,saved.power,saved.density,
    saved.hemi,saved.ground,saved.bounce,saved.exp,saved.env);
}
function roadCrew(call,skin){
  const m=new Mate(call,skin,[0,0]);
  prep(m.h);m.custom=mateCustom(m);m.p5='idle';m.cs='crouch';m.ct=.75;m.yaw0=0;
  return m;
}
// The player has a complete body only in the exterior shots. Hand targets
// follow the same spade grips that the first-person view uses during the ride.
function roofGunner(r){
  const d=train.dshk;
  const outside=r.phase==='escape'||r.phase==='rollout'||r.phase==='ridge';
  if(!outside){
    if(r.gunner){r.gunner.remove();r.gunner=null;}
    d.gloves.visible=r.riding&&P.mounted;
    return;
  }
  let h=r.gunner;
  if(!h){
    h=r.gunner=new Human('us',{head:'head_sand',invuln:true});
    h.noWeapon=h.noCrowd=true;
    h.grips={R:new T.Vector3(),L:new T.Vector3()};
    h.crouch=h.crouchT=.36;
  }
  d.gloves.visible=false;
  d.yaw.updateWorldMatrix(true,true);
  h.yaw=d.yaw.rotation.y;
  h.crouchT=.36+.035*Math.sin(r.time*4)+Math.max(0,d.pitch.rotation.x)*.28;
  h.pos.set(0,-.958,.924).applyMatrix4(d.yaw.matrixWorld);
  h.grips.R.set(.106,-.028,.51).applyMatrix4(d.pitch.matrixWorld);
  h.grips.L.set(-.106,-.028,.51).applyMatrix4(d.pitch.matrixWorld);
  h.aim.set(0,0,-1).transformDirection(d.pitch.matrixWorld);
  h.aim.applyAxisAngle(T.Object3D.DEFAULT_UP,.2*Math.sin(r.elapsed*1.68));
}
function updateRoad(dt){
  const r=G.coldRoad;
  if(!r||!P.alive||dt<=0)return;
  r.time+=dt;r.elapsed+=dt;
  r.update(dt);
}
export function leaveColdRoad(){
  const r=G.coldRoad;
  if(!r)return;
  G.coldRoad=null;
  r.truck.dispose();
  r.dispose();
  r.root.removeFromParent();r.ui.remove();
  HUD.root.classList.remove('letterbox','on-ice');
  r.restoreLight();
  setIndoor([]);IN.u.uSnowCov.value=0;
  clear5();
  GUN_PIVOT.copy(gunStart);
  if(train.dshk){
    train.dshk.unglue();train.dshk.yaw.position.copy(GUN_PIVOT);
    train.dshk.yaw.visible=true;train.dshk.gloves.visible=false;
  }
  for(const c of train.cars)c.group.visible=true;
  if(train.wheels)train.wheels.visible=true;
  G.mg5=false;G.groundFn=null;G.s=G.v=G.vTarget=0;
  G.lvl=2;G.levelUpdate=null;
}
G.startColdRoad=(k,cont=false)=>{
  leaveColdRoad();
  G.leaveCave?.();G.leavePart5?.();G.resetCombat?.();
  clear5();clearInput();
  reseed(83550+k);
  const ice=k===40||k===41;
  G.lvl=ice?40:30;G.groundFn=ice?flat:southGround;
  G.v=G.vTarget=G.s=0;G.vRate=4;G.lastShotT=-99;
  clearGorge();
  gorge.active=false;gorge.broken=false;gorge.D=1e9;
  if(D.screech){D.screech.stop();D.screech=null;}
  A.trainLoop?.setVol(0);
  D.p5=D.cv=null;
  D.ck=k;D.t=D.rt=0;D.phase=ice?'iceRoad':'southBank';
  G.levelUpdate=updateRoad;G.state='play';G.paused=false;
  if(!G.stats||!cont&&(k===30||k===40))G.stats={shots:0,hits:0,kills:0,deaths:G.stats?.deaths||0,t0:G.real};
  G.saveCk?.(k);
  W.root.visible=false;
  for(const c of train.cars)c.group.visible=false;
  if(train.wheels)train.wheels.visible=false;
  resetPlayer(new T.Vector3(0,0,0));
  WP.clay=WP.heat=0;WP.overheated=false;
  D.truck=roadCrew('TRUCK','head_truck');
  D.grinch=roadCrew('GRINCH','head_grinch');
  const root=new T.Group();
  root.name=ice?'Winter road':'Winch house';G.scene.add(root);
  const ui=document.createElement('div');
  ui.className='road-ui';
  HUD.root.append(ui);
  HUD.root.classList.remove('letterbox');
  HUD.show(true);HUD.fade(0,.46);
  const truck=buildRoadTruck(root);
  const r=G.coldRoad={root,ui,truck,riding:ice,poseGunner(){roofGunner(r);},restoreLight:lightRoad(ice),time:0,elapsed:0,
    phase:'',night:ice?.07:.14,crew:[D.truck,D.grinch],
    step(phase){r.phase=phase;r.elapsed=0;},
    moveGun(){
      GUN_PIVOT.copy(truck.pivot);
      train.dshk.yaw.position.copy(GUN_PIVOT);
    },
    advance(){
      if(G.coldRoad!==r)return;
      if(ice){leaveColdRoad();G.startPart5(4,true);}
      else G.startColdRoad(40,true);
    }};
  train.dshk.unglue();train.dshk.yaw.visible=true;
  train.dshk.yaw.rotation.y=train.dshk.pitch.rotation.x=0;
  train.dshk.gloves.visible=false;
  G.mg5=ice;
  if(ice){
    setIndoor([]);IN.u.uSnowCov.value=0;
    startIce(r,k);
  }else{
    startBank(r,k);
    setIndoor([[5.27,-.3,-13.92,13.76,4.3,-5.16]],[[8.26,1.6,-5,2],[5.27,1.6,-7.14,1.86]]);
    indoorScene(root);IN.u.uSnowCov.value=.61;
  }
};
