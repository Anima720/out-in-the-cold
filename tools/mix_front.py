"""Make original pressure cues and vehicle one-shots from the dry WAV masters.
Usage: python tools/mix_front.py PATH_TO_SOURCES (FFmpeg and NumPy).
"""
from pathlib import Path
import subprocess
import sys
import numpy as np

root = Path(__file__).resolve().parents[1]
rate = 32000


def mix(src, a, b, name, fade=.08, stereo=False):
    source = Path(sys.argv[1]) / (src + '.wav')
    channels = 2 if stereo else 1
    common = ['ffmpeg', '-v', 'error']
    raw = subprocess.check_output(common + ['-ss', str(a), '-i', str(source),
        '-t', str(b-a), '-af', 'highpass=f=25', '-ac', str(channels), '-ar', str(rate), '-f', 'f32le', '-'])
    x = np.frombuffer(raw, np.float32).reshape(-1, channels).copy()
    assert len(x) > .97*(b-a)*rate
    for side, duration in ((x, .006), (x[::-1], fade)):
        n = int(rate*duration)
        side[:n] *= np.sin(np.linspace(0, np.pi/2, n))[:, None] ** 2
    peak = np.max(np.abs(x))
    assert peak > 1e-4
    x *= .78 / peak
    folder = 'music' if stereo else 'sfx'
    target = root / 'assets' / folder / (name+'.mp3')
    subprocess.run(common+['-y', '-f', 'f32le', '-ar', str(rate), '-ac', str(channels), '-i', '-',
        '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '128k' if stereo else '80k', str(target)],
        input=x.tobytes(), check=True)
    print(name, 's', len(x)/rate, 'rms', round(float(np.mean(x*x)**.5), 4))


mix('BATTALION', 0, 5.41, 'SWELL_IMPACT', stereo=True)
mix('BATTALION', 5.95, 10.64, 'SWELL_ROLL', stereo=True)
mix('BATTALION', 11.33, 16.86, 'SWELL_ARMOR', stereo=True)
mix('BATTALION', 17.02, 24, 'SWELL_RIDGE', stereo=True)
mix('MECHANICAL', 0, 5.7, 'stall0')
mix('MECHANICAL', 12.48, 15.06, 'flypast0')
mix('OVERHEAD', 1.25, 8, 'overhead0', fade=.63)
