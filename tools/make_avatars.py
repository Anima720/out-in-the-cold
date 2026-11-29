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
"""
import sys, os, json, colorsys
from PIL import Image
import numpy as np

SRC, CONV = sys.argv[1], sys.argv[2]
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'avatars')
os.makedirs(OUT, exist_ok=True)
ATLAS = {'body': (0, 0, 0.5, 0.5), 'head': (0.5, 0, 1, 0.5), 'helmet': (0, 0.5, 0.5, 1), 'equipment': (0.5, 0.5, 1, 0.75),
         'combat_knife': (0.5, 0.75, 0.75, 1), 'pistol': (0.75, 0.75, 1, 1)}
CAMO = ('body', 'helmet', 'equipment')

def atlas(parts, kind, size, fill):
    A = Image.new('RGB', (size, size), fill)
    for p, (pfx, d) in parts.items():
        r = ATLAS[p]; suf = '_acu' if kind == 'color' and p in CAMO else ''
        f = os.path.join(d, 'Textures', f'{pfx}_{p}_{kind}{suf}.tga')
        if not os.path.exists(f): f = os.path.join(d, 'Textures', f'{pfx}_{p}_{kind}.tga')
        im = Image.open(f).convert('RGB')
        box = (int(r[0] * size), int(r[1] * size), int(r[2] * size), int(r[3] * size))
        A.paste(im.resize((box[2] - box[0], box[3] - box[1]), Image.LANCZOS), box[:2])
    return A

for name in ['Military_Male_01', 'Military_Male_03', 'Military_Male_04']:
    j = json.load(open(os.path.join(CONV, name + '.json')))
    d = os.path.join(SRC, 'Avatars', 'Professions', name)
    pfx = j['mats'][0].split('_')[0]
    parts = {}
    for m in j['mats']:
        p = next(k for k in ATLAS if k in m); parts[p] = (pfx, d)
    C = atlas(parts, 'color', 2048, (0, 0, 0))
    N = atlas(parts, 'normal', 1024, (128, 128, 255))
    S = np.asarray(atlas(parts, 'specular', 1024, (20, 20, 20)).convert('L'), dtype=np.float32) / 255
    # mask from the colour atlas at 1024: camouflage cloth = low saturation in the cloth parts; leather = tan boots/straps;
    # saturated patches (flag) are recoloured with the cloth
    c = np.asarray(C.resize((1024, 1024), Image.LANCZOS), dtype=np.float32) / 255
    mx, mn = c.max(2), c.min(2); sat = (mx - mn) / np.maximum(mx, 1e-4); val = mx
    r_, g_, b_ = c[..., 0], c[..., 1], c[..., 2]
    hue = np.degrees(np.arctan2(np.sqrt(3) * (g_ - b_), 2 * r_ - g_ - b_)) % 360
    yy, xx = np.mgrid[0:1024, 0:1024] / 1024.0
    cloth = np.zeros((1024, 1024), bool)
    for p in CAMO:
        if p in parts: r = ATLAS[p]; cloth |= (xx >= r[0]) & (xx < r[2]) & (yy >= r[1]) & (yy < r[3])
    camo = cloth & (sat < 0.24) & (val > 0.22)
    leather = cloth & ~camo & (hue > 18) & (hue < 55) & (sat >= 0.18) & (val > 0.25)
    patch = cloth & ~camo & ~leather & (sat >= 0.3) & (val > 0.2)
    mask = np.where(camo | patch, 1.0, np.where(leather, 0.5, 0.0))
    rough = np.clip(1 - S * 1.1, 0.35, 1.0)
    # B: exposed skin of the head (Russians wear a balaclava over it)
    hr = ATLAS['head']; headR = (xx >= hr[0]) & (xx < hr[2]) & (yy >= hr[1]) & (yy < hr[3])
    skin = headR & ((hue < 48) | (hue > 335)) & (sat > 0.12) & (val > 0.06)
    M = np.stack([mask, rough, skin.astype(np.float32)], 2)
    short = name.replace('Military_Male_', 'mm')
    C.save(os.path.join(OUT, short + '_c.jpg'), quality=86, optimize=True)
    N.save(os.path.join(OUT, short + '_n.jpg'), quality=90, optimize=True)
    Image.fromarray((M * 255 + 0.5).astype(np.uint8)).save(os.path.join(OUT, short + '_m.jpg'), quality=92, optimize=True)
    out = {k: j[k] for k in ('verts', 'tris', 'bones', 'bind', 'pos', 'nrm', 'uv', 'si', 'sw', 'idx')}
    json.dump(out, open(os.path.join(OUT, short + '.json'), 'w'), separators=(',', ':'))
    print(name, '->', short, 'camo %.2f leather %.2f' % (camo.mean(), leather.mean()))
