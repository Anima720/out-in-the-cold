"""Render original interaction, cage and motor foley.
python tools/mix_foley.py PATH_TO_DRY_WAV_MASTERS (NumPy and FFmpeg).
Keep the loop durations and 150 ms padding in sync with installFoley().
"""
from pathlib import Path
import subprocess
import sys
import numpy as np

dest = Path(__file__).resolve().parents[1] / 'assets' / 'sfx'
rate = 32000
common = ['ffmpeg', '-v', 'error']


def take(src, start, end):
    raw = subprocess.check_output(common + ['-ss', str(start), '-i',
        str(Path(sys.argv[1]) / (src + '.wav')), '-t', str(end-start),
        '-af', 'highpass=f=27', '-ac', '1', '-ar', str(rate), '-f', 'f32le', '-'])
    return np.frombuffer(raw, np.float32).copy()


def export(name, x, peak=.8):
    assert np.max(abs(x)) > .0001
    x *= peak / np.max(abs(x))
    path = dest / (name+'0.mp3')
    subprocess.run(common+['-y', '-f', 'f32le', '-ar', str(rate), '-ac', '1', '-i', '-',
        '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '80k', str(path)],
        input=x.astype(np.float32).tobytes(), check=True)
    print(name, round(len(x)/rate, 3), 's / RMS', round(float(np.mean(x*x)**.5), 4))


def clip(name, src, start, end, fade=.068):
    x = take(src, start, end)
    for side, duration in ((x, .003), (x[::-1], fade)):
        n = round(rate * duration)
        side[:n] *= np.sin(np.linspace(0, np.pi/2, n)) ** 2
    export(name, x)


def motor(name, src, start, seconds):
    # Search one short period for the closest phase match at the splice.
    # Fixed loop length, so resampling in a different AudioContext is harmless.
    n, fade, pad = round(rate*seconds), round(rate*.63), round(rate*.15)
    x = take(src, start, start + seconds + .91)
    y = x[:fade]
    window = x[n:n+fade+round(rate*.18)]
    offset = np.correlate(window[::4], y[::4], mode='valid').argmax()*4
    a = max(0, offset-6)
    offset = a + np.correlate(window[a:offset+8+fade], y, mode='valid').argmax()
    # Advance into the tail, keep samples on either side contiguous.
    w = np.linspace(0, np.pi/2, fade)
    source = x[n+offset:n+offset+fade]
    result = x[:n].copy()
    result[:fade] = source*np.cos(w) + y*np.sin(w)
    # Distribute a small rate difference through the recording before blending.
    result[fade:] = np.interp(np.linspace(fade,n+offset,n-fade,endpoint=False),
                              np.arange(n+offset),x[:n+offset])
    result = np.roll(result, n//2)
    peak = min(.75, .124*np.max(abs(result))/np.sqrt(np.mean(result**2)))
    export(name, np.pad(result, pad, mode='wrap'), peak)


clip('grating', 'CAGE', .069, 2.53)
clip('foldgate', 'CAGE', 3.445, 5.65)
clip('gatebolt', 'CAGE', 7.16, 8.45)
clip('unfoldgate', 'CAGE', 11.045, 13.58)
clip('liftbell', 'KEPS', .066, 1.99)
clip('taut', 'KEPS', 3.688, 5.12)
clip('roller', 'KEPS', 7.88, 8.93)
clip('brake', 'KEPS', 11.23, 12.65)
motor('hoist', 'HOIST', 1.54, 7.8)
clip('push', 'CONTROLS', 1.08, 1.47)
clip('breaker', 'CONTROLS', 3.065, 3.84)
clip('clasp', 'CONTROLS', 6.28, 6.82)
clip('tools', 'CONTROLS', 9.478, 11.33)
clip('ammo', 'WEBBING', .265, 2.54)
clip('sling', 'WEBBING', 3.945, 4.61)
clip('medic', 'WEBBING', 7.23, 8.77)
clip('stock', 'WEBBING', 11.307, 12.35)
clip('ignition', 'GENSET', .255, 3.27, .64)
motor('genset', 'GENSET', 4.1, 7.8)
clip('spade', 'WORKS', .514, 2.53)
clip('ratchet', 'WORKS', 3.96, 5.05)
clip('panel', 'WORKS', 7.807, 9.19)
clip('snap', 'WORKS', 11.73, 12.39)
clip('tap', 'WORKS', 13.94, 14.48)
motor('driveline', 'DRIVELINE', .68, 7.8)
motor('snowmotor', 'SNOWMOTOR', .42, 7.8)
motor('blaze', 'BLAZE', .65, 7.8)
clip('canvas', 'CONTACT', .153, .47)
clip('bodyplate', 'CONTACT', 3.575, 3.96)
clip('tick', 'CONTACT', 7.514, 7.941)
clip('scorehit', 'CONTACT', 10.889, 11.44)
