import {G, V3, clamp, damp} from './core.js';
import { supportAt, rayBoxes } from './physics.js';
import { play } from './audio.js';

// Rise on the first shot, sustained rise, lateral drift, oscillation,
// stock travel, return speed. Sight displacement and shot direction stay aligned.
const patterns={
  m4:    [.86,1.03, .11,.24,.033,16],
  ak:    [1.15,1.18,-.19,.29,.049,12],
  ak12:  [1.05,.96,.12,.27,.039,14],
  smg:   [.75,.94,-.10,.36,.03,18],
  pistol:[1.1,1.12,.05,.20,.052,14],
  pkm:   [1.29,.92,.16,.36,.06,10.7],
  svd:   [1.08,1.15,-.08,.16,.065,9.5],
  saiga: [1.08,1.23,.08,.28,.069,10],
};
export const handling=id=>patterns[id]||patterns.m4;
export function stockImpulse(w,p,d){
  const k=handling(w.cur),state=w.st[w.cur],age=G.t-(state.lastShot??-30);
  const chain=state.chain=age>=0&&age<Math.max(.21,d.rate*1.75)?(state.chain||0)+1:0;
  const brace=p.braced?(w.cur==='pkm'?.27:.46):1;
  const lift=k[0]+(k[1]-k[0])*Math.min(1,chain/4);
  const swing=k[2]+k[3]*Math.sin(1.37*chain+.24)+.12*(Math.random()-.5);
  p.recoil(d.kick*lift*brace*(1.12-.12*w.adsT),swing*d.kick*brace);
  state.lastShot=G.t;
  state.temp=Math.min(1.25,Math.max(0,(state.temp||0)-Math.max(0,age)*.088)+(w.cur==='pkm'?.041:.056));
  if(w.ammo<=3)play(w.ammo?'clink':'bolt',{rate:1.25-w.ammo*.08,vol:.22,delay:.035,rev:.04});
  // One delayed impact per ejection on hard surfaces, no metallic reports on snow.
  const floor=p.support?.box?.mat||p.support?.mat;
  const metal=G.lvl===2||floor==='metal',indoor=G.lvl===1||G.lvl===5&&Math.abs(p.pos.x)<7.9&&Math.abs(p.pos.z)<4.8&&p.pos.y<2;
  if(metal||indoor||floor==='concrete')
    play('clink',{rate:metal?1.48+Math.random()*.28:1.08+Math.random()*.31,delay:p.crouched?.36:.49,vol:metal?.134:.078,rev:.12});
}
const dir=V3(),origin=V3();
export function updateRest(p,w,dt,ads,hold,free){
  const long=!!patterns[w.cur]&&w.cur!=='pistol'&&!w.ubOn&&!w.hidden&&!G.north&&!p.mounted;
  const s=Math.sin(p.yaw),c=Math.cos(p.yaw),eye=G.camera.position;
  let can=false;
  const stationary=free&&!p.sprinting&&Math.hypot(p.vel.x,p.vel.z)<.48;
  if(long&&ads&&stationary){
    for(let i=.38;i<=1.36;i+=.29){
      const contact=supportAt(eye.x-i*s,eye.z-i*c,.074,p.pos.y,eye.y-p.pos.y-.095);
      if(contact.y-p.pos.y>.42&&eye.y-contact.y<.94){can=true;break;}
    }
  }
  p.canBrace=can;
  if(can&&hold){
    if(!p.braced){p.restYaw=p.yaw;p.restPitch=p.pitch;play('stock',{vol:.28,rate:.82});}
    p.yaw=p.restYaw+clamp(Math.atan2(Math.sin(p.yaw-p.restYaw),Math.cos(p.yaw-p.restYaw)),-.58,.58);
    p.pitch=clamp(p.pitch,p.restPitch-.34,p.restPitch+.34);
    p.braced=true;
  }else p.braced=false;
  // A short probe at hand height only affects the first-person carry pose.
  let obstacle=0;
  if(long&&!ads&&free){
    dir.set(-s,0,-c);origin.copy(eye);origin.y-=.17;
    const wall=rayBoxes(origin,dir,.81,false);
    if(wall)obstacle=clamp((.81-wall.t)/.45,0,1);
  }
  w.wall=damp(w.wall||0,obstacle,18,dt);
}
