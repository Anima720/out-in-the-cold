// A disabled cab has no path follower. Integrate wheel travel from the
// moment control was lost, keeping some momentum in the original direction
// while the chassis rotates under it. No steering corrections toward a bay.
import { G, V3, clamp, smooth } from './core.js';
import { travelBlocked, bumpPlayer } from './mobile-collision.js';
import { play } from './audio.js';

const snow=[.73,.79,.84], puff=V3();
function release(v) {
  const truck=v.kind==='truck', steering=v.rig.steer;
  const toward=Math.abs(steering)>.083 ? Math.sign(steering) : v.rid.endsWith('W') ? -1 : 1;
  const lock=clamp(.71*steering+toward*(truck?.18:.146),-.322,.322);
  const skid=v.skid={
    yaw:v.yaw, course:v.yaw, time:0, lock, wheel:steering, initial:steering,
    span:v.rig.layout.axles.at(-1)-v.rig.layout.axles[0],
    coast:Math.min(.22,v.v*.046), drag:truck?5.82:6.63, spray:0, tick:0, hit:false
  };
  if(v.v>3) play('thud',{pos:v.pos,vol:.41,ref:8,rate:.75});
  return skid;
}

function powder(v,k,ds) {
  if(v.v<1.8 || v.pos.distanceToSquared(G.camera.position)>115*115)return;
  const sn=Math.sin(v.yaw),cs=Math.cos(v.yaw),layout=v.rig.layout;
  k.spray+=ds*3.5;
  while(k.spray>=1) {
    k.spray--;
    const a=k.tick++, side=(a&1)?1:-1, out=side*(.85+.47*Math.sin(a*3.35));
    puff.set(side*layout.tread,.086,layout.axles.at(-1)+.24).applyMatrix4(v.group.matrixWorld);
    G.fx.alpha.spawn(puff.x,puff.y,puff.z,cs*out+sn*.74,1.02,-sn*out+cs*.74,
      {life:.73,size:.31,size1:1.38,grav:.84,drag:1.09,alpha:.39,c:snow,rv:side*.73});
  }
}

export function coast(v,dt) {
  const skid=v.skid||release(v);
  const px=v.pos.x, pz=v.pos.z, heading=v.yaw, speed=v.v;
  const brake=Math.max(0,dt-Math.max(0,skid.coast-skid.time));
  skid.time+=dt;
  v.v=Math.max(0,speed-skid.drag*brake);
  const ds=(dt-brake)*speed+(speed+v.v)*.5*Math.min(brake,speed/skid.drag);
  skid.wheel=skid.initial+(skid.lock-skid.initial)*smooth(skid.time/.42);
  const dy=ds*Math.tan(skid.wheel)/skid.span;
  v.yaw+=dy;
  // Tyres drag the velocity vector around with a short slip angle. Continuing
  // straight or spinning in place would both look wrong at low speeds.
  skid.course+=(v.yaw-skid.course)*(1-Math.exp(-dt*3.25));
  const course=skid.course-.5*dy;
  v.tan.set(-Math.sin(course),0,-Math.cos(course));
  v.pos.addScaledVector(v.tan,ds);v.s+=ds;
  v.ground(dt);v.place();
  if(travelBlocked(v)) {
    v.pos.x=px;v.pos.z=pz;v.yaw=heading;v.s-=ds;v.v=0;
    skid.hit=true;
    v.ground(0);v.place(true);
    if(speed>1.5) play('crash',{pos:v.pos,ref:9,vol:clamp(speed*.083,.23,.89),rate:.87});
  } else {
    powder(v,skid,ds);
    bumpPlayer(v,v.v>3?v.v:0,v.kind==='truck'?80:60);
  }
  if(v.v<=0) { v.arrive(true); return; }
  v.snd.setPos(v.pos);
  v.snd.setRate(v.k.snd[2]*(.61+.41*v.v/v.vmax));
}
