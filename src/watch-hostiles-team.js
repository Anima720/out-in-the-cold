// The driver uses the vehicle's dispatch ticket. Passengers draw ordinary
// riflemen from the front of the wave queue. No phantom reinforcement or
// extra kill credit when a soldier leaves the cabin or the road is blocked.
import { G, V3, clamp, smooth, angDiff } from './core.js';
import { J } from './humans.js';
import { ground5 } from './station.js';
import { board, turnInSeat, poseRoadPassenger, holdCasualty } from './motor-riders.js';
import { watchCab } from './pane-damage.js';
import { syncBody, insideBody } from './mobile-collision.js';
import { handover } from './assault.js';
import { play } from './audio.js';
import { deployEnemy } from './survival-field.js';

const H=Math.PI/2,ordinary=new Set(['ak','ak12','smg','saiga']);
const seats={
  suv:[[-.42,.88,-.08],[.42,.88,-.08],[-.42,.88,.86]],
  truck:[[-.566,1.71,-2.124],[.9,2.2,2.73],[-.9,2.2,2.73],[.9,2.2,1.64]],
};
const riding=()=>{};

// A disabled driver can leave the doors close to a boulder or a fence.
// Check the boots and standing volume at the real stopping pose, including
// the swung doors. Never hand an AI controller a position inside a wall.
function placeBoots(d,m,rear,truck){
  const side=rear?.76:truck?2.19:1.87;
  const back=rear?4.91:d.ls.z+.28;
  // A stopped transport can have one exit pinned against a wall. Give the
  // first door a chance, then check the other side and both rear corners.
  const outs=d.t>1.55?[0,.47,.91,1.37,1.93]:[0,.47,.91];
  const shifts=d.t>1.55?[0,.48,-.41,.9,-.84,1.41,-1.41,2.06,-2.06]:[0,.48,-.41,.9,-.84];
  for(const out of outs)for(const slide of shifts){
    d.to.set(d.sx*(side+(rear?slide:out)),0,back+(rear?out:slide)).applyMatrix4(m);
    const {x,z}=d.to,y=ground5(x,z);
    if(insideBody(x,z,.34,y+.21,y+1.67))continue;
    if(G.boxes.some(b=>b.enabled&&!b.inv&&b.min.y<y+1.7&&b.max.y>y+.24&&
      x>b.min.x-.34&&x<b.max.x+.34&&z>b.min.z-.34&&z<b.max.z+.34))continue;
    const close=h=>h.alive&&!h.hidden&&Math.abs(h.pos.y-y)<1.34&&Math.hypot(x-h.pos.x,z-h.pos.z)<.67;
    if(close(G.player)||G.humans.some(close))continue;
    d.to.y=y;
    return true;
  }
  return false;
}
export function carryTeam(s,v,unit){
  const truck=v.kind==='truck',crew=v.pax=[];
  const m=v.group.matrixWorld;
  const driver=deployEnemy(s,{...unit,vehicle:false,role:'ak'},v.id);
  v.driver=driver;
  mount(driver,0);
  while(crew.length<seats[v.kind].length&&s.live.size<s.plan.cap){
    const next=s.plan.units[s.sent];
    if(!next||next.vehicle||!ordinary.has(next.role))break;
    const id=s.serial=Math.max(s.serial,v.id)+1;
    s.live.set(id,next);s.sent++;
    s.timer+=Math.max(0,next.gap-1)*.72;
    mount(deployEnemy(s,next,id),crew.length);
  }
  return {pose,unload,destroy,dispose};

  function mount(r,ord){
    const drv=ord===0,cab=!truck||drv,ls=V3(...seats[v.kind][ord]);
    r.freeSpot();r.active=r.canDown=false;
    r.path.length=0;r.update=riding;r.h.noCrowd=true;
    r.watch.check=120;
    const go=drv?.55:truck?.06+.62*ord:.3+.277*ord;
    const d=r.ride={v,ord,drv,st:'ride',ls,sx:Math.sign(ls.x),ly:cab?0:Math.sign(ls.x)*H,
      go,t:0,from:V3(),to:V3(),before:r.h.onDeath};
    // The death callback releases h.sit before impact effects run. Keep the
    // cabin flag until the dismount actually clears the vehicle floor.
    r.h.inTransport=true;
    board(v,r);
    if(cab){
      v.doors[ord].t0=go-.31;
      watchCab(v,r);
    }
    if(drv){
      const death=r.h.onDeath;
      r.h.onDeath=part=>{
        const driving=!v.dead&&!v.removed&&d.st!=='done';
        death(part);
        if(!driving)return;
        v.retire();
        if(d.st==='ride'&&!v.arrived){
          v.state='skid';
          s.radio?.('vehicle-down',{kind:v.kind,driver:true});
          if(s.receipt)s.receipt.label='司机阵亡 · 车辆失控';
        }
      };
    }
    crew.push(r);
  }
  function pose(){
    for(const r of crew){
      const {h,ride:d}=r;
      if(!d||d.st==='done'||h.removed)continue;
      if(!h.alive){holdCasualty(r,m);continue;}
      if(d.st!=='ride')continue;
      h.sit.seat.copy(d.ls).applyMatrix4(m);
      h.pos.copy(h.sit.seat);h.pos.y-=.9;
      h.yaw=v.yaw+d.ly;h.aimTarget=h.crouchT=0;
      poseRoadPassenger(v,r,m);
    }
  }
  function unload(dt){
    if(v.at<2.7){
      if(v.gate)v.gate.rotation.x=2.71*smooth((v.at-.09)/.59);
      for(const door of v.doors){
        const f=smooth((v.at-door.t0)/.43);
        if(f&&!door.snd){
          play('clack',{pos:v.pos,vol:.39,ref:4});door.snd=true;
        }
        door.g.rotation.y=door.sx*1.16*f;
      }
      syncBody(v);
    }
    pose();
    for(const r of crew){
      const {h,ride:d}=r;
      if(!d||d.st==='done'||!h.alive||h.removed||v.at<d.go)continue;
      const rear=truck&&!d.drv;
      if(d.st==='ride'){
        d.st=rear?'bed':'turn';d.t=0;
        if(rear){
          h.sit=null;h.crouchT=.75;h.firstPose=true;
          d.from.set(d.sx*.78,1.695,d.ls.z).applyMatrix4(m);
          d.to.set(d.sx*.42,1.695,3.41).applyMatrix4(m);
        }
      }
      d.t+=dt;
      if(d.st==='bed'){
        const u=smooth(d.t/(.41+(3.41-d.ls.z)*.35));
        h.pos.lerpVectors(d.from,d.to,u);
        h.yaw+=clamp(angDiff(h.yaw,v.yaw+Math.PI),-6*dt,6*dt);
        h.aim.set(-Math.sin(h.yaw),-.16,-Math.cos(h.yaw));
        h.vel.subVectors(d.to,d.from).setLength(1.62);
        if(u<1)continue;
        d.from.copy(h.pos);d.st='step';
      }else if(d.st==='turn'){
        if(!turnInSeat(v,h,d,m,d.t))continue;
        d.clearCab?.();d.clearCab=null;h.sit=h.grips=null;
        if(d.drv)v.cabDriver=null;
        d.from.set(d.sx*(truck?1.036:.77),truck?1.04:.24,d.ls.z+.085).applyMatrix4(m);
        h.pos.copy(d.from);h.firstPose=true;d.st='step';
      }
      if(d.st==='step'){
        if(!placeBoots(d,m,rear,truck)){
          if(d.t>1.55){d.sx=-d.sx;d.t=.9;}
          continue;
        }
        d.st='landing';d.t=0;h.crouchT=.42;
      }
      const duration=truck?.59:.47,u=clamp(d.t/duration,0,1);
      h.pos.lerpVectors(d.from,d.to,u);
      h.pos.y+=(rear?4.9*duration*duration:.37)*u*(1-u);
      h.vel.subVectors(d.to,d.from).multiplyScalar(1/duration);h.vel.y=0;
      if(u<1)continue;
      play('step_snow',{pos:h.pos,vol:.43,ref:6});
      h.onDeath=d.before;h.noWeapon=false;h.inTransport=false;
      r.canDown=true;r.watch.check=8;r.watch.unseen=0;r.watch.anchor.copy(h.pos);
      handover(r);
      if(d.drv){v.retire();v.state='parked';}
      r.ride=null;
    }
  }
  function destroy(){
    for(const r of crew){
      const {h,ride:d}=r;
      if(!d||h.removed)continue;
      if(d.belt){d.belt=null;if(h.rag)h.rag.asleep=false;}
      if(h.alive){
        const impulse=V3().subVectors(h.pos,v.pos).setY(1.28).normalize();
        h.die(impulse,J.P,6);
      }
    }
  }
  function dispose(){
    for(const r of crew){
      if(!r.ride)continue;
      if(!r.h.removed)r.h.remove();
      const i=G.enemies.indexOf(r);
      if(i>=0)G.enemies.splice(i,1);
    }
  }
}
