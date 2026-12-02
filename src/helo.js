// Part 4 "最后阵地": two Mi-8 transports come in from the north, flare into a hover outside the fence and put their squads
// down by fast-rope, one man after another on each of two ropes (side door, rear clamshell), then climb away.
// Only heavy fire hurts them: the roof DShK, RPG rockets, the Igla. Rifle rounds spark off and a hint says what will work.
// A transport that loses its hp autorotates down in a smoking spin and burns; men still high on a rope fall with it.
import { G, THREE, rr, clamp, damp, lerp, smooth, angDiff, fwdYaw, yawOf } from './core.js';
import { Builder, mat4, rbox } from './geom.js';
import { vehMats, explodeAt, hindMesh } from './vehicles.js';
import { raySphere } from './physics.js';
import { play, loop } from './audio.js';
import { HUD } from './hud.js';
import { ground5 } from './station.js';
import { Raider } from './raider.js';
import { handover } from './assault.js';
import { J } from './humans.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _a = V(), _b = V(), _c = V(), _d = V(), _e = V(), _q = new THREE.Quaternion(), UP = V(0, 1, 0);
export const HE = { list: [], hintT: -99 };
G.helos = HE.list;

// ---------- Mi-8 "Hip" (local: -z forward, x right) ----------
function mi8Mesh() {
  const m = vehMats(), g = new THREE.Group(), b = new Builder();
  const C1 = 0x55603f, C2 = 0x6c7254, BEL = 0x8b979e, DK = 0x26282a, H = Math.PI / 2;
  b.add(rbox(2.5, 2.35, 7.0, 0.55), 'paint', C1, mat4(0, 0, 0));                                   // cabin
  b.add(rbox(2.3, 0.45, 6.4, 0.2), 'paint', BEL, mat4(0, -1.05, 0.1));                              // belly
  b.cyl(0, -0.08, -4.3, 1.22, 0.95, 1.7, 'paint', C1, H, 0, 0, 16);                                 // nose section
  b.sphere(0, -0.18, -5.12, 0.98, 'paint', C1, 1, 0.9, 0.7, 16);                                    // nose cap
  b.sphere(0, 0.22, -4.95, 0.86, 'glass', 0, 1.06, 0.72, 0.78, 16);                                 // glazed nose
  b.sphere(0, -0.62, -5.35, 0.42, 'glass', 0, 1.2, 0.5, 0.6, 12);                                   // chin windows
  for (const sx of [-1, 1]) {
    b.boxC(sx * 1.2, 0.38, -4.1, 0.06, 0.62, 1.05, 'glass', 0);                                     // cockpit side windows
    for (let i = 0; i < 5; i++) if (!(sx > 0 && i < 2)) b.cyl(sx * 1.255, 0.42, -2.35 + i * 1.08, 0.19, 0.19, 0.05, 'glass', 0, 0, 0, H, 14); // portholes
    b.add(new THREE.CapsuleGeometry(0.5, 2.5, 4, 12), 'paint', C2, mat4(sx * 1.58, -0.62, -0.5, H, 0, 0)); // external tanks
    b.cyl(sx * 1.58, -0.62, -2.28, 0.18, 0.18, 0.05, 'dark', DK, H, 0, 0, 10);
    b.cyl(sx * 0.52, 1.52, -3.35, 0.38, 0.42, 0.25, 'dark', 0x141414, H, 0, 0, 14);                 // engine intakes
    b.cyl(sx * 1.08, 1.45, 1.4, 0.26, 0.3, 0.7, 'dark', 0x1e1d1b, H, 0, sx * 0.5, 10);              // exhausts
    // main gear: strut + wheel
    b.cyl(sx * 1.55, -1.45, 1.0, 0.07, 0.07, 1.0, 'dark', DK, 0, 0, sx * 0.7, 6);
    b.cyl(sx * 1.92, -1.85, 1.0, 0.37, 0.37, 0.24, 'dark', 0x161616, 0, 0, H, 14);
  }
  b.add(rbox(1.9, 0.9, 5.2, 0.38), 'paint', C1, mat4(0, 1.55, -0.6));                               // engine / gearbox hump
  b.cyl(0, 2.15, -0.3, 0.24, 0.3, 0.6, 'dark', DK, 0, 0, 0, 10);                                    // rotor mast
  b.boxC(1.258, 0.0, -2.1, 0.03, 1.72, 1.28, 'dark', 0x0a0a0a);                                     // open side door (dark interior)
  b.boxC(1.34, 0.0, -0.72, 0.05, 1.72, 1.28, 'paint', C2);                                          // door slid back
  b.boxC(1.36, 0.9, -1.4, 0.06, 0.05, 2.7, 'dark', DK);                                             // door rail
  b.boxC(0, -0.05, 3.56, 2.3, 2.05, 0.3, 'paint', C2);                                              // clamshell
  b.boxC(0, -0.05, 3.73, 0.05, 2.0, 0.05, 'dark', DK);
  b.cyl(0, 0.58, 7.7, 0.32, 0.78, 8.3, 'paint', C1, H - 0.035, 0, 0, 12);                           // tail boom (thin end aft)
  b.boxC(0, 1.85, 11.45, 0.18, 2.6, 1.35, 'paint', C1, -0.35);                                      // fin
  b.boxC(0, 3.02, 11.85, 0.2, 0.32, 0.5, 'paint', 0x8f2a22, -0.35);                                 // red tip
  b.boxC(0, 0.52, 10.85, 2.8, 0.08, 0.72, 'paint', C1);                                             // stabilizer
  for (const sx of [-0.35, 0.35]) { b.cyl(sx, -1.6, -4.0, 0.05, 0.05, 0.7, 'dark', DK, 0, 0, 0, 6); b.cyl(sx, -1.92, -4.0, 0.25, 0.25, 0.18, 'dark', 0x161616, 0, 0, H, 12); }
  b.sphere(0, -0.98, -1.2, 0.18, 'light', 0);                                                       // belly beacon
  b.build(m, g);
  const rotor = new THREE.Group(); rotor.position.set(0, 2.48, -0.3);
  const rb = new Builder();
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; rb.add(new THREE.BoxGeometry(0.5, 0.07, 10.4), 'dark', 0x1d1f1c, mat4(Math.sin(a) * 5.3, 0, Math.cos(a) * 5.3, 0, a, 0)); }
  rb.cyl(0, 0, 0, 0.45, 0.45, 0.32, 'dark', 0x2b2b2b, 0, 0, 0, 12);
  rb.build(m, rotor);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(10.6, 48).rotateX(-Math.PI / 2), m.blur); disc.position.y = 0.02; rotor.add(disc);
  g.add(rotor);
  const tail = new THREE.Group(); tail.position.set(-0.3, 2.35, 11.7);
  const tb = new Builder();
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; tb.add(new THREE.BoxGeometry(0.06, 1.9, 0.24), 'dark', 0x1d1f1c, mat4(0, Math.cos(a) * 0.95, Math.sin(a) * 0.95, a, 0, 0)); }
  tb.build(m, tail);
  g.add(tail);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.userData = { rotor, tail };
  return g;
}
// rope anchors (local): beam over the side door, and the clamshell sill
const ANCH = [V(1.55, 0.95, -2.1), V(0, -1.05, 3.85)];
const ROPE_MAT = new THREE.MeshStandardMaterial({ color: 0x2a2620, roughness: 0.95 });
// A hidden Mi-8 (with a rope) sits in the scene graph from the start of the level so the shader warm-up compiles its
// paint, glazing and rotor blur under the station's lighting; otherwise the first frame they appear in would hitch.
export function prewarmHelo() {
  if (HE.tpl) { if (!HE.tpl.parent) G.scene.add(HE.tpl); return; }
  HE.tpl = mi8Mesh(); HE.tpl.visible = false;
  HE.tpl.add(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1, 6), ROPE_MAT));
  HE.tpl.add(hindMesh()); // the Hind's gun run comes at 80%: same reason
  G.scene.add(HE.tpl);
}

class TroopHelo {
  constructor(o) {
    this.isHelo = true; this.heavyOnly = true; this.maxHp = 4200; this.hp = this.maxHp; this.dead = false; this.crashing = false; this.removed = false;
    this.pos = V(...o.from); this.vel = V(0, 0, 32); this.yaw = Math.PI; this.pitch = 0; this.roll = 0; this.t = 0; this.stT = 0;
    this.hover = V(o.hover[0], ground5(o.hover[0], o.hover[1]) + 11.5, o.hover[1]); this.leave = V(...o.leave);
    this.delay = o.delay || 0; this.state = 'wait'; this.troops = o.troops; this.exited = 0; this.landed = 0; this.next = [0.6, 1.4]; this.onRope = [];
    this.smokeT = 0; this.ropeK = 0; this.label = o.label;
    this.group = mi8Mesh(); this.group.visible = false; G.scene.add(this.group);
    this.ropes = ANCH.map(() => { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1, 6).translate(0, -0.5, 0), ROPE_MAT); r.visible = false; G.scene.add(r); return r; });
    this.snd = null;
    HE.list.push(this);
  }
  anchor(i, out) { return out.copy(ANCH[i]).applyMatrix4(this.group.matrixWorld); }
  rayTest(o, d, max) {
    if (!this.group.visible || this.removed) return null;
    if (raySphere(o, d, this.pos, 12, max) < 0) return null;
    let best = null;
    for (const [x, y, z, r] of PTS) {
      _e.set(x, y, z).applyMatrix4(this.group.matrixWorld);
      const t = raySphere(o, d, _e, r, best ? best.t : max);
      if (t >= 0 && (!best || t < best.t)) best = { t, part: 'body' };
    }
    if (best) { best.point = V().copy(o).addScaledVector(d, best.t); best.normal = V().copy(d).negate(); best.mat = 'metal'; }
    return best;
  }
  hurt(dmg, dir, part, joint, opt = {}) {
    if (this.dead || !this.group.visible) return false;
    if (!opt.heavy) { // armour: rounds spark off; tell the player what does work (not more than every 6 s)
      if (Math.random() < 0.3) play('ricochet', { pos: this.pos, vol: 0.5, ref: 20 });
      if (G.real - HE.hintT > 6) { HE.hintT = G.real; HUD.toast('步枪打不穿运输直升机，改用楼顶 DShK 重机枪或 RPG'); }
      return false;
    }
    this.hp -= dmg;
    if (Math.random() < 0.35) play('metal', { pos: this.pos, vol: 1.0, ref: 25 });
    if (this.hp <= 0) { this.crash(); return true; }
    return false;
  }
  crash() {
    if (this.dead) return;
    this.dead = this.crashing = true; this.spin = 0.4; this.vel.multiplyScalar(0.6); this.vel.y = Math.min(this.vel.y, 1);
    play('explosion', { pos: this.pos, vol: 1.6, ref: 60, roll: 0.5, rev: 0.6, prio: true });
    G.fx.explosion(this.pos.clone().add(_e.set(0.6, 1.4, 1.2)), 1.8, {});
    HUD.toast(this.label ? `${this.label}被击落！` : '运输直升机被击落！'); G.p5HeloDown?.();
    for (const r of this.onRope) { const h = r.h; if (h.alive && r.rope && h.pos.y - ground5(h.pos.x, h.pos.z) > 3) { r.rope.fall = true; } }
    this.troops = this.exited; // nobody else comes out
  }
  update(dt) {
    if (this.removed) return;
    this.t += dt; this.stT += dt;
    if (this.state === 'wait') { if (this.t < this.delay) return; this.state = 'in'; this.stT = 0; this.group.visible = true; this.snd = loop('heli', { pos: this.pos, vol: 1.5, ref: 32, roll: 0.6, rev: 0.25 }); }
    if (this.crashing) return this.crashUpdate(dt);
    let maxSp = 38, k = 0.55;
    const face = _c;
    if (this.state === 'in') {
      _d.subVectors(this.hover, this.pos); const L = _d.length();
      face.copy(L > 45 ? this.hover : _b.set(0, this.hover.y, 0));      // nose toward the station on the final approach
      maxSp = L > 60 ? 38 : 9 + L * 0.48; k = 0.7;
      if (L < 1.6 && this.vel.length() < 1.6) { this.state = 'hover'; this.stT = 0; }
      _a.copy(this.hover);
    } else if (this.state === 'hover') {
      _a.copy(this.hover).add(_b.set(Math.sin(this.t * 0.7) * 0.6, Math.sin(this.t * 1.1) * 0.35, Math.cos(this.t * 0.5) * 0.5));
      face.set(0, this.hover.y, 0); maxSp = 3; k = 1.2;
      this.ropeK = Math.min(1, this.ropeK + dt / 1.1);
      if (this.ropeK >= 1) this.unload(dt);
      // a crew that cannot get everyone down in time (the yard is full) pulls out with the rest still aboard
      if (this.stT > 38 && this.landed >= this.exited) this.troops = this.exited;
      if (this.exited >= this.troops && this.landed >= this.troops && this.stT > 3) { this.state = 'leave'; this.stT = 0; this.dropRopes = 1.2; }
    } else { // leave: climb out to the side and away
      _a.copy(this.leave); face.copy(this.leave); maxSp = 45; k = 0.4;
      if (this.pos.distanceTo(this.leave) < 40 || this.stT > 30) return this.remove();
    }
    _d.subVectors(_a, this.pos).multiplyScalar(k); if (_d.length() > maxSp) _d.setLength(maxSp);
    const flare = clamp((this.vel.length() - _d.length()) * 0.035, 0, 0.28); // braking into the hover: nose up
    this.vel.lerp(_d, Math.min(1, dt * 1.1));
    this.pos.addScaledVector(this.vel, dt);
    _d.subVectors(face, this.pos);
    this.yaw += clamp(angDiff(this.yaw, Math.atan2(-_d.x, -_d.z)), -0.9 * dt, 0.9 * dt);
    const fwd = fwdYaw(this.yaw, _e), fa = this.vel.dot(fwd), sa = this.vel.x * Math.cos(this.yaw) - this.vel.z * Math.sin(this.yaw);
    this.pitch = damp(this.pitch, clamp(-fa * 0.0075 + flare, -0.3, 0.32), 1.8, dt);
    this.roll = damp(this.roll, clamp(-sa * 0.01, -0.35, 0.35), 1.8, dt);
    this.pose(dt);
    this.ropeUpdate(dt);
    this.damageFx(dt);
  }
  pose(dt) {
    this.group.position.copy(this.pos);
    this.group.rotation.set(this.pitch, this.yaw, this.roll, 'YXZ');
    this.group.updateMatrixWorld(true);
    this.group.userData.rotor.rotation.y += dt * 22;
    this.group.userData.tail.rotation.x += dt * 60;
    if (this.snd) this.snd.setPos(this.pos);
    // rotor wash: snow kicked up under a low helicopter
    const gy = ground5(this.pos.x, this.pos.z), hgt = this.pos.y - gy;
    if (hgt < 22 && Math.random() < dt * 30 * (1 - hgt / 22)) {
      const a = Math.random() * 6.28, rr0 = rr(2, 9);
      G.fx.alpha.spawn(this.pos.x + Math.cos(a) * rr0, gy + 0.3, this.pos.z + Math.sin(a) * rr0, Math.cos(a) * rr(4, 9), rr(0.5, 2), Math.sin(a) * rr(4, 9),
        { life: rr(1.2, 2.2), size: rr(1.2, 2.4), grow: 3, c: [0.86, 0.89, 0.92], alpha: 0.42, drag: 1.4, wind: 0.6, fadeIn: 0.1 });
    }
  }
  ropeUpdate(dt) {
    const show = (this.state === 'hover' || this.dropRopes > 0) && !this.crashing;
    if (this.dropRopes > 0) this.dropRopes -= dt;
    for (let i = 0; i < 2; i++) {
      const r = this.ropes[i]; r.visible = show;
      if (!show) continue;
      this.anchor(i, _a); const gy = ground5(_a.x, _a.z), L = Math.max(0.1, (_a.y - gy + 0.4) * (this.state === 'hover' ? this.ropeK : 1));
      r.position.copy(_a); r.scale.set(1, L, 1);
      r.rotation.set(Math.sin(this.t * 1.7 + i) * 0.02, 0, Math.cos(this.t * 1.3 + i) * 0.02);
      if (this.state !== 'hover') r.position.y -= (1.2 - this.dropRopes) * 6; // released: the ropes fall away
    }
  }
  unload(dt) {
    if (this.exited >= this.troops) return;
    const cap = G.p5EnemyLimit?.() ?? 16;
    for (let i = 0; i < 2; i++) {
      if ((this.next[i] -= dt) > 0 || this.exited >= this.troops) continue;
      let n = 0; for (const e of G.enemies) if (e.h.alive) n++;
      if (n >= cap + 2) { this.next[i] = 0.5; continue; }            // the next man waits in the door until there is room (ropers get a little slack over the cap)
      this.next[i] = rr(1.25, 1.6);
      this.exited++; this.spawnRoper(i);
    }
  }
  spawnRoper(i) {
    this.anchor(i, _a);
    const r = new Raider(_a.x, _a.z, { maxTier: 2 });
    r.freeSpot(); r.path.length = 0; r.active = false;
    const h = r.h; h.noCrowd = true; h.noWeapon = true;
    _b.set(0, _a.y, 0).sub(_a).setY(0).normalize();                    // face in toward the helicopter's centre line
    _d.copy(this.pos).sub(_a).setY(0); if (_d.lengthSq() > 0.01) _b.copy(_d.normalize());
    h.yaw = Math.atan2(-_b.x, -_b.z);
    h.grips = { R: V(), L: V() };
    r.rope = { he: this, i, st: 'slide', t: 0, v: 0.6, y: _a.y - 1.85, off: _b.clone().multiplyScalar(-0.2) };
    r.ride = { st: 'rope', drv: false, v: null };
    r.update = (dt) => ropeStep(r, dt);
    h.pos.set(_a.x + r.rope.off.x, r.rope.y, _a.z + r.rope.off.z); h.firstPose = true;
    this.onRope.push(r);
    play('rustle', { pos: _a, vol: 0.5, ref: 10, rate: 0.8 });
  }
  damageFx(dt) {
    const k = this.hp / this.maxHp;
    if (k > 0.7) return;
    if ((this.smokeT -= dt) > 0) return;
    this.smokeT = k < 0.4 ? 0.03 : 0.08;
    _e.set(0.7, 1.55, 1.2).applyMatrix4(this.group.matrixWorld);
    G.fx.smoke(_e, { size: k < 0.4 ? 1.1 : 0.7, grow: 4, life: 3, color: k < 0.4 ? 0x141312 : 0x4a4a4a, alpha: 0.6, vy: 0, wind: 1 });
    if (k < 0.4 && Math.random() < 0.6) G.fx.add.spawn(_e.x, _e.y, _e.z, 0, 0.5, 0, { life: 0.25, size: 0.9, c: [1, 0.55, 0.2], alpha: 0.9, wind: 1 });
  }
  crashUpdate(dt) {
    if (this.wreckT !== undefined) { // burning on the ground
      this.wreckT += dt;
      if ((this.smokeT -= dt) <= 0 && this.wreckT < 40) {
        this.smokeT = 0.12; _e.copy(this.pos).add(_b.set(rr(-2, 2), 1.2, rr(-2, 3)));
        G.fx.smoke(_e, { size: 1.6, grow: 5, life: 5, color: 0x161514, alpha: 0.55, vy: 1.6, wind: 1 });
        if (Math.random() < 0.7) G.fx.add.spawn(_e.x, _e.y - 0.6, _e.z, rr(-0.5, 0.5), rr(0.5, 2), rr(-0.5, 0.5), { life: 0.5, size: 1.3, c: [1, 0.5, 0.15], alpha: 0.9, wind: 1 });
      }
      if (this.snd && this.wreckT > 1) { this.snd.stop(); this.snd = null; }
      return;
    }
    this.t += dt;
    this.spin = Math.min(4.2, this.spin + dt * 2.2);
    this.yaw += this.spin * dt;
    this.vel.y -= 8.5 * dt; this.vel.x *= 1 - dt * 0.4; this.vel.z *= 1 - dt * 0.4;
    this.pos.addScaledVector(this.vel, dt);
    this.roll = damp(this.roll, 0.5, 1.4, dt); this.pitch = damp(this.pitch, 0.2, 1.4, dt);
    this.pose(dt * 0.7);
    this.ropeUpdate(dt);
    this.smokeT -= dt;
    if (this.smokeT <= 0) {
      this.smokeT = 0.03; _e.set(0.7, 1.5, 1.2).applyMatrix4(this.group.matrixWorld);
      G.fx.smoke(_e, { size: 1.3, grow: 5, life: 4, color: 0x121110, alpha: 0.7, vy: 0, wind: 1 });
      G.fx.add.spawn(_e.x, _e.y, _e.z, rr(-1, 1), rr(0, 2), rr(-1, 1), { life: 0.35, size: 1.4, c: [1, 0.5, 0.15], alpha: 1, wind: 1 });
    }
    const gy = ground5(this.pos.x, this.pos.z);
    if (this.pos.y < gy + 1.9) {
      this.pos.y = gy + 1.9; this.vel.set(0, 0, 0);
      this.roll = 0.42; this.pitch = 0.12; this.pose(0);
      this.group.userData.rotor.visible = false; // blades shed on impact
      explodeAt(this.pos.clone(), 3.4, 14, 95);
      for (let i = 0; i < 3; i++) setTimeout(() => G.fx?.explosion?.(this.pos.clone().add(V(rr(-4, 4), rr(0, 3), rr(-4, 4))), 1.6, {}), 250 + i * 320);
      play('crash_big', { pos: this.pos, vol: 1.8, ref: 50, roll: 0.5, rev: 0.6 });
      this.group.traverse((o) => { if (o.isMesh && o.material && o.material.color && !o.material.userData.charred) { o.material = o.material.clone(); o.material.color.multiplyScalar(0.35); o.material.userData.charred = true; } });
      this.wreckT = 0; this.smokeT = 0;
    }
  }
  remove() {
    if (this.removed) return;
    this.removed = true; G.scene.remove(this.group); for (const r of this.ropes) G.scene.remove(r);
    if (this.snd) { this.snd.stop(); this.snd = null; }
    for (const r of this.onRope) if (r.rope && r.rope.st !== 'done' && r.h.alive) { r.h.remove(); const k = G.enemies.indexOf(r); if (k >= 0) G.enemies.splice(k, 1); }
    const i = HE.list.indexOf(this); if (i >= 0) HE.list.splice(i, 1);
  }
}
// hit spheres along the fuselage (local)
const PTS = [[0, 0, -4.6, 1.2], [0, 0.1, -2.3, 1.45], [0, 0.1, 0, 1.45], [0, 0.1, 2.3, 1.45], [0, 1.5, -0.6, 1.0], [0, 0.6, 5.5, 0.7], [0, 0.65, 8.5, 0.5], [0, 1.8, 11.4, 0.8], [1.58, -0.62, -0.5, 0.6], [-1.58, -0.62, -0.5, 0.6]];

// One man on the rope: slides hands-over-head (gloves on the rope, legs together), brakes near the ground, lands in a crouch,
// then becomes a normal raider. If the helicopter is shot down while he is still high, he lets go.
function ropeStep(r, dt) {
  const h = r.h, d = r.rope, he = d.he;
  if (d.st === 'done') return;
  if (!h.alive || h.removed) { d.st = 'done'; he.landed++; return; }
  d.t += dt;
  const gy = ground5(h.pos.x, h.pos.z);
  if (d.st === 'slide') {
    if (d.fall || he.removed) { // let go: a short drop, the landing hurts
      d.v += 9.8 * dt; h.pos.y -= d.v * dt; h.grips = null;
      if (h.pos.y <= gy) { h.pos.y = gy; h.hurt(d.v > 9 ? 500 : 45, _d.set(0, -1, 0), 'torso', J.P, { force: 4 }); land(r); }
      return;
    }
    he.anchor(d.i, _a);
    const left = h.pos.y - gy;
    d.v = left > 2.6 ? Math.min(5.2, d.v + 8 * dt) : Math.max(1.1, d.v - 14 * dt);
    h.pos.x = _a.x + d.off.x; h.pos.z = _a.z + d.off.z; h.pos.y = Math.max(gy, h.pos.y - d.v * dt);
    h.vel.set(0, 0, 0); h.crouchT = 0.12; h.aimTarget = 0;
    // gloves on the rope above the head, the rope swaying a little with the helicopter
    h.grips.R.set(_a.x, h.pos.y + 1.86, _a.z); h.grips.L.set(_a.x, h.pos.y + 1.62, _a.z);
    if (h.pos.y <= gy + 0.01) land(r);
  } else if (d.st === 'land') {
    h.vel.set(0, 0, 0);
    if (d.t > 0.15) h.crouchT = 0.15;
    if (d.t > 0.45) { d.st = 'done'; he.landed++; h.noWeapon = false; handover(r); }
  }
}
function land(r) {
  const h = r.h, d = r.rope;
  d.st = 'land'; d.t = 0; h.grips = null; h.crouchT = 0.6; h.pos.y = ground5(h.pos.x, h.pos.z); h.firstPose = true;
  play('step_snow', { pos: h.pos, vol: 0.5, ref: 4 });
}

// ---------- hooks for part5.js ----------
// both transports: in from the north, hovering either side of the gate, 5 men each
export function sendHelos() {
  new TroopHelo({ from: [-90, 70, -330], hover: [-19, -47], leave: [-260, 80, -120], troops: 5, label: '西侧运输直升机' });
  new TroopHelo({ from: [80, 75, -360], hover: [21, -50], leave: [260, 85, -160], troops: 5, delay: 3.5, label: '东侧运输直升机' });
}
export function updateHelos(dt) { for (let i = HE.list.length - 1; i >= 0; i--) HE.list[i].update(dt); }
export function clearHelos() { for (const h of [...HE.list]) h.remove(); HE.list.length = 0; }
export const helosBusy = () => HE.list.some((h) => !h.dead && h.state !== 'leave');
