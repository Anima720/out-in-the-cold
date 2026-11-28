"""Cut single shots out of the CC0 Free Firearm Sound Library 'Prepared SFX' recordings.
Onset = envelope rising past 35% of the file peak, >= 0.3 s after the previous one. Each cut starts 4 ms before the onset,
runs `L` seconds (or to 8 ms before the next onset), gets a cosine fade over its last 40%, and is peak-normalised to -1 dBFS."""
import subprocess, sys, json, pathlib
import numpy as np
SRC = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'FreeFirearmsSFXLibrary/Prepared SFX')  # clone of github.com/buddingmonkey/FreeFirearmsSFXLibrary
OUT = pathlib.Path(__file__).resolve().parent.parent / 'assets' / 'sfx'; OUT.mkdir(parents=True, exist_ok=True)
SR = 48000
def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2)
def onsets(x, thr=0.35, gap=0.3):
    gap = max(gap, GAP) if gap == 0.3 else gap
    env = np.abs(x).max(1); w = int(SR * 0.002)
    env = np.maximum.reduceat(env, np.arange(0, len(env), w)); peak = env.max(); out = []; last = -1e9
    for i, v in enumerate(env):
        t = i * w
        if v > thr * peak and t - last > gap * SR: out.append(t); last = t
    return out
def cut(x, on, nxt, L):
    a = max(0, on - int(0.004 * SR)); b = min(len(x), a + int(L * SR))
    if nxt is not None: b = min(b, nxt - int(0.008 * SR))
    y = x[a:b].copy(); n = len(y); f = int(n * 0.4)
    y[n - f:] *= (0.5 + 0.5 * np.cos(np.linspace(0, np.pi, f)))[:, None]
    y[:int(0.0015 * SR)] *= np.linspace(0, 1, int(0.0015 * SR))[:, None]
    return y / (np.abs(y).max() + 1e-9) * 0.89
def enc(y, name, mono=False):
    pcm = (np.clip(y, -1, 1) * 32767).astype('<i2')
    if mono: pcm = pcm.mean(1).astype('<i2')[:, None]
    ch = '1' if mono else '2'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', ch, '-i', '-', '-c:a', 'libmp3lame', '-b:a', '112k' if mono else '144k', str(OUT / (name + '.mp3'))], input=pcm.tobytes(), check=True)
JOBS = [ # out-name, source, count, length, mono
    ('m4_c', 'AR-15/D_32P.wav', 4, 0.85, False), ('rifle_f', 'AR-15/D_24P.wav', 3, 1.3, True),
    ('ak_c', 'AK-47/C_28P.wav', 4, 0.85, False), ('rifle_f2', 'AK-47/C_31P.wav', 3, 1.3, True),
    ('smg_c', 'PPSh/P_30P.wav', 4, 0.7, False), ('smg_f', 'PPSh/P_16P.wav', 3, 1.2, True),
    ('pistol_c', '1911/A_42P.wav', 4, 0.75, False), ('pistol_f', '1911/A_34P.wav', 3, 1.2, True),
    ('shot_c', 'Nova/O_21P.wav', 3, 1.0, False), ('shot_f', 'Nova/O_17P.wav', 3, 1.4, True),
    ('heavy_c', 'Mosin Nagant/M_21P.wav', 4, 1.0, False), ('heavy_f', 'Mosin Nagant/M_26P.wav', 3, 1.5, True),
]
rep = {}
GAP = 0.3
for name, src, n, L, mono in JOBS:
    GAP = 1.2 if name.endswith('_f') else 0.6
    x = load(SRC / src); ons = onsets(x)
    # keep the loudest, evenly spread shots
    peaks = [np.abs(x[o:o + int(0.02 * SR)]).max() for o in ons]
    order = sorted(range(len(ons)), key=lambda i: -peaks[i])[:n]
    order.sort()
    rep[name] = {'src': src, 'found': len(ons), 'used': [round(ons[i] / SR, 3) for i in order]}
    for k, i in enumerate(order):
        y = cut(x, ons[i], ons[i + 1] if i + 1 < len(ons) else None, L)
        enc(y, f'{name}{k}', mono)
        rep[name].setdefault('len', []).append(round(len(y) / SR, 3))
print(json.dumps(rep, indent=1))

# ---- reload foley from the raw 'Master Tracks' (second argument: path to 'Master Tracks'): first clean event per take,
# gated so quiet handling noise before it is skipped; mono, short.
if len(sys.argv) > 2:
    MT = pathlib.Path(sys.argv[2])
    FOLEY = [('magin_ar', 'AR-15/D_4.wav', 0.5), ('magout_ar', 'AR-15/D_5.wav', 0.45), ('bolt_ar', 'AR-15/D_13.wav', 0.4),
             ('magin_ak', 'AK-47/C_10.wav', 0.5), ('magout_ak', 'AK-47/C_11.wav', 0.45), ('bolt_ak', 'AK-47/C_13.wav', 0.45), ('rack_ak', 'AK-47/C_12.wav', 0.45),
             ('magin_pistol', '1911/A_4.wav', 0.45), ('magout_pistol', '1911/A_5.wav', 0.4), ('bolt_pistol', '1911/A_17.wav', 0.35)]
    for name, src, L in FOLEY:
        x = load(MT / src); ons = onsets(x, thr=0.5, gap=0.8)
        pk = [np.abs(x[o:o + int(0.03 * SR)]).max() for o in ons]
        best = sorted(range(len(ons)), key=lambda i: -pk[i])[:2]; best.sort()
        for k, i in enumerate(best):
            y = cut(x, max(0, ons[i] - int(0.03 * SR)), None, L)
            enc(y, f'{name}{k}', True)
        print(name, len(ons), [round(ons[i] / SR, 2) for i in best])
