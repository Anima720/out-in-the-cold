// Sight is sampled from the current pose. AI decisions consume copies, never live player vectors.
// A report keeps the witness's original timestamp and cannot itself be relayed.
import { G, THREE } from './core.js';
import { screened } from './field-screen.js';
import { J } from './humans.js';
import { los, groundY, rayBoxes } from './physics.js';

const MEMORY = 6, REPORT = 2.4, RADIO = 26;
const v = () => new THREE.Vector3();
const _test = v(), _dir = v();
// During the two handoffs and the sortie the saved ground pose is not a target.
export const operatorAway = () => !!(G.survival && G.sortie);
export function clearContact(e) {
  e.observation=null;
  if(e.h)e.h.lookSweep=0;
  if(e.watch){e.watch.focus=null;e.h.watchTarget=null;e.watch.counter=null;}
  e.seen = e.seenLow = false;
  e.lastSeenT = -Infinity; e.losT = e.hiddenT = 0;
  e.contact = e.lob = e.suppPoint = e.downPoint = e.dtg = e.dodge = null;
  e.suppUntil = e.blockedAt = -Infinity;
  e.lastSeen?.set(0, 0, 0);
}

export function knownContact(e) {
  const c = e.contact;
  if(c?.operator && operatorAway())return null;
  return c && G.t >= c.at && G.t - c.at <= (c.shared ? REPORT : MEMORY) ? c : null;
}

function record(e) {
  return e.contact || (e.contact = { point: v(), foot: v(), anchor: v(), at: -Infinity, still: 0, shared: false });
}

function listen(e,away) {
  if (!e.h || e.downed || e.active === false || e.h.hidden || e.h.sit) return;
  let best = null, latest = e.contact?.at ?? -Infinity;
  for (const o of G.enemies) {
    const c = o.contact;
    if (!c || c.shared || o === e || c.at <= latest || G.t - c.at > 0.8 || c.at > G.t) continue;
    if(away && c.operator)continue;
    if (!o.h.alive || o.h.hidden || o.h.sit || o.downed || o.active === false || o.h.pos.distanceToSquared(e.h.pos) > RADIO * RADIO) continue;
    best = c; latest = c.at;
  }
  if (!best) return;
  const c = record(e);
  c.point.copy(best.point); c.foot.copy(best.foot); c.at = best.at;
  c.still = best.still; c.shared = true;
  if(e.watch)c.operator=best.operator;
}

// Vehicles pass themselves as 'ignore' to avoid seeing their own hull. They do not use infantry radio.
export function scanContact(e, dt, eye, range = Infinity, ignore = null, force = false) {
  let p = G.player;
  const away=e.watch && operatorAway();
  if(away && e.contact?.operator){
    // Discard only player-specific plans. Keep a burst aimed at a sentry
    // and any sightings of the defenders who are still on the ground.
    e.seen=e.seenLow=false; e.lastSeenT=-Infinity; e.losT=0;
    e.contact=e.lob=e.suppPoint=null;
  }
  e.losT = (e.losT || 0) - dt;
  if (force || e.losT <= 0 || (e.seen && !knownContact(e))) {
    // Stagger the regular checks. A shot, or a completed peek, always gets a fresh check.
    e.losT = (ignore ? 0.16 : 0.23) + (e.h?.phase % 1 || 0) * 0.065;
    if(G.storm>.25&&G.lvl===5)range=Math.min(range,91-46*G.storm);
    const clarity=G.survival?.front?.visibility??1;
    if(e.watch&&clarity<.995)range=Math.min(range,19+57*clarity);
    let visible = !away && p?.alive && !screened(eye,p.eye) && !e.h?.firstPose && eye.distanceToSquared(p.eye) < range * range
      && (los(eye, p.eye, ignore) ? p.eye : los(eye, p.chest, ignore) ? p.chest : null);
    // Only the station challenge installs this hook. The sighting still
    // goes through the common memory and radio rules below.
    if(e.watch?.findDefender&&!e.h.firstPose){
      const defender=e.watch.findDefender(e,eye,range,visible);
      e.h.watchTarget=defender;
      if(defender){p=defender;visible=defender.j[J.Ne];}
    }
    e.seen = !!visible;
    if (visible) {
      const c = record(e);
      if(e.watch)c.operator=p===G.player;
      const elapsed = G.t - c.at;
      if (c.shared || elapsed < 0 || elapsed > 0.65 || c.anchor.distanceToSquared(p.pos) > 6.25) {
        c.anchor.copy(p.pos); c.still = 0;
      } else c.still += elapsed;
      c.point.copy(visible); c.foot.copy(p.pos); c.at = e.lastSeenT = G.t;
      c.shared = false;
      if(p===G.player&&e.h?.watchRunner)observe(e,c);
      if (e.lastSeen) e.lastSeen.copy(visible);
    } else if (!ignore && p?.alive) listen(e,away);
  }
  e.hiddenT = e.seen ? 0 : (e.hiddenT || 0) + dt;
  return knownContact(e);
}

// Keep one local firing position. A witness must actually see successive
// volleys. A copied report, unseen shot, or old player position is not a fix.
function observe(e,c){
  const t=G.lastShotT;
  if(!(t>=0)||G.t<t||G.t-t>.24)return;
  let o=e.observation;
  if(o&&t<=o.at)return;
  if(!o||G.t-o.at>12||o.point.distanceToSquared(c.point)>2.8**2){
    e.observation={point:c.point.clone(),at:t,first:t,volleys:1};
    return;
  }
  // Count separated bursts, never individual pellets or rendered frames.
  if(t-o.at>.68||t-o.first>1.75*o.volleys)o.volleys++;
  o.at=t;o.point.copy(c.point);
}

// Test a friend's actual vertical extent, including crouching and downed soldiers.
// No allocations or world raycasts on the firing path.
function crosses(from, to, p, height, radius) {
  const dx = to.x - from.x, dz = to.z - from.z, len2 = dx * dx + dz * dz;
  if (len2 < 1e-5) return false;
  const x = p.x - from.x, z = p.z - from.z;
  const u = (x * dx + z * dz) / len2;
  if (u <= 0 || u >= 1) return false;
  const y = from.y + (to.y - from.y) * u - p.y;
  return y > -0.05 && y < height && (x - dx * u) ** 2 + (z - dz * u) ** 2 < radius * radius;
}

export function friendlyInLine(shooter, from, to) {
  for (const o of G.enemies) {
    const h = o.h;
    if (h === shooter || !h.alive || h.hidden || h.removed) continue;
    if (crosses(from, to, h.pos, o.downed ? 0.6 : 1.85 - (h.crouch || 0) * 0.43, o.jugg ? 0.54 : 0.44)) return true;
  }
  return false;
}

// A crossing ally should just delay one shot. Repeated obstruction asks for a new lane.
export function blockedAgain(e) {
  const repeat = G.t - (e.blockedAt ?? -Infinity) <= 2.4;
  e.blockedAt = repeat ? -Infinity : G.t;
  return repeat;
}

export function claimedByOther(e, spot) {
  const owner = spot.used;
  return !!owner && owner !== e && owner.h.alive && !owner.downed && G.enemies.includes(owner);
}
export function available(e, spot) {
  if (claimedByOther(e, spot)) return false;
  for (const o of G.enemies) {
    if (o === e || !o.h.alive || o.h.hidden) continue;
    const p = o.h.pos;
    if ((p.x - spot.x) ** 2 + (p.z - spot.z) ** 2 < 1.15) return false;
    const dest = o.state === 'move' ? o.dest : o.spot;
    if (!o.downed && dest && (dest.x - spot.x) ** 2 + (dest.z - spot.z) ** 2 < 1.15) return false;
  }
  return true;
}

// Rank only a short list geometrically. A wall with no firing angle is poor cover.
// The train supplies the deck elevation, which differs from the world ground underneath.
export function chooseCover(e, candidates, target, deck) {
  if (!candidates.length) return null;
  candidates.sort((a, b) => a.score - b.score);
  if (!target) return candidates[0].spot;
  let best = null, cost = Infinity;
  for (let i = 0; i < Math.min(3, candidates.length); i++) {
    const { spot, score } = candidates[i];
    const y = deck ?? groundY(spot.x, spot.z);
    const eye = _test.set(spot.x, y + 1.6, spot.z);
    let s = score;
    if (!los(eye, target.point)) s += 8;
    else if (friendlyInLine(e.h, eye, target.point)) s += 6;
    eye.setY(y + 0.92);
    const distance = _dir.subVectors(target.point, eye).length();
    if (rayBoxes(eye, _dir.normalize(), Math.min(distance, 3), true)) s -= 4;
    eye.setY(y);
    for (const o of G.enemies) {
      if (o === e || !o.h.alive || !o.contact || (o.state !== 'aim' && o.state !== 'fire' && o.state !== 'supp')) continue;
      const line = o.state === 'supp' ? o.suppPoint : o.contact.point;
      if (line && crosses(_dir.copy(o.h.pos).setY(o.h.pos.y + 1.4), line, eye, 1.9, 0.72)) { s += 8; break; }
    }
    if (s < cost) { cost = s; best = spot; }
  }
  return best;
}

// Pick a short walkable escape, away from the explosive and out of dead ends.
// Retain the direction between checks so a rolling grenade cannot flip it every frame.
export function escapePoint(e, grenade) {
  const h = e.h, p = h.pos;
  if (e.dodge === grenade && G.t < e.dodgeUntil && p.distanceToSquared(e.escape) > 0.35) return e.escape;
  e.dodge = grenade; e.dodgeUntil = G.t + 0.38;
  const to = e.escape || (e.escape = v());
  const dx = p.x - grenade.pos.x, dz = p.z - grenade.pos.z;
  const base = dx * dx + dz * dz > 0.001 ? Math.atan2(dx, dz) : h.yaw;
  const start = _test.copy(p).setY(p.y + 0.62);
  let best = -Infinity;
  for (const turn of [0, 0.8, -0.8, 1.5, -1.5, Math.PI]) {
    const x = Math.sin(base + turn), z = Math.cos(base + turn);
    const hit = rayBoxes(start, _dir.set(x, 0, z), 3.4, false);
    const step = hit ? Math.max(0, hit.t - 0.4) : 3;
    if (step < 0.55) continue;
    const tx = p.x + x * step, tz = p.z + z * step;
    const y = groundY(tx, tz);
    if (y < p.y - 1.4 || y > p.y + 0.65) continue;
    const score = Math.hypot(dx + x * step, dz + z * step) + step * 0.4 - Math.abs(turn) * 0.15;
    if (score > best) { best = score; to.set(tx, y, tz); }
  }
  if (best === -Infinity) to.copy(p);
  return to;
}
