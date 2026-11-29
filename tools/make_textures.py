"""Photo-scanned surface textures (CC0: Poly Haven, ambientCG) -> assets/tex/<key>_{c,n,r}.jpg

    python3 tools/make_textures.py SRC_DIR

SRC_DIR holds the downloaded 1k sets as <name>_diff.jpg / <name>_nor_gl.jpg / <name>_arm.jpg (Poly Haven) and the
ambientCG Metal063 2K set (Metal063_Color.jpg / _NormalGL / _Roughness / _Metalness). Sources are not kept in the repo.

Each key replaces one procedural texture of src/mats.js. The colour is pulled to the procedural texture's mean (the
lighting, fog and per-object vertex tints were tuned against those), keeping the photo's own variation; `keep` sets
how much of the photo's own hue survives (0 = luminance only, re-tinted to the target colour). Ambient occlusion is
folded into the albedo so crevices stay dark without an aoMap. Normal maps are OpenGL convention (three.js).
Outputs: _c sRGB albedo, _n normal, _r packed R=1 G=roughness B=metalness (same layout as the procedural textures).
"""
import sys, json, pathlib
import numpy as np
from PIL import Image

SRC = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '/home/claude/zj/src1k')
OUT = pathlib.Path(__file__).resolve().parent.parent / 'assets' / 'tex'
OUT.mkdir(parents=True, exist_ok=True)

# key: source, size, target mean (sRGB 0..1, = procedural mean), keep (photo hue), contrast, roughness target, rough
# weight (how far to pull the mean), metal scale, AO strength, rot90 count (planks run along u like the procedural ones)
T = {
  'concrete': dict(src='concrete_slab_wall', N=1024, c=[0.473, 0.463, 0.447], keep=0.55, con=1.15, r=0.86, rw=0.6, ao=0.7),
  'steel':    dict(src='Metal063', N=1024, c=[0.504, 0.487, 0.485], keep=0.8, con=1.1, r=0.52, rw=0.85, met=1.0, ao=0.0),
  'wood':     dict(src='weathered_planks', N=1024, c=[0.361, 0.316, 0.264], keep=0.7, con=1.1, r=0.82, rw=0.5, ao=0.7, rot=1),
  'crate':    dict(src='old_planks_02', N=512, c=[0.62, 0.52, 0.39], keep=0.35, con=1.0, r=0.75, rw=0.5, ao=0.6, rot=1),
  'gravel':   dict(src='gray_rocks', N=1024, c=[0.52, 0.515, 0.505], keep=0.25, con=1.05, r=0.85, rw=0.5, ao=0.8),
  'rock':     dict(src='rock_face', N=1024, c=[0.368, 0.364, 0.357], keep=0.15, con=1.25, r=0.88, rw=0.5, ao=0.8),
  'mfloor':   dict(src='brown_mud_rocks_01', N=1024, c=[0.217, 0.205, 0.19], keep=0.5, con=1.0, r=0.87, rw=0.5, ao=0.8),
  'pGreen':   dict(src='green_metal_rust', N=1024, c=[0.211, 0.275, 0.187], keep=0.7, con=1.1, r=0.5, rw=0.5, met=1.0, ao=0.5),
  'pOlive':   dict(src='green_metal_rust', N=1024, c=[0.248, 0.262, 0.184], keep=0.35, con=1.1, r=0.58, rw=0.5, met=1.0, ao=0.5),
  'pRed':     dict(src='rusty_metal_03', N=512, c=[0.428, 0.111, 0.085], paint=38, keep=0.25, con=1.0, r=0.5, rw=0.5, met=1.0, ao=0.5),
  'pRust':    dict(src='rust_coarse_01', N=512, c=[0.306, 0.166, 0.11], keep=0.6, con=1.1, r=0.65, rw=0.5, met=1.0, ao=0.5),
  'pGrey':    dict(src='blue_metal_plate', N=1024, c=[0.248, 0.255, 0.265], keep=0.15, con=1.1, r=0.54, rw=0.5, met=1.0, ao=0.6),
  'pWhite':   dict(src='rusty_metal_02', N=512, c=[0.6, 0.61, 0.615], paint=60, rk=0.55, rsat=0.75, keep=0.5, con=1.0, r=0.48, rw=0.5, met=1.0, ao=0.5),
  'pBridge':  dict(src='rusty_metal_sheet', N=1024, c=[0.247, 0.254, 0.233], keep=0.3, con=1.15, r=0.59, rw=0.5, met=1.0, ao=0.5),
  'bark':     dict(src='pine_bark', N=512, c=[0.267, 0.231, 0.194], keep=0.6, con=1.0, r=0.92, rw=0.5, ao=0.8),
}

def load(p, mode='RGB'):
    return np.asarray(Image.open(p).convert(mode), np.float32) / 255

def sources(name):
    if name == 'Metal063':
        c = load(SRC / 'Metal063_Color.jpg'); n = load(SRC / 'Metal063_NormalGL.jpg')
        r = load(SRC / 'Metal063_Roughness.jpg', 'L'); m = load(SRC / 'Metal063_Metalness.jpg', 'L')
        return c, n, np.ones_like(r), r, m
    c = load(SRC / f'{name}_diff.jpg'); n = load(SRC / f'{name}_nor_gl.jpg'); arm = load(SRC / f'{name}_arm.jpg')
    return c, n, arm[..., 0], arm[..., 1], arm[..., 2]

def resize(a, N):
    if a.shape[0] == N: return a
    im = Image.fromarray(np.clip(a * 255 + 0.5, 0, 255).astype(np.uint8))
    return np.asarray(im.resize((N, N), Image.LANCZOS), np.float32) / 255

LUM = np.array([0.2126, 0.7152, 0.0722], np.float32)

def build(key, o):
    c, n, ao, r, m = sources(o['src'])
    N = o['N']; c, n, ao, r, m = (resize(x, N) for x in (c, n, ao, r, m))
    k = o.get('rot', 0)
    if k:
        c, ao, r, m = (np.rot90(x, k) for x in (c, ao, r, m))
        n = np.rot90(n, k)
        for _ in range(k % 4):  # rotate the tangent-space vector with the image (CCW, y up): (x, y) -> (-y, x)
            n = np.stack([1 - n[..., 1], n[..., 0], n[..., 2]], -1)
    # normals: renormalise after resampling
    v = n * 2 - 1; v /= np.linalg.norm(v, axis=-1, keepdims=True) + 1e-6; n = v * 0.5 + 0.5
    # albedo: fold AO, then pull to the target mean keeping `keep` of the photo's hue
    c = c * (1 - o.get('ao', 0.6) * (1 - ao[..., None]))
    tgt = np.array(o['c'], np.float32); mu = c.reshape(-1, 3).mean(0)
    A = c * (tgt / np.maximum(mu, 1e-3))
    L = (c * LUM).sum(-1, keepdims=True); B = tgt * (L / max(float((mu * LUM).sum()), 1e-3))
    if o.get('paint'):
        # repaint: only the paint is re-coloured; rust (orange-brown hue, saturated) keeps the photo's colour
        mx, mn = c.max(-1), c.min(-1); sat = (mx - mn) / np.maximum(mx, 1e-3)
        hue = np.degrees(np.arctan2(np.sqrt(3) * (c[..., 1] - c[..., 2]), 2 * c[..., 0] - c[..., 1] - c[..., 2])) % 360
        rust = np.clip((sat - 0.18) / 0.15, 0, 1) * np.clip((o['paint'] - hue) / 8, 0, 1) * np.clip((hue + 15) / 10, 0, 1)
        rust = np.asarray(Image.fromarray((rust * 255).astype(np.uint8)).filter(__import__('PIL.ImageFilter').ImageFilter.GaussianBlur(1.2)), np.float32)[..., None] / 255
        w = 1 - rust; Lp = float((L * w).sum() / max(w.sum(), 1)); s = np.clip(float((tgt * LUM).sum()) / Lp, 0.6, 1.1)
        paint = tgt * (L / Lp); paint = tgt + (paint - tgt) * o.get('con', 1.0)
        rk = o.get('rk', 1.0); rc = c * s; rc = (rc * LUM).sum(-1, keepdims=True) + (rc - (rc * LUM).sum(-1, keepdims=True)) * o.get('rsat', 1.0)
        out = np.clip(paint * w + (paint + (rc - paint) * rk) * rust, 0, 1)
    else:
        out = B + (A - B) * o.get('keep', 0.5)
        mo = out.reshape(-1, 3).mean(0); out = mo + (out - mo) * o.get('con', 1.0)
        out = out * (tgt / np.maximum(out.reshape(-1, 3).mean(0), 1e-3))
        out = np.clip(out, 0, 1)
    # roughness: shift the mean part-way to the procedural value; metalness scaled
    r = np.clip(r + (o['r'] - r.mean()) * o.get('rw', 0.5), 0.04, 1)
    m = np.clip(m * o.get('met', 0.0), 0, 1)
    orm = np.stack([np.ones_like(r), r, m], -1)
    sv = lambda a, p, q, ss: Image.fromarray(np.clip(a * 255 + 0.5, 0, 255).astype(np.uint8)).save(OUT / f'{key}_{p}.jpg', quality=q, subsampling=ss)
    sv(out, 'c', 86, 2); sv(n, 'n', 87, 0); sv(orm, 'r', 88, 0)
    st = dict(c=[round(float(x), 3) for x in out.reshape(-1, 3).mean(0)], r=round(float(r.mean()), 3), m=round(float(m.mean()), 3))
    print(key, o['src'], N, st, sum((OUT / f'{key}_{p}.jpg').stat().st_size for p in 'cnr') // 1024, 'KB', flush=True)

if __name__ == '__main__':
    only = sys.argv[2:]
    for key, o in T.items():
        if not only or key in only: build(key, o)
    (OUT / 'index.json').write_text(json.dumps({k: {'src': o['src']} for k, o in T.items()}, indent=1))
