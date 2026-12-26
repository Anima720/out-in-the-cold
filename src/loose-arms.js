// A released weapon has one pose and pickup point, independent of the corpse.
// Sample the support once at release. All motion after that is analytic, in
// the support's frame, so a sleeping gun costs no terrain or vehicle queries.
import { G, THREE, V3, clamp, fwdYaw } from './core.js';
import { looseGround } from './loose-shadow.js';
import { supportBodies, insideBody } from './mobile-collision.js';
import { armBounds } from './arm-bounds.js';
import { T } from './train.js';

const X=V3(), Y=V3(), Z=V3(), pos=V3(), point=V3(), q=new THREE.Quaternion();
const delta=new THREE.Matrix4(), basis=new THREE.Matrix4();
const GRAVITY=17, SKIN=.002;
const kinds={smg:'smg', dmr:'svd', shotgun:'saiga', pkm:'pkm', rpg:'rpg'};
const mid=b=>(b.low+b.high)*.5;
const width=(b,sign)=>sign>0 ? b.right : b.left;

export function loosePose(h,sidearm,originalMatrix) {
  return (sidearm ? h.loosePistol : h.loosePrimary)?.matrix || originalMatrix;
}

// Nearby solid tops only. The player-only rail barriers should neither catch
// a rifle nor keep one hovering over the gaps between two cars.
function nearby(x,z) {
  return G.boxes.filter(k=>k.enabled && !k.inv && k.max.x>x-2.1 && k.min.x<x+2.1 && k.max.z>z-2.1 && k.min.z<z+2.1);
}

function support(boxes,x,z,limit) {
  let y=looseGround(x,z), box=null;
  for(const b of boxes) {
    if(x<b.min.x || x>b.max.x || z<b.min.z || z>b.max.z)continue;
    if(!b.noStand && b.max.y>y && b.max.y<=limit) { y=b.max.y; box=b; }
  }
  return supportBodies({y,box},x,z,.002,limit);
}

// Stock, muzzle and the asymmetric optic / magazine overhang all matter.
// A break in the supporting plane is costlier than moving the gun a little
// to one side. Sloping snow and pitched vehicle decks get a true tangent.
function footprint(a,boxes,x,z,dx,dz,limit,base) {
  const b=a.bounds, r=(b.high-b.low)*.5;
  const ux=a.sign*dz, uz=-a.sign*dx;
  const floor=support(boxes,x,z,limit);
  const sample=(l,w)=>support(boxes,x+l*dx+w*ux,z+l*dz+w*uz,limit).y;
  const front=sample(r,0),rear=sample(-r,0),top=sample(0,-b.up),bottom=sample(0,b.down);
  const pitch=clamp((front-rear)/(2*r),-.7,.7);
  const bank=clamp((bottom-top)/(b.up+b.down),-.7,.7);
  const centre=floor.y;
  let low=Math.min(centre,front-r*pitch,rear+r*pitch,top+b.up*bank,bottom-b.down*bank);
  let high=Math.max(centre,front-r*pitch,rear+r*pitch,top+b.up*bank,bottom-b.down*bank);
  let blocked=false;
  // The visible rails are only 8 cm wide. Point samples can skip them
  // completely when a long gun lands diagonally across the sleepers.
  let crossing=false;
  if(G.lvl===1 && G.groundFn && !floor.box && z>=-124 && z<=1) {
    const minX=x-Math.abs(dx)*r+Math.min(-ux*b.up,ux*b.down);
    const maxX=x+Math.abs(dx)*r+Math.max(-ux*b.up,ux*b.down);
    if(minX<.91 && maxX>-.91) {
      const minZ=z-Math.abs(dz)*r+Math.min(-uz*b.up,uz*b.down);
      const maxZ=z+Math.abs(dz)*r+Math.max(-uz*b.up,uz*b.down);
      crossing=(minX<=.67 && maxX>=.57) || (minX<=-.57 && maxX>=-.67) ||
        Math.ceil((minZ-.12)/.9)<=Math.floor((maxZ+.12)/.9);
    }
  }
  // Reject even thin walls between samples with a segment vs expanded box
  // test. Do not mistake the floor or a high overhead beam for a wall.
  const margin=Math.max(b.up,b.down), invX=1/(dx||1e-10), invZ=1/(dz||1e-10);
  const ex=1/((x-base.x)||1e-10), ez=1/((z-base.z)||1e-10);
  for(const k of boxes) {
    if(k.max.y<=high+.004 || k.min.y>high+b.left+b.right+.018)continue;
    // A narrow wall may be entirely behind the final silhouette.
    const tx=(k.min.x-base.x)*ex, tx1=(k.max.x-base.x)*ex;
    const tz=(k.min.z-base.z)*ez, tz1=(k.max.z-base.z)*ez;
    if(Math.max(.001,Math.min(tx,tx1),Math.min(tz,tz1))<=Math.min(1,Math.max(tx,tx1),Math.max(tz,tz1))) { blocked=true; break; }
    const l0=(k.min.x-x-Math.abs(ux)*margin)*invX, l1=(k.max.x-x+Math.abs(ux)*margin)*invX;
    const z0=(k.min.z-z-Math.abs(uz)*margin)*invZ, z1=(k.max.z-z+Math.abs(uz)*margin)*invZ;
    if(Math.max(-r,Math.min(l0,l1),Math.min(z0,z1))<=Math.min(r,Math.max(l0,l1),Math.max(z0,z1))) { blocked=true; break; }
  }
  for(const l of [-r,-r*.5,0,r*.5,r]) {
    for(const w of [-b.up,b.down]) {
      const y=sample(l,w)-l*pitch-w*bank;
      high=Math.max(high,y); low=Math.min(low,y);
    }
    const y=high+pitch*l;
    if(!blocked && insideBody(x+l*dx,z+l*dz,.018,y+.019,y+b.left+b.right+.004))blocked=true;
  }
  X.set(-dx*pitch-ux*bank,1,-dz*pitch-uz*bank).normalize().multiplyScalar(a.sign);
  Y.set(dx,pitch,dz).normalize();
  Z.crossVectors(X,Y);
  const y=high+(width(b,a.sign)+SKIN)/Math.abs(X.y);
  return {y,floor,cost:(blocked?100:0)+(crossing?4:0)+Math.min(10,high-low)*16};
}

// Candidate offsets are in metres along the bore and toward the free side.
// The final alternatives fit narrow aisles and the space behind a crate.
const landings=[[0,0,0],[0,-1.2,0],[-.38,0,.16],[-.38,-1.2,-.16],
  [.42,-.15,.76],[.42,-1.05,-.76],[-.18,-.39,1.35],[-.18,-.81,-1.35],
  [.30,-.6,1.57],[-.3,-.6,1.57],[0,-.6,0]];
function plan(a,h,origin,axis,dir,force) {
  const prior=h.loosePrimary, folded=!!h.down && !a.pistol;
  const base=h.pos, phase=(h.phase??.5)%1;
  // The front of a kneeling rifle can point far across the body. Land
  // parallel to the legs in last stand, clear of the rising right boot.
  if(folded)fwdYaw(h.down.yaw,axis);
  const cross=dir ? axis.x*dir.z-axis.z*dir.x : 0;
  const side=a.pistol ? (phase>.5?-1:1) : Math.abs(cross)>.42 ? -Math.sign(cross) : phase>.5 ? 1 : -1;
  const kick=Math.min(.32,force*.038);
  const ox=base.x+axis.x*.30+(dir?.x||0)*kick;
  const oz=base.z+axis.z*.30+(dir?.z||0)*kick;
  const limit=origin.y+.08;
  const boxes=nearby(ox,oz);
  const baseTop=support(boxes,base.x,base.z,limit);
  const gallery=G.lvl===1 && G.groundFn && Math.abs(ox)<1.66 && oz>=-124 && oz<=1;
  let best=Infinity, chosen;
  for(let i=0;i<landings.length+(gallery?2:0);i++) {
    const [f,w,turn]=landings[i]||landings[0];
    const angle=side*(turn+(folded ? .075 : .18)+phase*.19), c=Math.cos(angle),s=Math.sin(angle);
    let dx=c*axis.x-s*axis.z,dz=s*axis.x+c*axis.z;
    const offset=side*(.60+w)*(folded?1.19:1.08);
    let x=ox+axis.x*f-axis.z*offset, z=oz+axis.z*f+axis.x*offset;
    if(i>=landings.length) {
      // When the original choices straddle the track, try a parallel
      // landing just past the timbers. Avoid a jump to the opposite aisle.
      const lane=(Math.sign(ox)||side)*(i===landings.length?1:-1);
      x=lane*(.94+Math.max(a.bounds.up,a.bounds.down));
      if(Math.abs(x-ox)>1.55)continue;
      z=oz;
      dx=0; dz=Math.sign(axis.z)||1;
    }
    const {y,floor,cost}=footprint(a,boxes,x,z,dx,dz,limit,base);
    // Keep a rifle on its own deck instead of dropping it through a gap.
    const other=baseTop.mobile && floor.mobile!==baseTop.mobile || baseTop.box?.car>=0 && floor.box?.car!==baseTop.box.car;
    const nearGun=prior && a.pistol && Math.hypot(x-prior.point.x,z-prior.point.z)<.55;
    const score=cost+i*.048+Math.abs(floor.y-baseTop.y)*3+(other?4:0)+(nearGun?5:0);
    if(score>=best)continue;
    best=score;
    a.end.set(x,y,z);
    a.to.setFromRotationMatrix(basis.makeBasis(X,Y,Z));
    chosen=floor;
    if(score<.04)break;
  }
  bind(a,chosen);
}

function bind(a,floor) {
  a.box=floor.box;
  a.owner=floor.mobile;
  a.node=floor.mobile ? floor.box.node : T.cars[floor.box?.car]?.inner;
  a.track=!a.box && !G.groundFn ? G.s : undefined;
  if(a.node) {
    a.frame=a.node.matrixWorld.clone();
    a.inverse=a.frame.clone().invert();
  } else a.frame=a.inverse=null;
}

function fall(a,lift) {
  a.lift=lift;
  a.rest=false;
  a.time=0;
  a.flight=(lift+Math.sqrt(lift*lift+2*GRAVITY*Math.max(0,a.start.y-a.end.y)))/GRAVITY;
  a.bounce=Math.min(.12,.16*a.flight);
}

function transform(a,t) {
  const r=mid(a.bounds);
  if(t<a.flight) {
    const k=t/a.flight;
    point.lerpVectors(a.start,a.end,k*(1.18-.18*k));
    point.y=a.start.y+t*(a.lift-.5*GRAVITY*t);
    q.slerpQuaternions(a.from,a.to,k*(2-k));
  } else {
    point.copy(a.end);
    q.copy(a.to);
    const bounce=t-a.flight;
    if(bounce<a.bounce)point.y+=.5*GRAVITY*bounce*(a.bounce-bounce);
    else a.rest=true;
  }
  Y.set(0,1,0).applyQuaternion(q);
  a.matrix.makeRotationFromQuaternion(q).setPosition(pos.copy(point).addScaledVector(Y,-r));
  if(a.node) {
    delta.multiplyMatrices(a.frame.copy(a.node.matrixWorld),a.inverse);
    a.matrix.premultiply(delta);
    point.applyMatrix4(delta);
  } else if(a.track!==undefined) {
    a.distance=G.s;
    const dz=G.s-a.track;
    point.z+=dz;
    a.matrix.elements[14]+=dz;
  }
  a.point.copy(point);
}

export function beginLoose(h,pistol,matrix,dir,force=0) {
  if(h.noWeapon || h.hidden || h.weaponGone || (pistol ? h.loosePistol : h.loosePrimary))return;
  const key=pistol ? 'pistol' : h.dropWeapon || kinds[h.gunKind] || (h.faction==='us' ? 'm4' : h.faction==='jg' ? 'pkm' : 'ak');
  if(!pistol)h.dropWeapon=key;
  const bounds=armBounds(key,pistol?null:h.dropAtt);
  const start=V3(0,mid(bounds),0).applyMatrix4(matrix);
  if(h.firstPose && start.distanceToSquared(h.pos)>9)start.copy(h.pos).y+=1.1;
  const axis=V3().setFromMatrixColumn(matrix,1).setY(0);
  if(axis.lengthSq()<1e-5)axis.set(-Math.sin(h.yaw),0,-Math.cos(h.yaw));
  axis.normalize();
  const sign=Math.abs(matrix.elements[1])>.18 ? Math.sign(matrix.elements[1]) : (h.phase??.5)%1>.5 ? 1 : -1;
  const a={matrix:matrix.clone(),bounds,sign,pistol,start,point:start.clone(),end:V3(),
    from:new THREE.Quaternion().setFromRotationMatrix(matrix),to:new THREE.Quaternion()};
  plan(a,h,start,axis,dir,force);
  fall(a,.18+Math.min(.46,.033*force));
  transform(a,0);
  if(pistol)h.loosePistol=a;
  else { h.loosePrimary=a; h.dropM=a.matrix; }
}

// Swapping guns keeps the centre under the prompt, even if the lengths
// differ. Translate only along the support normal for the new side thickness.
export function replaceLoose(h,key,att) {
  h.weaponGone=!key;
  h.dropWeapon=key;
  h.dropAtt=att;
  const a=h.loosePrimary;
  if(!key) { h.loosePrimary=null; return; }
  if(!a)return;
  const b=armBounds(key,att);
  const lift=(width(b,a.sign)-width(a.bounds,a.sign))*a.sign;
  X.set(1,0,0).applyQuaternion(a.to);
  a.end.addScaledVector(X,lift);
  a.bounds=b;
  transform(a,a.time);
}

function advance(a,dt) {
  if((a.owner && (!a.owner.collider || a.owner.removed || a.owner.visible===false)) || (a.box?.enabled===false && !a.node)) {
    // Re-acquire support under the last contact, even if a seat-belt pose
    // hid the passenger's hands while the vehicle was being removed.
    a.start.copy(a.point);
    a.from.setFromRotationMatrix(a.matrix);
    Y.setFromMatrixColumn(a.matrix,1).setY(0);
    if(Y.lengthSq()<1e-6)Y.set(0,0,-1);
    Y.normalize();
    const {x,z}=a.start;
    const hit=footprint(a,nearby(x,z),x,z,Y.x,Y.z,a.start.y+.025,a.start);
    a.end.set(x,hit.y,z);
    a.to.setFromRotationMatrix(basis.makeBasis(X,Y,Z));
    bind(a,hit.floor);
    fall(a,0);
  }
  if(a.rest && (a.node ? a.frame.equals(a.node.matrixWorld) : a.track===undefined || a.distance===G.s))return;
  a.time+=dt;
  transform(a,a.time);
}

export function updateLoose(h,dt) {
  if(h.loosePrimary)advance(h.loosePrimary,dt);
  if(h.loosePistol)advance(h.loosePistol,dt);
}
