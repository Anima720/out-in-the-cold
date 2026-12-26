import { G, V3, angDiff, fwdYaw, smooth, clamp } from './core.js';
import { P } from './player.js';
import { Human } from './humans.js';
import { FX } from './fx.js';
import { LAND } from './north-set.js';
import { dist } from './north-action.js';

export function worker(name,x,z) {
  const h=new Human('us',{name,head:name==='ANYA'?'head_grinch':name==='KOLYA'?'head_helmet':'head_truck',invuln:true});
  h.noWeapon=true; h.noCrowd=true; h.pos.set(x,0,z); h.yaw=Math.PI; h.aim.set(0,0,1);
  h.grounded=true; h.onGround=true;
  return {h,path:[],speed:2.6,grips:{L:V3(),R:V3()},breath:name==="ANYA"?.61:1.22};
}
export function walk(actor,path,speed=2.6){
  actor.path=path.map(([x,z])=>[x,z]);
  actor.speed=speed;
}
function actorStep(a,dt) {
  const run=G.north;
  const h=a.h;if(h.hidden)return;
  const p=h.pos, next=a.path[0];
  const dx=(next?next[0]:P.pos.x)-p.x,dz=(next?next[1]:P.pos.z)-p.z;
  const r=Math.hypot(dx,dz);
  if(h.name!=='ANYA'||!['hatch','valve','rise'].includes(run.phase)||next)
    h.yaw+=angDiff(h.yaw,Math.atan2(-dx,-dz))*Math.min(1,dt*7);
  fwdYaw(h.yaw,h.aim);
  h.vel.set(0,0,0);
  if(next){
    if(run.phase==='escort'&&Math.hypot(p.x-P.pos.x,p.z-P.pos.z)>13&&p.z<P.pos.z)return;
    const limp=h.name==='KOLYA' ? .87+.13*Math.sin(G.real*9.2) : 1;
    const speed=Math.min(a.speed*limp,r/Math.max(.001,dt));
    if(r<.08)a.path.shift();
    else {
      h.vel.set(dx*speed/r,0,dz*speed/r);
      p.addScaledVector(h.vel,dt);
    }
  }
}
// Keep the operator's path up the steps completely open. The driver's
// feet stay planted by the door while his shoulders and gaze track the
// party. The gesture starts when his line reaches the front of the queue.
function greet(n,dt) {
  const a=n.driver, h=a.h, p=h.pos, t=G.t;
  const arrival=n.detour?n.kolya.h:n.anya.h;
  const approaching=n.phase==='escort'&&!n.arrived;
  const distance=Math.hypot(arrival.pos.x-p.x,arrival.pos.z-p.z);
  const wave=approaching?smooth((10-distance)/4)*smooth((distance-4)/2):0;
  const time=a.speakingTime=(a.speakingTime??10)+dt;
  const call=smooth(time/.32)*(1-smooth((time-(n.detour?1.35:2.17))/.62));
  const welcome=n.detour?call:0, show=n.detour?0:call;
  const glance=approaching?.63*smooth((13-distance)/7):.69*welcome;
  const x=P.pos.x+(arrival.pos.x-P.pos.x)*glance;
  const z=P.pos.z+(arrival.pos.z-P.pos.z)*glance;
  // Keep the gaze on the approach as a player walks around or behind him.
  const yaw=Math.PI+clamp(Math.atan2(x-p.x,Math.max(.66,z-p.z)),-1.29,.46);
  h.yaw+=angDiff(h.yaw,yaw+.12*welcome-.15*show)*(1-Math.exp(-5.1*dt));
  fwdYaw(h.yaw,h.aim);
  const nod=.083*call*Math.sin(time*5.3);
  h.aim.y=nod-.045-.07*show+.014*Math.sin(t*2.7);
  h.aim.normalize();
  h.crouchT=.05*welcome;
  const f=h.aim, b=h.grips=a.grips;
  const breathe=.012*Math.sin(t*2.32), pull=wave*Math.sin(6.1*t);
  const hand=(v,d,s,y)=>v.set(p.x+f.x*d-f.z*s,p.y+y,p.z+f.z*d+f.x*s);
  // Right glove points back through the open door to the radio. The
  // other reaches towards Kolya or beckons once as the party approaches.
  hand(b.R,.15+.16*show+.249*welcome,.249+.287*show+.052*welcome,
    .953+breathe+.466*show+.326*welcome);
  hand(b.L,.178+.045*welcome+.157*wave+.052*pull,-.183-.03*welcome-.138*wave,
    1.042-breathe+.049*welcome+.56*wave+.061*pull);
}
export function poseCrew(n,dt) {
  actorStep(n.anya,dt);actorStep(n.kolya,dt);
  greet(n,dt);
  const a=n.anya,k=n.kolya,h=a.h,c=k.h;
  for(const actor of [a,k]){
    const body=actor.h;
    body.grips=null;
    if(!body.hidden&&(actor.breath-=dt)<0){
      actor.breath=actor.path.length?1.05:actor===a?2.34:1.76;
      const nose=V3().copy(body.pos).addScaledVector(body.aim,.217);
      nose.y+=1.59-.47*body.crouch;
      FX.smoke(nose,{vx:body.aim.x*.49,vy:.245,vz:body.aim.z*.49,alpha:.16,size:.13,
        grow:2.1,life:.82,wind:.06,color:0xe7e8ea});
    }
  }
  if(n.phase==='choice'&&n.met&&!a.path.length){
    const b=h.grips=a.grips, f=h.aim,p=h.pos;
    const t=n.elapsed;
    const hand=(pt,forw,side,y)=>pt.set(p.x+f.x*forw-side*f.z,p.y+y,p.z+f.z*forw+side*f.x);
    const m=Math.sin(t*3.7)*.019;
    const radio=smooth((t-1.6)/.5)*(1-smooth((t-4.2)/.7));
    const gesture=smooth((t-6)/.7)*(1-smooth((t-9.6)/.66));
    hand(b.R,.23+gesture*.16,.112+.17*gesture,1.17+gesture*.184+m);
    hand(b.L,.24+.02*radio,-.095-.041*radio,1.015+radio*.54-m);
    h.aim.y=.042*Math.sin(4.1*t)-.16*radio;
    if(gesture)h.aim.lerp(V3(.9,.04,-.435),.68*gesture).normalize();
  }
  if(['hatch','valve','rise'].includes(n.phase)&&!a.path.length){
    n.reel=(n.reel||0)+(n.phase==='hatch'&&dist(LAND.wheel)>=11.5?0:
      n.phase==='valve'?0:n.phase==='rise'?8.04:4.58)*dt;
    h.yaw+=angDiff(h.yaw,.61)*Math.min(1,dt*13);
    h.aim.set(-.57,-.46,-.69).normalize();
    h.crouchT=.97+.03*Math.sin(n.reel);
    h.grips=a.grips;
    h.grips.R.set(10.259,.778+.205*Math.cos(n.reel),-17.46+.205*Math.sin(n.reel));
    h.grips.L.set(9.983,.833,-17.32);
  }
  if(n.phase==='rise'){
    const t=n.elapsed,u=smooth((t-.16)/2.99),exit=smooth((t-2.44)/1.01);
    const step=u*6.283*3.5,pull=Math.sin(step);
    c.yaw=Math.PI+.05; c.aim.set(.024,.24-.51*exit,1).normalize();
    c.pos.set(9.29,-1.79*(1-u)+Math.sin(2*step)*.03*(1-exit),-17.577+exit*.99);
    c.crouchT=.29+.58*smooth((t-1.97)/.67)-.87*smooth((t-3.3)/.79);
    c.climbLift=.31*pull*(1-exit);
    if(t<3.31){
      c.grips=k.grips;
      for(const s of [-1,1]){
        const side=s<0?c.grips.R:c.grips.L;
        side.set(c.pos.x+.261*s,Math.min(.355,c.pos.y+1.465+s*pull*.236),-17.151+exit*.55);
      }
    }
  }else c.climbLift=0;
}
