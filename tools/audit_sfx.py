"""Audit the game's one-shot sounds for sustained narrow-band tones (the "bell" problem).

Loads dist/index.html in headless Chrome, dumps each buffer from window.__A.b, and reports the longest time any narrow
spectral peak (>10 dB above its neighbourhood, within 35 dB of the loudest bin) persists. Crashes, impacts and
explosions should stay under ~0.25 s; only things that are meant to be tonal (horn, phone ring, tinnitus, sled engine,
slow-motion drone) ring longer. Also prints loud-part RMS so new sounds can be level-matched.
usage: python3 tools/audit_sfx.py   (needs numpy, scipy, playwright; run `node build.mjs` first)
"""
import asyncio, json, os, sys, base64, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from t_harness import Page
from scipy.ndimage import median_filter
SR = 44100
NAMES = "step:snow step:gravel step:metal step:wood step:concrete soft imp_snow imp_hard imp_wood imp_ice clink shell metal clang ricochet glass icecrack crash crash_big tear explosion rocket clack sled step_metal step_snow step_ore bolt pin thud doorkick ring lock horn screech heart slowmo breath whiz crack hit kill radio dry pump gl magout magin rustle ui flesh heart2 tinnitus".split()
def rms_loud(y):
    w = int(0.05 * SR); f = np.array([np.sqrt(np.mean(y[i:i + w] ** 2)) for i in range(0, max(1, len(y) - w), w)])
    f = f[f > f.max() * 0.1]; return 20 * np.log10(np.sqrt(np.mean(f ** 2)) + 1e-12)
def persistent(x):
    n, h = 2048, 512
    if len(x) < n + h: x = np.pad(x, (0, n + h - len(x)))
    w = np.hanning(n); S = np.array([np.abs(np.fft.rfft(x[i:i + n] * w)) for i in range(0, len(x) - n, h)]).T
    dB = 20 * np.log10(S + 1e-9); fb = np.fft.rfftfreq(n, 1 / SR)
    med = median_filter(dB, size=(31, 1)); peaky = (dB - med > 10) & (dB > dB.max() - 35)
    peaky[(fb < 120) | (fb > 10000)] = False
    pk = peaky | np.roll(peaky, 1, 0) | np.roll(peaky, -1, 0)
    best = (0, 0)
    for k in range(pk.shape[0]):
        run = mx = 0
        for v in pk[k]:
            run = run + 1 if v else 0; mx = max(mx, run)
        if mx > best[0]: best = (mx, fb[k])
    return best[0] * h / SR + n / SR * 0.5, best[1]
async def main():
    P = await Page().open(480, 270, "low")
    ev, j = P.ev, P.j
    await ev("__begin(1)"); await ev("__sim(0.3)")
    for _ in range(90):
        if await j("window.__sfxLoaded||0"): break
        await asyncio.sleep(1)
    js = """(()=>{const names=%s; const o={}; const src=(k)=>k.startsWith('step:')?__A.steps[k.slice(5)]:__A.b[k]; for(const k of names){const v=src(k); if(!v) continue; const arr=Array.isArray(v)?v:[v]; o[k]=arr.map(b=>{const f=b.getChannelData(0); const u=new Uint8Array(f.buffer.slice(f.byteOffset, f.byteOffset+f.byteLength)); let s=''; for(let i=0;i<u.length;i+=0x8000) s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000)); return btoa(s);});} return o;})()""" % json.dumps(NAMES)
    data = await j(js)
    print(f"{'name':12s} var  dur   loudRMS  peak   longest-ring(s) @Hz")
    for k, arr in data.items():
        for i, b in enumerate(arr):
            x = np.frombuffer(base64.b64decode(b), np.float32).astype(np.float64)
            ring, f = persistent(x)
            flag = '  <-- ringing' if ring > 0.25 else ''
            print(f"{k:12s} {i}  {len(x)/SR:5.2f}  {rms_loud(x):6.1f}  {np.abs(x).max():.2f}   {ring:5.2f} @{f:5.0f}{flag}", flush=True)
    await P.close()
asyncio.run(main())
