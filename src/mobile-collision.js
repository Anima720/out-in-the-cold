// Compound collision in vehicle space. Only gameplay instances are registered.
// Neither a hidden warmup model nor a cinematic clone acquires a collider.
import { G, THREE, V3 } from './core.js';

const bodies = [], UP = V3(0,1,0), EPS = 1e-5;
const span = (p,n) => Math.abs(p.axes[0].dot(n))*p.h[0] + Math.abs(p.axes[1].dot(n))*p.h[1] + Math.abs(p.axes[2].dot(n))*p.h[2];
const visible = b => !b.owner.removed && b.owner.visible !== false && b.group.visible && b.group.parent?.visible !== false;
const overlaps = (a,b) => a.min.x < b.max.x && a.max.x > b.min.x && a.min.y < b.max.y && a.max.y > b.min.y && a.min.z < b.max.z && a.max.z > b.min.z;
const near = (p,x,z,r,lo,hi) => x+r >= p.min.x && x-r <= p.max.x && z+r >= p.min.z && z-r <= p.max.z && lo < p.max.y && hi > p.min.y;

// Dimensions in metres, before scaling of the parked jeep and workshop lorries.
// Each shape follows the same node as its visible part, including hinged panels.
export function attachBody(owner, kind, armor = null) {
  if (owner.collider) return owner.collider;
  const group = owner.group, parts = [];
  const body = owner.collider = { owner, group, kind, parts, armor, min:V3(), max:V3(), inv:new THREE.Matrix4(), prev:V3(), motion:V3() };
  function box(zone, x0,x1,y0,y1,z0,z1, node=group) {
    parts.push({ zone, node, local:V3((x0+x1)*.5,(y0+y1)*.5,(z0+z1)*.5),
      radii:[(x1-x0)*.5,(y1-y0)*.5,(z1-z0)*.5], h:[0,0,0], axes:[V3(),V3(),V3()],
      edges:[V3(),V3(),V3()], center:V3(), min:V3(), max:V3(), mat:'metal', car:-1 });
  }
  const mid = (zone,r,...a) => box(zone,-r,r,...a);
  const pair = (zone,x0,x1,...a) => { box(zone,x0,x1,...a); box(zone,-x1,-x0,...a); };
  if (kind === 'cart') {
    mid('deck',1.04,.59,.79,-1.18,1.18);
    pair('wall',.924,1.024,.775,1.205,-1.12,1.12);
    for (const s of [-1,1]) {
      mid('end',1.044,.756,1.125,1.075*s-.061,1.075*s+.061);
      pair('wheel',.677,.863,.196,.727,.786*s-.24,.786*s+.24);
      pair('post',.781,.863,.823,1.963,1.08*s-.04,1.08*s+.04);
      mid('rail',.861,1.918,1.995,1.08*s-.04,1.08*s+.04);
    }
    box('canisters',-.65,-.29,.788,1.453,-.68,.85);
    box('crate',-.04,.74,.789,1.15,-.87,-.09);
    box('brake',-.526,.572,1.227,1.69,.936,1.15);
  } else if (kind === 'van' || kind === 'rescue') {
    const short=kind==='van', k=short?.759:1, len=short?3.64:4.806;
    mid('chassis',1.075,.612,1.085,-7.58*k,-.08);
    mid('cab',1.292,1.07,2.718,-6.448*k,-4.764*k);
    mid('bonnet',1.02,1.03,1.935,-7.617*k,-6.448*k);
    for (const z of (short ? [-4.856,-1.073] : [-6.225,-2.41,-.95]))
      pair('wheel',1.04,1.52,.032,1.15,z-.516,z+.516);
    mid('floor',1.415,.742,.968,-len,0);
    pair('wall',1.343,1.483,.89,2.68,-len,.072);
    mid('bulkhead',1.42,.85,2.71,-len-.04,-len+.55);
    mid('roof',1.513,2.646,2.875,-len-.072,.085);
    box('bench',.592,1.295,.965,1.455,-len+.921,-.676);
    mid('bumper',1.55,.384,.6,-.086,.28);
    if (short) {
      for (const s of [-1,1]) {
        const door=group.getObjectByName('aid door '+s);
        if (door) mid('door',.076,0,1.884,.013,1.35,door);
      }
      box('bunk',-1.26,-.267,.964,1.485,-2.199,-.84);
    } else {
      box('door',.046,1.365,.94,2.683,-.033,.143);
      box('bunk',-1.253,-.14,1.166,2.242,-1.32,-.08);
      mid('bumper',1.557,.392,.59,.024,.298);
    }
  } else if (kind === 'sled') {
    mid('track',.23,.015,.39,-.34,1.34);
    mid('tunnel',.405,.37,.625,-.54,1.39);
    mid('seat',.26,.62,.91,-.3,1.08);
    mid('cowl',.405,.26,.92,-1.29,-.32);
    mid('nose',.301,.37,.69,-1.595,-1.29);
    mid('screen',.282,.91,1.25,-.73,-.51);
    pair('ski',.38,.56,.015,.105,-1.94,-.49);
    pair('tip',.40,.54,.09,.238,-2.12,-1.94);
  } else if (kind === 'btr') {
    // These pieces are the contact proxy; projectiles use the sloped hull
    // and turret planes from carrier.js, plus the exposed lower tyres.
    mid('armor',1.456,.338,2.255,-2.11,3.596);
    mid('armor',1.34,.54,1.70,-3.77,-2.11);
    mid('armor',1.33,.81,1.16,-4.139,-3.77);
    mid('armor',.785,2.245,2.983,-1.572,.035);
    for (const z of [-2.6,-1,1,2.6]) pair('wheel',1.05,1.46,.035,1.02,z-.48,z+.48);
  } else if (kind === 'truck' || kind === 'mine' || kind === 'suv' || kind === 'jeep') {
    const truck = kind === 'truck' || kind === 'mine';
    if (truck) {
      mid('frame',.9,.60,1.195,-4.25,3.48);
      mid('bonnet',.911,1.19,1.922,-4.28,-3.05);
      mid('cab',1.15,1.095,2.031,-3.14,-1.46);
      mid('glass',1.119,2.03,2.60,-3.14,-1.49);
      mid('roof',1.166,2.60,2.73,-3.04,-1.433);
      for (const z of [-3,.7,2.3]) pair('wheel',.865,1.28,.045,1.093,z-.507,z+.507);
      pair('step',.89,1.246,.637,1.229,-2.485,.206);
      mid('bed',1.227,1.185,1.7,-1.10,3.59);
      if (kind === 'mine') mid('cargo',1.239,1.69,3.487,-1.12,3.575);
      else {
        mid('bulkhead',1.22,1.7,3.27,-1.10,-1.01);
        pair('side',1.148,1.272,1.7,3.204,-1.07,3.55);
        mid('canvas',1.155,3.166,3.487,-1.074,3.553);
        if (owner.gate) mid('gate',1.21,0,.58,-.016,.096,owner.gate);
      }
    } else {
      mid('frame',.945,.30,1.152,-2.428,2.206);
      mid('bumper',1.008,.376,.625,-2.51,-2.41);
      mid('glass',.94,1.15,1.798,-1.055,2.177);
      mid('roof',.961,1.79,1.91,-.612,2.237);
      mid('spare',.427,.637,1.29,2.205,2.477);
      for (const z of [-1.55,1.51]) pair('wheel',.711,.995,.026,.78,z-.351,z+.351);
    }
    owner.doors?.forEach(({g},i) => {
      if (!g) return;
      box('door',-.055,.055,truck?1.226:.427,truck?2.018:1.169,0,truck?1.16:i<2?.956:.78,g);
    });
  } else if (kind === 'hind' || kind === 'mi8') {
    const hind = kind === 'hind';
    if (hind) {
      mid('chin',.37,-.935,.025,-5.585,-4.91);
      mid('nose',.627,-.684,.807,-4.98,-3.65);
      mid('canopy',.648,.395,1.356,-3.48,-2.26);
      mid('cockpit',.833,-.888,.606,-3.73,-1.89);
      mid('cabin',.981,-1.053,.771,-1.91,2.5);
      mid('stern',.653,-.53,.915,2.46,3.49);
      mid('engine',.918,.753,1.539,-2.51,1.555);
      pair('wing',.944,2.21,-.145,.064,-1.26,.307);
      pair('wing',2.21,3.428,-.336,-.086,-.918,.171);
      for (const x of [1.55,2.55]) pair('pod',x-.253,x+.253,-.844,-.341,-1.29,.303);
      pair('wheel',1.21,1.469,-1.686,-1.10,.552,1.125);
      mid('gear',.231,-1.663,-.644,-4.049,-3.698);
      mid('boom',.473,.289,1.065,3.47,5.876);
      mid('boom',.285,.553,1.091,5.87,8.703);
    } else {
      mid('nose',.656,-.951,.37,-5.727,-5.174);
      mid('cockpit',1.067,-1.124,.955,-5.188,-4.22);
      mid('cabin',1.229,-1.128,1.119,-4.23,3.316);
      mid('keel',.751,-1.298,-1.125,-4.312,3.452);
      mid('engine',.985,1.09,1.979,-3.683,1.591);
      pair('tank',1.222,1.974,-1.039,-.266,.725,3.517);
      pair('wheel',2.141,2.432,-2.177,-1.466,1.016,1.693);
      mid('gear',.274,-2.171,-1.12,-4.117,-3.644);
      mid('boom',.692,.456,1.486,3.274,6.103);
      mid('boom',.438,.726,1.504,6.092,8.645);
      mid('boom',.294,.907,1.496,8.63,11.797);
    }
    const end=hind?8.63:11.68, y=hind?.848:1.214, top=hind?2.732:3.524, hub=hind?2.076:2.535;
    mid('stabilizer',hind?1.43:1.836,y-.061,y+.083,end-1.54,end-.92);
    mid('fin',.158,y-.087,(y+top)*.5,end-.75,end+.531);
    mid('fin',.13,(y+top)*.5,top,end-.234,end+.716);
    mid('hub',.367,hub-.611,hub+.137,-.727,-.02);
    // No invisible wall across the swept disc. Only the hubs stay solid.
    mid('tail hub',.327,hind?1.814:2.235,hind?2.305:2.762,end-.135,end+.413);
  } else throw new Error('Unknown vehicle collider '+kind);
  bodies.push(body);
  syncBody(owner,true);
  return body;
}

export function detachBody(owner) {
  const i = bodies.indexOf(owner.collider);
  if (i>=0) bodies.splice(i,1);
  owner.collider = null;
}
// Visual wheel tracks follow only vehicles already in the collision world.
export function visitRunningGear(visit){
  for(const b of bodies)if(visible(b)&&!b.owner.dead&&
    (b.kind==='truck'||b.kind==='suv'||b.kind==='btr'||b.owner.type==='bike'))visit(b.owner);
}
export function clearBodies() {
  for (const b of bodies) b.owner.collider=null;
  bodies.length=0;
}

const ext = V3();
// A spawn, checkpoint teleport or rejected motion has no swept path.
export function syncBody(owner,reset=false) {
  const b = owner.collider;
  if (!b) return;
  b.group.updateWorldMatrix(true,false);
  b.inv.copy(b.group.matrixWorld).invert();
  b.min.setScalar(Infinity); b.max.setScalar(-Infinity);
  for (const p of b.parts) {
    if (p.node!==b.group) p.node.updateWorldMatrix(false,false);
    const m=p.node.matrixWorld;
    p.center.copy(p.local).applyMatrix4(m);
    ext.setScalar(0);
    for (let i=0;i<3;i++) {
      const a=p.axes[i].setFromMatrixColumn(m,i), len=a.length();
      a.divideScalar(len);
      const h=p.h[i]=len*p.radii[i];
      ext.x+=Math.abs(a.x)*h; ext.y+=Math.abs(a.y)*h; ext.z+=Math.abs(a.z)*h;
      p.edges[i].crossVectors(a,UP).normalize();
    }
    p.min.copy(p.center).sub(ext); p.max.copy(p.center).add(ext);
    b.min.min(p.min); b.max.max(p.max);
  }
  b.frame=G.frame;
  if (reset) b.motion.setScalar(0);
  else b.motion.subVectors(b.group.position,b.prev);
  b.prev.copy(b.group.position);
}

const rel=V3(), lo=V3(), ld=V3(), normal=V3();
function broadRay(b,o,d,max,pad) {
  let a=0,c=max;
  for (const k of ['x','y','z']) {
    const l=b.min[k]-pad-o[k], h=b.max[k]+pad-o[k], v=d[k];
    if (Math.abs(v)<1e-10) { if(l>0||h<0)return false; continue; }
    a=Math.max(a,(v<0?h:l)/v); c=Math.min(c,(v<0?l:h)/v);
    if (a>c) return false;
  }
  return true;
}

// direction has world unit length, so a nonuniform vehicle scale must not
// renormalise the time of impact. Return a real surface normal for ricochets.
export function rayBody(owner,o,d,max,glassPass=null,pad=0,occupant=undefined) {
  const b=owner.collider;
  if (!b || !visible(b) || !broadRay(b,o,d,max,pad*Math.sqrt(3))) return null;
  let best=max, zone=null, part=null;
  if (b.armor || glassPass) {
    lo.copy(o).applyMatrix4(b.inv);
    ld.copy(o).add(d).applyMatrix4(b.inv).sub(lo);
    if (b.armor) {
      const t=b.armor(lo,ld,max,normal,pad);
      if (Number.isFinite(t) && t<=best) { best=t; zone='armor'; normal.transformDirection(b.group.matrixWorld); }
    }
  }
  next: for (const p of b.parts) {
    if (p.zone==='armor' && b.armor) continue;
    rel.subVectors(o,p.center);
    let t0=0,t1=best,face=null,sign=0;
    for (let i=0;i<3;i++) {
      const axis=p.axes[i], a=axis.dot(rel), v=axis.dot(d), h=p.h[i]+pad;
      if (Math.abs(v)<1e-9) { if(Math.abs(a)>h)continue next; continue; }
      const q=v>0?-h:h, enter=(q-a)/v;
      if (enter>=t0) { t0=enter; face=axis; sign=v>0?-1:1; }
      t1=Math.min(t1,(-q-a)/v);
      if (t0>t1) continue next;
    }
    if (t1<=0 && t0===0) continue;
    if (p.zone==='glass' && (owner.dead || glassPass?.(owner,o,d,lo,ld,t0,max,occupant))) continue;
    if (face) normal.copy(face).multiplyScalar(sign);
    else normal.copy(d).negate();
    best=t0; zone=p.zone; part=p;
  }
  if (!zone) return null;
  return {t:best, part:'body', zone, point:o.clone().addScaledVector(d,best), normal:normal.clone(), mat:'metal', mobile:owner, surface:part};
}

const relStart=V3(), relDir=V3();
export function traceBodies(o,d,max,ignore=null,options=null) {
  const step=options?.step || 0, pad=options?.pad || 0;
  let best=null;
  for (const b of bodies) {
    const e=b.owner;
    if (e===ignore || !visible(b)) continue;
    let hit;
    if (step>0 && b.frame===G.frame && b.motion.lengthSq()>1e-10) {
      // Same fraction of the frame on both paths; a fast crossing vehicle
      // can have moved off the projectile's ray by the end of the tick.
      relStart.copy(o).add(b.motion);
      relDir.copy(d).addScaledVector(b.motion,-1/step);
      const k=relDir.length();
      if (k<1e-8) continue;
      hit=rayBody(e,relStart,relDir.divideScalar(k),max*k,null,pad);
      if (hit) { hit.t/=k; hit.point.copy(o).addScaledVector(d,hit.t); }
    } else hit=options?.bullet && e.rayTest ? e.rayTest(o,d,max,options.occupant) : rayBody(e,o,d,max,null,pad);
    if (hit && hit.t<=max) {
      best=hit; max=hit.t;
      if (!e.dead && !e.crashing && e.hurt) hit.ent=e;
    }
  }
  return best;
}


// Keep a hand or muzzle from reaching through a thin door before launch.
const emission=V3();
export function clipLaunch(eye,pos) {
  const d=emission.subVectors(pos,eye), len=d.length();
  if (len<1e-5) return;
  const hit=traceBodies(eye,d.divideScalar(len),len);
  if (hit) pos.copy(eye).addScaledVector(d,Math.max(0,hit.t-.045));
}

// Collect a small local subset once per ragdoll substep. The open bed
// supports bodies inside the truck without a full-height interior box.
export function nearParts(at,parts) {
  parts.length=0;
  for (const b of bodies) {
    if (!visible(b) || !near(b,at.x,at.z,2.2,at.y-2.2,at.y+2.2)) continue;
    for (const p of b.parts) {
      if (p.zone==='glass' || !near(p,at.x,at.z,2.2,at.y-2.2,at.y+2.2)) continue;
      parts.push(p);
    }
  }
}
export function resolveJoint(p,point,r) {
  if (!near(p,point.x,point.z,r,point.y-r,point.y+r)) return false;
  rel.subVectors(point,p.center);
  let min=Infinity,axis,sign;
  for (let k=0;k<3;k++) {
    const offset=rel.dot(p.axes[k]), depth=p.h[k]+r-Math.abs(offset);
    if (depth<=0) return false;
    if (depth<min) { min=depth; axis=p.axes[k]; sign=offset<0?-1:1; }
  }
  point.addScaledVector(axis,sign*min);
  return sign*axis.y>.66;
}

// A standing character is a vertical segment expanded horizontally by the
// walking radius. The separating normals are the local box axes and each
// local edge crossed with world up. Pitch, roll and slope are retained.
let floorY, ceilingY;
function column(p,x,z,r) {
  if (x+r<p.min.x || x-r>p.max.x || z+r<p.min.z || z-r>p.max.z) return false;
  floorY=p.max.y; ceilingY=p.min.y;
  const dx=x-p.center.x,dz=z-p.center.z;
  for (let i=0;i<6;i++) {
    const a=i<3?p.axes[i]:p.edges[i-3], d=a.x*dx+a.z*dz;
    const half=(i<3?p.h[i]:span(p,a))+r*Math.hypot(a.x,a.z);
    if (Math.abs(a.y)<EPS) { if (Math.abs(d)>half) return false; continue; }
    const w=Math.abs(half/a.y), y=p.center.y-d/a.y;
    floorY=Math.min(floorY,y+w); ceilingY=Math.max(ceilingY,y-w);
    if (ceilingY>floorY) return false;
  }
  return true;
}

export function supportBodies(s,x,z,r,limit) {
  for (const b of bodies) {
    if (!visible(b) || !near(b,x,z,r,s.y,limit+EPS)) continue;
    for (const p of b.parts) {
      if (p.max.y<=s.y || p.min.y>limit || !column(p,x,z,r)) continue;
      if (floorY<=limit && floorY>s.y) { s.y=floorY; s.box=p; s.train=false; s.mobile=b.owner; }
    }
  }
  return s;
}

export function bodyCeiling(x,z,r,low,high) {
  for (const b of bodies) {
    if (!visible(b) || !near(b,x,z,r,low,high)) continue;
    for (const p of b.parts) if (column(p,x,z,r) && ceilingY>=low && ceilingY<high) high=ceilingY;
  }
  return high;
}

export function insideBody(x,z,r,low,high,only=null) {
  for (const b of bodies) {
    if ((only && only!==b.owner) || !visible(b) || !near(b,x,z,r,low,high)) continue;
    for (const p of b.parts) if (column(p,x,z,r) && floorY>low+EPS && ceilingY<high-EPS) return true;
  }
  return false;
}

let time, push, nx, nz;
function sweepPart(p,x,z,dx,dz,low,high,r) {
  const px=x-p.center.x, py=(low+high)*.5-p.center.y, pz=z-p.center.z;
  let entry=-Infinity, exit=1, depth=Infinity, ex=0,ez=0, mx=0,mz=0;
  for (let i=0;i<6;i++) {
    const a=i<3?p.axes[i]:p.edges[i-3], len=Math.hypot(a.x,a.z);
    const half=(i<3?p.h[i]:span(p,a))+Math.abs(a.y)*(high-low)*.5+r*len;
    const d=px*a.x+py*a.y+pz*a.z, gap=half-Math.abs(d);
    if (len<EPS) { if (gap<0) return false; continue; }
    const v=dx*a.x+dz*a.z;
    if (gap/len<depth) {
      const sign=d<0?-1:1;
      depth=gap/len; mx=sign*a.x/len; mz=sign*a.z/len;
    }
    if (Math.abs(v)<1e-10) { if(gap<0)return false; continue; }
    const sign=v>0?-1:1, t=(sign*half-d)/v;
    if (t>entry) { entry=t; ex=sign*a.x/len; ez=sign*a.z/len; }
    exit=Math.min(exit,(-sign*half-d)/v);
    if (entry>exit) return false;
  }
  if (exit<0 || entry>1) return false;
  if (entry<0) {
    if (depth<EPS && dx*mx+dz*mz>=0) return false;
    nx=mx; nz=mz; push=Math.max(0,depth); time=0;
  } else { nx=ex; nz=ez; time=entry; push=0; }
  return true;
}

// Sweep to first contact, leave a sub-mm skin and keep tangential velocity.
// A vehicle can also move over stationary feet between two character ticks.
const end=V3();
export function slideBodies(e,tx,tz,step,only=null) {
  const low=e.pos.y+step, high=e.pos.y+e.h, r=e.r;
  let x=e.pos.x,z=e.pos.z,dx=tx-x,dz=tz-z;
  for (let it=0;it<5;it++) {
    let best=2, sx=0,sz=0, pen=0;
    const margin=r+(Math.abs(dx)+Math.abs(dz))*.5, cx=x+dx*.5, cz=z+dz*.5;
    for (const b of bodies) {
      if ((only && b.owner!==only) || !visible(b) || !near(b,cx,cz,margin,low,high)) continue;
      for (const p of b.parts) {
        if (!near(p,cx,cz,margin,low,high) || !sweepPart(p,x,z,dx,dz,low,high,r)) continue;
        if (time<best || (time===0 && push>pen)) { best=time; sx=nx; sz=nz; pen=push; }
      }
    }
    if (best>1) { x+=dx; z+=dz; break; }
    x+=dx*best+sx*(pen+.0002); z+=dz*best+sz*(pen+.0002);
    dx*=1-best; dz*=1-best;
    const inward=Math.min(0,dx*sx+dz*sz);
    dx-=sx*inward; dz-=sz*inward;
    const vn=Math.min(0,e.vel.x*sx+e.vel.z*sz);
    e.vel.x-=sx*vn; e.vel.z-=sz*vn;
  }
  return end.set(x,e.pos.y,z);
}

export function bumpPlayer(owner,speed,damage) {
  const p=G.player, b=owner.collider;
  if (!p?.alive || p.mounted || p.scriptMove || !b || !near(b,p.pos.x,p.pos.z,p.r,p.pos.y,p.pos.y+p.h)) return;
  if (!insideBody(p.pos.x,p.pos.z,p.r,p.pos.y+.11,p.pos.y+p.h,owner)) return;
  if (speed>1 && (owner.nextBump??0)<=G.t) {
    p.damage(damage,owner.pos); p.addShake(.8); owner.nextBump=G.t+.85;
  }
  const c=slideBodies(p,p.pos.x,p.pos.z,.11,owner);
  for (const a of G.boxes) if (a.enabled && near(a,c.x,c.z,p.r,p.pos.y+.35,p.pos.y+p.h)) return;
  const x=c.x-p.pos.x,z=c.z-p.pos.z;
  p.pos.x=c.x; p.pos.z=c.z; p.eye.x+=x; p.eye.z+=z; p.chest.x+=x; p.chest.z+=z;
  if (G.camera) { G.camera.position.x+=x; G.camera.position.z+=z; }
}

// Linear sweep of two oriented boxes at the current attitude. Test the six
// face normals and nine edge cross products. Moving apart is always legal.
const cross=V3(), delta=V3();
const wall={ axes:[V3(1,0,0),UP,V3(0,0,1)], center:V3(), h:[0,0,0] };
function asWall(box) {
  wall.center.addVectors(box.min,box.max).multiplyScalar(.5);
  wall.h[0]=box.max.x-wall.center.x; wall.h[1]=box.max.y-wall.center.y; wall.h[2]=box.max.z-wall.center.z;
  return wall;
}
function sweepBoxes(a,b,m) {
  delta.subVectors(a.center,b.center);
  let lo=-Infinity, hi=Infinity;
  for (let i=0;i<15;i++) {
    const k=i-6;
    const n=i<3?a.axes[i]:i<6?b.axes[i-3]:cross.crossVectors(a.axes[k/3|0],b.axes[k%3]);
    if (n.lengthSq()<1e-10) continue;
    const d=delta.dot(n), v=m.dot(n), w=span(a,n)+span(b,n);
    if (Math.abs(v)<1e-10) { if (Math.abs(d)>=w) return false; continue; }
    const t=1-d/v, r=Math.abs(w/v);
    lo=Math.max(lo,t-r); hi=Math.min(hi,t+r);
    if (lo>=hi || lo>1 || hi<0) return false;
  }
  return hi>0 && lo<=1 && (lo>=0 || hi>1);
}
const swept=new THREE.Box3(), envelope=new THREE.Box3();
function bounds(a,m,out=swept) {
  out.min.copy(a.min); out.max.copy(a.max);
  out.expandByPoint(delta.subVectors(a.min,m)); out.expandByPoint(delta.subVectors(a.max,m));
  return out;
}
function checks(b,other,m,parts) {
  for (const p of b.parts) {
    if (!overlaps(bounds(p,m),other)) continue;
    if (!parts) { if (other.hull ? other.hull.swept(p,m) : sweepBoxes(p,asWall(other),m)) return true; }
    else for (const q of parts) if (overlaps(swept,q) && sweepBoxes(p,q,m)) return true;
  }
  return false;
}
export function travelBlocked(owner) {
  const b=owner.collider;
  if (!b) return false;
  const m=b.motion; bounds(b,m,envelope);
  for (const other of bodies) {
    if (b===other || !visible(other) || !overlaps(envelope,other)) continue;
    if (checks(b,other,m,other.parts)) return true;
  }
  for (const box of G.boxes) {
    if (!box.enabled || box.inv || box.tag==='glass' || !overlaps(envelope,box)) continue;
    if (checks(b,box,m)) return true;
  }
  return false;
}

// Resolve touchdown at the lowest actual part (wheel, pod, tail or keel).
// A rooftop or a truck below the fuselage may be higher than the snow.
const sample=V3();
export function landingLift(owner,ground) {
  const b=owner.collider;
  let lift=-Infinity;
  for (const p of b.parts) {
    for (let i=0;i<4;i++) {
      sample.copy(p.center).addScaledVector(p.axes[0],(i&1?1:-1)*p.h[0])
        .addScaledVector(p.axes[2],(i&2?1:-1)*p.h[2]).addScaledVector(p.axes[1],-p.h[1]);
      lift=Math.max(lift,ground(sample.x,sample.z)-sample.y);
    }
  }
  if (!travelBlocked(owner)) return lift;
  // Solve the contact along world Y by bisection, keeping the wreck in
  // its impact orientation and never using the enclosing AABB as support.
  const y=owner.group.position.y;
  let low=0,high=Math.max(.05,b.max.y-b.min.y);
  for (let i=0;i<11;i++) {
    const t=(low+high)*.5;
    owner.group.position.y=y+t; syncBody(owner,true);
    if (travelBlocked(owner)) low=t; else high=t;
  }
  owner.group.position.y=y; syncBody(owner,true);
  return Math.max(lift,high);
}
