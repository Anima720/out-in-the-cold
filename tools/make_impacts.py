"""Build the recorded crash / explosion / wind layers in assets/sfx from CC0 OpenGameArt recordings.

usage: python3 tools/make_impacts.py <dir with clones of github.com/zuujis-cc0/opengameart-sound-effect{,-3,-6,-8}>
(partial clones are fine: files are read with `git show HEAD:<path>`). Needs ffmpeg, numpy, scipy.

Why: the old synthetic crash had four sine partials ringing for ~1 s on top of the noise, which read as a struck bell.
These composites contain no sustained tones: a recorded impact/body, a recorded crunch, recorded debris, plus two
procedural layers made here (scrap-metal grains = very short noise bursts through moderate-Q band-passes, and a
brown-noise rumble). Every output is mono, peak-normalised to -1 dBFS and loudness-matched per family.
"""
import subprocess, sys, json, pathlib
import numpy as np
from scipy.signal import lfilter, butter, sosfilt

ROOT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.')
OUT = pathlib.Path(__file__).resolve().parent.parent / 'assets' / 'sfx'; OUT.mkdir(parents=True, exist_ok=True)
SR = 44100
C150 = '150-combat-sound-effects/150gameeffectsounds/03_explosions_destruction/'
SRC = {  # id -> (mirror repo, path)
    'dull': ('opengameart-sound-effect-6', 'various-sound-effects-0/dull_explosion.wav'),
    'crush': ('opengameart-sound-effect-6', 'various-sound-effects-0/crush.wav'),
    'stone': ('opengameart-sound-effect-6', 'various-sound-effects-0/break_stone.wav'),
    'rock': ('opengameart-sound-effect-6', 'various-sound-effects-0/small_rock_impact.wav'),
    'mech': ('opengameart-sound-effect-8', 'mechanical-explosion/mechanical_explosion.wav'),
    'brk1': ('opengameart-sound-effect', C150 + 'Break_01_s01.wav'),
    'brk2': ('opengameart-sound-effect', C150 + 'Break_02_s01.wav'),
    'blast1': ('opengameart-sound-effect', C150 + 'BlastImpact_01_s01.wav'),
    'blast3': ('opengameart-sound-effect', C150 + 'BlastImpact_03_s01.wav'),
    'crunch1': ('opengameart-sound-effect', C150 + 'explosion_crunch_001_48kHz_16bit_1.36s_5803a7f0_s04.wav'),
    'crunch4': ('opengameart-sound-effect', C150 + 'explosion_crunch_004_48kHz_16bit_1.98s_b6838d5c_s04.wav'),
    'sub': ('opengameart-sound-effect', C150 + 'low_frequency_explosion_000_48kHz_16bit_2s_84586419_s04.wav'),
    'wind': ('opengameart-sound-effect-3', 'windy-ambient-noise/windy_ambiance_0.ogg'),
}
_cache = {}
def src(k):
    if k in _cache: return _cache[k]
    repo, path = SRC[k]; f = ROOT / repo / path
    data = f.read_bytes() if f.exists() else subprocess.run(['git', '-C', str(ROOT / repo), 'show', 'HEAD:' + path], capture_output=True, check=True).stdout
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', '-', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], input=data, capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).astype(np.float64)
    i = np.argmax(np.abs(x) > 0.02 * np.abs(x).max()); x = x[max(0, i - 20):]  # drop leading silence
    x /= np.abs(x).max() + 1e-12
    _cache[k] = x; return x

def lp(x, fc, o=2): return sosfilt(butter(o, fc, 'low', fs=SR, output='sos'), x)
def hp(x, fc, o=2): return sosfilt(butter(o, fc, 'high', fs=SR, output='sos'), x)
def fade(x, a=0.002, r=0.3):
    x = x.copy(); n = len(x); na, nr = int(a * SR), min(n, int(r * SR))
    if na: x[:na] *= np.linspace(0, 1, na)
    if nr: x[n - nr:] *= 0.5 + 0.5 * np.cos(np.linspace(0, np.pi, nr))
    return x
def bandpass(x, f, q):  # RBJ band-pass (constant 0 dB peak)
    w = 2 * np.pi * f / SR; al = np.sin(w) / (2 * q); a0 = 1 + al
    return lfilter([al / a0, 0, -al / a0], [1, -2 * np.cos(w) / a0, (1 - al) / a0], x)

def peq(x, f, q, db):  # RBJ peaking EQ
    A = 10 ** (db / 40); w = 2 * np.pi * f / SR; al = np.sin(w) / (2 * q)
    b = [1 + al * A, -2 * np.cos(w), 1 - al * A]; a = [1 + al / A, -2 * np.cos(w), 1 - al / A]
    return lfilter(np.array(b) / a[0], np.array(a) / a[0], x)

def scrap(dur, n, rng, t_scale=0.5, fmin=500, fmax=4800):
    """Tumbling scrap metal: n grains, onset times exponentially distributed (dense at first), each a 2-22 ms noise
    burst through a Q 4-9 band-pass, so it clanks and rattles but never rings."""
    y = np.zeros(int(dur * SR))
    for _ in range(n):
        t0 = min(dur - 0.05, rng.exponential(t_scale)); L = int(rng.uniform(0.02, 0.06) * SR)
        tau = rng.uniform(0.002, 0.022); t = np.arange(L) / SR
        g = rng.standard_normal(L) * np.exp(-t / tau)
        f = np.exp(rng.uniform(np.log(fmin), np.log(fmax)))
        g = bandpass(g, f, rng.uniform(4, 9)) * rng.uniform(0.3, 1.0) * np.exp(-t0 / (t_scale * 2.5))
        o = int(t0 * SR); y[o:o + L] += g[:len(y) - o]
    return y / (np.abs(y).max() + 1e-12)

def thumps(dur, n, rng, t_scale=0.6):
    """Heavy pieces landing: low noise thuds (lowpassed 180-400 Hz, 30-90 ms)."""
    y = np.zeros(int(dur * SR))
    for _ in range(n):
        t0 = min(dur - 0.2, 0.08 + rng.exponential(t_scale)); L = int(0.15 * SR); t = np.arange(L) / SR
        g = lp(rng.standard_normal(L), rng.uniform(180, 400), 2) * np.exp(-t / rng.uniform(0.03, 0.09)) * rng.uniform(0.4, 1)
        o = int(t0 * SR); y[o:o + L] += g[:len(y) - o]
    return y / (np.abs(y).max() + 1e-12)

def rumble(dur, rng, att=0.04, dec=1.2, fc=140):
    n = int(dur * SR); b = lfilter([1], [1, -0.995], rng.standard_normal(n)); b = lp(b, fc, 2)
    t = np.arange(n) / SR; return b / (np.abs(b).max() + 1e-12) * np.minimum(1, t / att) * np.exp(-t / dec)

def mix(dur, layers):
    y = np.zeros(int(dur * SR))
    for x, g, t0 in layers:
        o = int(t0 * SR); m = min(len(x), len(y) - o)
        if m > 0: y[o:o + m] += x[:m] * g
    return y

def rms_db(y):  # loudness of the loud part (frames within 20 dB of the max)
    w = int(0.05 * SR); f = np.array([np.sqrt(np.mean(y[i:i + w] ** 2)) for i in range(0, len(y) - w, w)])
    f = f[f > f.max() * 0.1]; return 20 * np.log10(np.sqrt(np.mean(f ** 2)) + 1e-12)

def enc(y, name, br='96k', peak=True):
    y = (y / (np.abs(y).max() + 1e-12) if peak else y) * 0.89
    pcm = (np.clip(y, -1, 1) * 32767).astype('<i2')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', br, str(OUT / (name + '.mp3'))], input=pcm.tobytes(), check=True)
    return {'len': round(len(y) / SR, 2), 'loud_db': round(rms_db(y), 1)}

def norm_family(ys, target):
    """peak-normalise, then pull the louder members down so the family sits at the same loudness"""
    out = []
    for y in ys:
        y = y / (np.abs(y).max() + 1e-12); d = rms_db(y) - target
        out.append(y * 10 ** (-max(0, d) / 20))
    return out  # peaks <= 1: encode these with peak=False so the matching survives

rep = {}
rng = np.random.default_rng(7)
# ---- heavy crash: helicopter hitting the ground, a train car / the bridge span landing on the river ice
H = []
for k in range(2):
    r = np.random.default_rng(100 + k); D = 4.6
    body = 'mech' if k == 0 else 'blast1'
    y = mix(D, [
        (lp(src(body), 6000), 0.9, 0.0),                       # the hit itself
        (src('dull'), 0.85, 0.01),                             # weight + natural decay
        (lp(src('sub'), 220), 0.7, 0.0),                       # sub-bass punch
        (src('crush'), 0.8, 0.015 + 0.02 * k),                 # crumpling
        (fade(src('crunch4' if k == 0 else 'crunch1'), 0.002, 0.5), 0.35, 0.05),  # tearing / crackle
        (hp(src('stone'), 150), 0.55, 0.18 + 0.1 * k),         # debris rain
        (fade(src('rock'), 0.002, 0.2), 0.4, 0.9 + 0.3 * k),
        (scrap(D, 90, r, 0.55), 0.42, 0.0),                    # panels / struts / rotor fragments
        (thumps(D, 7, r, 0.7), 0.5, 0.0),
        (rumble(D, r, 0.05, 1.3), 0.6, 0.0),
    ])
    H.append(fade(y, 0.001, 1.2))
for k, y in enumerate(norm_family(H, -15)): rep[f'crash_h{k}'] = enc(y, f'crash_h{k}', peak=False)
# ---- medium crash: a snowmobile rolling over, a freight car tipping off the lip
M = []
for k in range(3):
    r = np.random.default_rng(200 + k); D = 2.2
    y = mix(D, [
        (src('crush'), 1.0, 0.0),
        (src(['brk1', 'brk2', 'brk1'][k]), 0.55, 0.01),
        (lp(src(['blast1', 'blast3', 'blast3'][k]), 3500), 0.45, 0.0),
        (fade(src('rock'), 0.002, 0.2), 0.45, 0.12 + 0.05 * k),
        (scrap(D, 40, r, 0.3, 700, 5200), 0.38, 0.0),
        (thumps(D, 3, r, 0.35), 0.45, 0.0),
        (rumble(D, r, 0.02, 0.45, 180), 0.35, 0.0),
    ])
    M.append(fade(y, 0.001, 0.6))
for k, y in enumerate(norm_family(M, -14)): rep[f'crash_m{k}'] = enc(y, f'crash_m{k}', peak=False)
# ---- a steel span tearing loose (the bridge after the charges): no single hit, a 3.5 s cascade of crunching, shearing
# fragments over a swelling rumble, with heavy members dropping away
r = np.random.default_rng(400); D = 3.8
sw = np.minimum(1, np.arange(int(D * SR)) / SR / 0.6)
y = mix(D, [
    (fade(src('crunch4'), 0.01, 0.6), 0.55, 0.0), (fade(src('crunch1'), 0.01, 0.4), 0.45, 1.1),
    (src('crush'), 0.6, 0.05), (src('crush'), 0.45, 0.8), (hp(src('stone'), 200), 0.5, 0.5),
    (scrap(D, 160, r, 1.2, 300, 3000), 0.5, 0.0), (thumps(D, 9, r, 1.0), 0.5, 0.2),
    (rumble(D, r, 0.5, 1.8, 110) * sw, 0.7, 0.0),
])
rep['tear0'] = enc(fade(y, 0.02, 1.0), 'tear0')
# ---- explosions (grenades, RPGs, vehicles, the breach charge)
E = []
for k in range(3):
    r = np.random.default_rng(300 + k); D = 3.4
    L = [(lp(src('sub'), 200), 0.75, 0.0), (rumble(D, r, 0.03, 0.9, 120), 0.45, 0.0)]
    if k == 0: L += [(src('mech'), 1.0, 0.0), (src('dull'), 0.55, 0.0), (hp(src('stone'), 300), 0.25, 0.35)]
    if k == 1: L += [(src('dull'), 1.0, 0.0), (src('crush'), 0.45, 0.004), (fade(src('crunch1'), 0.002, 0.5), 0.3, 0.02)]
    if k == 2: L += [(src('mech'), 0.85, 0.0), (src('dull'), 0.7, 0.012), (src('blast3'), 0.35, 0.0), (scrap(D, 25, r, 0.5, 900, 6000), 0.12, 0.25)]
    E.append(fade(mix(D, L), 0.001, 1.0))
for k, y in enumerate(norm_family(E, -14)): rep[f'expl{k}'] = enc(y, f'expl{k}', peak=False)
# ---- wind: 24 s of a real windy recording, looped with an equal-power crossfade
w = src('wind'); seg, xf = int(24 * SR), int(2.0 * SR); a = int(30 * SR)
body = w[a:a + seg + xf].copy(); t = np.linspace(0, np.pi / 2, xf)
loopw = body[:seg].copy(); loopw[:xf] = body[:xf] * np.sin(t) + body[seg:seg + xf] * np.cos(t)
loopw = peq(hp(loopw, 60), 527, 7, -11)  # the recording has a steady ~527 Hz whistle; keep the gusts, lose the drone
# pad with 0.3 s of wrap-around on both sides: the file is then periodic (period 24 s) between 0 and its end, so the
# player can loop any 24 s window (loopStart 0.15 s) and stay seamless whatever priming delay the MP3 decoder adds
P = int(0.3 * SR); loopw = np.concatenate([loopw[-P:], loopw, loopw[:P]])
rep['wind_rec0'] = enc(loopw, 'wind_rec0', '64k')
print(json.dumps(rep, indent=1))
