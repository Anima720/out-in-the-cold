// All three operators strike actors in the live defensive wave. The impact
// coordinates are fixed when the trigger is pulled. Moving units can escape.
import { G, THREE as T, clamp } from './core.js';
import { play } from './audio.js';
import { ground5 } from './station.js';
import { bombFlight } from './sortie-flight.js';
import { vehicleSolution, beyondTarget, intercept } from './sortie-intercept.js';
import { aircraftKit } from './wing-kit.js';
import { buildJet } from './wing-aircraft.js';
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);

export const SYSTEMS={
  8:[{label:'指引轰炸',count:3,radius:12.5,power:640,gap:1.62,delay:1.47,spacing:9.7}],
  9:[
    {label:'机炮',count:560,radius:4.8,power:148,gap:.055,heat:.023,speed:810},
    {label:'火箭弹',count:18,radius:10.2,power:453,gap:.264,speed:326},
    {label:'航空炸弹',count:6,radius:21,power:1250,gap:.83},
  ],
  10:[
    {label:'25 mm',count:350,radius:4.4,power:111,gap:.073,delay:.24,heat:.023},
    {label:'40 mm',count:63,radius:8.7,power:336,gap:.38,delay:.46},
    {label:'105 mm',count:13,radius:17.6,power:980,gap:1.78,delay:.79},
  ]
};
// Both the aircraft and the display use this exact run, including the
// separation of the three stores. Turning the pointer after release only
// moves the preview for the next pass.
export function passTarget(f,slot,out){
  const d=slot*SYSTEMS[8][0].spacing;
  const x=f.sight.x+d*Math.sin(f.runAxis),z=f.sight.z-d*Math.cos(f.runAxis);
  return out.set(x,ground5(x,z),z);
}
const runSpeed=138,runCentre=1.01;
export const groundPoint=(x,z)=>v(x,ground5(x,z)+.15,z);
function pipper(f,camera,point){
  const eye=camera.position;
  let time;
  if(f.weapon===2){
    let b=bombFlight(f);
    for(let i=0;i<2;i++)b=bombFlight(f,ground5(b.x,b.z));
    point.set(b.x,b.y+.13,b.z);time=b.seconds;
  }else{
    const d=camera.getWorldDirection(v());
    if(d.y>-.005)return -1;
    let range=eye.y/-d.y;
    for(let i=0;i<3;i++){
      if(range>1850)return -1;
      point.copy(eye).addScaledVector(d,range);
      const y=ground5(point.x,point.z);
      range=(eye.y-y-.64)/-d.y;
    }
    if(range<=0)return -1;
    point.copy(eye).addScaledVector(d,range);
    point.y=ground5(point.x,point.z)+.14;
    time=range/SYSTEMS[9][f.weapon].speed;
  }
  return time;
}
function markerFlyby(scene){
  const kit=aircraftKit(),model=buildJet(kit);
  const group=model.root;
  group.visible=false;scene.add(group);
  let start=-10,point=v(),angle=0;
  return {start(t,p,heading){start=t;point.copy(p);angle=heading;},
    update(t){
      const u=t-start;
      group.visible=u<2.78;
      if(!group.visible)return;
      const x=(u-runCentre)*runSpeed;
      group.position.set(point.x+Math.sin(angle)*x,40+5.6*(u-1)**2,point.z-Math.cos(angle)*x);
      group.rotation.set(.061*(u-1),-angle,.26*Math.sin(2*u),'YXZ');
      model.animate(t,.88,1);
    },
    dispose(){group.removeFromParent();kit.dispose();},
  };
}

function strength(targets){
  let health=0;
  for(const {h} of targets)if(h.alive&&h.hp>0)health+=h.hp;
  return health;
}
function impactOnField(s,q,contact){
  const p=q.to;
  if(Math.max(Math.abs(p.x),Math.abs(p.z))>227||(!contact&&p.y-ground5(p.x,p.z)>15))return null;
  // Measure actual damage. A long hull or rotorcraft tail can be struck
  // outside the centre-point radius, and one explosion can affect many units.
  const units=s.targets(),hp=strength(units),before=s.kills;
  s.strike(p,q.radius,q.damage,q.kind);
  const kills=s.kills-before,hit=kills>0||strength(units)<hp;
  if(hit)G.stats.hits++;
  if(q.radius>6){
    G.fx.explosion(p,q.radius*.13,{});
    G.fx.flash(p,0xff9e43,q.radius*4,24,.18);
  }else{
    G.fx.impact(p,v(0,1,0),contact?'metal':'snow');
    G.fx.flash(p,0xffba68,9,6,.065);
    G.fx.smoke(p,{size:1.7,grow:2.5,life:.82,color:0x9b9f93,alpha:.58,vy:2.94});
  }
  return {hit,kills};
}
// Detached projectiles use the same segment test and apply damage once.
// Their small per-sortie receipt has no scene, cockpit or audio references.
export function updateIncoming(s,dt){
  const pending=s.incoming;
  if(!pending?.length||dt<=0)return;
  for(let i=pending.length-1;i>=0;i--){
    const q=pending[i];
    const previous=q.t;
    q.t+=dt;q.left=q.duration-q.t;
    const contact=intercept(s,q,previous);
    if(!contact&&q.left>0)continue;
    pending.splice(i,1);
    q.late.pending--;
    const result=impactOnField(s,q,contact);
    if(!result)continue;
    q.late.kills+=result.kills;
    if(result.hit)q.late.hits++;
    if(q.radius>6){
      play('explosion',{pos:q.to,vol:.75,ref:18,rate:.89+Math.random()*.18});
    }
  }
}

export function operatorWeapons(s,mode,f,root,sound){
  const assets=SYSTEMS[mode],shots=[],ammo=assets.map(w=>w.count),cool=assets.map(()=>0);
  const jet=mode===8?markerFlyby(root):null;
  let latch=false,spool=0;
  Object.assign(f,{weapon:0,ammo,gun:ammo[0],rockets:ammo[1]||0,bombs:ammo[2]||0,hits:0,
    kills:0,lastHit:-5,runAxis:0,heat:0,flash:0,gunLock:false,sight:v(),inside:false,shots,impactDelay:0,
    airAim:false,late:{hits:0,kills:0,pending:0}});
  const beam=new T.CylinderGeometry(1,1,1,6).rotateX(Math.PI/2);
  const steel=new T.MeshStandardMaterial({color:0x364147,roughness:.62});
  const tracer=new T.MeshBasicMaterial({color:0xffca6c,toneMapped:false});
  const bright=new T.MeshBasicMaterial({color:0xfff1ad,toneMapped:false});
  const streaks=[];
  for(let i=0;i<32;i++){
    const m=new T.Mesh(beam,tracer);m.visible=false;m.frustumCulled=false;root.add(m);streaks.push(m);
  }
  let streak=0;
  function enqueue(from,to,duration,radius,damage,kind,wait=0){
    const mesh=streaks[streak++%streaks.length],bomb=kind==='bomb',thin=kind==='gun';
    mesh.material=bomb?steel:thin?bright:tracer;
    const r=bomb?.38:thin?.113:.285;
    mesh.scale.set(r,r,bomb?1.48:thin?6.61:3.14);
    mesh.visible=false;
    const direct=!bomb&&kind!=='pass';
    shots.push({from,to,duration:Math.max(.043,duration),radius,damage,kind,mesh,t:-wait,smoke:0,
      direct,vehicleAim:f.vehicleAim});
    G.stats.shots++;
  }
  function fire(){
    const w=assets[f.weapon],p=f.sight.clone(),gun=f.weapon===0;
    const i=f.weapon;
    if(latch||ammo[i]<=0||cool[i]>.0001||gun&&f.gunLock)return;
    if(mode===8&&!f.inside)return;
    if(mode===9&&i===2&&!f.inside)return;
    if(mode===8){
      const axis=f.runAxis;
      jet.start(f.time,p,axis);
      for(let k=-1;k<=1;k++){
        const drift=v(Math.sin(axis),0,-Math.cos(axis));
        const at=passTarget(f,k,v());
        const drop=.74+k*w.spacing/runSpeed;
        const start=at.clone().addScaledVector(drift,(.74-runCentre)*runSpeed).setY(39.44+5.6*(drop-1)**2);
        enqueue(start,at,w.delay-.74,w.radius,w.power,'pass',drop);
      }
      sound.cue('lock',{vol:.44,rate:1.21});
      latch=true;
    }else{
      const camera=G.camera;
      const start=camera.position.clone();
      if(mode===9){
        const mount=v((i===0?.65:2.84)*(ammo[i]%2?1:-1),-.81,-.85).applyQuaternion(camera.quaternion);
        start.add(mount);
      }else{
        // The camera is not the gun muzzle. Keep the passing round off
        // the optical axis even at maximum magnification.
        start.add(v([-3.25,-1.8,3.85][i],-.85,-1.12).applyQuaternion(camera.quaternion));
      }
      const type=i===2?(mode===9?'bomb':'shell'):i===1&&mode===9?'rocket':'gun';
      let secs=f.impactDelay;
      if(f.vehicleAim)secs=beyondTarget(start,p,f.shotSpeed);
      else if(mode===9&&secs<0){
        p.copy(camera.position).addScaledVector(camera.getWorldDirection(v()),1670);
        secs=1670/w.speed;
      }
      enqueue(start,p,secs,w.radius,w.power,type);
      if(i===2&&mode===9)latch=true;
      if(gun){
        if(ammo[i]%2===0)sound.cue('dshk_far',{vol:.29,rate:1.35});
        f.heat=Math.min(1,f.heat+w.heat);
        if(f.heat>.999)f.gunLock=true;
      }else if(mode===9)sound.cue(i===2?'bolt':'rocket',{vol:i===2?.83:.58,rate:i===2?.83:1.27});
      else sound.cue(i===2?'explosion':'dshk_far',{vol:i===2?.59:.66,rate:i===2?.79:.67});
    }
    ammo[i]--;cool[i]=w.gap;f.flash=gun?.39:1;
    f.gun=ammo[0];f.rockets=ammo[1]||0;f.bombs=ammo[2]||0;
  }
  function impact(q,contact){
    q.mesh.visible=false;
    const result=impactOnField(s,q,contact);
    if(!result)return;
    f.kills+=result.kills;
    if(result.hit){
      f.hits++;f.lastHit=f.time;
      if(mode===8&&result.kills&&!f.confirmed){f.confirmed=true;s.radio?.('air-hit',{mode});}
      if(spool<.01){sound.cue('hit',{vol:.29});spool=.138;}
    }
    if(q.radius>6)sound.cue('explosion',{vol:mode===9?.16:.4,rate:.91+Math.random()*.25});
  }
  function update(dt,pressed,held){
    const aim=f.sight;
    if(mode===9)f.impactDelay=pipper(f,G.camera,aim);
    else{aim.copy(f.focus);f.impactDelay=assets[f.weapon].delay;}
    f.airAim=vehicleSolution(s,mode,f,assets[f.weapon],G.camera);
    f.inside=f.impactDelay>0&&Math.abs(aim.x)<170&&Math.abs(aim.z)<180;
    f.flash=Math.max(0,f.flash-dt*8.4);
    if(dt>0){
      spool-=dt;
      for(let i=0;i<cool.length;i++)cool[i]=Math.max(0,cool[i]-dt);
      if(!held||f.gunLock||f.weapon!==0)f.heat=Math.max(0,f.heat-dt*.48);
      if(f.heat<.23)f.gunLock=false;
      if(!held)latch=false;
      if(pressed||held)fire();
    }
    f.recharge=cool[f.weapon]/assets[f.weapon].gap;
    jet?.update(f.time);
    for(let i=shots.length-1;i>=0;i--){
      const q=shots[i];
      const previous=q.t;
      q.t+=dt;
      if(q.t<0)continue;
      const contact=intercept(s,q,previous);
      if(contact||q.t>=q.duration){impact(q,contact);shots.splice(i,1);continue;}
      const t=clamp(q.t/q.duration,0,1),m=q.mesh;
      m.visible=true;m.position.lerpVectors(q.from,q.to,t);
      if(q.kind==='bomb'||q.kind==='pass')m.position.y+=4.905*q.duration*q.duration*t*(1-t);
      m.lookAt(q.to);
      if(mode===10){
        // Cap the apparent width of near tracers instead of allowing the
        // end face of a shell to cover a zoomed-in target.
        const cam=G.camera,dist=cam.position.distanceTo(m.position);
        const pixel=dist*2*Math.tan(cam.fov*Math.PI/360)/Math.max(240,innerHeight);
        m.scale.x=m.scale.y=Math.min(q.kind==='gun'?.064:.117,1.54*pixel);
        m.scale.z=Math.min(.22*dist,q.kind==='gun'?6.3:4.41);
      }
      if(q.kind==='rocket'&&q.t>=q.smoke&&dt>0){
        q.smoke=q.t+.043;
        G.fx.smoke(m.position,{size:.52,grow:1.7,life:.72,alpha:.37,vy:.41,color:0x9dabb5});
      }
    }
  }
  return {update,dispose(handoff){
    if(handoff)for(const {from,to,radius,damage,t,duration,direct,kind} of shots){
      if(!direct&&(Math.abs(to.x)>227||Math.abs(to.z)>227))continue;
      f.late.pending++;
      (s.incoming??=[]).push({from,to,radius,damage,t,duration,direct,kind,left:duration-t,late:f.late});
    }
    for(const mesh of streaks)mesh.removeFromParent();
    jet?.dispose();steel.dispose();tracer.dispose();bright.dispose();beam.dispose();shots.length=0;
  }};
}
