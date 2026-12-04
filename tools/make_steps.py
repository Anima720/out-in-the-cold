"""Build the recorded footstep banks in assets/sfx (st_snow*, st_gravel*, st_metal*, st_wood*, st_concrete*).

usage: python3 tools/make_steps.py <dir holding partial clones of
         github.com/zuujis-cc0/opengameart-sound-effect-6 / -8   (OpenGameArt CC0 mirrors)
         github.com/Boyquotes/kenney-impact-sounds-for-godot           (cloned as 'kenney-impact'; Kenney's CC0 Impact Sounds)>
Files are read with `git show HEAD:<path>` so --filter=blob:none --no-checkout clones are enough. Needs ffmpeg, numpy, scipy.

Why: the synthesized steps (grain clusters + resonant knocks) never sounded like a boot meeting a surface. These banks are
real recordings, level-matched to the old synthetic ones (so every `vol` already tuned in player.js still holds):
  snow      Kenney footstep_snow_000-004, plus heel/toe splices of them (the crunch of one step + the tail of another)
  concrete  Thimras "Metal footsteps on concrete" (hard-soled heel + toe, 25 takes; the clean ones) + Kenney footstep_concrete
  metal     the same hard steps over a recorded sheet-metal body (Kenney impact_plate_light), a very short plank-hollow "tonk"
            (damped modes, < 60 ms: a footfall on a catwalk, not a bell) and a few loose-grating ticks
  wood      Kenney footstep_wood (the hollow floor-board thump, with harmonics added so small speakers still carry it) + a recorded plank
            "tok" (Kenney impact_wood_light) + a heel click from the hard-soled takes
  gravel    no recording of boots on gravel exists in the CC0 pools, so it is granular: a soft heel thump, a crunchy
            recorded step (Spring Spring's snd_fox_footstep, pitched down), and 12-30 tiny stone clicks (small_rock_impact) per step
Every output is mono; each variant is brought to the energy of the old synthetic step (the way a short transient is heard),
through a look-ahead limiter so the sharp heel clicks do not force the whole step down; peaks <= 0.92.
"""
import subprocess, sys, json, pathlib
import numpy as np
from scipy.signal import lfilter, butter, sosfilt
from scipy.ndimage import minimum_filter1d, uniform_filter1d

ROOT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.')
OUT = pathlib.Path(__file__).resolve().parent.parent / 'assets' / 'sfx'; OUT.mkdir(parents=True, exist_ok=True)
SR = 44100
KI = 'addons/kenney impact sounds/'
OGA = {'ms': ('opengameart-sound-effect-8', 'metal-footsteps-on-concrete/metal_steps_48k24b/metal_steps_%02d.wav'),
       'rock': ('opengameart-sound-effect-6', 'various-sound-effects-0/small_rock_impact.wav'),
       'fox': ('opengameart-sound-effect-6', 'various-sound-effects-0/snd_fox_footstep.wav')}
_cache = {}
def _read(repo, path):
    f = ROOT / repo / path
    data = f.read_bytes() if f.exists() else subprocess.run(['git', '-C', str(ROOT / repo), 'show', 'HEAD:' + path], capture_output=True, check=True).stdout
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', '-', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], input=data, capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(np.float64)
def trim(x, lead=0.03, tail_db=-46, rel=0.012):
    """drop leading silence, cut the tail where the 5 ms envelope falls under tail_db re its peak, fade out"""
    x = hp(x, 25, 1)  # DC / sub-bass block
    pk = np.abs(x).max() + 1e-12; i = int(np.argmax(np.abs(x) > lead * pk)); x = x[max(0, i - 24):]
    w = int(0.005 * SR); env = np.sqrt(np.convolve(x * x, np.ones(w) / w, 'same')); idx = np.where(env > pk * 10 ** (tail_db / 20))[0]
    x = x[:idx[-1] + 1] if len(idx) else x
    return fade(x / (np.abs(x).max() + 1e-12), 0.0, rel)
def src(k):
    if k in _cache: return _cache[k]
    if k.startswith('ms'): x = _read(OGA['ms'][0], OGA['ms'][1] % int(k[2:]))
    elif k in OGA: x = _read(*OGA[k])
    else: x = _read('kenney-impact', KI + k + '.ogg')
    _cache[k] = trim(x); return _cache[k]

def lp(x, fc, o=2): return sosfilt(butter(o, fc, 'low', fs=SR, output='sos'), x)
def hp(x, fc, o=2): return sosfilt(butter(o, fc, 'high', fs=SR, output='sos'), x)
def bp(x, lo, hi, o=2): return sosfilt(butter(o, [lo, hi], 'band', fs=SR, output='sos'), x)
def fade(x, a=0.002, r=0.012):
    x = x.copy(); n = len(x); na, nr = int(a * SR), min(n, int(r * SR))
    if na: x[:na] *= np.linspace(0, 1, na)
    if nr: x[n - nr:] *= 0.5 + 0.5 * np.cos(np.linspace(0, np.pi, nr))
    return x
def resample(x, rate):  # play at `rate` (pitch and speed change together)
    n = int(len(x) / rate); return np.interp(np.arange(n) * rate, np.arange(len(x)), x)
def env_db(x, ms=4):
    w = int(ms * 1e-3 * SR); return 10 * np.log10(np.convolve(x * x, np.ones(w) / w, 'same') + 1e-12)
def energy(y): return float(np.sum(y * y)) / SR
def splice(a, b, lo=0.045, hi=0.095, xf=0.006):
    """a's attack + b's tail, joined where both envelopes are at their quietest inside [lo, hi] s (a short equal-power crossfade)"""
    ea, eb = env_db(a), env_db(b); m = min(len(a), len(b)); i0, i1 = int(lo * SR), min(int(hi * SR), m - int(xf * SR) - 2)
    if i1 <= i0: return None
    k = i0 + int(np.argmin(np.maximum(ea[i0:i1], eb[i0:i1]))); n = int(xf * SR); t = np.linspace(0, np.pi / 2, n)
    return np.concatenate([a[:k - n // 2], a[k - n // 2:k + n // 2] * np.cos(t) + b[k - n // 2:k + n // 2] * np.sin(t), b[k + n // 2:]])

def ms_stats(i):
    x = src('ms%d' % i); X = np.abs(np.fft.rfft(x * np.hanning(len(x)), 8192)); f = np.fft.rfftfreq(8192, 1 / SR)
    return len(x) / SR, float((X * f).sum() / (X.sum() + 1e-12)), float(X[f > 4000].sum() / X.sum())

# ---------- reference energy: what the old synthesized steps measured in the game (tools/audit_sfx.py): peak .85, 0.2 s, ~ -17.5 dB rms
REF_E = 0.2 * 10 ** (-17.5 / 10)
def limit(y, ceil=0.92, look=0.0015, rel=0.04):
    """look-ahead peak limiter: gain = min(1, ceil/|y|) over a +-look window, smoothed, with a slow release"""
    g = np.minimum(1.0, ceil / (np.abs(y) + 1e-9)); w = int(look * SR) * 2 + 1
    g = uniform_filter1d(minimum_filter1d(g, w), w); inc = 1 - np.exp(-1.0 / (rel * SR)); out = np.empty_like(g); s = 1.0
    for i, v in enumerate(g):
        s = min(v, s + (1 - s) * inc); out[i] = s
    return y * out
def finish(y, e_scale=1.0, peak=0.92):
    """bring the step to the energy of the old synthetic one (x e_scale) through the limiter; at most +9 dB of make-up gain"""
    y = fade(y - np.mean(y), 0.001, 0.015); target = REF_E * e_scale
    lo, hi = np.sqrt(target / (energy(y) + 1e-12)), 0.0
    hi = lo * 2.8
    if energy(limit(y * lo, peak)) >= target * 0.97: return limit(y * lo, peak)
    for _ in range(18):
        mid = 0.5 * (lo + hi)
        if energy(limit(y * mid, peak)) < target: lo = mid
        else: hi = mid
    return limit(y * hi, peak)

rep = {}
def save(name, y):
    pcm = (np.clip(y, -1, 1) * 32767).astype('<i2')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '96k', str(OUT / (name + '.mp3'))], input=pcm.tobytes(), check=True)
    rep[name] = {'len': round(len(y) / SR, 3), 'peak': round(float(np.abs(y).max()), 2), 'rms_db': round(10 * np.log10(energy(y) / (len(y) / SR) + 1e-12), 1)}

# ---------- snow: real crunches (+ heel/toe splices so a long walk does not repeat every few steps)
S = [fade(src('footstep_snow_00%d' % i), 0.0, 0.03) for i in range(5)]
V = list(S)
for a, b in [(0, 3), (1, 4), (2, 0), (3, 1), (4, 2), (0, 2), (1, 3)]:
    y = splice(S[a], S[b])
    if y is not None: V.append(fade(y, 0.0, 0.03))
for k, y in enumerate(V): save('st_snow%d' % k, finish(y, 0.9))

# ---------- concrete: hard soles; the takes with a clear heel+toe and no extreme brightness, plus the Kenney single stomps
st = {i: ms_stats(i) for i in range(1, 26)}
ok = sorted([i for i in st if 1450 < st[i][1] < 2300 and st[i][0] < 0.19 and st[i][2] < 0.2], key=lambda i: st[i][1])  # boots, not stilettos: keep the duller takes
pick = [ok[int(round(j))] for j in np.linspace(0, len(ok) - 1, min(7, len(ok)))]
rep['concrete_ms_takes'] = pick
C = [src('ms%d' % i) for i in pick] + [src('footstep_concrete_00%d' % i) for i in (0, 1, 3, 4)]
for k, y in enumerate(C): save('st_concrete%d' % k, finish(y, 1.15))

# ---------- metal: the same hard click over a hollow sheet-metal body (recorded), a < 60 ms "tonk" and a few loose-grating ticks
rng = np.random.default_rng(31)
def tonk(f0, dec, n):
    t = np.arange(n) / SR; ph = rng.uniform(0, 6.28, 3)
    return sum(np.sin(2 * np.pi * f0 * r * t + p) * np.exp(-t / (dec / (1 + 0.6 * i))) * a for i, (r, p, a) in enumerate(zip([1, 2.76, 5.4], ph, [1, 0.5, 0.25])))
def ticks(n_ticks, span, n):
    y = np.zeros(n)
    for _ in range(n_ticks):
        t0 = rng.uniform(0.02, span); L = int(0.02 * SR); t = np.arange(L) / SR
        f = rng.uniform(1500, 4800); g = bp(rng.standard_normal(L), f * 0.82, f * 1.22) * np.exp(-t / rng.uniform(0.002, 0.007)) * rng.uniform(0.3, 1)
        o = int(t0 * SR); y[o:o + L] += g[:max(0, n - o)]
    return y
M = []
m_ok = sorted([i for i in st if st[i][1] > 1900 and st[i][0] < 0.19], key=lambda i: -st[i][1])[:10]
rep['metal_ms_takes'] = m_ok
for k, i in enumerate(m_ok):
    base = src('ms%d' % i); n = int((len(base) / SR + 0.07) * SR)
    plate = lp(src('impact_plate_light_00%d' % (k % 5))[:int(0.14 * SR)], 3800) * np.exp(-np.arange(int(0.14 * SR)) / SR / 0.04)
    y = np.zeros(n); y[:len(base)] += base; y[int(0.004 * SR):int(0.004 * SR) + len(plate)] += plate * 0.55
    y += tonk(rng.uniform(150, 240), 0.026, n) * 0.15 + tonk(rng.uniform(520, 760), 0.02, n) * 0.06 + ticks(int(rng.integers(2, 6)), 0.12, n) * 0.10
    M.append(y)
for k, y in enumerate(M): save('st_metal%d' % k, finish(y, 1.15))

# ---------- wood: hollow board thump (+ harmonics, so laptop speakers still carry it) + plank tok + a heel click
W = []
for k in range(10):
    th = hp(src('footstep_wood_00%d' % (k % 5))[:int(0.11 * SR)], 55, 2); th = fade(th, 0.0, 0.03)
    harm = bp(np.tanh(4.0 * th / (np.abs(th).max() + 1e-12)), 180, 1100); harm = fade(harm, 0.0, 0.03)
    tok = fade(lp(src('impact_wood_light_00%d' % ((k * 2 + k // 5) % 5))[:int(0.09 * SR)], 3000), 0.0, 0.03)
    clk = fade(bp(src('ms%d' % pick[k % len(pick)])[:int(0.07 * SR)], 700, 4200), 0.0, 0.02)
    n = int(0.15 * SR); y = np.zeros(n)
    y[:len(th)] += th; y[:len(harm)] += harm * 0.55
    o = int(0.002 * SR) + int(rng.integers(0, 40)); y[o:o + len(tok)] += tok * (0.55 + 0.1 * (k % 3)); y[:len(clk)] += clk * 0.45
    W.append(y)
for k, y in enumerate(W): save('st_wood%d' % k, finish(y, 0.8))

# ---------- gravel: soft heel thump + a crunchy recorded step pitched down + a handful of tiny stone clicks
G = []
click = lp(src('rock')[:int(0.016 * SR)], 7500); click = fade(click / (np.abs(click).max() + 1e-12), 0.0, 0.006)
for k in range(10):
    r = np.random.default_rng(500 + k); n = int(0.24 * SR); y = np.zeros(n)
    th = lp(src('footstep_concrete_00%d' % (1 + k % 2)), 3200); y[:len(th)] += th * 0.55
    cr = hp(resample(src('fox'), r.uniform(0.72, 0.9)), 650); cr = lp(cr, 7800); o = int(r.uniform(0.0, 0.01) * SR); y[o:o + len(cr)] += cr[:n - o] * r.uniform(0.35, 0.5)
    for _ in range(int(r.integers(14, 32))):
        t0 = min(0.17, r.exponential(0.05)); c = resample(click, r.uniform(0.7, 1.25)) * r.uniform(0.18, 0.8) * np.exp(-t0 / 0.14)
        o = int(t0 * SR); y[o:o + len(c)] += c[:max(0, n - o)]
    G.append(y)
for k, y in enumerate(G): save('st_gravel%d' % k, finish(y, 1.0))

print(json.dumps(rep, indent=1))
