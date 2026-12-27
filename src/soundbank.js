// The existing procedural effects can run before the first gesture. The worker
// supplies a small createBuffer adapter and the fallback uses an actual context.
const TAU = Math.PI * 2;
let SR, A;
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
  // Body impact, equipment rattle and helmet strike. The short noise
  // transient cuts through a rifle report. The low resonance dies first.
  for(const [id,freq,metal] of [['webbing',157,0],['plateHit',206,.28],['helmetHit',275,.54]]){
    B[id]=mk(.176,(d,n)=>{
      const click= Math.floor(.013*SR);
      for(let i=0;i<n;i++){
        const t=i/SR;
        const phase=TAU*(freq*.61*t+freq*.016*(1-Math.exp(-t/.012)));
        d[i]=.67*Math.sin(phase)*Math.exp(-t/.027)+.31*rnd()*Math.exp(-t/.004);
      }
      grain(d,0,n,1700,1.5,1.18,.009);
      grain(d,click,n,3850,2.7,.73,.013);
      grain(d,Math.floor(.031*SR),n,720,2.5,.72,.021);
      if(metal)strike(d,click,n,id==='helmetHit'?1140:765,.013,metal,2);
    });
  }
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

export function prepareBank(ctx,rate) {
  SR = rate;
  A = {ctx,b:{}};
  buildBuffers();
  A.b.track = A.b.train;
  buildGunBank();
  const result = A;
  delete result.ctx;
  A = null;
  return result;
}
