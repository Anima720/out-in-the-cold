"""Build the soldier avatars from the Microsoft Rocketbox library (MIT).

  python3 tools/make_avatars.py ROCKETBOX_ASSETS_DIR CONVERTED_JSON_DIR

The skinned meshes are converted in a browser (three.js FBXLoader) by tools/avatar_convert.js -> <dir>.json (positions
in metres, Y up, fingers curled round a grip and folded into the hands, 20 bones, UVs moved into the atlas). This script
packs each avatar's textures into one atlas per map and writes assets/avatars/:
  <name>.json        mesh + bind pose
  <name>_c.jpg       colour atlas (2048)
  <name>_n.jpg       normal atlas (1024)
  <name>_m.jpg       R: recolour mask (1 camouflage cloth, 0.5 leather, 0 keep), G: roughness, B: head skin (1024)
Each faction recolours the same atlas in the shader from the mask, so Russians (winter) and Delta share textures.
US flags and unit patches on the ACU sleeves are painted over with camouflage cloth from the trouser leg, and the
yellow SWAT lettering on the juggernaut's vest with black fabric.
"""
import sys, os, json
from PIL import Image
import numpy as np

SRC, CONV = sys.argv[1], sys.argv[2]
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'avatars')
os.makedirs(OUT, exist_ok=True)
ATLAS = {'body': (0, 0, 0.5, 0.5), 'head': (0.5, 0, 1, 0.5), 'helmet': (0, 0.5, 0.5, 1), 'equipment': (0.5, 0.5, 1, 0.75),
         'combat_knife': (0.5, 0.75, 0.75, 1), 'pistol': (0.75, 0.75, 1, 1)}
CAMO = ('body', 'helmet', 'equipment')
# source folder -> runtime name; acu: sleeve patches to cover; noyellow: strip yellow lettering
AVS = [('Military_Male_01', 'mm01', {'acu': True}), ('Military_Male_03', 'mm03', {'acu': True, 'sleeves': True}), ('Military_Male_04', 'mm04', {'acu': True}),
       ('Police_Male_02', 'jugg', {'noyellow': True}), ('Pilot_Male_02', 'kras', {}),
       ('Military_Male_05', 'price', {'acu': True}), ('Military_Male_02', 'yuri', {'acu': True})]
PATCHES = [(0.12, 0.485, 0.232, 0.642), (0.772, 0.49, 0.882, 0.642)]   # sleeve patch areas of the ACU body maps
FILL = (0.035, 0.1)                                                    # camouflage on the trouser leg, same layout
SLEEVES = [(0.0, 0.655, 0.265, 0.848), (0.74, 0.655, 1.0, 0.848)]    # Military_Male_03's bare forearms (sleeves rolled up)

def tex(d, pfx, p, kind):
    for suf in ('_acu', ''):
        f = os.path.join(d, 'Textures', f'{pfx}_{p}_{kind}{suf}.tga')
        if os.path.exists(f): return f, suf == '_acu'
    raise FileNotFoundError(f'{pfx}_{p}_{kind}')

def fix(im, p, kind, o):
    if p == 'body' and o.get('acu'):
        a = np.asarray(im).copy(); H, W = a.shape[:2]
        sx, sy = int(FILL[0] * W), int(FILL[1] * H)
        for (x0, y0, x1, y1) in PATCHES:
            X0, Y0, X1, Y1 = int(x0 * W), int(y0 * H), int(x1 * W), int(y1 * H)
            a[Y0:Y1, X0:X1] = a[sy:sy + Y1 - Y0, sx:sx + X1 - X0]
        if o.get('sleeves'):   # rolled-down sleeves in the snow: tile a clean block of trouser cloth over the forearms
            bw, bh = int(0.1 * W), int(0.1 * H); blk = a[sy:sy + bh, sx:sx + bw].copy()
            for (x0, y0, x1, y1) in SLEEVES:
                X0, Y0, X1, Y1 = int(x0 * W), int(y0 * H), int(x1 * W), int(y1 * H)
                reps = np.tile(blk, ((Y1 - Y0) // bh + 1, (X1 - X0) // bw + 1, 1))
                a[Y0:Y1, X0:X1] = reps[:Y1 - Y0, :X1 - X0]
        im = Image.fromarray(a)
    if o.get('noyellow') and kind == 'color':
        a = np.asarray(im).astype(np.float32) / 255; mx, mn = a.max(2), a.min(2); sat = (mx - mn) / np.maximum(mx, 1e-4)
        yel = (sat > 0.35) & (a[..., 0] > a[..., 2] + 0.12) & (a[..., 1] > a[..., 2] + 0.08)
        for _ in range(3):                                                  # grow over the letters' anti-aliased edges
            yel = yel | np.roll(yel, 1, 0) | np.roll(yel, -1, 0) | np.roll(yel, 1, 1) | np.roll(yel, -1, 1)
        a[yel] = np.minimum(a[yel], 0.075)
        im = Image.fromarray((a * 255).astype(np.uint8))
    return im

def atlas(parts, kind, size, fill, o):
    A = Image.new('RGB', (size, size), fill); camoParts = set()
    for p, (pfx, d) in parts.items():
        r = ATLAS[p]; f, acu = tex(d, pfx, p, kind)
        if kind == 'color' and (p in CAMO or acu): camoParts.add(p)
        im = fix(Image.open(f).convert('RGB'), p, kind, o)
        box = (int(r[0] * size), int(r[1] * size), int(r[2] * size), int(r[3] * size))
        A.paste(im.resize((box[2] - box[0], box[3] - box[1]), Image.LANCZOS), box[:2])
    return A, camoParts

for src, short, o in AVS:
    j = json.load(open(os.path.join(CONV, src + '.json')))
    d = os.path.join(SRC, 'Avatars', 'Professions', src)
    pfx = j['mats'][0].split('_')[0]
    parts = {}
    for m in j['mats']:
        p = next((k for k in ATLAS if k in m), None)
        if p: parts[p] = (pfx, d)
    C, camoParts = atlas(parts, 'color', 2048, (0, 0, 0), o)
    N, _ = atlas(parts, 'normal', 1024, (128, 128, 255), o)
    S = np.asarray(atlas(parts, 'specular', 1024, (20, 20, 20), o)[0].convert('L'), dtype=np.float32) / 255
    # mask from the colour atlas at 1024: camouflage cloth = low saturation in the cloth parts; leather = tan boots/straps;
    # saturated patches (flag) are recoloured with the cloth; skin of the head kept apart (B)
    c = np.asarray(C.resize((1024, 1024), Image.LANCZOS), dtype=np.float32) / 255
    mx, mn = c.max(2), c.min(2); sat = (mx - mn) / np.maximum(mx, 1e-4); val = mx
    r_, g_, b_ = c[..., 0], c[..., 1], c[..., 2]
    hue = np.degrees(np.arctan2(np.sqrt(3) * (g_ - b_), 2 * r_ - g_ - b_)) % 360
    yy, xx = np.mgrid[0:1024, 0:1024] / 1024.0
    inR = lambda r: (xx >= r[0]) & (xx < r[2]) & (yy >= r[1]) & (yy < r[3])
    hr = ATLAS['head']; skin = inR(hr) & ((hue < 48) | (hue > 335)) & (sat > 0.12) & (val > 0.06)
    cloth = np.zeros((1024, 1024), bool)
    for p in camoParts: cloth |= inR(ATLAS[p])
    camo = cloth & ~skin & (sat < 0.24) & (val > 0.22)
    leather = cloth & ~skin & ~camo & (hue > 18) & (hue < 55) & (sat >= 0.18) & (val > 0.25)
    patch = cloth & ~skin & ~camo & ~leather & (sat >= 0.3) & (val > 0.2) & ~inR(hr)
    mask = np.where(camo | patch, 1.0, np.where(leather, 0.5, 0.0))
    rough = np.clip(1 - S * 1.1, 0.35, 1.0)
    M = np.stack([mask, rough, skin.astype(np.float32)], 2)
    C.save(os.path.join(OUT, short + '_c.jpg'), quality=86, optimize=True)
    N.save(os.path.join(OUT, short + '_n.jpg'), quality=90, optimize=True)
    Image.fromarray((M * 255 + 0.5).astype(np.uint8)).save(os.path.join(OUT, short + '_m.jpg'), quality=92, optimize=True)
    out = {k: j[k] for k in ('verts', 'tris', 'bones', 'bind', 'pos', 'nrm', 'uv', 'si', 'sw', 'idx')}
    json.dump(out, open(os.path.join(OUT, short + '.json'), 'w'), separators=(',', ':'))
    print(src, '->', short, 'camo %.2f leather %.2f' % (camo.mean(), leather.mean()), sorted(camoParts))
