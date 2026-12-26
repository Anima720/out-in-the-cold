// Temporary target designation. Both the caller and each shooter must have their own line of sight.
import { G, THREE } from './core.js';
import { hit } from './input.js';
import { J } from './humans.js';
import { los } from './physics.js';
import { play } from './audio.js';

const forward=new THREE.Vector3(), delta=new THREE.Vector3(), projected=new THREE.Vector3();
let mark=null;
export function clearOrder() {
  G.order=null;
  if(mark) mark.hidden=true;
}
function canMark(e) {
  return e.active && e.h.alive && !e.h.hidden && !e.h.removed && !e.downed;
}
function target(cam) {
  cam.getWorldDirection(forward);
  let best=null, rank=Infinity;
  for(const e of G.enemies) {
    if(!canMark(e)) continue;
    // Use the actual camera, including lean, with a small distance-dependent allowance on the upper body.
    for(const point of [e.h.j[J.Ne],e.h.j[J.Hc],e.h.j[J.P]]){
      delta.subVectors(point,cam.position);
      const distance=delta.length();
      if(distance>59 || distance<.4) continue;
      const dot=delta.dot(forward)/distance;
      if(dot<Math.cos(.055+Math.min(.095,.23/distance))) continue;
      const score=1-dot+.000001*distance;
      if(score<rank&&los(cam.position,point)) {rank=score;best={enemy:e,point};}
    }
  }
  return best;
}

function assign(cam) {
  const pick=target(cam), old=G.order;
  if(!pick||pick.enemy===old?.enemy) {
    clearOrder();
    G.hud.toast(old?'已取消集火':'准星对准可见的敌人，按 T 集火');
    return;
  }
  G.order={...pick,until:G.t+7,visible:true};
  for(const m of G.mates) { m.ptT=0; if(m.cs==='crouch')m.ct=Math.min(m.ct,.28); }
  G.hud.toast('已指定集火目标');
  play('ui',{vol:.25,rate:1.28,rev:0});
}

export function updateOrder(P,render) {
  const cam=G.camera;
  if(!P.alive||!P.enabled||P.lockLook||P.downed||P.scriptMove||G.state!=='play') {
    if(G.order)clearOrder();
    return;
  }
  if(hit('KeyT'))assign(cam);
  const o=G.order;
  if(!o)return;
  if(G.t>=o.until||!canMark(o.enemy)||o.point.distanceToSquared(cam.position)>65*65) {
    clearOrder();return;
  }
  o.visible=los(cam.position,o.point);
  if(!render) return;
  if(!mark) {
    mark=document.createElement('div');mark.className='focus-target';mark.setAttribute('aria-hidden','true');
    document.getElementById('ui').append(mark);
  }
  cam.updateMatrixWorld();
  projected.copy(o.enemy.h.j[J.Hc]);projected.y+=.29;projected.project(cam);
  mark.hidden=!o.visible||projected.z>1||projected.z< -1||Math.abs(projected.x)>.96||Math.abs(projected.y)>.94;
  if(!mark.hidden) {
    mark.style.left=(projected.x*.5+.5)*100+'%';
    mark.style.top=(.5-projected.y*.5)*100+'%';
    mark.style.setProperty('--remaining',(o.until-G.t)/7);
  }
}
