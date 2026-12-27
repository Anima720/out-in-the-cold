// Temporary target designation. Both the caller and each shooter must have their own line of sight.
import { G, THREE } from './core.js';
import { hit, input, key } from './input.js';
import { hideWheel, showWheel, wheelIndex } from './relief-wheel.js';
import { issueOrder, orders } from './relief-orders.js';
import { beginPlayerAid } from './relief-care.js';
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

let gesture=null,tap=false,masked=null;
const arrows=['ArrowRight','ArrowLeft','ArrowDown','ArrowUp'];
function restoreInput(){
  if(masked&&masked.epoch===input.epoch){
    for(const code of masked.arrows)input.down.add(code);
    input.lmb=masked.lmb;
  }
  masked=null;
}
export function cancelWheel(){
  restoreInput();
  gesture=null;tap=false;hideWheel();
}
// Called just before updatePlayer so locked mouse motion never rotates the
// camera while selecting an order. The story retains its original T press.
export function prepareOrder(P,finished=false){
  const s=G.survival;
  if(!s&&!gesture)return;
  if(!s||finished||G.sortie||G.paused||s.building||s.treat||s.repair||!P.alive||!P.enabled||P.lockLook||
     P.downed||P.scriptMove||G.state!=='play'||gesture&&gesture.epoch!==input.epoch){
    cancelWheel();return;
  }
  if(hit('KeyT'))gesture={at:G.t,epoch:input.epoch,x:0,y:0,index:-1};
  const g=gesture;
  if(!g)return;
  if(G.t-g.at>=.27){
    const held=arrows.filter(key);
    masked={epoch:input.epoch,arrows:held,lmb:input.lmb};
    const dx=+key('ArrowRight')-key('ArrowLeft'),dy=+key('ArrowDown')-key('ArrowUp');
    if(dx||dy){g.x=dx*40;g.y=dy*40;}
    else {g.x+=input.mdx;g.y+=input.mdy;}
    for(const code of held)input.down.delete(code);
    input.mdx=input.mdy=input.wheel=0;
    input.lmb=input.lmbPressed=false;
    const scale=Math.max(1,Math.hypot(g.x,g.y)/80);
    g.x/=scale;g.y/=scale;
    const index=wheelIndex(g.x,g.y);
    if(!g.open||index!==g.index||G.t>=g.refresh){
      showWheel(s,index);g.refresh=G.t+.2;
    }
    g.open=true;g.index=index;
  }
  if(!key('KeyT')){
    if(!g.open)tap=true;
    else if(g.index>=0){
      const id=orders[g.index].id;
      G.hud.toast((id==='aid'&&beginPlayerAid(s,P))||issueOrder(s,id,P));
      play('ui',{vol:.28,rate:1.12,rev:0});
    }
    gesture=null;hideWheel();
  }
}

export function updateOrder(P,render) {
  const cam=G.camera;
  restoreInput();
  const trigger=G.survival?tap:hit('KeyT');
  tap=false;
  if(G.sortie||!P.alive||!P.enabled||P.lockLook||P.downed||P.scriptMove||G.state!=='play') {
    if(G.order)clearOrder();
    return;
  }
  if(trigger)assign(cam);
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
