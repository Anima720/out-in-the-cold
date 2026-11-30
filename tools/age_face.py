"""Age a Rocketbox head texture: an older man for PRICE (weathered skin, lines, grey hair, short grey beard).

    python3 tools/age_face.py SRC_ATLAS.jpg OUT_ATLAS.jpg

Run on the colour atlas written by tools/make_avatars.py for `price` (assets/avatars/price_c.jpg) — once, on the fresh
file (the young original is in git history). Landmarks are pixel positions in the 2048 atlas of Military_Male_05's
head unwrap. Generic ageing only (no likeness of any existing character is intended).
"""
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

SRC, OUT = sys.argv[1], sys.argv[2]
im = Image.open(SRC).convert('RGB')
A = np.asarray(im, np.float32) / 255
H, W = A.shape[:2]
rng = np.random.default_rng(7)

def mask(draw_fn, blur):
    m = Image.new('L', (W, H), 0); draw_fn(ImageDraw.Draw(m))
    return np.asarray(m.filter(ImageFilter.GaussianBlur(blur)), np.float32) / 255

def noise(scale, seed):
    r = np.random.default_rng(seed); n = r.random((H // scale + 2, W // scale + 2)).astype(np.float32)
    return np.asarray(Image.fromarray((n * 255).astype(np.uint8)).resize((W + 2 * scale, H + 2 * scale), Image.BICUBIC), np.float32)[scale:scale + H, scale:scale + W] / 255

HEAD = (slice(0, 700), slice(1024, 2048))          # the head unwrap
lum = A @ np.array([0.299, 0.587, 0.114], np.float32)
sat = A.max(-1) - A.min(-1)

# --- skin: a little duller, darker and more weathered, faint mottling
skin = mask(lambda d: d.rectangle((1030, 120, 2040, 690), fill=255), 30)
mott = (noise(9, 1) - 0.5) * 0.08 + (noise(3, 2) - 0.5) * 0.05
grey = lum[..., None]
B = A * 0.93 + (grey - A) * 0.18                    # desaturate 18 %, darken
B = B * (1 + mott[..., None]) * np.array([1.02, 0.98, 0.96], np.float32)
A = A + (B - A) * skin[..., None]

# --- hair and brows: salt and pepper, keeping the strands of the original (its own light/dark pattern, brightened)
hairish = np.zeros((H, W), np.float32)
sub = (lum < 0.33) & (sat < 0.25)
hairish[HEAD] = sub[HEAD]
hairish = np.asarray(Image.fromarray((hairish * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.5)), np.float32) / 255
eyes = mask(lambda d: [d.ellipse((x - 34, 268, x + 34, 302), fill=255) for x in (1465, 1608)], 3)
hairish *= 1 - eyes
pepper = noise(14, 3)                                 # patches of darker hair left in
g = np.clip(0.16 + lum * 1.9, 0, 0.8) * (0.7 + 0.4 * pepper)
salt = np.stack([g * 0.99, g * 0.97, g * 0.94], -1)
A = A + (salt - A) * (hairish * 0.88)[..., None]

# --- lines: forehead, frown, crow's feet, under-eye, nose-to-mouth folds (soft dark crease, a light lip above), wavy
def wob(pts, amp=2.0):
    out = []
    for i in range(len(pts) - 1):
        (x0, y0), (x1, y1) = pts[i], pts[i + 1]
        for t in np.linspace(0, 1, 6, endpoint=False):
            out.append((x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + rng.normal(0, amp)))
    out.append(pts[-1]); return out
LINES = []
for y, a0, a1 in ((193, 1452, 1622), (209, 1440, 1630), (226, 1462, 1610)):
    LINES.append((wob([(a0, y + 6), (1490, y + 1), (1536, y - 1), (1585, y + 1), (a1, y + 6)], 1.2), 2, 0.2))
for x in (1524, 1550): LINES.append(([(x, 250), (x + (1 if x > 1536 else -1) * 2, 270)], 2, 0.22))
for ex, sd in ((1430, -1), (1643, 1)):
    for dy in (-12, 1, 13): LINES.append((wob([(ex, 289), (ex + sd * 14, 289 + dy * 0.5), (ex + sd * 26, 289 + dy)], 0.8), 2, 0.2))
for x0, x1 in ((1440, 1492), (1582, 1634)):
    LINES.append(([(x0, 304), (x0 + 14, 312), ((x0 + x1) / 2, 315), (x1 - 14, 312), (x1, 304)], 2, 0.24))
LINES.append((wob([(1506, 348), (1492, 372), (1481, 398), (1476, 428)], 0.6), 3, 0.3))
LINES.append((wob([(1567, 348), (1581, 372), (1592, 398), (1598, 428)], 0.6), 3, 0.3))
crease = np.zeros((H, W), np.float32); lipm = np.zeros((H, W), np.float32)
for pts, w, k in LINES:
    crease += k * mask(lambda d: d.line(pts, fill=255, width=w, joint='curve'), 1.3)
    lipm += k * mask(lambda d: d.line([(x, y - 4) for x, y in pts], fill=255, width=w + 1, joint='curve'), 2.5)
A = A * (1 - np.clip(crease, 0, 0.6)[..., None]) + 0.12 * np.clip(lipm - crease, 0, 1)[..., None]

# --- short grey beard: thousands of short hair strokes (down the chin, along the jaw, out from the lip), densest on
# the chin and moustache, thinning to stubble up the cheeks; lips left clear
def beard(d):
    d.polygon([(1318, 318), (1372, 352), (1428, 386), (1470, 392), (1500, 386), (1536, 382), (1572, 386), (1602, 392), (1646, 386),
               (1702, 352), (1756, 318), (1768, 430), (1726, 520), (1640, 566), (1536, 580), (1432, 566), (1348, 520), (1306, 430)], fill=255)
lips = mask(lambda d: d.ellipse((1476, 395, 1602, 431), fill=255), 2.5)
bm = mask(beard, 10) * (1 - lips)
core = mask(lambda d: (d.ellipse((1430, 420, 1642, 570), fill=255), d.rectangle((1478, 380, 1598, 400), fill=255)), 25)
A = A * (1 - 0.18 * bm[..., None])                   # shadow of the growth under the hairs
hl = Image.new('RGBA', (W, H), (0, 0, 0, 0)); hd = ImageDraw.Draw(hl)
for _ in range(26000):
    x, y = rng.uniform(1300, 1775), rng.uniform(310, 585)
    xi, yi = int(x), int(y)
    m = bm[yi, xi]; dens = m * (0.35 + 0.65 * core[yi, xi])
    if rng.random() > dens: continue
    ang = np.pi / 2 + (x - 1536) / 260 * 0.9 + rng.normal(0, 0.35)   # downward, fanning out toward the jaw
    if 378 < y < 400 and 1476 < x < 1600: ang = np.pi / 2 + (x - 1538) / 60 * 0.9  # moustache: down and out from the middle
    L = rng.uniform(4, 9) * (0.6 + 0.6 * core[yi, xi])
    t = rng.uniform(0.32, 0.8); c = (int(t * 250), int(t * 246), int(t * 240), int(230 * min(1, m * 1.4)))
    hd.line([(x, y), (x + np.cos(ang) * L, y + np.sin(ang) * L)], fill=c, width=1)
hl = hl.filter(ImageFilter.GaussianBlur(0.45))
ha = np.asarray(hl, np.float32) / 255
A = A * (1 - ha[..., 3:4]) + ha[..., :3] * ha[..., 3:4]

out = Image.fromarray(np.clip(A * 255 + 0.5, 0, 255).astype(np.uint8))
out.save(OUT, quality=90)
print('aged', SRC, '->', OUT)
