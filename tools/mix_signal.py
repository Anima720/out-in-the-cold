"""Master the six original Sound takes from <directory>/<stem>/<stem>.wav.
Python 3, numpy, scipy and FFmpeg. The game builds from the checked-in MP3s.
No uploads, extra downloads or network access. WAV/take directories are not distributed.
"""
from pathlib import Path
import argparse
import subprocess
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt, resample_poly
from scipy.ndimage import uniform_filter1d

ROOT = Path(__file__).resolve().parents[1]
RATE = 48000
LOOPS = {'railbed', 'rotorcraft'}
MUSIC = {'dispatch', 'allhome'}
TARGET = dict(railbed=-19.5, rotorcraft=-21, dispatch=-20, allhome=-19,
              knockcode=-21, windowpane=-20)
def rms(x):
    return np.sqrt(np.mean(x*x))

def loop(x):
    # First 600 ms overlaps the tail of the take. Use the same waveform on
    # both sides of the cut to avoid a transient from resampling or MP3 blocks.
    n = int(4.5*RATE)
    k = len(x)-n
    assert 0 < k < n
    u = np.linspace(0,1,k)[:,None]
    angle = np.pi/4 * (1-np.cos(np.pi*u))
    y = x[:n].copy()
    y[:k] = x[n:]*np.cos(angle) + x[:k]*np.sin(angle)
    pad = int(.15*RATE)
    return np.concatenate((y[-pad:],y,y[:pad]))

def process(path, name):
    rate, raw = wavfile.read(path/name/(name+'.wav'))
    assert raw.dtype == 'int16' and rate == RATE and raw.shape[1] == 2
    stereo = name in MUSIC or name == 'railbed'
    x = raw.astype('float64') / 32768
    if not stereo:
        x = x.mean(axis=1,keepdims=True)
    x = sosfilt(butter(2, 28 if name != 'windowpane' else 100,
                       btype='highpass',fs=RATE,output='sos'), x, axis=0)
    if name in LOOPS:
        # Preserve attacks while limiting variation across repeated passes.
        level = np.sqrt(uniform_filter1d((x*x).mean(axis=1),int(.65*RATE)))
        x *= np.clip((rms(x)/np.maximum(level,.001))**.72,.61,1.38)[:,None]
        x = loop(x)
    else:
        start = np.argmax(np.max(abs(x),axis=1)>.006)
        x = x[max(0,start-550):]
        x[:240] *= np.linspace(0,1,240)[:,None]
        x[-4800:] *= np.linspace(1,0,4800)[:,None]
        # End on a whole Layer III frame to keep one-shot padding consistent.
        x = np.pad(x,((0,(-len(x))%1152),(0,0)))
    ceiling = .69 if name == 'windowpane' else .83
    x *= min(10**(TARGET[name]/20)/rms(x),ceiling/np.max(abs(x)))
    dest = ROOT/'assets'/('music' if name in MUSIC else 'sfx')/(
         (name.upper() if name in MUSIC else name+'0')+'.mp3')
    common = ['ffmpeg','-hide_banner','-loglevel','error','-nostdin']
    fmt = ['-f','f32le','-ar',str(RATE),'-ac',str(x.shape[1])]
    subprocess.run(common+fmt+['-i','pipe:0','-map_metadata','-1','-c:a','libmp3lame',
                    '-b:a','160k' if stereo else '96k','-y',str(dest)],
                   check=True,input=x.astype('<f4').tobytes())
    out = subprocess.check_output(common+['-i',str(dest)]+fmt+['pipe:1'])
    y = np.frombuffer(out,dtype='<f4').reshape(-1,x.shape[1])
    peak = np.max(abs(resample_poly(y,4,1,axis=0)))
    assert peak < .99 and abs(len(y)-len(x))<8,(name,peak,len(y),len(x))
    print(dest.name,f'{len(y)/RATE:.3f}s {20*np.log10(rms(y)):.1f}dB RMS {20*np.log10(peak):.1f}dB peak')
    if name in LOOPS:
        for hz in [48000,44100]:
            a=resample_poly(y,hz,RATE,axis=0)
            inner=a[round(.15*hz):round(4.65*hz)]
            step=np.max(abs(inner[-1]-inner[0]))
            bound=np.quantile(abs(np.diff(inner,axis=0)),.9995)
            print(f'  {hz} Hz step {step:.5f}, upper reference {bound:.5f}')
            assert step<bound

if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('takes',type=Path)
    args=parser.parse_args()
    for key in TARGET:
        process(args.takes,key)
