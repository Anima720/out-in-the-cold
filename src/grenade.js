import { G, THREE, rr, clamp } from './core.js';
import { Builder } from './geom.js';
import { M } from './mats.js';
import { screenAt,stunAt } from './field-screen.js';
import { screenModel } from './screen-models.js';
import { fragShell } from './frag-model.js';
import { rayProjectile, groundY, inGorge, rayGround } from './physics.js';
import { play } from './audio.js';
import { explodeAt } from './vehicles.js';
import { J } from './humans.js';

// Frag grenades (RGD-5) for the player and enemies. Simulated in the train frame:
// on the train they bounce off cars; on the ground they get carried away by the moving world.
export const NADES = [];
export function throwNade(pos, vel, owner,utility) {
  const g = new THREE.Group();
  const m=new THREE.Mesh(...(utility?screenModel(utility):fragShell()));
  m.castShadow=true;g.add(m);
  g.position.copy(pos); G.scene.add(g);
  const n = { g, utility, pos: g.position, vel: vel.clone(), fuse: owner === 'player' ? 3.0 : 2.8, owner, rest: false, onGround: false, warned: false, spin: new THREE.Vector3(rr(-12, 12), rr(-12, 12), rr(-12, 12)) };
  NADES.push(n);
  return n;
}

const _d = new THREE.Vector3(), _n = new THREE.Vector3();
export function updateNades(frameDt) {
  if (GL.length) updateGL(frameDt);
  for (let i = NADES.length - 1; i >= 0; i--) {
    const n = NADES[i];
    const dt=Math.min(frameDt,n.flightStart??frameDt);
    n.fuse-=n.fresh?dt:frameDt;
    if(n.flightStart!=null){n.flightStart=null;n.fresh=false;}
    if (n.anchor) {
      if (n.held || !n.rest || !n.anchor.owner.collider) { n.anchor=null; n.rest=false; }
      else n.pos.copy(n.anchor.local).applyMatrix4(n.anchor.node.matrixWorld);
    }
    if (n.held) { // in the player's hand (throw-back): rides along at the left hand, still burning
      const cam = G.camera; cam.getWorldDirection(_d);
      n.pos.copy(cam.position).addScaledVector(_d, 0.4); n.pos.y -= 0.1;
      if (n.fuse <= 0) { n.held = false; if (G.player) G.player.damage(200, n.pos.clone(), true); }
    }
    if (n.fuse <= 0) {
      if(n.utility){
        const p=n.pos.clone();p.y+=.17;
        if(n.utility==='smoke')screenAt(p,G.lvl===2?0:1);
        else stunAt(p);
        G.scene.remove(n.g);NADES.splice(i,1);continue;
      }
      if(n.owner==='player')G.survival?.hostiles?.strike(n.pos,7.5,365,false);
      explodeAt(n.pos.clone().setY(n.pos.y + 0.15), 1.0, 7.5, n.owner === 'player' ? 95 : 85);
      G.scene.remove(n.g); NADES.splice(i, 1);
      continue;
    }
    if (n.held) continue;
    if (!n.rest) {
      n.vel.y -= 19 * dt;
      const step = n.vel.length() * dt;
      if (step > 1e-5) {
        _d.copy(n.vel).normalize();
        const hit = rayProjectile(n.pos, _d, step, .035, null, .035);
        if (hit) {
          n.pos.addScaledVector(_d, Math.max(0, hit.t - (hit.mobile ? .0002 : .035)));
          const body=hit.mobile?.collider;
          _n.setScalar(0);
          if (body && body.frame===G.frame && frameDt>0) _n.copy(body.motion).divideScalar(frameDt);
          n.vel.sub(_n);
          const vn = n.vel.dot(hit.normal);
          n.vel.addScaledVector(hit.normal, -vn * 1.38); // restitution ~0.38
          n.vel.multiplyScalar(n.utility&&hit.normal.y>.72?.33:.72);
          if (Math.abs(vn) > 1.5) play('clink', { pos: n.pos, vol: Math.min(0.8, Math.abs(vn) / 8), ref: 4 });
          if (hit.normal.y > .7 && n.vel.length() < .6) {
            n.rest=true; n.vel.setScalar(0);
            if (body) {
              const node=hit.surface?.node || body.group;
              n.anchor={owner:hit.mobile,node,local:node.worldToLocal(n.pos.clone())};
            }
          } else n.vel.add(_n);
        } else n.pos.addScaledVector(n.vel, dt);
      }
      const gy = groundY(n.pos.x, n.pos.z) + 0.035;
      if (n.pos.y < gy && gy - n.pos.y < 2) {
        n.pos.y = gy; n.onGround = true;
        if (n.vel.y < -1.5) play('soft', { pos: n.pos, vol: 0.4, ref: 4 });
        if(n.utility)n.vel.multiplyScalar(.37);
        n.vel.y = Math.abs(n.vel.y) * 0.25;
        n.vel.x *= 0.6; n.vel.z += (G.v - n.vel.z) * 0.5;
      }
      n.g.rotation.x += n.spin.x * dt; n.g.rotation.y += n.spin.y * dt; n.g.rotation.z += n.spin.z * dt;
      n.spin.multiplyScalar(1 - dt * 1.5);
    }
    if (n.onGround && !n.rest) n.vel.z += (G.v - n.vel.z) * Math.min(1, dt * 3);
    if (n.rest && !n.anchor && n.pos.y < 0.5) n.pos.z += G.v * dt; // resting on the moving ground
    // enemies shout and scatter when a player grenade lands near them
    if (n.owner === 'player' && !n.warned && n.vel.length() < 4) {
      for (const e of G.enemies) {
        if (!e.h.alive) continue;
        if (e.h.j[J.P].distanceTo(n.pos) < 6.5) {
          n.warned = true;
          if (G.bark) G.bark('RU_03', e.h.pos, true);
          break;
        }
      }
    }
    if (n.owner === 'player' && n.warned) for (const e of G.enemies) if (e.h.alive && e.h.pos.distanceTo(n.pos) < 6) e.flee = { from: n.pos, t: 2.2 };
  }
}

export function clearNades() { for (const n of NADES) G.scene.remove(n.g); NADES.length = 0; for (const r of GL) G.scene.remove(r.g); GL.length = 0; }

// ---------- 40 mm underbarrel grenades (M203 / GP-25): ballistic, arm after ~6 m, explode on impact
export const GL = [];
let GLGEO = null;
export function fireGL(pos, vel) {
  if (!GLGEO) { const b = new Builder(); b.cyl(0, 0, 0.0, 0.02, 0.02, 0.05, 'gunW', 0xffffff, Math.PI / 2, 0, 0, 10); b.sphere(0, 0, -0.03, 0.02, 'pOlive', 0xffffff, 1, 1, 1.2, 10); GLGEO = []; for (const [k] of b.parts) GLGEO.push([b.geometry(k), M[k]]); }
  const g = new THREE.Group(); for (const [ge, mat] of GLGEO) g.add(new THREE.Mesh(ge, mat));
  g.position.copy(pos); G.scene.add(g);
  GL.push({ g, pos: g.position, vel: vel.clone(), dist: 0, life: 0, smoke: 0 });
}
const _gd = new THREE.Vector3(), _gp = new THREE.Vector3();
function updateGL(dt) {
  for (let i = GL.length - 1; i >= 0; i--) {
    const r = GL[i]; r.life += dt;
    r.vel.y -= 9.8 * dt;
    const step = r.vel.length() * dt; _gd.copy(r.vel).normalize();
    let hit = rayProjectile(r.pos, _gd, step, .02), t = hit ? hit.t : step + 1;
    const hg = rayGround(r.pos, _gd, Math.min(step, t)); if (hg && hg.t < t) { hit = hg; t = hg.t; }
    let person=null;
    for (const h of G.humans) { // direct hit on a person
      if (!h.alive || h.faction === 'us' || h.hidden) continue;
      _gp.copy(h.j[J.P]); _gp.y += 0.2;
      const ox = _gp.x - r.pos.x, oy = _gp.y - r.pos.y, oz = _gp.z - r.pos.z, along = ox * _gd.x + oy * _gd.y + oz * _gd.z;
      if (along < -.3 || along > step || along>=t) continue;
      const px = ox - _gd.x * along, py = oy - _gd.y * along, pz = oz - _gd.z * along;
      if (px * px + py * py * 0.35 + pz * pz < 0.45 * 0.45) { hit = { t: Math.max(0, along) }; t = hit.t; person=h; }
    }
    if (person && r.dist>1) person.hurt(160, _gd, 'torso', J.P, {force:10});
    if (hit || r.life > 8) {
      if (hit) r.pos.addScaledVector(_gd, Math.max(0, t - 0.05));
      if (hit && r.dist + t > 6) {
        G.survival?.hostiles?.strike(r.pos,7,560,false);
        explodeAt(r.pos.clone(), 1.05, 7, 105);
      }
      else if (hit) { play('clink', { pos: r.pos, vol: 0.7, ref: 4, rate: 0.7 }); play('thud', { pos: r.pos, vol: 0.5, ref: 4 }); G.fx.impact(r.pos, hit.normal || _gd.clone().negate(), 'soft'); } // dud: not armed yet
      G.scene.remove(r.g); GL.splice(i, 1); continue;
    }
    r.pos.addScaledVector(r.vel, dt); r.dist += step;
    r.g.lookAt(_gp.copy(r.pos).sub(r.vel));
    if ((r.smoke -= dt) <= 0) { r.smoke = 0.03; G.fx.alpha.spawn(r.pos.x, r.pos.y, r.pos.z, rr(-0.2, 0.2), rr(-0.1, 0.3), rr(-0.2, 0.2), { life: rr(0.5, 0.9), size: 0.08, grow: 3, c: [0.82, 0.82, 0.83], alpha: 0.28, wind: 0.6 }); }
  }
}

// enemy throw: ballistic arc landing near the target, flight time T
export function lobAt(from, target, T = 1.2) {
  const v = new THREE.Vector3().subVectors(target, from).multiplyScalar(1 / T);
  v.y += 0.5 * 19 * T;
  return v;
}
