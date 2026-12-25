import { prefs } from './preferences.js';
import { installMix, mixMode } from './fieldmix.js';
import { G, clamp, THREE } from './core.js';

// Synthesized fallback banks are immediately usable while the packaged recordings decode.
export const A = { ctx: null, on: false, b: {}, voices: 0, voBuf: {}, loops: new Set() };

const TAU = Math.PI * 2;
let SR = 44100;
const rnd = () => Math.random() * 2 - 1;

function mk(sec, fn, ch = 1, peak = 0.9) {
  const n = Math.max(1, Math.floor(sec * SR));
  const b = A.ctx.createBuffer(ch, n, SR);
  let mx = 0;
  for (let c = 0; c < ch; c++) { const d = b.getChannelData(c); fn(d, n, c); for (let i = 0; i < n; i++) mx = Math.max(mx, Math.abs(d[i])); }
  if (mx > 0 && peak) for (let c = 0; c < ch; c++) { const d = b.getChannelData(c); const k = peak / mx; for (let i = 0; i < n; i++) d[i] *= k; }
  // tiny fades
  for (let c = 0; c < ch; c++) { const d = b.getChannelData(c); const f = Math.min(64, n >> 2); for (let i = 0; i < f; i++) { d[n - 1 - i] *= i / f; } }
  return b;
}
const lpA = (fc) => 1 - Math.exp((-TAU * fc) / SR);

function gunshot(d, n, o) {
  let lp = 0, lp2 = 0, lpT = 0, ph = 0, hp = 0, prev = 0;
  const aB = lpA(o.body), aT = lpA(o.tail), a2 = lpA(o.body * 0.5);
  for (let i = 0; i < n; i++) {
    const t = i / SR, x = rnd();
    lp += aB * (x - lp); lp2 += a2 * (lp - lp2); lpT += aT * (x - lpT);
    hp = x - prev; prev = x;
    const f = o.f0 * Math.exp(-t / 0.03) + o.f1; ph += (TAU * f) / SR;
    let s = 0;
    if (t < 0.004) s += hp * o.crack * (1 - t / 0.004);
    s += lp * Math.exp(-t / o.bd) * 1.4 + lp2 * Math.exp(-t / (o.bd * 1.6)) * 0.8;
    s += Math.sin(ph) * Math.exp(-t / o.td) * o.thump;
    if (t > o.pre) s += lpT * Math.exp(-(t - o.pre) / o.tl) * o.tailA * Math.min(1, (t - o.pre) / 0.02);
    d[i] = s;
  }
}

function tone(d, n, parts, noiseA = 0, noiseD = 0.01) {
  for (let i = 0; i < n; i++) {
    const t = i / SR; let s = 0;
    for (const [f, a, dec] of parts) s += Math.sin(TAU * f * t) * a * Math.exp(-t / dec);
    if (noiseA) s += rnd() * noiseA * Math.exp(-t / noiseD);
    d[i] = s;
  }
}

function noiseShape(d, n, fc, env, hpOn = false) {
  let lp = 0, prev = 0; const a = lpA(fc);
  for (let i = 0; i < n; i++) {
    const t = i / SR, x = rnd(); lp += a * (x - lp);
    let s = lp; if (hpOn) { s = lp - prev; prev = lp; }
    d[i] = s * env(t);
  }
}

// one fragment of struck sheet metal / debris: a short noise burst through a moderate-Q band-pass. Many of these at
// random pitches make a crash clatter and rattle without any sustained (bell-like) tone.
function grain(d, o, n, f, q, amp, tau) {
  const w = (TAU * f) / SR, al = Math.sin(w) / (2 * q), a0 = 1 + al;
  const b0 = al / a0, b2 = -al / a0, a1 = (-2 * Math.cos(w)) / a0, a2 = (1 - al) / a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0; const L = Math.min(n - o, Math.floor(Math.max(0.02, tau * 7) * SR));
  for (let i = 0; i < L; i++) { const x = rnd() * Math.exp(-i / SR / tau), y = b0 * x + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; d[o + i] += y * amp; }
}
// struck steel: inharmonic modes that die within tens of ms (a clank, not a chime) + a noise click
const STEEL = [1, 1.47, 2.09, 2.56, 3.18, 3.77, 4.43, 5.21, 6.05, 7.1];
function strike(d, o, n, f0, dec, amp, seed = 0) {
  const L = Math.min(n - o, Math.floor(dec * 6 * SR));
  for (let i = 0; i < L; i++) {
    const t = i / SR; let s = 0;
    for (let j = 0; j < STEEL.length; j++) { const f = f0 * STEEL[j] * (1 + 0.013 * (((j * 7 + seed * 3) % 5) - 2)); if (f > 14000) break; s += Math.sin(TAU * f * t + j) * (0.5 / (1 + j * 0.25)) * Math.exp(-t / (dec / (1 + j * 0.35))); }
    d[o + i] += (s * 0.7 + rnd() * Math.exp(-t / 0.003) * 1.1) * amp;
  }
}

function buildBuffers() {
  const B = A.b;
  B.ak = mk(0.9, (d, n) => gunshot(d, n, { body: 3600, tail: 700, f0: 110, f1: 48, bd: 0.04, td: 0.07, thump: 1.3, crack: 1.2, pre: 0.018, tl: 0.32, tailA: 0.35 }));
  B.ak_far = mk(1.0, (d, n) => gunshot(d, n, { body: 1500, tail: 500, f0: 70, f1: 40, bd: 0.05, td: 0.06, thump: 0.6, crack: 0.25, pre: 0.03, tl: 0.42, tailA: 0.55 }));
  B.m4 = mk(0.9, (d, n) => gunshot(d, n, { body: 2600, tail: 600, f0: 90, f1: 45, bd: 0.04, td: 0.06, thump: 0.8, crack: 0.5, pre: 0.025, tl: 0.38, tailA: 0.45 }));
  B.pistol = mk(0.75, (d, n) => gunshot(d, n, { body: 4200, tail: 800, f0: 150, f1: 62, bd: 0.03, td: 0.05, thump: 0.9, crack: 1.4, pre: 0.012, tl: 0.26, tailA: 0.3 }));
  B.pin = mk(0.25, (d, n) => { tone(d, n, [[2600, 0.5, 0.015], [4100, 0.3, 0.01]], 0.4, 0.004); const o = Math.floor(0.09 * SR); for (let i = o; i < n; i++) { const t = i / SR - 0.09; d[i] += Math.sin(TAU * 1900 * t) * 0.4 * Math.exp(-t / 0.02); } });
  B.clink = mk(0.25, (d, n) => { strike(d, 0, n, 1250, 0.03, 1, 5); grain(d, Math.floor(0.004 * SR), n, 3200, 4, 0.4, 0.005); });
  B.dshk = mk(1.3, (d, n) => gunshot(d, n, { body: 2400, tail: 380, f0: 80, f1: 34, bd: 0.07, td: 0.11, thump: 2.2, crack: 1.0, pre: 0.02, tl: 0.5, tailA: 0.45 }));
  B.dshk_far = mk(1.3, (d, n) => gunshot(d, n, { body: 1100, tail: 300, f0: 60, f1: 30, bd: 0.08, td: 0.1, thump: 1.4, crack: 0.2, pre: 0.03, tl: 0.6, tailA: 0.6 }));
  B.shell = mk(0.35, (d, n) => { tone(d, n, [[3400, 0.5, 0.05], [5100, 0.35, 0.03], [6900, 0.2, 0.02]]); for (let i = Math.floor(0.13 * SR); i < n; i++) { const t = i / SR - 0.13; d[i] += Math.sin(TAU * 3300 * t) * 0.25 * Math.exp(-t / 0.03); } });
  B.metal = [0, 1, 2].map((k) => mk(0.22, (d, n) => { strike(d, 0, n, 900 + k * 420, 0.026, 1, k); grain(d, Math.floor(0.012 * SR), n, 2600 + k * 500, 5, 0.5, 0.004); }));
  // heavy steel (cage gate slamming, a door in a steel cab): a low clank, then the loose frame rattling for ~0.3 s
  B.clang = [0, 1].map((k) => mk(0.8, (d, n) => {
    strike(d, 0, n, 190 + k * 50, 0.032, 1, k);
    { let lp = 0; const a = lpA(700); for (let i = 0; i < Math.floor(0.2 * SR); i++) { const t = i / SR; lp += a * (rnd() - lp); d[i] += lp * Math.exp(-t / 0.035) * 1.8 + Math.sin(TAU * (90 - 35 * Math.min(1, t / 0.08)) * t) * Math.exp(-t / 0.045) * 0.7; } }
    for (let j = 0; j < 7; j++) { const t0 = 0.05 + j * (0.035 + 0.02 * Math.random()), o = Math.floor(t0 * SR); strike(d, o, n, 520 + Math.random() * 700, 0.012, 0.35 * Math.exp(-t0 / 0.2), j); grain(d, o, n, 900 + Math.random() * 2500, 6, 0.3 * Math.exp(-t0 / 0.2), 0.004); }
  }));
  // ricochet: the whine of a tumbling bullet. Resonant band-pass noise sweeping down (the gritty part) over a faint gliding
  // tone; the earlier pure descending sine sounded like a laser.
  B.ricochet = mk(0.42, (d, n) => {
    let low = 0, band = 0, ph = 0; const Q = 0.18;
    for (let i = 0; i < n; i++) {
      const t = i / SR, fc = 3300 * Math.exp(-t * 3.2) + 650, f = 2 * Math.sin((Math.PI * fc) / SR);
      const x = rnd(), high = x - low - Q * band; band += f * high; low += f * band;
      ph += (TAU * fc * 0.8) / SR;
      d[i] = (band * 0.9 + Math.sin(ph) * 0.22) * Math.exp(-t / 0.13) * Math.min(1, t / 0.006) + x * 0.5 * Math.exp(-t / 0.006);
    }
  });
  B.soft = mk(0.15, (d, n) => noiseShape(d, n, 1400, (t) => Math.exp(-t / 0.03)));
  // bullet strikes by surface (impactSnd picks one): noise bursts + a short body thump, no sustained partials, three
  // variants each so a burst of fire doesn't repeat one sample. snow = muffled "fup"; hard (concrete / rock / ore) = sharp
  // tack + flying chips; wood = dull thock + splinters; ice = bright crack over a low thud.
  const mkImp = (dur, fn) => [0, 1, 2].map((k) => mk(dur, (d, n) => fn(d, n, k)));
  B.imp_snow = mkImp(0.2, (d, n, k) => {
    noiseShape(d, n, 600 + k * 120, (t) => Math.exp(-t / 0.04));
    for (let i = 0; i < n; i++) { const t = i / SR; d[i] += Math.sin(TAU * (95 + k * 10) * t) * Math.exp(-t / 0.03) * 0.5; }
    grain(d, 0, n, 2800 + k * 400, 0.8, 0.25, 0.012);
  });
  B.imp_hard = mkImp(0.28, (d, n, k) => {
    noiseShape(d, n, 1300 + k * 300, (t) => Math.exp(-t / 0.022) * 0.9);
    grain(d, 0, n, 2600 + k * 500, 0.7, 1.2, 0.004);
    for (let i = 0; i < n; i++) { const t = i / SR; d[i] += Math.sin(TAU * (170 - k * 15) * t) * Math.exp(-t / 0.02) * 0.45; }
    for (let j = 0; j < 3 + k; j++) grain(d, Math.floor((0.015 + Math.random() * 0.12) * SR), n, 1500 + Math.random() * 3500, 4, 0.22, 0.003);
  });
  B.imp_wood = mkImp(0.24, (d, n, k) => {
    grain(d, 0, n, 750 + k * 170, 1.3, 1.8, 0.035);
    grain(d, 0, n, 2400, 1, 0.5, 0.004);
    for (let i = 0; i < n; i++) { const t = i / SR; d[i] += Math.sin(TAU * (230 - 60 * Math.min(1, t / 0.03)) * t) * Math.exp(-t / 0.022) * 0.6; }
    for (let j = 0; j < 2; j++) grain(d, Math.floor((0.02 + Math.random() * 0.08) * SR), n, 3000 + Math.random() * 2500, 4, 0.2, 0.004);
  });
  B.imp_ice = mkImp(0.3, (d, n, k) => {
    noiseShape(d, n, 450, (t) => Math.exp(-t / 0.05) * 0.8);
    grain(d, 0, n, 3300 + k * 600, 1.5, 1.4, 0.012);
    grain(d, 0, n, 5600, 1.5, 0.6, 0.006);
  });
  // window glass giving way: a bright crack, then a shower of tinkling fragments over ~0.8 s
  B.glass = mk(1.0, (d, n) => {
    noiseShape(d, n, 7000, (t) => 0.9 * Math.exp(-t / 0.05) + 0.25 * Math.exp(-t / 0.35), true);
    for (let k = 0; k < 26; k++) {
      const t0 = Math.pow(rnd() * 0.5 + 0.5, 2) * 0.75, f = 2400 + (rnd() * 0.5 + 0.5) * 5200, a = 0.12 + (rnd() * 0.5 + 0.5) * 0.25, o = Math.floor(t0 * SR);
      for (let i = o; i < Math.min(n, o + Math.floor(0.06 * SR)); i++) { const t = (i - o) / SR; d[i] += Math.sin(TAU * f * t) * a * Math.exp(-t / 0.012); }
    }
  });
  B.flesh = mk(0.18, (d, n) => { noiseShape(d, n, 500, (t) => Math.exp(-t / 0.035)); for (let i = 0; i < n; i++) d[i] += Math.sin(TAU * 120 * i / SR) * Math.exp(-i / SR / 0.04) * 0.5; });
  B.whiz = mk(0.22, (d, n) => { let lp = 0, bp = 0; for (let i = 0; i < n; i++) { const t = i / SR, f = 2600 - t * 7000; const a = lpA(Math.max(300, f)); const x = rnd(); lp += a * (x - lp); bp += a * (lp - bp); d[i] = (lp - bp) * Math.sin(Math.PI * t / 0.22) ** 2; } });
  B.crack = mk(0.08, (d, n) => { let prev = 0; for (let i = 0; i < n; i++) { const x = rnd(), t = i / SR; d[i] = (x - prev) * Math.exp(-t / 0.006); prev = x; } });
  B.explosion = mk(3.2, (d, n) => {
    let lp = 0, lp2 = 0, ph = 0; const a1 = lpA(900), a2 = lpA(160);
    for (let i = 0; i < n; i++) {
      const t = i / SR, x = rnd(); lp += a1 * (x - lp); lp2 += a2 * (x - lp2);
      ph += (TAU * (38 * Math.exp(-t / 0.4) + 22)) / SR;
      let s = Math.sin(ph) * Math.exp(-t / 0.45) * 1.6 + lp * Math.exp(-t / 0.35) * 1.4 + lp2 * Math.exp(-t / 1.4) * 2.2;
      if (t < 0.006) s += x * 1.5;
      if (Math.random() < 0.002 * Math.exp(-t / 0.6)) s += rnd() * 1.2;
      d[i] = s;
    }
  }, 2);
  B.rocket = mk(1.6, (d, n) => { let lp = 0, bp = 0; for (let i = 0; i < n; i++) { const t = i / SR, a = lpA(500 + t * 1400); const x = rnd(); lp += a * (x - lp); bp += a * 0.5 * (lp - bp); d[i] = (lp - bp * 0.7) * Math.min(1, t / 0.05) * Math.exp(-t / 0.9); } });
  B.heli = mk(2.0, (d, n, c) => { // 39 blade passes in 2s -> seamless
    let lp = 0, lp2 = 0; const a = lpA(260), a2 = lpA(1200);
    for (let i = 0; i < n; i++) {
      const t = i / SR, ph = (t * 19.5) % 1, x = rnd(); lp += a * (x - lp); lp2 += a2 * (x - lp2);
      const slap = Math.exp(-ph / 0.09);
      d[i] = lp * (0.6 + 1.6 * slap) + lp2 * slap * 0.35 + Math.sin(TAU * 1600 * t + c) * 0.025 + Math.sin(TAU * 39 * t) * 0.25 * slap;
    }
  }, 2, 0.8);
  B.train = mk(4.0, (d, n, c) => { let b = 0, lp = 0; const a = lpA(140); for (let i = 0; i < n; i++) { const t = i / SR; b = (b + 0.02 * rnd()) / 1.02; lp += a * (rnd() - lp); d[i] = b * 3 + lp * 1.2 + Math.sin(TAU * 31 * t + c) * 0.08 + Math.sin(TAU * 2350 * t) * 0.01 * (1 + Math.sin(TAU * 0.5 * t)); } }, 2, 0.7);
  B.clack = mk(0.3, (d, n) => { for (let i = 0; i < n; i++) { const t = i / SR; const e1 = Math.exp(-t / 0.02), e2 = t > 0.11 ? Math.exp(-(t - 0.11) / 0.02) : 0; d[i] = (rnd() * 0.5 + Math.sin(TAU * 85 * t) * 0.8) * (e1 + e2 * 0.8) + Math.sin(TAU * 1900 * t) * 0.06 * (e1 + e2); } });
  B.wind = mk(6.0, (d, n, c) => { let lp = 0, bp = 0; for (let i = 0; i < n; i++) { const t = i / SR, f = 500 + 300 * Math.sin(TAU * t / 6 * (1 + c)) + 200 * Math.sin(TAU * t / 2); const a = lpA(f); lp += a * (rnd() - lp); bp += a * (lp - bp); d[i] = (lp - bp * 0.6) * (0.7 + 0.3 * Math.sin(TAU * t / 3 + c)); } }, 2, 0.8);
  B.sled = mk(1.0, (d, n) => { let ph = 0; for (let i = 0; i < n; i++) { const t = i / SR; ph += (TAU * 70) / SR; const saw = ((ph / TAU) % 1) * 2 - 1; d[i] = saw * 0.5 * (0.6 + 0.4 * Math.sin(TAU * 35 * t)) + Math.sin(ph * 2) * 0.3 + rnd() * 0.12; } }, 1, 0.7);
  B.step_metal = mk(0.14, (d, n) => { tone(d, n, [[190, 0.8, 0.03], [620, 0.25, 0.015]], 0.6, 0.01); });
  B.step_snow = mk(0.2, (d, n) => noiseShape(d, n, 2600, (t) => (Math.random() < 0.5 ? 1 : 0.3) * Math.exp(-t / 0.05) * Math.min(1, t / 0.01)));
  B.step_ore = mk(0.18, (d, n) => noiseShape(d, n, 1800, (t) => (Math.random() < 0.3 ? 1 : 0.2) * Math.exp(-t / 0.05)));
  B.magout = mk(0.3, (d, n) => { tone(d, n, [[1300, 0.4, 0.02]], 0.7, 0.008); for (let i = Math.floor(0.05 * SR); i < n; i++) d[i] += rnd() * 0.15 * Math.exp(-(i / SR - 0.05) / 0.06); });
  B.magin = mk(0.25, (d, n) => tone(d, n, [[900, 0.7, 0.03], [2100, 0.4, 0.02]], 1, 0.006));
  B.bolt = mk(0.4, (d, n) => { tone(d, n, [[700, 0.6, 0.02], [1900, 0.3, 0.015]], 1, 0.005); const o = Math.floor(0.16 * SR); for (let i = o; i < n; i++) { const t = i / SR - 0.16; d[i] += (Math.sin(TAU * 1100 * t) * 0.6 * Math.exp(-t / 0.025) + rnd() * Math.exp(-t / 0.005)); } });
  B.dry = mk(0.1, (d, n) => tone(d, n, [[2400, 0.5, 0.01]], 0.6, 0.003));
  B.hit = mk(0.06, (d, n) => tone(d, n, [[2600, 0.8, 0.012], [5200, 0.3, 0.008]]));
  B.kill = mk(0.12, (d, n) => tone(d, n, [[1700, 0.8, 0.02], [3400, 0.4, 0.015]], 0.3, 0.01));
  B.radio = mk(0.12, (d, n) => { let lp = 0, prev = 0; const a = lpA(3200); for (let i = 0; i < n; i++) { const t = i / SR, x = rnd(); lp += a * (x - lp); const hp = lp - prev; prev = lp; d[i] = hp * Math.min(1, t / 0.004) * Math.exp(-t / 0.035); } }, 1, 0.5);
  B.horn = mk(2.4, (d, n) => { for (let i = 0; i < n; i++) { const t = i / SR; let s = 0; for (const [f, a] of [[174.6, 1], [207.7, 0.8], [349.2, 0.18]]) { const ph = (t * f) % 1; s += a * (ph < 0.35 ? 1 : -0.55) + a * 0.4 * Math.sin(TAU * f * 1.004 * t); } d[i] = s * Math.min(1, t / 0.12) * (t > 1.9 ? Math.max(0, 1 - (t - 1.9) / 0.5) : 1); } let lp = 0, lp2 = 0; const a = lpA(900), a2 = lpA(1400); for (let i = 0; i < n; i++) { lp += a * (d[i] - lp); lp2 += a2 * (lp - lp2); d[i] = lp2; } });
  B.icecrack = mk(2.2, (d, n) => { let lp = 0; const a = lpA(300); for (let i = 0; i < n; i++) { const t = i / SR, x = rnd(); lp += a * (x - lp); let s = lp * Math.exp(-t / 0.8) * 2; if (Math.random() < 0.004 * Math.exp(-t / 0.4)) s += rnd() * 1.6; if (t < 0.01) s += x; d[i] = s; } }, 2);
  // vehicle crash (fallback until the recorded crash_* layers decode): impact noise + a gliding low thump + a rain of
  // short metal fragments + a rumble. No sustained partials - the old version had four and sounded like a struck bell.
  B.crash = mk(2.4, (d, n) => {
    let lp = 0, lp2 = 0, br = 0, ph = 0; const a = lpA(900), a2 = lpA(180);
    for (let i = 0; i < n; i++) {
      const t = i / SR, x = rnd(); lp += a * (x - lp); br = br * 0.995 + rnd() * 0.05; lp2 += a2 * (br - lp2);
      ph += (TAU * (55 * Math.exp(-t / 0.12) + 28)) / SR;
      d[i] = lp * Math.exp(-t / 0.35) * 1.6 + x * Math.exp(-t / 0.025) * 0.7 + Math.sin(ph) * Math.exp(-t / 0.18) * 0.9 + lp2 * Math.exp(-t / 1.0) * 3 * Math.min(1, t / 0.04);
    }
    for (let k = 0; k < 70; k++) { const t0 = Math.min(2.2, -Math.log(1 - Math.random()) * 0.45); grain(d, Math.floor(t0 * SR), n, 500 * Math.pow(9, Math.random()), 4 + Math.random() * 5, (0.25 + Math.random() * 0.6) * Math.exp(-t0 / 1.1), 0.002 + Math.random() * 0.018); }
  });
  B.crash_big = B.crash; B.tear = B.crash;
  B.heart = mk(0.6, (d, n) => { for (let i = 0; i < n; i++) { const t = i / SR; const e = Math.exp(-t / 0.05) + (t > 0.25 ? Math.exp(-(t - 0.25) / 0.05) * 0.7 : 0); d[i] = Math.sin(TAU * 55 * t) * e; } });
  B.slowmo = mk(2.4, (d, n) => { let ph = 0, lp = 0; const a = lpA(400); for (let i = 0; i < n; i++) { const t = i / SR; ph += (TAU * (160 * Math.exp(-t * 1.4) + 30)) / SR; lp += a * (rnd() - lp); d[i] = (Math.sin(ph) * 0.8 + lp * 1.5) * Math.min(1, t / 0.05) * Math.exp(-t / 1.1); } });
  B.lock = mk(0.5, (d, n) => { for (let i = 0; i < n; i++) { const t = i / SR; d[i] = ((t % 0.125) < 0.06 ? Math.sin(TAU * 1500 * t) : 0) * 0.5; } });
  B.ring = mk(2.4, (d, n) => { for (let i = 0; i < n; i++) { const t = i / SR; d[i] = Math.sin(TAU * 2900 * t) * Math.exp(-t / 0.8) * Math.min(1, t / 0.25); } }, 1, 0.25);
  B.thud = mk(0.25, (d, n) => { noiseShape(d, n, 300, (t) => Math.exp(-t / 0.05)); for (let i = 0; i < n; i++) d[i] += Math.sin(TAU * 70 * i / SR) * Math.exp(-i / SR / 0.07); });
  B.rustle = mk(0.35, (d, n) => noiseShape(d, n, 3000, (t) => Math.sin(Math.PI * t / 0.35) * 0.6));
  B.ui = mk(0.05, (d, n) => tone(d, n, [[1800, 0.5, 0.01]]));
  B.screech = mk(3.0, (d, n, c) => { // steel-on-steel grinding: resonant noise bands + low rumble, no pure tone
    const bands = [[1300, 0.006], [2050, 0.005], [3100, 0.004], [4600, 0.003]].map(([f, bw]) => ({ f, a: 0, b: 0, w: TAU * f / SR, r: 1 - bw * 8 }));
    let lp = 0; const al = lpA(160);
    for (let i = 0; i < n; i++) {
      const t = i / SR, x = rnd(); let s = 0;
      for (const B of bands) { const y = x * (1 - B.r) + 2 * B.r * Math.cos(B.w * (1 + 0.01 * Math.sin(TAU * 0.7 * t + c))) * B.a - B.r * B.r * B.b; B.b = B.a; B.a = y; s += y; }
      lp += al * (rnd() - lp);
      d[i] = s * (0.6 + 0.4 * Math.abs(Math.sin(TAU * 2.3 * t + c))) + lp * 2.2;
    }
  }, 2, 0.55);
  // finale: laboured breath (inhale, catch, exhale), tinnitus, door kick, heavy heartbeat
  B.breath = mk(1.7, (d, n) => { let lp = 0, bp = 0; for (let i = 0; i < n; i++) { const t = i / SR, inh = t < 0.55, f = inh ? 1300 + t * 900 : 650; const a = lpA(f); lp += a * (rnd() - lp); bp += a * 0.4 * (lp - bp);
    const e = inh ? Math.sin(Math.PI * t / 0.55) ** 1.5 : t > 0.72 ? Math.sin(Math.PI * Math.min(1, (t - 0.72) / 0.9)) * 1.15 : 0; d[i] = (lp - bp * 0.6) * e + (t > 0.72 ? Math.sin(TAU * 105 * t) * 0.05 * e * (0.6 + 0.4 * Math.sin(TAU * 7 * t)) : 0); } }, 1, 0.6);
  B.tinnitus = mk(6.0, (d, n) => { for (let i = 0; i < n; i++) { const t = i / SR; d[i] = (Math.sin(TAU * 3150 * t) + 0.35 * Math.sin(TAU * 3195 * t)) * Math.min(1, t / 0.08) * Math.exp(-t / 2.6); } }, 1, 0.3);
  // door kicked in: boot thump + splintering crack, the door slamming into the wall at 0.16 s, then loose hardware rattling.
  // All noise / short grains: the earlier version rang two sine partials for 0.6 s like a gong.
  B.doorkick = mk(1.0, (d, n) => {
    let lp = 0, lq = 0; const a = lpA(900), aq = lpA(1500);
    for (let i = 0; i < n; i++) {
      const t = i / SR, x = rnd(), t2 = t - 0.16; lp += a * (x - lp); lq += aq * (rnd() - lq);
      d[i] = Math.sin(TAU * 62 * t) * Math.exp(-t / 0.09) * 1.6 + lp * Math.exp(-t / 0.05) * 1.4 + x * Math.exp(-t / 0.008)
        + (t2 > 0 ? lq * Math.exp(-t2 / 0.07) * 1.5 + Math.sin(TAU * (100 - 30 * Math.min(1, t2 / 0.06)) * t2) * Math.exp(-t2 / 0.06) * 0.8 : 0);
    }
    for (let j = 0; j < 9; j++) { const t0 = 0.19 + j * (0.03 + 0.025 * Math.random()), o = Math.floor(t0 * SR), g = Math.exp(-(t0 - 0.19) / 0.22); strike(d, o, n, 450 + Math.random() * 800, 0.012, 0.4 * g, j); grain(d, o, n, 700 + Math.random() * 2600, 5, 0.35 * g, 0.004); }
  }, 1);
  B.heart2 = mk(0.7, (d, n) => { for (let i = 0; i < n; i++) { const t = i / SR; const e = Math.exp(-t / 0.06) * Math.min(1, t / 0.006) + (t > 0.22 ? Math.exp(-(t - 0.22) / 0.07) * 0.75 : 0); d[i] = (Math.sin(TAU * 48 * t) + 0.4 * Math.sin(TAU * 96 * t)) * e; } });
  B.lp_noise = mk(1.0, (d, n) => noiseShape(d, n, 3000, () => 1));
}

// ---------- guns (v7): per-class transient variants, a mechanical layer for the player's own gun, tails that depend
// on the space the listener is in (open snow / concrete room / mine tunnel) and distance filtering for NPC fire.
// Everything is prebuilt at boot; a shot is 2-3 buffer sources + 1-2 biquads.
export const GUNS = {
  m4: { body: 2900, f0: 92, f1: 46, bd: 0.03, td: 0.05, thump: 0.9, crack: 0.85, ring: 1900, ringA: 0.1, mech: 'ar', far: 'rifle', tail: 1.0, tr: 1.0 },
  ak: { body: 3300, f0: 112, f1: 50, bd: 0.036, td: 0.06, thump: 1.15, crack: 1.15, ring: 1250, ringA: 0.07, mech: 'ak', far: 'rifle', tail: 1.05, tr: 0.96 },
  ak12: { body: 3100, f0: 104, f1: 48, bd: 0.033, td: 0.055, thump: 1.05, crack: 1.0, ring: 1500, ringA: 0.08, mech: 'ak', far: 'rifle', tail: 1.0, tr: 0.98 },
  smg: { body: 4300, f0: 128, f1: 58, bd: 0.024, td: 0.042, thump: 1.0, crack: 1.5, ring: 2300, ringA: 0.06, mech: 'smg', far: 'smg', tail: 0.9, tr: 1.06 },
  saiga: { body: 1600, f0: 76, f1: 36, bd: 0.07, td: 0.11, thump: 2.1, crack: 0.5, ring: 900, ringA: 0.05, mech: 'heavy', far: 'shotgun', tail: 1.35, tr: 0.84 },
  ubsg: { body: 1900, f0: 84, f1: 40, bd: 0.06, td: 0.09, thump: 1.8, crack: 0.55, ring: 1100, ringA: 0.04, mech: null, far: 'shotgun', tail: 1.2, tr: 0.88 },
  svd: { body: 2400, f0: 86, f1: 36, bd: 0.05, td: 0.09, thump: 1.9, crack: 1.6, ring: 1000, ringA: 0.06, mech: 'heavy', far: 'heavy', tail: 1.45, tr: 0.8 },
  pkm: { body: 2600, f0: 90, f1: 40, bd: 0.046, td: 0.075, thump: 1.6, crack: 1.25, ring: 1150, ringA: 0.07, mech: 'belt', far: 'heavy', tail: 1.25, tr: 0.88 },
  pistol: { body: 3500, f0: 140, f1: 60, bd: 0.026, td: 0.05, thump: 1.15, crack: 0.8, ring: 2600, ringA: 0.08, mech: 'slide', far: 'pistol', tail: 0.75, tr: 1.12 },
  gl: { body: 700, f0: 150, f1: 55, bd: 0.05, td: 0.07, thump: 2.4, crack: 0.15, ring: 420, ringA: 0.05, mech: 'gl', far: 'shotgun', tail: 0.7, tr: 1.0 },
};
const FAR = {
  rifle: { body: 1500, tail: 520, f0: 70, f1: 40, bd: 0.05, td: 0.06, thump: 0.6, crack: 0.35, pre: 0.03, tl: 0.42, tailA: 0.55 },
  smg: { body: 1900, tail: 600, f0: 82, f1: 46, bd: 0.04, td: 0.05, thump: 0.55, crack: 0.45, pre: 0.025, tl: 0.34, tailA: 0.5 },
  shotgun: { body: 1000, tail: 420, f0: 60, f1: 32, bd: 0.07, td: 0.09, thump: 1.1, crack: 0.15, pre: 0.035, tl: 0.5, tailA: 0.65 },
  heavy: { body: 1300, tail: 450, f0: 64, f1: 34, bd: 0.06, td: 0.08, thump: 1.0, crack: 0.5, pre: 0.03, tl: 0.55, tailA: 0.6 },
  pistol: { body: 1700, tail: 560, f0: 90, f1: 50, bd: 0.035, td: 0.05, thump: 0.5, crack: 0.3, pre: 0.025, tl: 0.3, tailA: 0.45 },
};
// enemy weapons call play('<key>_far', {pos}) -> routed to gunShot
const FARN = { ak_far: 'ak', m4_far: 'm4', ak12_far: 'ak12', smg_far: 'smg', saiga_far: 'saiga', svd_far: 'svd', pkm_far: 'pkm', pistol_far: 'pistol' };
const TAILG = { open: 0.2, room: 0.34, tunnel: 0.42 };
const J = (v, k) => v * (1 + (Math.random() * 2 - 1) * k);

function closeShot(d, n, o) {
  const body = J(o.body, 0.08), bd = J(o.bd, 0.12), td = J(o.td, 0.1), f0 = J(o.f0, 0.06), f1 = J(o.f1, 0.06), crack = J(o.crack, 0.15), thump = J(o.thump, 0.1);
  const ring = J(o.ring, 0.1), ra = J(o.ringA, 0.3), rph = Math.random() * TAU, nw = 0.00035 + Math.random() * 0.0003;
  const aB = lpA(body), a2 = lpA(body * 0.4); let lp = 0, lp2 = 0, prev = 0, ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR, x = rnd(); lp += aB * (x - lp); lp2 += a2 * (lp - lp2); const hp = x - prev; prev = x;
    ph += (TAU * (f0 * Math.exp(-t / 0.025) + f1)) / SR;
    let s = 0;
    if (t < nw * 2) s += (t < nw ? 1 : -1) * crack * 0.8;                      // supersonic N-wave
    if (t < 0.005) s += hp * crack * 0.8 * (1 - t / 0.005);
    s += lp * Math.exp(-t / bd) * 1.5 + lp2 * Math.exp(-t / (bd * 1.8)) * 0.9;
    s += Math.sin(ph) * Math.exp(-t / td) * thump * Math.min(1, t / 0.0015);
    s += (Math.sin(TAU * ring * t + rph) + 0.5 * Math.sin(TAU * ring * 1.53 * t + rph * 2)) * ra * Math.exp(-t / 0.02);
    d[i] = Math.tanh(s * 1.25);
  }
}
function farShot(d, n, o) {
  gunshot(d, n, { ...o, body: J(o.body, 0.1), f0: J(o.f0, 0.08), tl: J(o.tl, 0.15), bd: J(o.bd, 0.1) });
  for (let e = 0; e < 2; e++) { // distant terrain echoes
    const D = Math.floor(J(e ? 0.42 : 0.2, 0.25) * SR), g = J(e ? 0.18 : 0.3, 0.3), src = Float32Array.from(d); let lp = 0; const a = lpA(700);
    for (let i = D; i < n; i++) { lp += a * (src[i - D] - lp); d[i] += lp * g; }
  }
}
// short clicks: [time, [freqs], decay, amp, noise]
const MECH = {
  ar: [[0, [2300, 3500], 0.01, 0.6, 0.5], [0.026, [1800, 2900, 4100], 0.03, 0.5, 0.3]],
  ak: [[0, [900, 1600], 0.012, 0.8, 0.6], [0.034, [700, 1250, 2100], 0.02, 0.9, 0.5]],
  smg: [[0, [1300, 2400], 0.008, 0.7, 0.5], [0.022, [1100, 1900], 0.012, 0.7, 0.4]],
  heavy: [[0, [600, 1100], 0.015, 0.9, 0.6], [0.045, [520, 980, 1700], 0.03, 1.0, 0.5]],
  belt: [[0, [800, 1400], 0.012, 0.8, 0.5], [0.03, [650, 1200], 0.02, 0.8, 0.4]],
  slide: [[0, [2000, 3300], 0.008, 0.6, 0.5], [0.02, [1500, 2600, 3900], 0.02, 0.8, 0.4]],
  gl: [[0, [1500, 2600], 0.01, 0.5, 0.4]],
  pump: [[0, [700, 1300], 0.02, 0.6, 0.6], [0.12, [900, 1700, 2600], 0.022, 0.9, 0.5]],
};
function mechSnd(d, n, list, type) {
  for (const [t0, fs, dec, amp, nz] of list) {
    const o = Math.floor(J(t0, 0.12) * SR), dc = J(dec, 0.15), fj = fs.map((f) => J(f, 0.06)), ph = fj.map(() => Math.random() * TAU);
    for (let i = o; i < n; i++) {
      const t = (i - o) / SR, e = Math.exp(-t / dc); if (e < 0.002) break;
      let s = rnd() * nz * Math.exp(-t / 0.002); for (let k = 0; k < fj.length; k++) s += Math.sin(TAU * fj[k] * t + ph[k]) * e / (k + 1);
      d[i] += s * amp;
    }
  }
  if (type === 'ar') for (let i = Math.floor(0.03 * SR), ph = 0; i < n; i++) { const t = i / SR - 0.03; ph += (TAU * (1150 - t * 2500)) / SR; d[i] += Math.sin(ph) * 0.18 * Math.exp(-t / 0.05); } // buffer spring
  if (type === 'belt') for (let k = 0; k < 7; k++) { const o = Math.floor(J(0.05 + k * 0.009, 0.3) * SR), f = J(3200, 0.2); for (let i = o; i < Math.min(n, o + 400); i++) { const t = (i - o) / SR; d[i] += Math.sin(TAU * f * t) * 0.25 * Math.exp(-t / 0.003); } }
}
function tailSnd(d, n, c, sp) {
  let lp = 0, lp2 = 0; const R = Math.random;
  if (sp === 'open') { // snow swallows most of it: dark rumble + two slap echoes off distant terrain
    const a = lpA(1100), a2 = lpA(220), e1 = J(0.22, 0.25) + c * 0.03, e2 = J(0.55, 0.2) - c * 0.04;
    for (let i = 0; i < n; i++) { const t = i / SR, x = rnd(); lp += a * (x - lp); lp2 += a2 * (x - lp2);
      let s = lp * Math.exp(-t / 0.26) * Math.min(1, t / 0.02) + lp2 * Math.exp(-t / 0.9) * 0.9;
      if (t > e1) s += lp * Math.exp(-(t - e1) / 0.07) * 0.55; if (t > e2) s += lp * Math.exp(-(t - e2) / 0.1) * 0.3;
      d[i] = s; }
  } else if (sp === 'room') { // concrete room: dense early reflections, short bright decay, flutter between walls
    const a = lpA(3800), er = []; for (let k = 0; k < 14; k++) er.push([Math.floor((0.003 + R() * 0.03) * SR), (R() * 2 - 1) * 0.9]);
    for (let i = 0; i < n; i++) { const t = i / SR; lp += a * (rnd() - lp); d[i] = lp * Math.exp(-t / 0.11) * Math.min(1, t / 0.004); }
    for (const [o, g] of er) for (let i = o; i < Math.min(n, o + 90); i++) d[i] += rnd() * g * Math.exp(-(i - o) / 25);
    const D = Math.floor(J(0.009, 0.2) * SR); for (let i = D; i < n; i++) d[i] += d[i - D] * 0.32;
  } else { // mine tunnel: long dark decay with a metallic flutter echo and a low tube mode
    const a = lpA(1600), D = Math.floor(J(0.045, 0.15) * SR);
    for (let i = 0; i < n; i++) { const t = i / SR; lp += a * (rnd() - lp); d[i] = lp * Math.exp(-t / 0.42) * Math.min(1, t / 0.008) + Math.sin(TAU * 92 * t) * 0.18 * Math.exp(-t / 0.5) * Math.min(1, t / 0.02); }
    for (let i = D; i < n; i++) d[i] += d[i - D] * 0.5;
  }
}
// footsteps: grain clusters for snow/gravel, resonant knocks for metal/wood, taps for concrete; heel + toe
function grains(d, n, t0, len, rate, amp, lo, hi) {
  let l1 = 0, l2 = 0; const a1 = lpA(hi), a2 = lpA(lo), o = Math.floor(t0 * SR), L = Math.floor(len * SR); let g = 0;
  for (let i = o; i < Math.min(n, o + L); i++) { const u = (i - o) / L; if (Math.random() < rate / SR) g = 0.4 + Math.random() * 0.8; g *= 0.996;
    const x = rnd(); l1 += a1 * (x - l1); l2 += a2 * (x - l2); d[i] += (l1 - l2) * g * amp * Math.sin(Math.PI * Math.min(1, u * 1.4)) ** 0.7; }
}
function knock(d, n, t0, fs, dec, amp, click = 0.5) {
  const o = Math.floor(t0 * SR), ph = fs.map(() => Math.random() * TAU);
  for (let i = o; i < n; i++) { const t = (i - o) / SR; let s = rnd() * click * Math.exp(-t / 0.0025);
    for (let k = 0; k < fs.length; k++) s += Math.sin(TAU * fs[k] * t + ph[k]) * Math.exp(-t / (dec / (1 + k * 0.4))) / (1 + k * 0.6);
    d[i] += s * amp; }
}
function stepSnd(d, n, surf) {
  const toe = J(0.062, 0.25), R = Math.random;
  if (surf === 'snow') { grains(d, n, 0, J(0.07, 0.2), 2600, 1, 900, 4800); grains(d, n, toe, J(0.06, 0.2), 1800, 0.7, 800, 4200); knock(d, n, 0, [J(85, 0.1)], 0.025, 0.35, 0); }
  else if (surf === 'gravel') { grains(d, n, 0, J(0.08, 0.2), 3600, 1, 500, 3200); grains(d, n, toe, J(0.07, 0.2), 2800, 0.8, 500, 3000);
    for (let k = 0; k < 3; k++) knock(d, n, R() * 0.11, [J(900, 0.4)], 0.006, 0.25, 0.2); knock(d, n, 0, [J(95, 0.1)], 0.03, 0.4, 0); }
  else if (surf === 'metal') { knock(d, n, 0, [J(118, 0.1), J(430, 0.1), J(790, 0.1), J(1350, 0.1), J(2100, 0.1)], J(0.05, 0.2), 0.8, 0.6); knock(d, n, toe, [J(140, 0.1), J(520, 0.1), J(1500, 0.1)], 0.03, 0.45, 0.4); }
  else if (surf === 'wood') { knock(d, n, 0, [J(205, 0.1), J(330, 0.1), J(560, 0.12)], J(0.045, 0.2), 0.8, 0.5); knock(d, n, toe, [J(240, 0.1), J(420, 0.1)], 0.03, 0.45, 0.4); }
  else { // concrete / stone floor
    knock(d, n, 0, [J(140, 0.1)], 0.02, 0.5, 1.0); grains(d, n, 0.002, 0.03, 900, 0.5, 1500, 6000);
    knock(d, n, toe, [J(170, 0.1)], 0.015, 0.3, 0.6); grains(d, n, toe, 0.025, 700, 0.35, 1500, 6000);
    let lp = 0; const a = lpA(3000); for (let i = 0; i < n; i++) { lp += a * (d[i] - lp); d[i] = lp; }
  }
}
function buildGunBank() {
  A.gun = {}; A.far = {}; A.mech = {}; A.tail = {}; A.steps = {}; A.lastV = {};
  for (const [k, o] of Object.entries(GUNS)) A.gun[k] = { close: [0, 1, 2, 3].map(() => mk(0.32, (d, n) => closeShot(d, n, o))) };
  for (const [k, o] of Object.entries(FAR)) A.far[k] = [0, 1, 2].map(() => mk(1.1, (d, n) => farShot(d, n, o)));
  for (const [k, l] of Object.entries(MECH)) A.mech[k] = [0, 1, 2].map(() => mk(0.2, (d, n) => mechSnd(d, n, l, k), 1, 0.8));
  for (const [sp, len] of [['open', 1.3], ['room', 0.6], ['tunnel', 1.8]]) A.tail[sp] = [0, 1].map(() => mk(len, (d, n, c) => tailSnd(d, n, c, sp), 2, 0.85));
  for (const s of ['snow', 'gravel', 'metal', 'wood', 'concrete']) A.steps[s] = [0, 1, 2, 3, 4, 5].map(() => mk(0.2, (d, n) => stepSnd(d, n, s), 1, 0.85));
  A.b.pump = A.mech.pump; A.b.gl = A.gun.gl.close;
}
function pickV(list, key) { let i = (Math.random() * list.length) | 0; if (list.length > 1 && i === A.lastV[key]) i = (i + 1) % list.length; A.lastV[key] = i; return list[i]; }
function voice(buf, rate, v, dest, when) {
  const s = A.ctx.createBufferSource(); s.buffer = buf; s.playbackRate.value = rate;
  const g = gain(v, dest); s.connect(g); A.voices++; s.onended = () => { A.voices--; }; s.start(when); g.src = s; return g;
}
const CLOSE_G = 0.6; // the v7 transients are denser than the old one-shot buffers: keep overall loudness where it was
const REC_G = 0.75; // recorded shots are peak-normalised, energy in a short transient: per-class gains above put them ~2-3 dB under the old synth RMS, peaks < 1.3
// o.self: the player's own gun (centred, with mechanics); otherwise o.pos (or a far-away default) gets distance treatment
export function gunShot(cls, o = {}) {
  if (!A.on || !A.gun) return null;
  const C = GUNS[cls] || GUNS.ak, B = A.gun[cls] || A.gun.ak, ctx = A.ctx, t0 = ctx.currentTime + (o.delay || 0);
  const self = !!o.self, slow = o.noSlow ? 1 : Math.max(0.35, G.timeScale ** 0.5), vol = o.vol ?? 1, sp = A.space || 'open';
  const d = self ? 0 : o.pos && A.lpos ? o.pos.distanceTo(A.lpos) : 90;
  if (!self && A.voices > 70 && d > 25) return null;
  const rate = (o.rate || 1) * (1 + (Math.random() * 2 - 1) * 0.03) * slow;
  const pk = ctx.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = 700 + Math.random() * 2800; pk.Q.value = 0.8; pk.gain.value = (Math.random() * 2 - 1) * 3;
  let out = pk, lpf = 0;
  if (!self) { lpf = o.lp || clamp(15000 * Math.exp(-d / 38), 650, 15000) * (sp === 'open' ? 1 : 0.8); const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = lpf; lp.Q.value = 0.6; pk.connect(lp); out = lp; }
  if (o.pos) { const p = panner(o.pos, o.ref || 6, o.roll ?? 1); out.connect(p); out = p; }
  out.connect(A.sfx);
  if (o.rev !== 0) out.connect(gain(self ? 0.07 : (o.rev ?? 0.3) * 0.6, A.revSend));
  const cg = B.g ? B.g * REC_G : CLOSE_G, cr = rate * (B.r || 1);
  if (self) {
    voice(pickV(B.close, cls), cr, vol * cg, pk, t0);
    if (C.mech) voice(pickV(A.mech[C.mech], 'm' + C.mech), rate * J(1, 0.04), vol * 0.22, A.sfx, t0 + 0.006 + Math.random() * 0.008);
  } else {
    const near = clamp(1 - d / 45, 0, 1);
    if (near > 0.05) voice(pickV(B.close, cls), cr, vol * near * near * cg, pk, t0);
    voice(pickV(A.far[C.far], 'f' + C.far), rate, vol * clamp(0.25 + d / 35, 0.25, 1) * (A.farG || 1), pk, t0);
  }
  // reflections of the listener's space (diffuse: not panned)
  const tg = vol * C.tail * TAILG[sp] * (self ? 1 : 0.5 * clamp(1.2 - d / 110, 0.12, 1));
  if (tg > 0.01) {
    let dst = A.sfx;
    if (!self) { const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.min(lpf * 1.4, 9000); lp.connect(A.sfx); dst = lp; }
    const g = voice(pickV(A.tail[sp], 't' + sp), C.tr * slow * J(1, 0.03), tg, dst, t0 + (self ? 0.003 : 0.01 + d / 1200));
    if (self) { // a new shot chokes the previous tail (and frees its voice) so long bursts don't pile up
      const pt = A.selfTail; if (pt) { pt.gain.setTargetAtTime(0, t0, 0.07); try { pt.src.stop(t0 + 0.35); } catch {} }
      A.selfTail = g;
    }
  }
  return pk;
}
// footstep: surface = snow | gravel | metal | wood | concrete. o.pos -> positional (other people), else centred (own)
export function footstep(surf, o = {}) {
  if (!A.on || !A.steps) return;
  const ctx = A.ctx, s = ctx.createBufferSource(), slow = Math.max(0.35, G.timeScale ** 0.5);
  s.buffer = pickV(A.steps[surf] || A.steps.snow, (o.pos ? 'n' : 'p') + surf);
  s.playbackRate.value = (o.rate || 1) * J(1, 0.06) * slow;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = o.lp || 9000; lp.Q.value = 0.5;
  const g = gain((o.vol ?? 0.5) * J(1, 0.15)); s.connect(lp); lp.connect(g);
  if (o.pos) { const p = panner(o.pos, o.ref || 2.5, o.roll ?? 1.3); g.connect(p); p.connect(A.sfx); }
  else if (ctx.createStereoPanner && o.pan) { const pn = ctx.createStereoPanner(); pn.pan.value = o.pan; g.connect(pn); pn.connect(A.sfx); }
  else g.connect(A.sfx);
  if (o.rev) g.connect(gain(o.rev, A.revSend));
  A.voices++; A.nSteps = (A.nSteps || 0) + (o.pos ? 1000 : 1); s.onended = () => { A.voices--; }; s.start(ctx.currentTime + (o.delay || 0));
}

function gain(v, dest) { const g = A.ctx.createGain(); g.gain.value = v; if (dest) g.connect(dest); return g; }

// Gain after ducking so blast recovery and voice fades respect both sliders.
export function setMix() {
  if (!A.on) return;
  const t = A.ctx.currentTime;
  A.fxLevel.gain.setTargetAtTime(prefs.effects / 100, t, 0.025);
  A.scoreLevel.gain.setTargetAtTime(prefs.music / 100, t, 0.025);
}

export function initAudio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  try { A.ctx = new AC({ latencyHint: 'interactive' }); } catch { return false; }
  const ctx = A.ctx; SR = ctx.sampleRate;
  A.comp = ctx.createDynamicsCompressor();
  A.comp.threshold.value = -14; A.comp.ratio.value = 5; A.comp.attack.value = 0.002; A.comp.release.value = 0.18;
  A.master = gain(0.78); A.master.connect(A.comp); A.comp.connect(ctx.destination);
  A.lp = ctx.createBiquadFilter(); A.lp.type = 'lowpass'; A.lp.frequency.value = 20000; A.lp.Q.value = 0.5;
  A.lp.connect(A.master);
  A.fxLevel = gain(prefs.effects / 100, A.lp);
  A.scoreLevel = gain(prefs.music / 100, A.lp);
  A.sfx = gain(1, A.fxLevel);
  A.music = gain(0.42, A.scoreLevel);
  A.voComp = ctx.createDynamicsCompressor();
  A.voComp.threshold.value = -22; A.voComp.knee.value = 6; A.voComp.ratio.value = 4; A.voComp.attack.value = 0.003; A.voComp.release.value = 0.15;
  A.voBus = gain(1, A.voComp); A.voOut = gain(2.3, A.master); A.voComp.connect(A.voOut);
  // reverb
  A.rev = ctx.createConvolver();
  const ir = ctx.createBuffer(2, Math.floor(SR * 2.2), SR);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; const a = lpA(2500); for (let i = 0; i < d.length; i++) { const t = i / SR; lp += a * (rnd() - lp); d[i] = lp * Math.exp(-t / 0.55) * (t < 0.01 ? t / 0.01 : 1); } }
  A.rev.buffer = ir;
  A.revOut = gain(0.28, A.fxLevel); A.rev.connect(A.revOut);
  A.revSend = gain(1, A.rev);
  installMix(A);
  buildBuffers();
  A.b.track = A.b.train;
  buildGunBank();
  initMusic();
  A.on = true;
  return true;
}

export function resumeAudio() { if (A.ctx && A.ctx.state !== 'running') A.ctx.resume().catch(() => {}); }
export function suspendAudio() { if (A.ctx && A.ctx.state === 'running') A.ctx.suspend().catch(() => {}); }

function panner(pos, ref = 5, roll = 1) {
  const p = A.ctx.createPanner();
  p.panningModel = 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = ref; p.rolloffFactor = roll; p.maxDistance = 2000;
  setP(p, pos);
  return p;
}
function setP(p, v) { if (p.positionX) { p.positionX.value = v.x; p.positionY.value = v.y; p.positionZ.value = v.z; } else p.setPosition(v.x, v.y, v.z); }

export function play(name, o = {}) {
  if (!A.on) return null;
  if (FARN[name]) return gunShot(FARN[name], o);
  let buf = A.b[name]; if (!buf) return null;
  if (Array.isArray(buf)) buf = buf[(Math.random() * buf.length) | 0];
  if (A.voices > 64 && !o.prio) return null;
  const ctx = A.ctx, src = ctx.createBufferSource();
  src.buffer = buf;
  src.playbackRate.value = (o.rate || 1) * (1 + (o.vary ?? 0.04) * (Math.random() * 2 - 1)) * (o.noSlow ? 1 : Math.max(0.35, G.timeScale ** 0.5));
  let node = src;
  if (o.lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; node.connect(f); node = f; }
  if (o.pos && A.lpos) { // air absorption: far crashes and blasts arrive as a dull boom, not a full-range copy at lower volume
    const dd = A.lpos.distanceTo(o.pos);
    if (dd > 25) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.5; f.frequency.value = Math.max(700, 18000 * Math.exp(-(dd - 25) / 70)); node.connect(f); node = f; }
  }
  const g = gain(o.vol ?? 1); node.connect(g); node = g;
  if (o.pos) { const p = panner(o.pos, o.ref || 5, o.roll ?? 1); node.connect(p); node = p; }
  node.connect(o.bus || A.sfx);
  if (o.rev !== 0) { const s = gain(o.rev ?? 0.3, A.revSend); node.connect(s); }
  A.voices++;
  src.onended = () => { A.voices--; };
  src.start(ctx.currentTime + (o.delay || 0));
  return src;
}

// a bullet (or fragment) striking a surface: material -> recorded-style impact buffer. Hard surfaces now and then whine off.
const IMPACT = { metal: ['metal', 1], snow: ['imp_snow', 0.8], gravel: ['imp_snow', 0.8], ice: ['imp_ice', 1.6], concrete: ['imp_hard', 1.1], rock: ['imp_hard', 1.1], ore: ['imp_hard', 1.1], wood: ['imp_wood', 1] }; // [buffer, level trim]
export function impactSnd(mat, pos, vol = 0.5, ref = 3) {
  const [n, g] = IMPACT[mat] || ['soft', 1];
  play(Math.random() < (n === 'metal' ? 0.25 : n === 'imp_hard' ? 0.12 : 0) ? 'ricochet' : n, { pos, vol: vol * g, ref });
}

export function loop(name, o = {}) {
  if (!A.on) return { setPos() {}, setVol() {}, setRate() {}, swap() {}, stop() {} };
  const ctx = A.ctx;
  const g = gain(0); let node = g;
  let filter=null, covered=null;
  if (['wind','heli','track'].includes(name)) {
    filter=ctx.createBiquadFilter(); filter.type='lowpass';filter.Q.value=.6;
    filter.frequency.value=19500; node.connect(filter); node=filter;
  }
  let p = null;
  if (o.pos) { p = panner(o.pos, o.ref || 8, o.roll ?? 1); node.connect(p); node = p; }
  node.connect(o.bus || A.sfx);
  if (o.rev) node.connect(gain(o.rev, A.revSend));
  let rate = o.rate || 1;
  // each buffer plays through its own fader so a recorded layer can replace the synthetic one mid-loop (swap)
  const voice = (buf, fadeIn) => {
    const src = ctx.createBufferSource(), f = gain(fadeIn ? 0 : 1, g);
    src.buffer = buf; src.loop = true; src.playbackRate.value = rate;
    const L = buf._loop; // [start, end] s of a seamless window (recorded loops carry wrap-around padding)
    if (L) { src.loopStart = L[0]; src.loopEnd = L[1]; }
    src.connect(f);
    src.start(ctx.currentTime, L ? L[0] + Math.random() * (L[1] - L[0]) * 0.9 : Math.random() * buf.duration * 0.9);
    if (fadeIn) f.gain.setTargetAtTime(1, ctx.currentTime, fadeIn);
    return { src, f };
  };
  let cur = voice(A.b[name], 0);
  g.gain.setTargetAtTime(o.vol ?? 1, ctx.currentTime, 0.1);
  const h = {
    name,
    cover(on) {
      if(!filter||covered===on)return;
      covered=on;
      filter.frequency.setTargetAtTime(on?(name==='heli'?1550:910):19500,ctx.currentTime,.22);
    },
    setPos(v) { if (p) setP(p, v); },
    setVol(v) { g.gain.setTargetAtTime(Math.max(0, v), ctx.currentTime, 0.06); },
    setRate(r) { rate = Math.max(0.05, r); cur.src.playbackRate.setTargetAtTime(rate, ctx.currentTime, 0.05); },
    swap(buf, t = 0.5) { const old = cur; cur = voice(buf, t); old.f.gain.setTargetAtTime(0, ctx.currentTime, t); try { old.src.stop(ctx.currentTime + t * 6); } catch {} },
    stop() { try { g.gain.setTargetAtTime(0, ctx.currentTime, 0.08); cur.src.stop(ctx.currentTime + 0.5); } catch {} A.loops.delete(h); },
  };
  A.loops.add(h);
  return h;
}
export function stopAllLoops() { for (const h of [...A.loops]) h.stop(); }

export function updateListener(cam) {
  if (!A.on) return;
  const L = A.ctx.listener, p = cam.position; A.lpos = p;
  const f = cam.getWorldDirection(_fw), t = A.ctx.currentTime;
  if (L.positionX) {
    L.positionX.setValueAtTime(p.x, t); L.positionY.setValueAtTime(p.y, t); L.positionZ.setValueAtTime(p.z, t);
    L.forwardX.setValueAtTime(f.x, t); L.forwardY.setValueAtTime(f.y, t); L.forwardZ.setValueAtTime(f.z, t);
    L.upX.setValueAtTime(0, t); L.upY.setValueAtTime(1, t); L.upZ.setValueAtTime(0, t);
  } else { L.setPosition(p.x, p.y, p.z); L.setOrientation(f.x, f.y, f.z, 0, 1, 0); }
}
const _fw = new THREE.Vector3();

// muffle (slow-mo / near explosion)
export function muffle(freq, tc = 0.15) { if (A.on) A.lp.frequency.setTargetAtTime(freq, A.ctx.currentTime, tc); }

// ---------- voice over ----------
function duck(dur) {
  const t = A.ctx.currentTime;
  A.sfx.gain.cancelScheduledValues(t); A.music.gain.cancelScheduledValues(t);
  A.sfx.gain.setTargetAtTime(0.62, t, 0.05); A.music.gain.setTargetAtTime(0.42 * 0.62, t, 0.08);
  A.sfx.gain.setTargetAtTime(1, t + dur, 0.3); A.music.gain.setTargetAtTime(0.42, t + dur, 0.5);
}
export function playVO(id, radio) {
  if (!A.on) return 0;
  const buf = A.voBuf[id];
  if (!buf) { play('radio', { vol: 0.25, bus: A.voBus, rev: 0, noSlow: true }); return 0; }
  const ctx = A.ctx, src = ctx.createBufferSource(); src.buffer = buf;
  let node = src;
  if (radio) {
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 380;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3000;
    const pk = ctx.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = 1700; pk.gain.value = 5; pk.Q.value = 1;
    const ws = ctx.createWaveShaper(); const cv = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; cv[i] = Math.tanh(x * 2.2) / Math.tanh(2.2); } ws.curve = cv;
    node.connect(hp); hp.connect(pk); pk.connect(ws); ws.connect(lp); node = lp;
    play('radio', { vol: 0.22, bus: A.voBus, rev: 0, noSlow: true });
  }
  const d = radio ? 0.14 : 0;
  node.connect(A.voBus);
  if (!radio) node.connect(gain(0.12, A.revSend));
  src.start(ctx.currentTime + d);
  duck(buf.duration + d);
  return buf.duration + d;
}
export function playBark(id, pos) {
  if (!A.on) return;
  const v = ['a', 'b', 'c'].map((s) => `${id}_${s}`).filter((k) => A.voBuf[k]);
  if (!v.length) return;
  const src = A.ctx.createBufferSource(); src.buffer = A.voBuf[v[(Math.random() * v.length) | 0]];
  src.playbackRate.value = 0.97 + Math.random() * 0.06;
  const g = gain(1.6); const p = panner(pos, 7, 1);
  src.connect(g); g.connect(p); p.connect(A.sfx); g.connect(gain(0.25, A.revSend));
  src.start();
}
export async function loadAllVO(map) {
  if (!A.on || !map) return 0;
  let n = 0;
  await Promise.all(Object.entries(map).map(async ([id, b64]) => {
    try {
      const bin = atob(b64); const u = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      A.voBuf[id] = await A.ctx.decodeAudioData(u.buffer); n++;
    } catch (e) { console.warn('VO decode failed', id); }
  }));
  return n;
}
export async function loadVO(id, arrayBuffer) {
  if (!A.on) return;
  try { A.voBuf[id] = await A.ctx.decodeAudioData(arrayBuffer); } catch (e) { console.warn('VO decode failed', id); }
}

// ---------- procedural music ----------
const M = { mode: 'off', step: 0, next: 0, layers: {}, target: {}, bpm: 145 };
const CH = [ // chord per bar: root freq + triad (semitones)
  [73.42, [0, 3, 7]], [73.42, [0, 3, 7]], [58.27, [0, 4, 7]], [65.41, [0, 4, 7]],
  [73.42, [0, 3, 7]], [73.42, [0, 3, 7]], [87.31, [0, 4, 7]], [65.41, [0, 4, 7]],
];
const OST = [0, 0, 12, 0, 0, 12, 0, 7, 0, 0, 12, 0, 3, 5, 7, 12];
const st = (f, s) => f * Math.pow(2, s / 12);
const MODES = {
  off: { pad: 0, ost: 0, drum: 0, brass: 0, choir: 0 },
  intro: { pad: 0.8, ost: 0.25, drum: 0.35, brass: 0, choir: 0 },
  fight: { pad: 0.55, ost: 0.85, drum: 0.85, brass: 0.25, choir: 0 },
  turret: { pad: 0.55, ost: 1, drum: 1, brass: 0.85, choir: 0.2 },
  bridge: { pad: 0.7, ost: 1, drum: 1, brass: 1, choir: 0.9 },
  silence: { pad: 0, ost: 0, drum: 0, brass: 0, choir: 0 },
  end: { pad: 0.65, ost: 0, drum: 0, brass: 0, choir: 0.55 },
};

function initMusic() {
  const ctx = A.ctx;
  for (const k of ['pad', 'ost', 'drum', 'brass', 'choir']) M.layers[k] = gain(0, A.music);
  // pad: detuned saws -> lowpass
  const padLP = ctx.createBiquadFilter(); padLP.type = 'lowpass'; padLP.frequency.value = 520; padLP.connect(M.layers.pad);
  M.padOsc = [];
  for (let v = 0; v < 4; v++) for (const det of [-7, 0, 7]) {
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.detune.value = det; o.frequency.value = 73.42;
    const g = gain(0.05); o.connect(g); g.connect(padLP); o.start(); M.padOsc.push({ o, v });
  }
  // choir: saws through formants
  const f1 = ctx.createBiquadFilter(); f1.type = 'bandpass'; f1.frequency.value = 720; f1.Q.value = 5;
  const f2 = ctx.createBiquadFilter(); f2.type = 'bandpass'; f2.frequency.value = 1150; f2.Q.value = 6;
  const cg = gain(1); f1.connect(cg); f2.connect(cg); cg.connect(M.layers.choir);
  M.choirOsc = [];
  for (let v = 0; v < 3; v++) for (const det of [-9, 4]) {
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.detune.value = det;
    const g = gain(0.09); o.connect(g); g.connect(f1); g.connect(f2); o.start(); M.choirOsc.push({ o, v });
  }
  M.noise = A.b.lp_noise;
  setInterval(schedule, 25);
}

// ---------- recorded music cues (sliced from the delivered track); falls back to procedural music
A.cues = {};
// each mode lists cues in order of preference; the first one that is loaded plays (Part 5 cues fall back to the train score until delivered)
const CUEMAP = { intro: ['M_CHASE'], fight: ['M_TRAIN'], turret: ['M_TURRET'], bridge: ['M_BRIDGE'], end: ['M_END'], title: ['M_INTRO'],
  p5calm: ['M5_AWAKE', 'M_INTRO'], p5defend: ['M5_DEFEND', 'M_TRAIN'], p5jugg: ['M5_JUGG', 'M_TURRET'], p5loss: ['M5_LOSS'], p5final: ['M5_FINAL', 'M_BRIDGE'], p6end: ['M6_END', 'M_END'], credits: ['END_CREDITS'], p1dark: ['M5_AWAKE', 'M_INTRO'], p1fight: ['M1_BUILD', 'M5_DEFEND'], p2ride: ['M5_AWAKE', 'M_INTRO'], p2fight: ['M5_JUGG', 'M_TURRET'] };
const ONCE = new Set(['M_END', 'M5_LOSS', 'M6_END', 'END_CREDITS']);
let cue = null;
// Recorded gunshots (CC0, The Free Firearm Sound Library, Still North Media / Ben Jaszczak): single shots cut from
// the 'Prepared SFX' takes (tools/slice_sfx.py). They replace the synthetic close/far layers per weapon class once decoded;
// the procedural mechanism clicks and the room/valley tails stay on top. Leading silence (encoder priming) is trimmed.
const REC = { // class -> [close prefix, gain, rate]
  m4: ['m4_c', 1.3, 1.0], ak: ['ak_c', 1.5, 1.0], ak12: ['ak_c', 1.4, 1.05], smg: ['smg_c', 1.6, 1.0], pistol: ['pistol_c', 1.3, 1.0],
  saiga: ['shot_c', 1.9, 1.0], ubsg: ['shot_c', 1.6, 1.06], svd: ['heavy_c', 1.9, 1.0], pkm: ['heavy_c', 1.7, 1.07],
};
const RECF = { rifle: ['rifle_f', 'rifle_f2'], smg: ['smg_f'], shotgun: ['shot_f'], heavy: ['heavy_f'], pistol: ['pistol_f'] };
function trimLead(buf) {
  const d = buf.getChannelData(0); let i = 0; while (i < d.length && Math.abs(d[i]) < 0.02) i++;
  i = Math.max(0, i - 48); if (i < 16) return buf;
  const out = A.ctx.createBuffer(buf.numberOfChannels, buf.length - i, buf.sampleRate);
  for (let c = 0; c < buf.numberOfChannels; c++) out.getChannelData(c).set(buf.getChannelData(c).subarray(i));
  return out;
}
export async function loadSFX(map) {
  if (!A.on || !map || !A.gun) return 0;
  const got = {}, raw = {};
  await Promise.all(Object.entries(map).map(async ([id, b64]) => {
    try { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); const b = await A.ctx.decodeAudioData(u.buffer); if (/^(wind|railbed|rotorcraft|knockcode|windowpane)/.test(id)) raw[id] = b; else got[id] = trimLead(b); }
    catch (e) { console.warn('sfx decode failed', id); }
  }));
  const pre = (p) => Object.keys(got).filter((k) => k.startsWith(p) && /^\d+$/.test(k.slice(p.length))).sort().map((k) => got[k]);
  for (const [cls, [p, g, r]] of Object.entries(REC)) { const L = pre(p); if (L.length && A.gun[cls]) { A.gun[cls].close = L; A.gun[cls].g = g; A.gun[cls].r = r; } }
  for (const [k, ps] of Object.entries(RECF)) { const L = ps.flatMap(pre); if (L.length) A.far[k] = L; }
  A.farG = 1.45;
  const hv = pre('heavy_c'); if (hv.length) A.b.dshk_rec = hv;
  // reload foley per family (AR-15 / AK-47 / 1911 masters): magout_*, magin_*, bolt_*, rack_ak
  for (const f of ['ar', 'ak', 'pistol']) for (const s of ['magout', 'magin', 'bolt']) { const L = pre(`${s}_${f}`); if (L.length) A.b[`${s}_${f}`] = L; }
  { const L = pre('rack_ak'); if (L.length) A.b.rack_ak = L; }
  // recorded crashes / explosions (CC0 OpenGameArt layers, tools/make_impacts.py): crash_h* heavy (helicopter, train car
  // or bridge span onto the ice), crash_m* medium (snowmobile rollover, a car tipping off the lip), expl* explosions,
  // tear* the bridge span shearing off its piers
  { const L = pre('crash_h'); if (L.length) A.b.crash_big = L; }
  { const L = pre('crash_m'); if (L.length) A.b.crash = L; }
  { const L = pre('expl'); if (L.length) A.b.explosion = L; }
  { const L = pre('tear'); if (L.length) A.b.tear = L; }
  // recorded footsteps (CC0 Kenney / OpenGameArt recordings + layers, tools/make_steps.py): st_<surface><n>; the synthesized
  // banks built in buildGunBank stay in place for any surface whose files did not decode
  for (const s of Object.keys(A.steps)) { const L = pre('st_' + s); if (L.length) A.steps[s] = L; }
  if (raw.wind_rec0) { // real wind, 24 s seamless window inside 0.3 s wrap-around padding; cross-faded in under the running loop
    const w = raw.wind_rec0; w._loop = [0.15, 24.15]; A.b.wind = w;
    if (A.windLoop && A.windLoop.swap) A.windLoop.swap(w, 0.8);
  }
  // The track bed belongs only to the moving train. The shaft and generator retain their motor.
  for (const [name,buf] of [['track',raw.railbed0],['heli',raw.rotorcraft0]]) {
    if (!buf || buf.duration < 4.65) continue;
    buf._loop=[.15,4.65]; A.b[name]=buf;
    for (const h of A.loops) if(h.name===name) h.swap(buf,.44);
  }
  if(raw.windowpane0) A.b.glass=raw.windowpane0;
  if(raw.knockcode0) A.b.knocks=raw.knockcode0;
  A.recorded = Object.keys(got).length + Object.keys(raw).length;
  return A.recorded;
}
export async function loadMusic(map) {
  if (!A.on || !map) return 0;
  let n = 0;
  await Promise.all(Object.entries(map).map(async ([id, b64]) => {
    try {
      const bin = atob(b64); const u = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      A.cues[id] = await A.ctx.decodeAudioData(u.buffer); n++;
    } catch (e) { console.warn('music decode failed', id); }
  }));
  A.musicReady=true;
  if (n && M.mode && M.mode !== 'off') { const m = M.mode; M.mode = ''; musicMode(m); }
  return n;
}
function playCue(id, fast) {
  if (cue && cue.id === id && !cue.ended) return;
  const ctx = A.ctx, t = ctx.currentTime;
  if (cue) { const c = cue; c.g.gain.cancelScheduledValues(t); c.g.gain.setTargetAtTime(0, t, fast ? 0.05 : 0.6); setTimeout(() => c.stop(), 4000); }
  cue = null; A.scoreName=id;
  const buf = id && A.cues[id]; if (!buf) return;
  const g = gain(0, A.musicCue); g.gain.setTargetAtTime(1, t, ONCE.has(id) ? 0.2 : 0.5);
  const once = ONCE.has(id), srcs = [];
  let next = t + 0.03;
  const sched = () => {
    while (next < ctx.currentTime + 1.2) {
      const s = ctx.createBufferSource(); s.buffer = buf; s.connect(g); s.start(next); srcs.push(s);
      if (srcs.length > 4) srcs.shift();
      next = once ? Infinity : next + buf.duration - 0.03;
    }
  };
  sched();
  const iv = once ? 0 : setInterval(sched, 250);
  cue = { id, g, stop() { clearInterval(iv); for (const s of srcs) { try { s.stop(); } catch {} } g.disconnect(); } };
  if(once) {
    const active=cue;
    srcs[0].onended=()=>{active.ended=true;g.disconnect();};
  }
}

export function musicMode(mode) {
  if (!A.on) return;
  mixMode(A,mode);
  if (A.musicReady && Object.keys(A.cues).length) {
    M.mode = mode;
    for (const k of Object.keys(M.layers)) M.layers[k].gain.setTargetAtTime(0, A.ctx.currentTime, 0.2);
    const id = (CUEMAP[mode] || []).find((k) => A.cues[k]) || null;
    if (id && cue && cue.id === id && !ONCE.has(id)) return; // already playing
    playCue(id, mode === 'silence');
    return;
  }
  M.mode = mode;
  const tgt = MODES[mode] || MODES.off;
  const t = A.ctx.currentTime;
  for (const k of Object.keys(M.layers)) M.layers[k].gain.setTargetAtTime(tgt[k], t, mode === 'silence' ? 0.05 : 1.2);
  if (M.next < t) M.next = t + 0.05;
}

function schedule() {
  if (!A.on || A.ctx.state !== 'running') return;
  const ctx = A.ctx, sp = 60 / M.bpm / 4;
  if (M.next < ctx.currentTime - 0.2) M.next = ctx.currentTime + 0.02;
  const tgt = MODES[M.mode] || MODES.off;
  while (M.next < ctx.currentTime + 0.15) {
    const s = M.step % 16, bar = Math.floor(M.step / 16) % CH.length, t = M.next;
    const [root, tri] = CH[bar];
    if (s === 0) {
      M.padOsc.forEach(({ o, v }) => o.frequency.setTargetAtTime(st(root * 2, v < 3 ? tri[v] : 12), t, 0.08));
      M.choirOsc.forEach(({ o, v }) => o.frequency.setTargetAtTime(st(root * 4, tri[v]), t, 0.2));
    }
    if (tgt.ost > 0.01) note(t, st(root * 2, OST[s]), 0.13);
    if (tgt.drum > 0.01) {
      const hard = tgt.drum > 0.6;
      if ([0, 6, 8, 11].includes(s) || (hard && [3, 14].includes(s)) || (M.mode === 'bridge' && [12, 13, 15].includes(s))) taiko(t, s === 0 ? 1 : 0.7, M.mode === 'bridge' && s > 11 ? 70 : 52);
      if (hard && (s === 4 || s === 12)) snare(t);
      if (hard && s % 2 === 0) hat(t);
    }
    if (tgt.brass > 0.01 && (s === 0 || (s === 10 && bar % 2 === 1))) brass(t, root, tri);
    M.next += sp; M.step++;
  }
}
function note(t, f, dur) {
  const ctx = A.ctx, o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 3; lp.frequency.setValueAtTime(2200, t); lp.frequency.exponentialRampToValueAtTime(260, t + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(lp); lp.connect(g); g.connect(M.layers.ost); o.start(t); o.stop(t + dur + 0.02);
}
function taiko(t, v, f0) {
  const ctx = A.ctx, o = ctx.createOscillator(); o.type = 'sine';
  o.frequency.setValueAtTime(f0 * 2.4, t); o.frequency.exponentialRampToValueAtTime(f0, t + 0.12);
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.9 * v, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
  o.connect(g); g.connect(M.layers.drum); o.start(t); o.stop(t + 0.6);
  const n = ctx.createBufferSource(); n.buffer = M.noise; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
  const ng = ctx.createGain(); ng.gain.setValueAtTime(0.25 * v, t); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
  n.connect(lp); lp.connect(ng); ng.connect(M.layers.drum); n.start(t, Math.random() * 0.5); n.stop(t + 0.15);
}
function snare(t) {
  const ctx = A.ctx, n = ctx.createBufferSource(); n.buffer = M.noise;
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1900; bp.Q.value = 0.8;
  const g = ctx.createGain(); g.gain.setValueAtTime(0.35, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
  n.connect(bp); bp.connect(g); g.connect(M.layers.drum); n.start(t, Math.random() * 0.5); n.stop(t + 0.2);
}
function hat(t) {
  const ctx = A.ctx, n = ctx.createBufferSource(); n.buffer = M.noise;
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 7000;
  const g = ctx.createGain(); g.gain.setValueAtTime(0.06, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
  n.connect(hp); hp.connect(g); g.connect(M.layers.drum); n.start(t, Math.random() * 0.5); n.stop(t + 0.05);
}
function brass(t, root, tri) {
  const ctx = A.ctx, lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 1.5;
  lp.frequency.setValueAtTime(350, t); lp.frequency.linearRampToValueAtTime(2400, t + 0.06); lp.frequency.exponentialRampToValueAtTime(500, t + 0.7);
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.8);
  lp.connect(g); g.connect(M.layers.brass);
  for (const s of [0, tri[1], tri[2], 12]) for (const det of [-8, 8]) {
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = st(root * 4, s); o.detune.value = det;
    o.connect(lp); o.start(t); o.stop(t + 0.85);
  }
}

if (typeof window !== 'undefined') { window.__A = A; window.__play = play; window.__impactSnd = impactSnd; window.__footstep = footstep; } // test hooks
