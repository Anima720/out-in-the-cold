// A corpse owns one primary (with its actual magazine and attachments) and
// a pouch of spare ammo. Taking compatible spares never empties the gun.
// The weapon left in exchange stays at the same pickup point.
import { G, rr, V3 } from './core.js';
import { J } from './humans.js';
import { WP, WDEF, giveWeapon, attOf } from './weapon.js';
import { play } from './audio.js';
import { HUD } from './hud.js';
import { key } from './input.js';
import { attLabel } from './attach.js';
import { replaceLoose } from './loose-arms.js';
import { los } from './physics.js';

const CAP = { m4: 300, ak: 300, ak12: 300, smg: 300, pistol: 72, pkm: 300, svd: 60, saiga: 48, rpg: 5, nades: 4 };
const FAM = { m4: 'r', ak: 'r', ak12: 'r', smg: 'r', pkm: 'm', svd: 'm' };
const UBCAP = { gl: 5, shotgun: 16 };
const eye=V3(), goal=V3();
G.pickups = [];
G.onCorpse = (h) => {
  if (h.faction === 'us' || h.looted || h.removed || h.hidden) return;
  h.looted=true;
  let w = h.dropWeapon || (h.faction === 'jg' ? 'pkm' : 'ak');
  if (!WDEF[w] || w === 'igla') w = 'ak';
  const side = w === 'pistol' || h.sidearm && !h.dropM;
  // Drivers and scripted unarmed actors have no rifle to exchange. A
  // previously armed passenger may already have entered the seat-belt pose.
  const armed = !side && !h.weaponGone && (!h.noWeapon || h.loosePrimary);
  const att = armed ? { ...(h.dropAtt || G.rollAtt?.(w) || { optic: 'iron', under: null }) } : null;
  if (armed) replaceLoose(h,w,att);
  G.pickups.push({ h, w: armed ? w : null, att, ub: att?.under ? (att.under === 'gl' ? 2 : 4) : 0,
    mag: armed ? WDEF[w].mag : 0,
    ammo: !armed ? 0 : w === 'rpg' ? 2 : w === 'pkm' ? 100 : Math.round(rr(18, 45)),
    pistol: side ? Math.round(rr(7, 16)) : Math.random() < 0.35 ? 8 : 0,
    nade: Math.random() < (h.faction === 'jg' ? 1 : 0.32) ? 1 : 0 });
};

let hold = 0, lockF = false, target = null;
export function clearPickups() {
  G.pickups.length = 0; G.pickPrompt = target = null; hold = 0; lockF = false;
}

function offer(k) {
  if (!k.w || WDEF[k.w].launcher && WP.launch === 'igla') return false;
  if (k.w !== WP.prim && k.w !== WP.launch) return true;
  // Two AKs with different optics or launchers are useful swaps too.
  if (k.w === WP.prim) {
    const att = attOf(k.w);
    return att.optic !== k.att?.optic || att.under !== k.att?.under;
  }
  return false;
}

function exchange(k) {
  const launcher = WDEF[k.w].launcher;
  const old = launcher ? WP.launch : WP.prim, state = old && WP.st[old];
  const att = old && !launcher ? { ...attOf(old) } : null;
  const under = launcher ? null : WP.ub;
  if (old === k.w) WP.reloadT = WP.togT = -1;
  giveWeapon(k.w, k.mag, k.ammo, k.att);
  if (!launcher && WP.ub) {
    // giveWeapon initializes a fresh underbarrel once. A player weapon has
    // an exact state, including a completely empty chamber or magazine.
    if (k.left) { WP.ub.ammo = k.ubMag; WP.ub.reserve = k.ub; }
    else WP.ub.reserve += k.ub;
  }
  // giveWeapon replaces the state object even for a same-model exchange.
  // Preserve the outgoing object's two counters before clearing an unused slot.
  k.w = state ? old : null;
  k.mag = state?.ammo ?? 0;
  k.ammo = state?.reserve ?? 0;
  k.att = att;
  k.ubMag = under?.ammo ?? 0;
  k.ub = under?.reserve ?? 0;
  k.left = !!state;
  if (state && WP.st[old] === state) state.ammo = state.reserve = 0;
  replaceLoose(k.h,k.w,k.att);
}

function reachable(c,P,d,body) {
  // Forgive a step to the far side of the body while keeping the prompt
  // with the actual gun, including when it rides away on a different car.
  if (Math.abs(c.y - P.pos.y) > 1.6 || d > 2.15 ||
      d > 1.7 && (Math.abs(body.y - P.pos.y) > 1.6 || Math.hypot(body.x - P.pos.x, body.z - P.pos.z) > 1.45)) return false;
  goal.copy(c); goal.y += .055;
  return los(eye,goal);
}

export function updatePickups() {
  const P = G.player;
  G.pickPrompt = null;
  if (!key('KeyF')) lockF = false;
  if (!P || !P.alive || P.mounted || G.sortie) {
    hold = 0; target = null;
    // The station can be defended for many waves without leaving the gun.
    // Retire loot along with its body even while ground controls are disabled.
    for (let i=G.pickups.length-1;i>=0;i--) {
      const h=G.pickups[i].h;
      if (h.removed || h.hidden) G.pickups.splice(i,1);
    }
    return;
  }
  let swap = null, sd = Infinity;
  eye.copy(P.pos); eye.y += .95;
  for (let i = G.pickups.length - 1; i >= 0; i--) {
    const k = G.pickups[i], h = k.h;
    if (h.removed || h.hidden) { G.pickups.splice(i, 1); continue; }
    const body = h.j[J.P], c = h.loosePrimary?.point || h.loosePistol?.point || body;
    const d = Math.hypot(c.x - P.pos.x, c.z - P.pos.z);
    const near = reachable(c,P,d,body);
    // In last stand the soldier can crawl away from the discarded rifle.
    // Pistol rounds and grenades can still be taken beside the casualty.
    const pouch = h.loosePistol?.point || body;
    if (!near && (!(k.pistol || k.nade) || pouch === c ||
        !reachable(pouch,P,Math.hypot(pouch.x-P.pos.x,pouch.z-P.pos.z),body))) continue;
    const got = [], st = WP.st;
    const mine = k.w && (k.w === WP.prim || k.w === WP.launch);
    const feed = k.left ? null : mine ? k.w : k.w && FAM[k.w] && FAM[k.w] === FAM[WP.prim] ? WP.prim : null;
    if (near && feed && k.ammo && st[feed].reserve < CAP[feed]) { const n = Math.min(k.ammo, CAP[feed] - st[feed].reserve); st[feed].reserve += n; k.ammo -= n; got.push(`+${n} ${WDEF[feed].name}`); }
    if (k.pistol && st.pistol.reserve < CAP.pistol) { const n = Math.min(k.pistol, CAP.pistol - st.pistol.reserve); st.pistol.reserve += n; k.pistol -= n; got.push(`+${n} 手枪弹药`); }
    if (k.nade && WP.nades < CAP.nades) { WP.nades += 1; k.nade = 0; got.push('+1 手雷'); }
    const u = WP.ub;
    if (near && k.ub && !k.left && u && k.att && k.att.under === u.kind && u.reserve < UBCAP[u.kind]) { const n = Math.min(k.ub, UBCAP[u.kind] - u.reserve); u.reserve += n; k.ub -= n; got.push(`+${n} ${u.def.name}`); }
    if (got.length) { play('clasp',{vol:.26,rev:.06,vary:.14}); if (HUD.toast) HUD.toast(got.join('　')); }
    if (!(WP.throwT>=0) && near && d < sd && offer(k)) { sd = d; swap = k; }
    if (!k.w && !k.pistol && !k.nade) G.pickups.splice(i, 1);
  }
  if (target !== swap) { target = swap; hold = 0; }
  if (!swap) return;
  G.pickPrompt = `按住 <kbd>F</kbd> 拾取 ${WDEF[swap.w].name}${attLabel(swap.att)}`;
  if (!G.otherPrompt && key('KeyF') && !lockF) hold += G.dt ?? 1 / 60; else hold = 0;
  if (hold < 0.3) return;
  hold = 0; lockF = true;
  exchange(swap);
  G.pickPrompt = null;
  play('stock',{vol:.57,rev:.14}); play('sling',{vol:.27,delay:.11,rev:.1});
}
