// Terrain-aware leg pass for the common 20-bone actor. Ankle positions and
// rotations come from the gait, including swing and heel roll. Only a foot in
// contact locks in XZ. Ground probes are heightfield reads, never collider scans.
import { G, THREE, V3, UP, clamp, smooth, angDiff } from './core.js';
import { groundY } from './physics.js';

const heel = V3(), toe = V3(), normal = V3(), from = V3(), to = V3();
const pole = V3(), knee = V3(), ankle = V3(), rotation = new THREE.Quaternion();

function foot(model, side) {
  const left = side === 0, sign = left ? 1 : -1;
  const A = left ? 16 : 19;
  return {
    A, T: A - 2, K: A - 1,
    thigh: left ? model.len.thL : model.len.thR, shin: left ? model.len.shL : model.len.shR,
    heel: V3(sign * .116, -.002, -.071).applyMatrix4(model.inv[A]),
    toe: V3(sign * .168, -.002, .153).applyMatrix4(model.inv[A]),
    target: V3(), lastHeel: V3(), lastToe: V3(), pivotH: V3(), pivotT: V3(), locked: false, previous: false
  };
}

// The train is stationary in the simulation. Only boots planted on the
// scrolling track should travel at G.v while they bear weight.
function lock(f, contact, step) {
  if (contact < .08) { f.locked = false; return; }
  const H = f.pivotH, T = f.pivotT;
  if (!f.locked) {
    H.copy(heel); T.copy(toe); f.locked = true; return;
  }
  H.z += step; T.z += step;
  const k = smooth(.5 + (heel.y - toe.y) * 11);
  const dx = (H.x - heel.x) * (1 - k) + (T.x - toe.x) * k;
  const dz = (H.z - heel.z) * (1 - k) + (T.z - toe.z) * k;
  const d2 = dx * dx + dz * dz;
  if (d2 > .16) { f.locked = false; return; }
  // During toe roll the ankle travels but the ball of the foot stays put.
  // Permit a gentle slip if an external script changes speed mid-stride.
  const slip = d2 > .0036 ? .06 / Math.sqrt(d2) : 1;
  H.x += dx * (slip - 1); H.z += dz * (slip - 1);
  T.x += dx * (slip - 1); T.z += dz * (slip - 1);
  f.target.x += dx * slip * contact; f.target.z += dz * slip * contact;
}
function speed(p, last, step) {
  const x = p.x - last.x, z = p.z - last.z - step;
  return x * x + z * z;
}

function place(f, st, h, terrain, blend, step, dt) {
  const q = st.Q[f.A], t = f.target, y = h.pos.y;
  heel.copy(f.heel).applyQuaternion(q).add(t);
  toe.copy(f.toe).applyQuaternion(q).add(t);
  const clearance = Math.min(heel.y, toe.y) - y;
  // At mid-swing a rolled toe may brush the snow before heel strike. A moving
  // sole must clear the surface instead of locking to a false contact there.
  const delta2 = Math.min(speed(heel, f.lastHeel, step), speed(toe, f.lastToe, step));
  const air = f.previous && dt > 0 ? smooth((Math.sqrt(delta2) / dt - .55) / (1.21 + .14 * h.spd)) : 0;
  f.previous = true; f.lastHeel.copy(heel); f.lastToe.copy(toe);
  const contact = blend * (1 - smooth((clearance - .008) / .038)) * (1 - air);
  const x = t.x, z = t.z;
  lock(f, contact, step);
  heel.x += t.x - x; heel.z += t.z - z;
  toe.x += t.x - x; toe.z += t.z - z;
  let a = y, b = y;
  if (terrain) {
    a = groundY(heel.x, heel.z); b = groundY(toe.x, toe.z);
    // A bridge edge or a ledge is not a ramp. Keep the clip on the support
    // surface chosen by character physics instead of stretching over a drop.
    if (Math.abs(a - y) > .18 || Math.abs(b - y) > .18 || Math.abs(b - a) > .13) a = b = y;
    else if (contact > .01) {
      const dx = toe.x - heel.x, dz = toe.z - heel.z, dist = Math.sqrt(dx * dx + dz * dz);
      if (dist > .12) {
        const ux = dx / dist, uz = dz / dist;
        const side = groundY((toe.x + heel.x) * .5 - uz * .096, (toe.z + heel.z) * .5 + ux * .096);
        const fore = clamp((b - a) / dist, -.43, .43);
        const cross = Math.abs(side - y) > .18 ? 0 : clamp((side - .5 * (a + b)) / .096, -.36, .36);
        normal.set((uz * cross - ux * fore) * contact, 1, (-ux * cross - uz * fore) * contact).normalize();
        q.premultiply(rotation.setFromUnitVectors(UP, normal));
        const hx = heel.x, hz = heel.z, tx = toe.x, tz = toe.z;
        heel.copy(f.heel).applyQuaternion(q).add(t);
        toe.copy(f.toe).applyQuaternion(q).add(t);
        // Both points have moved in XZ around the ankle. Reproject onto the
        // sampled plane to avoid a small penetration on steep grades.
        const gx = ux * fore - uz * cross, gz = uz * fore + ux * cross;
        a += (heel.x - hx) * gx + (heel.z - hz) * gz;
        b += (toe.x - tx) * gx + (toe.z - tz) * gz;
      }
    }
  }
  // Follow rises in the snow even during swing, but retain authored clearance.
  const correction = Math.max(a - heel.y, b - toe.y);
  const lift = Math.max(0, clearance, air * (.023 + .007 * Math.min(2, h.spd)));
  t.y += clamp(correction + (1 - contact) * lift, -.115, .17) * blend;
}

function swing(q, a, b, c, d) {
  from.subVectors(b, a).normalize(); to.subVectors(d, c).normalize();
  q.premultiply(rotation.setFromUnitVectors(from, to));
}

// At low speed the gait clip has no planted turning step. Pivot on the
// weight-bearing boot and swing the other one, then transfer the load.
// Lock in world space, except on the moving track, never on a vehicle.
function pivot(st,h,dt,blend){
  const feet=st.feet;
  if(!h.watchRunner||h.vault||h.stumble||h.stepOver>G.t||h.limp||h.sit||
     blend<.35||dt<=0||h.onGround&&G.v||h.spd>.58||Math.hypot(h.vel.x,h.vel.z)>.3){
    st.planted=false;return;
  }
  if(!st.planted){
    st.planted=true;st.swingBoot=-1;st.replant=0;
    for(const f of feet){
      (f.stand??=V3()).copy(f.target);
      (f.facing??=new THREE.Quaternion()).copy(st.Q[f.A]);
      f.yaw=st.legYaw;
    }
    return;
  }
  const left=feet[0],right=feet[1];
  const a=angDiff(left.yaw,st.legYaw),b=angDiff(right.yaw,st.legYaw);
  // Reset after a teleport or snap to cover. Never pull an IK target
  // across the body to make up for a large scripted displacement.
  if(left.stand.distanceToSquared(left.target)>.43**2||
     right.stand.distanceToSquared(right.target)>.43**2){st.planted=false;return;}
  if(st.swingBoot<0){
    const dl=Math.hypot(left.stand.x-left.target.x,left.stand.z-left.target.z);
    const dr=Math.hypot(right.stand.x-right.target.x,right.stand.z-right.target.z);
    if(Math.max(Math.abs(a),Math.abs(b))>.24||Math.max(dl,dr)>.083){
      st.swingBoot=Math.abs(a)-Math.abs(b)+dl-dr>.025?0:1;
      st.replant=0;
    }
  }
  st.replant=Math.min(1,st.replant+dt/.145);
  for(let i=0;i<2;i++){
    const f=feet[i],t=f.target,q=st.Q[f.A],land=st.swingBoot===i;
    const weight=land?smooth(st.replant):0;
    t.x+=(f.stand.x-t.x)*(1-weight)*blend;t.z+=(f.stand.z-t.z)*(1-weight)*blend;
    q.slerp(f.facing,(1-weight)*blend);
    if(land){
      t.y+=.066*Math.sin(Math.PI*st.replant)*blend;
      if(st.replant===1){
        f.stand.copy(t);f.facing.copy(q);f.yaw=st.legYaw;
        f.locked=false;st.swingBoot=-1;
      }
    }
  }
}

export function plantFeet(st, model, h, dt, drop, forward, ik) {
  const P = st.P, Q = st.Q, climb = h.climbLift || 0;
  const range = G.camera ? G.camera.position.distanceToSquared(h.pos) : 0;
  const blend = climb ? 0 : 1 - smooth((range - 196) / 480);
  if (blend <= .001 && !climb && Math.abs(drop) < .004 && !st.sink) {
    if (st.feet) st.feet[0].locked = st.feet[1].locked = false;
    st.planted=false;
    return;
  }
  const feet = st.feet ||= [foot(model, 0), foot(model, 1)];
  const terrain = blend > .001 && Math.abs(groundY(h.pos.x, h.pos.z) - h.pos.y) < .092;
  let sink = 0;
  for (let i = 0; i < 2; i++) {
    const f = feet[i], t = f.target.copy(P[f.A]);
    t.y += drop;
    if (climb) {
      const lift = Math.max(0, climb * (i ? -1 : 1));
      t.y += lift; t.addScaledVector(forward, .053 + lift * .59);
      f.locked = false;
    } else if (blend > .001) {
      place(f, st, h, terrain, blend, h.onGround ? G.v * dt : 0, dt);
      sink = Math.max(sink, t.distanceTo(P[f.T]) - f.thigh - f.shin + .003);
    } else f.locked = false;
    if(h.vault){
      const {axis,k}=h.vault;
      t.addScaledVector(axis,(i?.19:-.29)*k);
      t.y+=k*(i?.068:.131);
      f.locked=false;
    }else if(h.stepOver>G.t){
      const u=1-(h.stepOver-G.t)/.53,arc=Math.sin(Math.PI*clamp((u-i*.37)/.63,0,1));
      t.y+=.194*arc; t.addScaledVector(forward,arc*.12);f.locked=false;
    }
    if(h.limp&&Math.sign(h.limp)===(i?1:-1)){
      const drag=Math.abs(h.limp);
      t.addScaledVector(forward,-.067*drag);
      t.y=Math.max(h.pos.y+.079,t.y-.026*drag);
    }
    const trip=h.stumble;
    if(trip){
      // The sound leg reaches forward to arrest the fall. The trailing
      // boot clears the snow on the shorter, delayed recovery stride.
      const lead=(i?1:-1)===trip.side;
      const arc=lead?trip.lift:trip.step;
      const fore=arc*(lead?.145:.082)*trip.depth;
      const wide=(i?1:-1)*arc*(lead?.077:.046);
      t.x+=trip.x*fore-trip.z*wide;
      t.z+=trip.z*fore+trip.x*wide;
      t.y+=arc*(lead?.117:.068)*trip.depth;
      if(trip.palm){
        const brace=Math.min(1,1.4*trip.palm);
        t.addScaledVector(forward,lead?.055*brace:-.31*brace);
        t.y+=((h.pos.y+(lead?.105:.14))-t.y)*brace;
      }
      if(arc>.15||trip.palm>.1)f.locked=false;
    }
  }
  if(h.watchRunner)pivot(st,h,dt,blend);
  // Ease the pelvis down when the downhill ankle otherwise cannot reach.
  const prev = st.sink || 0;
  st.sink = prev + (Math.min(.057, sink) - prev) * (1 - Math.exp(-(sink > prev ? 29 : 13) * dt));
  if (st.sink < .0002) st.sink = 0;
  if (st.sink) for (let i = 0; i < P.length; i++) P[i].y -= st.sink;
  for (let i = 0; i < 2; i++) {
    const f = feet[i], { T, K, A } = f;
    if (P[A].distanceToSquared(f.target) < 1e-9) continue;
    from.subVectors(P[A], P[T]).normalize();
    pole.subVectors(P[K], P[T]).projectOnPlane(from).addScaledVector(forward, .024 + .72 * drop + .17 * !!climb);
    ik(P[T], f.target, f.thigh, f.shin, pole, knee, ankle);
    // Preserve the clip's original femur and shin twist at the solved joints.
    swing(Q[T], P[T], P[K], P[T], knee);
    swing(Q[K], P[K], P[A], knee, ankle);
    P[K].copy(knee); P[A].copy(ankle);
  }
}
