// Enemy vehicles in Long Watch have their own clock. Register only the
// collider, never the train's vehicle controller or its story callbacks.
import { G, V3, clamp, mulberry32 } from './core.js';
import { detachBody, rayBody, syncBody } from './mobile-collision.js';
import { darken, releaseRig } from './motor-kit.js';
import { throughGlass } from './motor-riders.js';
import { chipWindow } from './pane-damage.js';
import { scar } from './carrier.js';
import { play } from './audio.js';
import { explodeAt } from './vehicles.js';
import { resolveEnemy } from './survival-rules.js';
import { roadColumn } from './watch-hostiles-road.js';
import { gunship } from './watch-hostiles-air.js';
import { hitMechanism,machineTick,secondaryFire,rotorPass } from './machine-damage.js';
import { engage } from './watch-hostiles-fire.js';

const specs={
  suv:   {label:'突击越野车',hp:470,armor:.52,aim:1.14,boom:1.34,reach:6.2},
  truck: {label:'运兵卡车',hp:780,armor:.41,aim:1.73,boom:1.71,reach:7.5},
  btr:   {label:'BTR 装甲车',hp:6000,armor:.052,aim:1.52,boom:2.2,reach:8.3},
  hind:  {label:'米-24 武装直升机',hp:2800,armor:.54,aim:0,boom:2.55,reach:9},
};

// Extra hull damage at contact, in multiples of each store's own power.
// A carrier bomb and the lighter automated strike share a payload type.
const penetration={bomb:4,pass:4,rocket:3,shell:3.5,field:1};

function remove(list,item){
  const i=list.indexOf(item);
  if(i!==-1)list.splice(i,1);
}

// A synchronous chain of secondary hits (including the occupants) must
// retain the original owner, without changing attribution on the next shot.
function credited(s,support,act){
  const previous=s.supporting;
  s.supporting=previous||support;
  try{return act();}
  finally{s.supporting=previous;}
}

export function createHostiles(s){
  const fleet=[],active=[],targets=[];
  let disposed=false,paused=false;

  function spawn(unit,id){
    if(disposed||paused||s.phase!=='combat')return null;
    const kind=unit.role,k=specs[kind];
    if(!k||!s.live.has(id)||fleet.some(v=>v.id===id))return null;
    const air=kind==='hind',armor=kind==='btr';
    const h={pos:V3(),vel:V3(),hp:k.hp,maxHp:k.hp,alive:true,hidden:false,removed:false};
    const watch={id};
    const roll=mulberry32(9089+id*461+s.wave*823);
    const side=unit.lane==='west'?-1:unit.lane==='east'?1:roll()<.5?-1:1;
    const v={
      kind,id,watch,label:k.label,side,rollSeed:roll,air,isHind:air,isSled:!air,
      state:'approach',pos:V3(),vel:h.vel,t:0,visible:true,active:true,
      hp:k.hp,maxHp:k.hp,armor:k.armor,impacts:0,dead:false,crashing:false,removed:false,
      activeAt:air?5.6:armor?4.5:0,smokeT:0,driver:null,
      retire,hurt,wreck,finish,step,dispose:release,
      rayTest(o,d,max,occupant){
        return rayBody(v,o,d,max,v.pax?.length?throughGlass:null,0,occupant);
      }
    };
    const proxy=v.target={h,watch,vehicle:v,label:k.label,role:kind,active:true,
      get state(){return v.state;}};
    const mark=V3(),last=V3(),lastVel=V3();
    if(air)v.accel=V3();
    const controller=air?gunship(s,v):roadColumn(s,v,unit,fleet);
    let lastDistance=0,lastYaw=v.yaw,lastPitch=v.pitch,lastRoll=v.roll;
    v.controller=controller;
    v.group.name='Long Watch / '+kind+' '+id;
    center();
    last.copy(v.pos);
    fleet.push(v);active.push(v);targets.push(proxy);
    s.radio?.('hostile-'+kind,{kind,side:v.side,id});
    return v;

    function center(){
      h.pos.set(0,k.aim,0).applyMatrix4(v.group.matrixWorld);
      h.hp=v.hp;
    }
    function retire(cause){
      if(!v.active)return;
      proxy.active=v.active=h.alive=false;
      remove(targets,proxy);remove(active,v);
      if(!cause)return; // A dismounted driver has taken this ticket.
      const cash=resolveEnemy(s,id,cause);
      if(cash){
        const label=cause==='support'?'支援摧毁':air?'击落直升机':armor?'摧毁装甲车':'摧毁载具';
        s.receipt={label,cash,until:s.time+1.65};
        s.radio?.('vehicle-down',{kind,side:v.side,id});
      }
    }
    function hurt(damage,dir,part,joint,opts={}){
      if(disposed||paused||v.dead||v.removed||v.crashing||s.phase!=='combat'||
         !Number.isFinite(damage)||damage<=0)return false;
      const rocket=opts.projectile;
      if(rocket&&rocket===v.lastRocket)return false;
      if(rocket)v.lastRocket=rocket;
      if(opts.zone==='glass')chipWindow(v,opts.point,dir,false);
      if(armor){
        if(rocket||(!opts.support&&!opts.splash&&damage>=1500)){
          // The same round may also throw fragments and create a blast.
          // Only the direct surface contact can spend an armour stage.
          damage=Math.min(damage,1500);v.impacts++;
        }else if(opts.splash&&!opts.support)damage*=.21;
        else if(opts.heavy&&!opts.support)damage*=.39;
      }
      const prev=v.hp;
      h.hp=v.hp=Math.max(0,v.hp-damage);
      if(!v.hp){
        wreck(opts.support||s.supporting);
        return true;
      }
      hitMechanism(v,damage,opts);
      if(armor && ((v.impacts===1&&!v.rig.impact.visible)||(prev>k.hp*.5&&v.hp<=k.hp*.5))){
        scar(v.rig,opts.point);
        play('metal',{pos:v.pos,ref:12,vol:.86});
      }
      return false;
    }
    function wreck(support=false){
      if(v.dead||v.crashing||v.removed)return;
      h.hp=v.hp=0;
      v.bySupport=!!support;
      retire(support?'support':'kill');
      if(air){
        v.crashing=true;v.state='fall';
        controller.fall();
      }else finish();
    }
    function finish(){
      if(v.dead||v.removed)return;
      v.dead=true;v.crashing=false;v.state='wreck';v.age=0;
      v.snd.stop();
      credited(s,v.bySupport,()=>{
        controller.disable();
        center();
        // Use a copy. Blast impulses and additional hits share scratch vectors.
        if(air){
          // The wreck is outside the exercise area. Never send damage back
          // through a hangar or credit another wave with a late impact.
          G.fx.explosion(h.pos,k.boom);
          play('explosion',{pos:h.pos,ref:46,vol:1.5,rate:.73,rev:.68});
        }else explodeAt(h.pos.clone(),k.boom,k.reach,34,{noPlayerDmg:!!G.sortie});
      });
      if(v.rig)darken(v.rig);
      v.vel.setScalar(0);
      syncBody(v,true);
    }
    function release(){
      if(v.removed)return;
      retire();
      v.removed=h.removed=true;
      v.visible=false;
      detachBody(v);
      v.group.removeFromParent();
      v.snd.stop();
      controller.dispose();
      releaseRig(v.rig);
      remove(fleet,v);
    }
    function smoke(dt){
      if((v.smokeT-=dt)>0)return;
      const hot=v.dead||v.crashing;
      v.smokeT=hot?.093:.172;
      if(v.pos.distanceToSquared(G.camera.position)>180*180&&!G.sortie)return;
      mark.set(air?.68:.26,air?.83:k.aim+.42,air?1.52:armor?2.15:-1.22)
        .applyMatrix4(v.group.matrixWorld);
      G.fx.smoke(mark,{size:hot?1.06:.52,grow:hot?4.8:2.3,life:hot?3.6:2.1,
        color:hot?0x1e1e1c:0x45423f,alpha:hot?.63:.46,vy:hot?2.25:1.49,wind:.84});
      if(hot)G.fx.add.spawn(mark.x,mark.y,mark.z,0,2,0,
        {life:.44,size:air?1.27:.95,c:[1,.45,.12],alpha:.91});
    }
    function step(dt){
      v.t+=dt;
      if(!v.dead)machineTick(v,dt);
      if(!v.dead){
        controller.move(dt);
        if(v.removed)return;
        if(!Number.isFinite(v.pos.lengthSq()+v.yaw+v.pitch+v.roll)){
          // A broken transform is not a kill. Restore the last good
          // waypoint and keep the same health, collision body and credit.
          v.pos.copy(last);v.yaw=lastYaw;v.pitch=lastPitch;v.roll=lastRoll;
          if(!air){v.s=lastDistance;v.v=0;}
          v.group.position.copy(last);v.group.rotation.set(v.pitch,v.yaw,v.roll,'YXZ');
          v.group.updateMatrixWorld(true);syncBody(v,true);
        }
        lastYaw=v.yaw;lastPitch=v.pitch;lastRoll=v.roll;lastDistance=v.s||0;
        if(air)lastVel.copy(v.vel);
        v.vel.subVectors(v.pos,last).multiplyScalar(1/dt);last.copy(v.pos);
        if(air&&v.t>dt){
          lastVel.subVectors(v.vel,lastVel).multiplyScalar(1/dt).clampLength(0,18);
          v.accel.lerp(lastVel,1-Math.exp(-dt*9));
        }
        center();
        if(air)rotorPass(v,dt);
        if((air||armor)&&v.active&&v.t>=v.activeAt)engage(s,v,dt);
      }
      if(v.dead)secondaryFire(v,dt);
      if(v.dead&&(v.age+=dt)>(air?(v.sweepOnLanding?1.5:3.8):10))return release();
      if(v.hp<=.52*k.hp)smoke(dt);
    }
  }

  function strike(pos,radius,damage,support=true,payload){
    if(disposed||paused||s.phase!=='combat'||!(radius>0)||!(damage>0)||!pos)return;
    for(const v of fleet){
      if(v.dead||v.crashing||v.removed)continue;
      // A bomb landing alongside a tyre still strikes the hull. Test the
      // closest point of each oriented collision box instead of a centre dot.
      const d=missDistance(v,pos);
      if(d>=radius)continue;
      // Allow for belly clearance above a ground burst. The penetration
      // bonus tapers away by 2 m, leaving the normal blast at longer range.
      let amount=damage*(1-d/radius);
      if(support&&d<2){
        const bonus=v.kind==='btr' ? penetration[payload]??0 : v.air&&payload==='shell' ? .5 : 0;
        amount+=damage*bonus*clamp((2-d)/1.3,0,1);
      }
      v.hurt(amount,null,'body',0,{point:pos,support,splash:true});
    }
  }
  function update(dt){
    if(disposed||paused||s.phase==='dead'||!(dt>0))return;
    for(let i=fleet.length-1;i>=0;i--){
      const v=fleet[i];
      if(s.phase!=='victory'||v.crashing||v.dead)v.step(dt);
    }
  }
  function pause(){
    if(disposed||paused)return;
    paused=true;
    for(const v of fleet)v.snd.setVol(0);
  }
  function dispose(){
    if(disposed)return;
    disposed=true;
    while(fleet.length)fleet.at(-1).dispose();
  }
  function sweep(){
    for(const v of [...fleet]){
      if(v.active)continue;
      if(v.crashing){ v.sweepOnLanding=true; continue; }
      if(v.dead||!v.air)v.dispose();
    }
  }
  return {spawn,update,strike,pause,dispose,sweep,active,targets,
    get crashing(){return fleet.some(v=>v.crashing);}};
}

const delta=V3();
function missDistance(v,p){
  let best=Infinity;
  for(const part of v.collider?.parts||[]){
    delta.subVectors(p,part.center);
    let d=0;
    for(let j=0;j<3;j++){
      const n=delta.dot(part.axes[j]);
      d+=(n-clamp(n,-part.h[j],part.h[j]))**2;
    }
    best=Math.min(best,d);
  }
  return Math.sqrt(best);
}
