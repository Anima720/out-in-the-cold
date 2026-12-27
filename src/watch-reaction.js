// Impulses live in the actor's local frame. A short recoil, a delayed
// transfer of weight and a smaller recovery overlap during a burst.
import { G, clamp, damp, smooth } from './core.js';

export function takeImpact(h,J,dmg,dir,part,joint,point,bullet=false){
  const r=h.reaction??={pulses:[],pitch:0,roll:0,turn:0,drop:0,side:0,back:0,lift:0,swing:0,neck:0};
  const c=Math.cos(h.yaw),s=Math.sin(h.yaw);
  const across=dir?dir.x*c-dir.z*s:0;
  const forward=dir?-dir.x*s-dir.z*c:-1;
  const leg=part==='leg',arm=part==='arm',head=part==='head';
  const p=h.j[J.Ne];
  const hip=h.j[J.P];
  const abdomen=part==='torso'&&!!point&&point.y<hip.y+.41*(p.y-hip.y);
  const offset=point?clamp(((point.x-p.x)*c-(point.z-p.z)*s)/.195,-1,1):0;
  const side=arm?(joint===J.SL||joint===J.EL||joint===J.HL?-1:1):
    leg?(joint===J.HPL||joint===J.KL||joint===J.AL?-1:1):offset;
  const strength=clamp(Math.sqrt(dmg/31),.48,1.38)*(h.faction==='jg'?.52:1);
  if(bullet&&h.watchRunner&&h.hp>0&&dmg>=8){
    const w=h.wound??={arm:-99,leg:-99,gut:-99,side:1};
    if(leg){w.leg=G.t+4.4;w.side=side;}
    else if(arm)w.arm=G.t+3.8;
    else if(abdomen)w.gut=G.t+3.15;
  }
  if(bullet&&h.watchRunner&&h.hp>0&&dmg>=10&&!h.stumble&&
    (h.grounded||h.deckWalker)&&h.meleeT<0&&G.t>=(h.strideReady??0)){
    const speed=Math.hypot(h.vel.x,h.vel.z);
    if(speed>1.92){
      // A thigh wound takes the weight off that leg. Upper-body impacts
      // catch on whichever foot is in swing, with a shorter recovery.
      const lead=leg?-side:Math.abs(side)>.3?Math.sign(side):h.phase%1<.5?-1:1;
      const spill=!h.deckWalker&&(dmg>=45||h.hp<42&&speed>3.3);
      const duration=(spill?1.06:leg?.69:arm?.46:.56)+clamp((speed-3)*.024,-.02,.05);
      h.stumble={t:0,duration,speed,x:h.vel.x/speed,z:h.vel.z/speed,
        side:lead,leg,spill,palm:0,depth:leg?1:arm?.61:.84,fold:0,tilt:0,lift:0,step:0};
      h.strideReady=G.t+duration+1.12;
    }
  }
  // Pellets arriving in the same tick feed one reaction. Damage is
  // accounted for individually by Human.hurt, never by the animation.
  const last=r.pulses.at(-1);
  if(last&&last.t===0){
    last.strength=Math.min(1.48,last.strength+strength*.19);
    return;
  }
  if(r.pulses.length>=4)r.pulses.shift();
  // Remember the interrupted action before the AI can retract his lean
  // or change weapons. The recovery belongs to that pose, not the next.
  r.pulses.push({t:0,across,forward,side,leg,arm,head,abdomen,strength,
    brace:h.aimT||0,edge:h.peekLean||0,loading:!!h.reloadPhase,
    running:Math.min(1,(h.spd||0)/4),low:h.crouch||0});
}

function impulse(t,peak){
  const a=t/peak;
  return a*Math.exp(1-a);
}
export function advancePose(h,dt){
  const usable=!h.sit&&!h.grips&&!h.downed&&h.meleeT<0;
  const target=usable?clamp(h.coverLean||0,-1,1):0;
  h.peekLean=damp(h.peekLean||0,target,17,dt);
  h.duck=damp(h.duck||0,usable?clamp(h.coverDuck||0,0,1):0,14,dt);
  if(!target&&Math.abs(h.peekLean)<.001)h.peekLean=0;
  if(!h.coverDuck&&h.duck<.001)h.duck=0;
  if(h.wound){
    const w=h.wound;
    if(G.t>Math.max(w.arm,w.leg,w.gut))h.wound=null;
    h.limp=w.side*smooth((w.leg-G.t)/1.8)*Math.min(1,(h.spd||0)/1.4);
    h.cramp=smooth((w.gut-G.t)/1.6);
  }
  const r=h.reaction;
  if(!r)return;
  let pitch=0,roll=0,turn=0,drop=0,side=0,back=0,lift=0,swing=0,neck=0;
  for(const p of r.pulses){
    const t=p.t+=dt;
    const snap=p.strength*(impulse(t,.052)-.21*impulse(t,.16));
    const weight=p.strength*impulse(t,p.leg?.122:.098);
    // A shoulder twists away from the shot. With a hit to a leg, load
    // the other foot while the injured side of the body folds down.
    const torque=p.side*p.forward;
    pitch-=p.forward*snap*(p.leg?.09:p.arm?.155:.34);
    pitch-=weight*(p.leg?.225:.075);
    turn+=snap*(torque*(p.arm?.51:p.leg?.15:.32)+p.across*.11);
    roll+=snap*p.across*.31+p.side*weight*(p.leg?.235:p.arm?.16:.071);
    drop+=weight*(p.leg?.205:p.arm?.053:.098);
    side+=weight*(.048*p.across-(p.leg?.075:0)*p.side);
    back-=p.forward*weight*.064;
    lift+=snap*(p.leg?-.105:p.arm?.33:.26)-weight*(p.leg?.14:.072);
    swing+=snap*(-torque*(p.arm?.31:.165)+p.across*.17);
    neck+=snap*(p.head?.33:.147)*-p.forward-weight*.105;
    if(p.loading){
      // Fold the elbow back to the pouch. Reload timing and ammunition
      // stay under the magazine controller.
      swing+=.27*weight;lift-=.17*weight;turn-=.19*snap;
    }else if(p.brace>.5){
      // A shouldered rifle jumps with the stock before dropping back.
      lift+=.11*p.brace*snap;neck-=.09*weight*p.brace;
    }
    if(p.edge){
      roll-=.26*p.edge*weight;side-=.065*p.edge*weight;
    }
    if(p.low>.48){
      pitch-=.14*p.low*weight;neck-=.11*p.low*snap;
    }else if(p.running>.38){
      const catchUp=impulse(Math.max(0,t-.074),.103)*p.strength*p.running;
      pitch-=.155*catchUp;drop+=.044*catchUp;
    }
    // Let the shoulder follow the initial impact on the next planted
    // foot. A straight rearward impulse alone is nearly invisible head on.
    if(!p.arm&&!p.leg&&!p.head&&!p.abdomen){
      const settle=p.strength*impulse(Math.max(0,t-.048),.105);
      const shoulder=Math.abs(p.side)>.16?Math.sign(p.side):(h.phase||0)%1<.5?-1:1;
      roll+=.155*settle*shoulder;turn+=.18*settle*shoulder;
      swing-=.235*settle*shoulder;drop+=.072*settle;
      side+=.046*settle*shoulder;
    }
    if(p.abdomen){
      // The pelvis takes the initial push. Fold over the belt a moment
      // later, drawing the rifle down across the body.
      const bend=p.strength*impulse(t,.137);
      pitch-=.17*snap+.31*bend;
      drop+=.049*bend;
      lift-=.28*bend;
      neck-=.155*bend;
      turn+=.12*bend*(p.side||.5);
    }
  }
  while(r.pulses.length&&r.pulses[0].t>.75)r.pulses.shift();
  const trip=h.stumble;
  if(trip){
    pitch-=.36*trip.fold;
    roll+=trip.tilt;
    turn-=.23*trip.side*trip.fold;
    lift-=.22*trip.fold; swing-=.21*trip.tilt;
    drop+=.105*trip.fold; side+=.058*trip.tilt;
    neck+=.13*trip.fold;
  }
  r.pitch=clamp(pitch,-.32-.47*(trip?.palm||0),.42); r.roll=clamp(roll,-.39,.39);
  r.turn=clamp(turn,-.58,.58); r.neck=clamp(neck,-.23,.31);
  r.drop=Math.min(drop,.235)*(1-.56*h.crouch);
  r.side=clamp(side,-.094,.094); r.back=clamp(back,-.096,.096);
  r.lift=clamp(lift,-.27,.37); r.swing=clamp(swing,-.33,.33);
  if(!r.pulses.length&&!trip)h.reaction=null;
}

// Bias the skeleton rather than the collision cylinder. Both boots stay
// on the floor, and the animated shoulder, sight and hit capsules agree.
export function shiftWeight(h,p,right,forward){
  const r=h.reaction;
  const lateral=(h.peekLean||0)*.079+(r?.side||0);
  p.addScaledVector(right,lateral);
  if(r)p.addScaledVector(forward,-r.back);
}
export function lowerBody(h){
  const hobble=.044*Math.abs(h.limp||0)*(1+(h.wound?.side||1)*Math.sin((h.phase||0)*Math.PI*2));
  return (h.reaction?.drop||0)+Math.max(hobble,.044*(h.cramp||0))+.095*(h.stumble?.palm||0)+.107*(h.duck||0)+.033*Math.abs(h.peekLean||0);
}

// For a fatal small-arms hit, distribute the impulse around the struck
// limb. A leg folds under the torso, while a shoulder turns the chest.
export function fallImpulse(rag,J,dir,joint,force,part){
  const q=rag.prev;
  const k=Math.min(8.4,force)*(rag.h.faction==='jg'?.81:1)/60;
  const leg=part==='leg',arm=part==='arm';
  const side=joint===J.SL||joint===J.EL||joint===J.HL||joint===J.HPL||joint===J.KL||joint===J.AL?-1:1;
  const near=side<0?J.SL:J.SR, far=side<0?J.SR:J.SL;
  for(let i=0;i<q.length;i++){
    const upper=i<=J.HR&&i!==J.P;
    const weight=i===joint?1:leg?(upper?.065:.13):upper?(arm?.21:.36):.09;
    q[i].addScaledVector(dir,-k*weight);
  }
  if(arm){
    q[near].addScaledVector(dir,-.57*k);
    q[far].addScaledVector(dir,.30*k);
  }else if(leg){
    q[J.P].y+=.26*k;
    q[side<0?J.KL:J.KR].addScaledVector(dir,-.44*k);
  }else{
    q[J.Ne].addScaledVector(dir,-.29*k);
    q[J.Hc].addScaledVector(dir,-.18*k);
  }
}
