"""Turn a model's camouflage cap into the colour of the hat worn over it (so no camo shows between hat and brow).

    python3 tools/cap_recolor.py MODEL HEX        e.g.  price 2c2e31   |   yuri 5c5043

Finds the cap in the mesh (triangles riding the head bone whose texels are camouflage in the mask), rasterises them in
UV space, and in assets/avatars/MODEL_c.jpg paints them the hat colour (keeping the cloth's light and shade), and in
MODEL_m.jpg clears camouflage (R) and head-skin (B) there so the shader leaves them alone. Run once on fresh files from
tools/make_avatars.py (after tools/age_face.py for price).
"""
import sys, json, base64, pathlib
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

NAME, HEX = sys.argv[1], sys.argv[2]
D = pathlib.Path(__file__).resolve().parent.parent / 'assets' / 'avatars'
m = json.load(open(D / f'{NAME}.json'))
b = lambda k, t: np.frombuffer(base64.b64decode(m[k]), t)
uv = b('uv', np.uint16).reshape(-1, 2).astype(np.float32) / 65535
idx = b('idx', np.uint16).reshape(-1, 3)
si = b('si', np.uint8).reshape(-1, 4); sw = b('sw', np.uint8).reshape(-1, 4).astype(np.float32) / 255
pos = b('pos', np.float32).reshape(-1, 3)
HEAD = 5
wH = ((si == HEAD) * sw).sum(1)

C = Image.open(D / f'{NAME}_c.jpg').convert('RGB'); Mk = Image.open(D / f'{NAME}_m.jpg').convert('RGB')
c = np.asarray(C, np.float32) / 255; mk = np.asarray(Mk, np.float32) / 255
N, NM = c.shape[0], mk.shape[0]
texel = lambda u, v: mk[min(NM - 1, int((1 - v) * NM)), min(NM - 1, int(u * NM))]   # flipY: v=1 at the top row
camo = lambda u, v: texel(u, v)[0] > 0.5 or texel(u, v)[2] < 0.5                     # camouflage, or anything not head skin/hair

cap = Image.new('L', (N, N), 0); d = ImageDraw.Draw(cap); n = 0
for t in idx:
    if wH[t].min() < 0.5 or pos[t, 1].max() < 1.66: continue
    cu, cv = uv[t].mean(0)
    if not camo(cu, cv): continue
    d.polygon([(float(uv[k, 0] * N), float((1 - uv[k, 1]) * N)) for k in t], fill=255); n += 1
cap = cap.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(1.5))
a = np.asarray(cap, np.float32)[..., None] / 255
col = np.array([int(HEX[i:i + 2], 16) for i in (0, 2, 4)], np.float32) / 255
lum = c @ np.array([0.299, 0.587, 0.114], np.float32)
sel = a[..., 0] > 0.5
ml = lum[sel].mean() if sel.any() else 0.5
shade = np.clip(0.7 + 0.6 * (lum / max(ml, 1e-3) - 1) * 0.5 + 0.3, 0.6, 1.3)[..., None]
out = c * (1 - a) + col * shade * a
Image.fromarray(np.clip(out * 255 + 0.5, 0, 255).astype(np.uint8)).save(D / f'{NAME}_c.jpg', quality=90)
am = np.asarray(cap.resize((NM, NM), Image.BILINEAR), np.float32)[..., None] / 255
mk2 = mk.copy(); mk2[..., 0:1] *= 1 - am; mk2[..., 2:3] *= 1 - am
Image.fromarray(np.clip(mk2 * 255 + 0.5, 0, 255).astype(np.uint8)).save(D / f'{NAME}_m.jpg', quality=92)
print(NAME, 'cap triangles', n, 'texels', int(sel.sum()))
