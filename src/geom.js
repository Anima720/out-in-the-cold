import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mulberry32 } from './core.js';
import { TILE } from './mats.js';

// 'paint' resolves to the nearest procedural paint by colour; colour then only tints lightly.
const PAINTS = [['pGreen', 0x56704f], ['pRed', 0x8f2a22], ['pRust', 0x6e4a35], ['pOlive', 0x445040], ['pGrey', 0x3b4048], ['pWhite', 0xd9dde0], ['pBridge', 0x4c5552]];
const WHITE = new Set(['pGreen', 'pRed', 'pRust', 'pOlive', 'pGrey', 'pWhite', 'pBridge', 'crate', 'ore', 'snow', 'gun', 'gunW', 'poly', 'plum', 'glove', 'sleeve', 'burlap', 'concrete']);
const BOOST = new Set(['dark', 'steel']);
const _ca = new THREE.Color(), _cb = new THREE.Color();
function resolve(key, color) {
  if (key === 'paint') {
    _ca.set(color); let best = 'pOlive', bd = 9;
    for (const [k, c] of PAINTS) { _cb.set(c); const d = (_ca.r - _cb.r) ** 2 + (_ca.g - _cb.g) ** 2 + (_ca.b - _cb.b) ** 2; if (d < bd) { bd = d; best = k; } }
    return [best, 0xffffff];
  }
  if (key === 'cloth') { _ca.set(color); if (_ca.r > _ca.g * 0.95 && _ca.r + _ca.g + _ca.b > 0.5) return ['burlap', 0xffffff]; return ['tarp', 0xffffff]; }
  if (WHITE.has(key)) return [key, 0xffffff];
  if (key === 'wood') { const v = 0.9 + Math.random() * 0.2; return [key, new THREE.Color(v, v, v)]; }
  if (BOOST.has(key)) { _ca.set(color); return [key, new THREE.Color(Math.min(1.6, _ca.r * 2.6), Math.min(1.6, _ca.g * 2.6), Math.min(1.6, _ca.b * 2.6))]; }
  return [key, color];
}

const _c = new THREE.Color();
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();

export function colorize(geo, color) {
  _c.set(color);
  const n = geo.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = _c.r; a[i * 3 + 1] = _c.g; a[i * 3 + 2] = _c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return geo;
}

// Triplanar world-ish UVs so textures tile at a constant scale on merged parts.
export function triUV(geo, scale = 1) {
  const p = geo.attributes.position, n = geo.attributes.normal;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    // Use a single projection across each bevel triangle to avoid stretched diagonal seams.
    const j = geo.userData.milled ? i-i%3 : i;
    const nx = Math.abs(n.getX(j)), ny = Math.abs(n.getY(j)), nz = Math.abs(n.getZ(j));
    let u, v;
    if (nx >= ny && nx >= nz) { u = p.getZ(i); v = p.getY(i); }
    else if (ny >= nx && ny >= nz) { u = p.getX(i); v = p.getZ(i); }
    else { u = p.getX(i); v = p.getY(i); }
    uv[i * 2] = u * scale; uv[i * 2 + 1] = v * scale;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

export function mat4(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  _e.set(rx, ry, rz); _q.setFromEuler(_e);
  return new THREE.Matrix4().compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz));
}

// A milled edge needs one strip and a triangular cap, not a subdivided cube.
// Generate its 44 triangles once in a unit octant basis. Face normals meet on
// the fillets and interpolate to give a smooth highlight at grazing angles.
function edgeLayout() {
  const out = [];
  function facet(...v) {
    const [a,b,c] = v.map(([x,y,z,n]) => new THREE.Vector3(x,y,z).multiplyScalar(.75).addScaledVector(n,.25));
    if (b.sub(a).cross(c.sub(a)).dot(a) < 0) v.reverse();
    out.push(v[0],v[1],v[2]);
    if (v.length === 4) out.push(v[2],v[3],v[0]);
  }
  const sign = [-1,1];
  const corner = (s,i) => [...s, new THREE.Vector3().setComponent(i, s[i])];
  for (let i=0; i<3; i++) {
    const j=(i+1)%3, k=(i+2)%3;
    const at=(a,b,c,n=i)=>{const s=[];s[i]=a;s[j]=b;s[k]=c;return corner(s,n);};
    for (const a of sign) {
      facet(at(a,-1,-1), at(a,1,-1), at(a,1,1), at(a,-1,1));
      for (const b of sign)
        facet(at(a,b,-1), at(a,b,1), at(a,b,1,j), at(a,b,-1,j));
    }
  }
  for (const x of sign) for (const y of sign) for (const z of sign)
    facet(...[0,1,2].map(i => corner([x,y,z],i)));
  return out;
}
const chamfer = edgeLayout();
export function rbox(w, h, d, r) {
  const m = Math.min(w, h, d);
  r = r ?? Math.min(0.03, m * 0.22);
  if (r < 0.0015 || m < 0.006) return new THREE.BoxGeometry(w, h, d);
  r = Math.min(r, m * .49);
  if (r > .035 || r > m*.28) return new RoundedBoxGeometry(w,h,d,2,r);
  const p = new Float32Array(chamfer.length*3), n = new Float32Array(p.length);
  const hx=w*.5-r,hy=h*.5-r,hz=d*.5-r;
  for(let i=0,j=0;i<chamfer.length;i++,j+=3){
    const c=chamfer[i], v=c[3];
    p[j]=c[0]*hx+r*v.x; p[j+1]=c[1]*hy+r*v.y; p[j+2]=c[2]*hz+r*v.z;
    n[j]=v.x; n[j+1]=v.y; n[j+2]=v.z;
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(p,3));
  g.setAttribute('normal',new THREE.BufferAttribute(n,3));
  g.userData.milled=true;
  return g;
}

// Collects geometry per material key, merges into few meshes with vertex colors.
export class Builder {
  constructor() { this.parts = new Map(); this.prims = []; } // prims: the solid shapes added so far (hands close onto them)
  add(geo, key, color, matrix, uvScale = null) {
    const keep = color === 'keep' && geo.attributes.color;                 // geometry brings its own vertex colours
    [key, color] = resolve(key, keep ? 0xffffff : color);
    if (uvScale === null) uvScale = TILE[key] ? 1 / TILE[key] : 0.5;
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (!uvScale && !g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (matrix) g.applyMatrix4(matrix);
    if (uvScale) triUV(g, uvScale);
    if (!keep) colorize(g, color);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
    if (!this.parts.has(key)) this.parts.set(key, []);
    this.parts.get(key).push(g);
    return this;
  }
  box(x0, y0, z0, x1, y1, z1, key, color, rot) {
    const w = Math.abs(x1 - x0), h = Math.abs(y1 - y0), d = Math.abs(z1 - z0);
    const m = rot ? mat4((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, rot[0], rot[1], rot[2]) : mat4((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    return this.add(rbox(w, h, d), key, color, m);
  }
  boxC(cx, cy, cz, w, h, d, key, color, rx = 0, ry = 0, rz = 0, r) {
    this.prims.push({ box: [[cx, cy, cz], [w / 2, h / 2, d / 2], [rx, ry, rz]] });
    return this.add(rbox(w, h, d, r), key, color, mat4(cx, cy, cz, rx, ry, rz));
  }
  cyl(cx, cy, cz, r0, r1, h, key, color, rx = 0, ry = 0, rz = 0, seg = 10) {
    this.prims.push({ cyl: [[cx, cy, cz], Math.max(r0, r1), h / 2, [rx, ry, rz]] });
    return this.add(new THREE.CylinderGeometry(r0, r1, h, seg), key, color, mat4(cx, cy, cz, rx, ry, rz));
  }
  sphere(cx, cy, cz, r, key, color, sx = 1, sy = 1, sz = 1, seg = 10) {
    return this.add(new THREE.SphereGeometry(r, seg, Math.max(6, seg * 0.7 | 0)), key, color, mat4(cx, cy, cz, 0, 0, 0, sx, sy, sz));
  }
  capsule(cx, cy, cz, r, len, key, color, rx = 0, ry = 0, rz = 0, sx = 1, sz = 1) {
    return this.add(new THREE.CapsuleGeometry(r, len, 3, 8), key, color, mat4(cx, cy, cz, rx, ry, rz, sx, 1, sz));
  }
  geometry(key) {
    const list = this.parts.get(key);
    if (!list || !list.length) return null;
    const g = mergeGeometries(list, false);
    g.computeBoundingSphere();
    return g;
  }
  build(materials, parent, opts = {}) {
    const meshes = [];
    for (const [key, list] of this.parts) {
      if (!list.length) continue;
      const g = mergeGeometries(list, false);
      g.computeBoundingSphere();
      const mesh = new THREE.Mesh(g, materials[key] || materials.default);
      mesh.castShadow = opts.cast !== false && key !== 'glass' && key !== 'light';
      mesh.receiveShadow = opts.receive !== false;
      if (parent) parent.add(mesh);
      meshes.push(mesh);
    }
    return meshes;
  }
}

// ---------- canvas textures ----------
export function canvasTex(w, h, draw, { repeat = true, srgb = true, seed = 7 } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h, mulberry32(seed));
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Only the sprite atlas is still procedural here. World surfaces come from mats.js.
export const TEX = {};
export function makeTextures() {
  // soft round sprite, smoke sprite, flash star
  TEX.soft = canvasTex(64, 64, (g, w) => {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
  }, { repeat: false, srgb: false });
  TEX.smoke = canvasTex(128, 128, (g, w, h, r) => {
    for (let i = 0; i < 26; i++) {
      const x = 64 + (r() - 0.5) * 50, y = 64 + (r() - 0.5) * 50, rad = 18 + r() * 26;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, 'rgba(255,255,255,0.32)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    }
  }, { repeat: false, srgb: false, seed: 29 });
  TEX.flash = canvasTex(128, 128, (g, w, h, r) => {
    g.translate(64, 64);
    for (let i = 0; i < 7; i++) {
      g.rotate((Math.PI * 2) / 7 + r() * 0.3);
      const gr = g.createLinearGradient(0, 0, 60, 0);
      gr.addColorStop(0, 'rgba(255,240,200,1)'); gr.addColorStop(1, 'rgba(255,140,40,0)');
      g.fillStyle = gr; g.beginPath(); g.moveTo(0, -6); g.lineTo(56 + r() * 8, 0); g.lineTo(0, 6); g.fill();
    }
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, 30);
    gr.addColorStop(0, 'rgba(255,255,230,1)'); gr.addColorStop(1, 'rgba(255,170,60,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 30, 0, 7); g.fill();
  }, { repeat: false, srgb: false, seed: 31 });
  TEX.hole = canvasTex(64, 64, (g) => {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 30);
    gr.addColorStop(0, 'rgba(10,8,6,1)'); gr.addColorStop(0.25, 'rgba(25,20,16,0.95)'); gr.addColorStop(0.5, 'rgba(60,50,40,0.5)'); gr.addColorStop(1, 'rgba(60,50,40,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  }, { repeat: false });
  return TEX;
}

// label texture (stencil text on a plate)
export function labelTex(text, { w = 512, h = 128, bg = null, fg = '#e8e2d0', font = 'bold 84px "Arial Narrow", Arial, sans-serif' } = {}) {
  return canvasTex(w, h, (g) => {
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
    g.fillStyle = fg; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2 + 4);
  }, { repeat: false });
}

// gabled roof on a box building whose walls top out at y: triangular end walls (key/color), two corrugated slopes with
// an overhang and a snow layer, a ridge cap. alongX: ridge runs along x (w), else along z (d).
export function gable(b, x, y, z, w, d, rise, key, color, alongX) { // triangular end walls + two roof slopes (corrugated sheet) with overhang
  const sh = new THREE.Shape(); const hw = (alongX ? d : w) / 2;
  sh.moveTo(-hw, 0); sh.lineTo(hw, 0); sh.lineTo(0, rise); sh.closePath();
  const tri = new THREE.ExtrudeGeometry(sh, { depth: 0.25, bevelEnabled: false });
  const L = alongX ? w : d;
  for (const e of [-1, 1]) {
    const m = new THREE.Matrix4();
    if (alongX) m.compose(new THREE.Vector3(x + e * (L / 2) - (e > 0 ? 0.25 : 0), y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, 0)), new THREE.Vector3(1, 1, 1));
    else m.compose(new THREE.Vector3(x, y, z + e * (L / 2) - (e > 0 ? 0.25 : 0)), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1));
    b.add(tri, key, color, m);
  }
  const ang = Math.atan2(rise, hw), sl = Math.hypot(hw, rise) + 0.35;
  for (const s of [-1, 1]) {
    const cx = s * (hw / 2 + 0.12), cy = y + rise / 2 + 0.06;
    if (alongX) { b.boxC(x, cy, z + cx, L + 0.6, 0.07, sl, 'pGrey', 0x8a8e86, s * ang, 0, 0); b.boxC(x, cy + 0.07, z + cx * 0.96, L + 0.5, 0.06, sl * 0.9, 'snow', 0xffffff, s * ang, 0, 0); }
    else { b.boxC(x + cx, cy, z, sl, 0.07, L + 0.6, 'pGrey', 0x8a8e86, 0, 0, -s * ang); b.boxC(x + cx * 0.96, cy + 0.07, z, sl * 0.9, 0.06, L + 0.5, 'snow', 0xffffff, 0, 0, -s * ang); }
  }
  if (alongX) b.boxC(x, y + rise + 0.08, z, L + 0.6, 0.1, 0.16, 'steel', 0x5a5c58); else b.boxC(x, y + rise + 0.08, z, 0.16, 0.1, L + 0.6, 'steel', 0x5a5c58);
}
