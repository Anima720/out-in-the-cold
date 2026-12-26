// The open reservoir is long enough for a head-on attack, a low crossing
// over the convoy and a second pass. All targets are in truck coordinates.
import { G, V3, clamp, lerp, smooth } from './core.js';
import { Hind, fireRocket } from './vehicles.js';
import { play } from './audio.js';
import { HUD } from './hud.js';
import { DYN } from './pacing.js';

const up=V3(0,1,0);
const runs=[
  // Start distance, first impact lateral offset, gun or rocket pods.
  [2010,-1,'gun'],[2078,1,'pod'],[2124,1,'gun'],
  [2319,-1,'pod'],[2353,-1,'gun'],[2412,1,'gun'],
];

export function flyHind(){
  const h=new Hind();
  h.pos.set(-25,45,-176);h.vel.set(5,-5,29);
  h.maxHp=h.hp=3040;h.yaw=Math.atan2(h.pos.x,h.pos.z);
  h.inside=h.group.children.filter(o=>o.name==='cabin'||o.name==='cloth');
  h.goTo('chase',V3(-8,19,-53),V3(0,2,0));
  h.pass=0;h.wash=0;
  return h;
}

function steer(h,d,x){
  // Cross diagonally, bank to port and regain the lead. Interpolate the
  // steering target, leaving the airframe's inertia and bank to Hind.update.
  const enter=smooth((d-1970)/113),pass=smooth((d-2093)/98);
  const bank=smooth((d-2172)/100),returning=smooth((d-2198)/92);
  const exit=smooth((d-2296)/123);
  h.wp.set(-9+18*enter-17*bank+17*exit,
    20-6.7*pass+6*returning+6*exit,
    -59+80*pass-77*returning-14*exit);
  h.faceTarget.set(x,3.64,1);
}

function gun(h,n,side,ride){
  const t=n/9,from=h.nose(V3());
  const aim=V3(ride.x+side*lerp(10.5,2.3,t),.04,lerp(-38,-4.7,t));
  if(n===8)aim.set(ride.x+side*1.12,1.37,-3.39);
  if(n===9)aim.copy(G.player.chest);
  G.fx.tracer(from,aim,{width:.048,speed:458,len:6});
  const axis=V3().subVectors(aim,from).normalize();
  G.fx.muzzle(from,axis,1.57,.16);
  if(!(n%2)){
    G.fx.flash(from,0xffb568,14,9,.072);
    play('dshk_far',{pos:from,vol:1,ref:29,rev:.4});
  }
  if(n<8){
    G.fx.impact(aim,up,'ice');G.fx.decal(aim,up,.31,'ice');
    G.fx.smoke(aim,{size:.58,grow:2.6,life:.78,color:0xe5f4ff,alpha:.69,vy:4.25,wind:1});
    if(n%2===1)G.fx.debrisBurst(aim,4,{color:0xb9d5e6,speed:4.8,size:.16,life:.83,wind:1});
  }else if(n===8){
    G.fx.impact(aim,axis.negate(),'metal');
    play('clang',{pos:aim,ref:6,vol:.65});
  }else G.player.damage(13,from);
}

function rocket(h,n,side,ride){
  const from=h.pod(n,V3()),dx=n?-side:side;
  const target=V3(clamp(ride.x+dx*5.47,-6.1,6.1),0,n?-10.5:-18.3);
  fireRocket(from,target.sub(from).normalize(),{speed:76,source:h});
}

export function hindAttack(h,ride,d,dt){
  if(!h?.visible||!(dt>0))return;
  // Internal seats and crew occupy only a few pixels on the approach.
  const far=DYN.enabled&&DYN.s<.97&&h.pos.lengthSq()>76**2;
  for(const part of h.inside)part.visible=!far;
  if(h.hp<=1530||d>2470){
    if(!h.disengaged){
      h.disengaged=true;
      const damaged=h.hp<=1530;
      HUD.toast(damaged?'发动机中弹　·　雌鹿脱离':'直升机越过山脊');
      if(damaged){
        const engine=V3(.64,1.18,.98).applyMatrix4(h.group.matrixWorld);
        G.fx.explosion(engine,.86,{wind:.34});
        play('explosion',{pos:engine,vol:1,ref:33,rev:.64});
      }
      h.goTo('leaving',V3(77,107,115),V3(143,88,94));
    }
    if(h.pos.z>72)h.remove();
    return;
  }
  steer(h,d,ride.x);
  // Rotor wash picks up two outward-moving curtains of powder on the
  // flank. Keep the middle of the screen clear for the next lane change.
  if(Math.abs(h.pos.z)<27&&(h.wash-=dt)<=0){
    h.wash=.079;
    for(const side of [-1,1]){
      const point=V3(h.pos.x+side*5.7,.12,h.pos.z);
      G.fx.smoke(point,{size:1.1,grow:3.3,life:.67,color:0xdbebf5,alpha:.34,
        vx:side*7,vy:1.41,vz:1.6,wind:.86});
    }
  }
  const run=runs[h.pass];
  if(!run||d<run[0])return;
  h.gunT-=dt;
  if(h.gunT>0)return;
  const pod=run[2]==='pod';
  if(pod)rocket(h,h.gunN,run[1],ride);
  else gun(h,h.gunN,run[1],ride);
  if(++h.gunN>=(pod?2:10)){
    h.gunN=0;h.gunT=0;h.pass++;
  }else h.gunT+=pod?.43:.102;
}
