import { attachRadio } from './signals.js';
// Part 5 "最后阵地": the abandoned Soviet early-warning radar station.
// Static level (no train frame). North = -z. The station sits on a plateau at y=0; ridge to the north.
import { treeMeshes } from './trees.js';
import { G, THREE, clamp, lerp, mulberry32 } from './core.js';
import { Builder, mat4 } from './geom.js';
import { M } from './mats.js';
import { addBox } from './physics.js';
import { play } from './audio.js';
import { W } from './world.js';
import { dressStation } from './relay.js';

export const S = { built: false, cols: [], cover: [], root: null, lights: [], powered: false };
// Fence geometry and pedestrian gateways share one definition. Wide gates expose several lanes.
const GAPS = { n: [[-5, 5], [-22, -19]], s: [[-3, 3]], w: [[-14, -11], [3, 6], [18, 21]], e: [[-29, -26], [-6, -3], [14, 17]] };
const ENTRIES = [];
for (const side of ['n', 's', 'w', 'e']) for (const [a, b] of GAPS[side]) {
  const mid = (a + b) / 2, lanes = b - a >= 9 ? [mid - 3, mid, mid + 3] : [mid];
  for (const c of lanes) ENTRIES.push(side === 'n' ? { o: [c, -34], i: [c, -26.5] } : side === 's' ? { o: [c, 30], i: [c, 22.5] } : side === 'w' ? { o: [-34, c], i: [-26.5, c] } : { o: [34, c], i: [26.5, c] });
}
G.stationEntries = () => ENTRIES;
const _sv = new THREE.Vector3(), _sm = new THREE.Vector3(), _sy = new THREE.Vector3(0, 1, 0), _ss = new THREE.Vector3(1, 1, 1), _sq = new THREE.Quaternion(), _sf = new THREE.Vector3();

const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ---------- terrain ----------
export function ground5(x, z) {
  const dOut = Math.hypot(Math.max(Math.abs(x) - 33, 0), Math.max(-z - 33, 0), Math.max(z - 30, 0));
  const k = sstep(0, 16, dOut);
  if (k <= 0) return 0;
  const north = 16 * sstep(40, 115, -z);
  const gully = 7 * Math.exp(-(((x - 4) / 8) ** 2)) * sstep(36, 80, -z);
  const ew = 8 * sstep(42, 110, Math.abs(x)) * (1 - 0.4 * sstep(0, 60, z));
  const south = -6 * sstep(36, 110, z);
  const n = 1.3 * Math.sin(x * 0.07) * Math.cos(z * 0.05) + 0.7 * Math.sin(x * 0.19 + z * 0.13) + 0.3 * Math.sin(x * 0.41 - z * 0.37);
  return k * (north - gully + ew + south + n);
}

function terrainMesh() {
  const g = new THREE.PlaneGeometry(560, 560, 180, 180);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    p.setY(i, ground5(x, z) - 0.01);
    uv.setXY(i, x / 9, z / 9);
  }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, W.mat.snow);
  m.receiveShadow = true;
  return m;
}

// ---------- helpers ----------
let B; // current builder
function solid(x0, y0, z0, x1, y1, z1, key, color, mat = 'concrete', vis = true) {
  if (vis) B.box(x0, y0, z0, x1, y1, z1, key, color);
  S.cols.push([x0, y0, z0, x1, y1, z1, mat]);
}
// wall running along X (constant z band) with rectangular openings [{a,b,y0,y1}]
function wallX(z0, z1, x0, x1, H, open, key, color) {
  let x = x0;
  const ops = [...open].sort((p, q) => p.a - q.a);
  for (const o of ops) {
    if (o.a > x) solid(x, 0, z0, o.a, H, z1, key, color);
    if (o.y0 > 0) solid(o.a, 0, z0, o.b, o.y0, z1, key, color);
    if (o.y1 < H) solid(o.a, o.y1, z0, o.b, H, z1, key, color);
    x = o.b;
  }
  if (x < x1) solid(x, 0, z0, x1, H, z1, key, color);
}
function wallZ(x0, x1, z0, z1, H, open, key, color) {
  let z = z0;
  const ops = [...open].sort((p, q) => p.a - q.a);
  for (const o of ops) {
    if (o.a > z) solid(x0, 0, z, x1, H, o.a, key, color);
    if (o.y0 > 0) solid(x0, 0, o.a, x1, o.y0, o.b, key, color);
    if (o.y1 < H) solid(x0, o.y1, o.a, x1, H, o.b, key, color);
    z = o.b;
  }
  if (z < z1) solid(x0, 0, z, x1, H, z1, key, color);
}
// enemy cover spot behind an obstacle centred at (cx,cz) with half-extent r, on the side away from the station
function coverFor(cx, cz, r, tier) {
  const dx = cx, dz = cz + 2, L = Math.hypot(dx, dz) || 1;
  S.cover.push({ x: cx + (dx / L) * (r + 0.55), z: cz + (dz / L) * (r + 0.55), tier, used: null });
}

function chainLink() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d');
  x.strokeStyle = '#fff'; x.lineWidth = 3;
  x.beginPath(); x.moveTo(0, 0); x.lineTo(64, 64); x.moveTo(64, 0); x.lineTo(0, 64); x.moveTo(-32, 32); x.lineTo(32, -32); x.moveTo(32, 96); x.lineTo(96, 32); x.moveTo(-32, 32); x.lineTo(32, 96); x.moveTo(32, -32); x.lineTo(96, 32); x.stroke();
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5, 5); t.anisotropy = 4;
  return new THREE.MeshStandardMaterial({ color: 0x8b9196, map: t, alphaTest: 0.45, side: THREE.DoubleSide, metalness: 0.5, roughness: 0.55 });
}

// ---------- build ----------
export function buildStation() {
  if (S.built) { S.root.visible = true; return; }
  S.built = true;
  const root = new THREE.Group(); S.root = root; G.scene.add(root);
  root.add(terrainMesh());
  const mats = {
    ...M,
    glass: new THREE.MeshStandardMaterial({ color: 0x10161b, roughness: 0.08, metalness: 0.85, envMapIntensity: 1.4 }),
    light: new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffe2b0, emissiveIntensity: 0 }),
    screen: new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0x7dff9a, emissiveIntensity: 0 }),
    fence: chainLink(),
    dish: new THREE.MeshStandardMaterial({ color: 0xc9cccd, map: M.steel.map, normalMap: M.steel.normalMap, roughness: 0.55, metalness: 0.6, side: THREE.DoubleSide }),
  };
  S.mats = mats;
  B = new Builder();
  const CON = 0x9a9890, CON2 = 0x7f7d76, STL = 0x55585b;
  const H = 4.0;
  // --- operations block
  solid(-8.2, -0.2, -5.2, 8.2, 0.15, 5.2, 'concrete', CON2);                       // floor slab
  wallX(-5.0, -4.7, -8, 8, H, [{ a: -5.6, b: -3.6, y0: 1.0, y1: 2.15 }, { a: -1, b: 1, y0: 1.0, y1: 2.15 }, { a: 3.6, b: 5.6, y0: 1.0, y1: 2.15 }], 'concrete', CON);
  wallX(4.7, 5.0, -8, 8, H, [{ a: -5.6, b: -3.6, y0: 1.0, y1: 2.15 }, { a: -1, b: 1, y0: 0, y1: 2.35 }, { a: 3.6, b: 5.6, y0: 1.0, y1: 2.15 }], 'concrete', CON);
  wallZ(-8, -7.7, -4.7, 4.7, H, [{ a: -1, b: 1, y0: 1.0, y1: 2.15 }], 'concrete', CON);
  wallZ(7.7, 8, -4.7, 4.7, H, [{ a: -1, b: 1, y0: 1.0, y1: 2.15 }], 'concrete', CON);
  solid(-8.2, H, -5.2, 8.2, H + 0.3, 5.2, 'concrete', CON2);                         // roof slab (top 4.3)
  const R = H + 0.3;
  solid(-8.2, R, -5.2, 8.2, R + 0.55, -4.95, 'concrete', CON);                       // parapets
  solid(-8.2, R, 4.95, 8.2, R + 0.55, 5.2, 'concrete', CON);
  solid(-8.2, R, -4.95, -7.95, R + 0.55, 4.95, 'concrete', CON);
  solid(7.95, R, -2.9, 8.2, R + 0.55, 4.95, 'concrete', CON);                        // east parapet, gap for the stairs
  // window frames + sills (visual), lintels over the door
  // each window glazed in two panes either side of a mullion; the panes shatter when a round hits them (breakGlass)
  S.panes = [];
  const gm = new THREE.MeshStandardMaterial({ color: 0x8ea4ae, transparent: true, opacity: 0.2, roughness: 0.04, metalness: 0.15, envMapIntensity: 1.7, depthWrite: false, side: THREE.DoubleSide });
  for (const [x, z, w, rotY] of [[-4.6, -4.85, 2, 0], [0, -4.85, 2, 0], [4.6, -4.85, 2, 0], [-4.6, 4.85, 2, 0], [4.6, 4.85, 2, 0], [-7.85, 0, 2, Math.PI / 2], [7.85, 0, 2, Math.PI / 2]]) {
    B.boxC(x, 0.97, z, rotY ? 0.5 : w + 0.2, 0.08, rotY ? w + 0.2 : 0.5, 'steel', 0x6a6c6e);
    for (const sx of [-1, 1]) B.boxC(x + (rotY ? 0 : sx * (w / 2)), 1.58, z + (rotY ? sx * (w / 2) : 0), 0.06, 1.15, 0.06, 'paint', 0x4f5b4a);
    B.boxC(x, 1.58, z, rotY ? 0.07 : 0.05, 1.15, rotY ? 0.05 : 0.07, 'paint', 0x4f5b4a);                                    // mullion
    B.boxC(x, 2.13, z, rotY ? 0.07 : w, 0.05, rotY ? w : 0.07, 'paint', 0x4f5b4a);                                          // head rail
    for (const sx of [-1, 1]) {
      const cx = x + (rotY ? 0 : sx * w / 4), cz = z + (rotY ? sx * w / 4 : 0), pw = w / 2 - 0.06, ph = 1.08;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(rotY ? 0.008 : pw, ph, rotY ? pw : 0.008), gm);
      mesh.position.set(cx, 1.565, cz); mesh.renderOrder = 2; root.add(mesh);
      S.panes.push({ mesh, c: new THREE.Vector3(cx, 1.565, cz), w: pw, h: ph, rotY, col: rotY ? [cx - 0.01, 1.025, cz - pw / 2, cx + 0.01, 2.105, cz + pw / 2] : [cx - pw / 2, 1.025, cz - 0.01, cx + pw / 2, 2.105, cz + 0.01] });
    }
  }
  B.boxC(0, 2.42, 5.1, 2.4, 0.16, 0.25, 'steel', 0x5c5f61);
  // stencilled band and pipes on the facade
  B.boxC(0, 3.3, -5.03, 16.2, 0.25, 0.06, 'paint', 0x7a3a2c);
  B.boxC(0, 3.3, 5.03, 16.2, 0.25, 0.06, 'paint', 0x7a3a2c);
  B.cyl(-7.4, 2.2, 5.15, 0.08, 0.08, 4.4, 'steel', STL);
  // facade detail: corner downpipes with brackets and shoes, conduit under the band with junction boxes, a meter box
  // by the door, caged bulkhead lamps, louvred vents high on the end walls, parapet copings, roof vent stacks
  for (const [cx, cz] of [[-8.07, -5.07], [8.07, -5.07], [-8.07, 5.07], [8.07, 5.07]]) {
    B.cyl(cx, 2.38, cz, 0.055, 0.055, 4.5, 'pGrey', 0x8a8e90, 0, 0, 0, 8);
    B.cyl(cx, 4.66, cz, 0.09, 0.06, 0.16, 'pGrey', 0x8a8e90, 0, 0, 0, 8);                         // hopper head
    for (let y = 0.9; y < 4.4; y += 1.2) B.boxC(cx, y, cz, 0.14, 0.03, 0.14, 'steel', STL);
    B.cyl(cx + Math.sign(cx) * 0.08, 0.12, cz + Math.sign(cz) * 0.08, 0.055, 0.055, 0.22, 'pGrey', 0x8a8e90, Math.sign(cz) * 0.9, 0, -Math.sign(cx) * 0.9, 8); // shoe
  }
  for (const z of [-5.06, 5.06]) {
    B.cyl(0, 3.62, z, 0.022, 0.022, 15.6, 'steel', 0x4a4d50, 0, 0, Math.PI / 2, 6);
    for (const x of [-6.2, -2.3, 2.3, 6.2]) B.boxC(x, 3.62, z + Math.sign(z) * 0.02, 0.16, 0.16, 0.08, 'pGrey', 0x777b7d, 0, 0, 0, 0.01);
  }
  B.boxC(2.1, 1.55, 5.09, 0.42, 0.55, 0.16, 'pGrey', 0x6d7368, 0, 0, 0, 0.015); B.boxC(2.1, 1.55, 5.18, 0.36, 0.48, 0.01, 'steel', 0x3c3f41);
  B.cyl(2.1, 2.6, 5.08, 0.02, 0.02, 1.55, 'steel', 0x4a4d50, 0, 0, 0, 6);
  for (const [x, z, sz] of [[0, 5.05, 1], [-4.6, -5.05, -1], [4.6, -5.05, -1], [-1.6, -5.05, -1]]) {
    B.boxC(x, 2.62, z + sz * 0.03, 0.22, 0.3, 0.05, 'steel', 0x3d4042);
    B.cyl(x, 2.62, z + sz * 0.1, 0.075, 0.085, 0.1, 'light', 0, Math.PI / 2, 0, 0, 10);
    for (const k of [-1, 0, 1]) B.boxC(x + k * 0.05, 2.62, z + sz * 0.16, 0.012, 0.2, 0.012, 'steel', 0x2e3032);
  }
  for (const x of [-8.06, 8.06]) {
    B.boxC(x, 3.3, -2.6, 0.05, 0.6, 0.9, 'steel', 0x4e5254, 0, 0, 0, 0.01);
    for (let i = 0; i < 6; i++) B.boxC(x + Math.sign(x) * 0.02, 3.08 + i * 0.09, -2.6, 0.03, 0.05, 0.84, 'pGrey', 0x6b7072, 0, 0, Math.sign(x) * 0.5);
  }
  for (const [x0, z0, x1, z1] of [[-8.25, -5.25, 8.25, -4.9], [-8.25, 4.9, 8.25, 5.25], [-8.25, -4.9, -7.9, 4.9]]) B.box(x0, H + 0.85, z0, x1, H + 0.9, z1, 'steel', 0x6a6e70);
  for (const [x, z] of [[-6.2, 2.6], [5.6, 3.6], [-2.2, -3.9]]) { B.cyl(x, H + 0.6, z, 0.11, 0.11, 0.6, 'pGrey', 0x7d8183, 0, 0, 0, 10); B.cyl(x, H + 0.97, z, 0.22, 0.14, 0.12, 'pGrey', 0x7d8183, 0, 0, 0, 12); }
  // interior: consoles, racks, table, crates
  solid(-7.65, 0.15, -4.4, -6.3, 1.0, -0.3, 'steel', 0x6d7270, 'metal');
  for (const z of [-3.6, -2.3, -1.0]) { B.boxC(-7.2, 1.35, z, 0.25, 0.6, 0.85, 'steel', 0x2c2f31); }
  B.boxC(-6.36, 1.013, -2.55, 0.15, 0.026, 0.46, 'steel', 0x26292b); B.boxC(-6.36, 1.028, -2.55, 0.12, 0.006, 0.42, 'dark', 0x3a3d3f, 0, 0, -0.06); // operator keyboard
  solid(-7.65, 0.15, 1.0, -6.85, 2.3, 3.6, 'steel', 0x60666a, 'metal');
  solid(2.2, 0.15, 1.2, 4.4, 0.95, 2.6, 'wood', 0x7a6248, 'wood');
  solid(-5.2, 0.15, -4.4, -3.9, 1.05, -3.6, 'crate', 0xffffff, 'wood');
  solid(3.9, 0.15, -4.4, 5.3, 0.95, -3.5, 'crate', 0xffffff, 'wood');
  B.boxC(-5.9, 0.4, 2.4, 0.55, 0.5, 0.55, 'crate', 0xffffff);                        // stool crate (visual only)
  solid(5.4, 0.15, 2.4, 7.5, 1.2, 4.5, 'steel', 0x575d55, 'metal');               // switchgear cabinet
  solid(-6.9, 0.15, 3.4, -5.6, 0.9, 4.5, 'crate', 0xffffff, 'wood');
  // weapon rack + ammo crate along the inner south wall
  B.boxC(3.15, 1.5, 4.55, 3.9, 0.08, 0.2, 'wood', 0x6e5a42); B.boxC(3.15, 0.55, 4.55, 3.9, 0.08, 0.2, 'wood', 0x6e5a42);
  S.rack = [];
  [['pkm', 1.8], ['svd', 2.7], ['saiga', 3.6], ['rpg', 4.5]].forEach(([id, x]) => {
    const L = id === 'svd' ? 1.25 : id === 'pkm' ? 1.2 : id === 'rpg' ? 0.95 : 0.95;
    B.boxC(x, 0.2 + L / 2, 4.5, 0.05, L, 0.09, 'gun', 0xffffff);
    if (id === 'rpg') { B.cyl(x, 1.25, 4.45, 0.045, 0.012, 0.22, 'pGreen', 0xffffff); B.cyl(x, 0.8, 4.45, 0.04, 0.04, 0.2, 'wood', 0x7a5232); }
    else B.boxC(x, 0.75, 4.42, 0.05, 0.22, 0.1, id === 'pkm' ? 'pGreen' : 'gun', 0xffffff, 0.2, 0, 0);
    if (id === 'svd') B.cyl(x, 1.0, 4.42, 0.02, 0.02, 0.26, 'gun', 0xffffff);
    S.rack.push({ id, pos: new THREE.Vector3(x, 0.15, 3.8) });
  });
  solid(-4.4, 0.15, 3.7, -3.4, 0.75, 4.45, 'paint', 0x4f5b3f, 'metal');
  B.boxC(-3.9, 0.77, 4.07, 0.9, 0.04, 0.6, 'paint', 0x435036);
  for (let i = 0; i < 3; i++) B.boxC(-4.2 + i * 0.3, 0.83, 4.07, 0.2, 0.1, 0.14, 'pGreen', 0xffffff);
  S.ammoPos = new THREE.Vector3(-3.9, 0.15, 3.2);
  // ceiling lamps (emissive when powered)
  for (const [x, z] of [[-4, 0], [0, 0], [4, 0]]) { B.boxC(x, H - 0.08, z, 0.9, 0.08, 0.22, 'light', 0); B.boxC(x, H - 0.03, z, 1.0, 0.04, 0.3, 'steel', 0x3a3c3e); }
  // --- external stairs to the roof (east side)
  const NS = 13, rise = R / NS;
  for (let i = 0; i < NS; i++) {
    const zA = 3.6 - 0.5 * (i + 1), zB = 3.6 - 0.5 * i;
    solid(8.3, 0, zA, 9.7, rise * (i + 1), zB, 'concrete', i % 2 ? CON : 0x8f8d86);
  }
  solid(8.0, 0, -4.7, 9.7, R, -2.9, 'concrete', CON2);                               // landing
  for (let i = 0; i <= 7; i++) B.cyl(9.75, 0.5 + i * 0.6, 3.4 - i * 0.95, 0.03, 0.03, 1.1, 'steel', STL);
  B.add(new THREE.CylinderGeometry(0.03, 0.03, 9.2, 6), 'steel', STL, new THREE.Matrix4().compose(new THREE.Vector3(9.75, 3.0, -0.6), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.58, 0, 0)), new THREE.Vector3(1, 1, 1)));
  // --- roof: dish pedestal, alignment panel, vents
  solid(-4.25, R, -1.25, -2.75, R + 0.15, 0.25, 'steel', 0x6f7375, 'metal', false);                // dish pedestal base plate (visual built with the dish)
  solid(-4.0, R + 0.15, -1.0, -3.0, R + 2.1, 0.0, 'steel', 0x8a8e8f, 'metal', false);               // pedestal tower
  solid(-1.3, R, 1.3, -0.3, R + 1.1, 1.9, 'steel', 0x5f6668, 'metal');
  B.boxC(-0.8, R + 0.85, 1.91, 0.79, 0.5, 0.02, 'dark', 0x1d2223);
  S.panelPos = new THREE.Vector3(-0.8, R, 2.5);
  // DShK emplacement on the north edge of the roof
  S.mgPivot = new THREE.Vector3(1.5, R + 0.95, -3.75);
  solid(1.1, R, -4.15, 1.9, R + 0.25, -3.35, 'concrete', 0x86847c);
  for (let i = 0; i < 7; i++) { const a = -1.2 + i * 0.4; B.capsule(1.5 + Math.sin(a) * 0.85, R + 0.18, -3.75 - Math.cos(a) * 0.85, 0.16, 0.3, 'cloth', 0xb3a383, 0, a, Math.PI / 2, 1.1, 1); }
  solid(3.5, R, -3.0, 5.0, R + 0.9, -1.8, 'steel', 0x7b7f80, 'metal');
  solid(2.0, R, 2.0, 3.2, R + 0.7, 3.4, 'steel', 0x7b7f80, 'metal');
  for (let i = 0; i < 6; i++) B.boxC(-6.5 + i * 2.4, R + 0.08, -2.3, 0.3, 0.16, 0.3, 'steel', 0x45484a);
  B.boxC(1, R + 0.06, -2.3, 14, 0.06, 0.18, 'steel', 0x45484a);
  // --- generator (west side)
  solid(-11.8, 0, -1.6, -9.4, 1.5, 1.6, 'paint', 0x5d6a4a, 'metal');
  for (const [x, z, k, tilt] of [[-10.0, 2.35, 'pRust', 0], [-10.65, 2.5, 'pGreen', 0], [-10.3, 3.1, 'pRust', 0], [-11.4, 2.8, 'pGrey', 1]]) { // fuel drums (one on its side)
    if (tilt) { B.cyl(x, 0.3, z, 0.29, 0.29, 0.88, k, 0xffffff, 0, 0.6, Math.PI / 2, 14); S.cols.push([x - 0.45, 0, z - 0.45, x + 0.45, 0.6, z + 0.45, 'metal']); continue; }
    B.cyl(x, 0.44, z, 0.29, 0.29, 0.88, k, 0xffffff, 0, 0, 0, 14);
    for (const y of [0.3, 0.6]) B.cyl(x, y, z, 0.3, 0.3, 0.025, 'steel', 0x5a5c5e, 0, 0, 0, 14);
    B.cyl(x + 0.12, 0.89, z, 0.035, 0.035, 0.02, 'steel', 0x3a3c3e, 0, 0, 0, 8);
    S.cols.push([x - 0.29, 0, z - 0.29, x + 0.29, 0.88, z + 0.29, 'metal']);
  }
  for (let i = 0; i < 5; i++) B.boxC(-8.32, 0.62, -3.9 + i * 0.2 - 0.4, 0.04, 1.2, 0.09, 'wood', 0x8a7458, 0, 0, -0.22); // pallet leaning on the wall
  for (const y of [0.15, 0.62, 1.08]) B.boxC(-8.32 - (y - 0.62) * 0.22, y, -4.3, 0.09, 0.08, 1.0, 'wood', 0x7a6448, 0, 0, -0.22);
  B.boxC(-9.37, 1.0, 0, 0.06, 0.6, 0.8, 'steel', 0x2a2c2e);
  B.cyl(-11.2, 2.3, -1.0, 0.12, 0.12, 1.6, 'steel', 0x3b3a38);
  S.genPos = new THREE.Vector3(-8.9, 0, 0);
  for (let i = 0; i < 4; i++) solid(-13.2, 0, -2.4 + i * 1.1, -12.3, 1.1, -1.5 + i * 1.1, 'paint', i % 2 ? 0x6a5a3a : 0x3f5a4a, 'metal'); // fuel drums
  // --- sandbag line north of the building (mates' fighting position)
  for (const [x0, x1] of [[-6.2, -1.8], [1.8, 6.2]]) {
    solid(x0, 0, -7.6, x1, 1.0, -6.9, 'cloth', 0xb8a98a, 'soft', false);
    for (let r = 0; r < 3; r++) for (let x = x0 + 0.35; x < x1; x += 0.68) B.capsule(x + (r % 2) * 0.3, 0.2 + r * 0.31, -7.25, 0.17, 0.32, 'cloth', 0xb3a383, 0, 0, Math.PI / 2, 1.1, 1.0);
  }
  S.truckSeat = new THREE.Vector3(4.2, 0.42, -6.2);
  solid(3.8, 0, -6.6, 4.6, 0.42, -5.8, 'crate', 0xffffff, 'wood');                  // ammo crate (Truck sits here later)
  // --- armory shed (south-west)
  const AH = 2.8;
  solid(-22.2, -0.2, 7.8, -15.8, 0.1, 13.2, 'concrete', CON2);
  wallX(7.8, 8.05, -22.2, -15.8, AH, [], 'concrete', 0x8c8a82);
  wallX(12.95, 13.2, -22.2, -15.8, AH, [{ a: -20, b: -18.6, y0: 1.1, y1: 1.9 }], 'concrete', 0x8c8a82);
  wallZ(-22.2, -21.95, 8.05, 12.95, AH, [], 'concrete', 0x8c8a82);
  wallZ(-16.05, -15.8, 8.05, 12.95, AH, [{ a: 9.8, b: 11.3, y0: 0, y1: 2.2 }], 'concrete', 0x8c8a82);
  solid(-22.4, AH, 7.6, -15.6, AH + 0.2, 13.4, 'steel', 0x6b6e66);
  B.boxC(-15.75, 2.35, 10.55, 0.1, 0.16, 1.7, 'paint', 0x7a3a2c);
  solid(-21.8, 0.1, 9.4, -20.2, 0.9, 11.6, 'wood', 0x6e5a42, 'wood');               // table
  B.boxC(-21.0, 1.08, 10.5, 0.42, 0.34, 1.75, 'paint', 0x4b5a3a);                     // Igla case
  B.boxC(-21.0, 1.27, 10.5, 0.44, 0.04, 1.77, 'steel', 0x2f3330);
  for (let i = 0; i < 4; i++) B.boxC(-21.7 + i * 0.5, 1.3, 12.7, 0.08, 1.2, 0.08, 'wood', 0x5a4632);
  S.iglaPos = new THREE.Vector3(-19.7, 0, 10.5);
  // --- radar mast (rotating antenna)
  const mx = 16, mz = -13, MH = 15;
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) B.cyl(mx + sx * 1.1, MH / 2, mz + sz * 1.1, 0.07, 0.07, MH, 'steel', STL, sz * 0.07, 0, -sx * 0.07, 6);
  for (let y = 1.5; y < MH; y += 2.2) {
    const w = 2.2 - (y / MH) * 2.1 * 0.35;
    for (const [rx, rz, ry] of [[0, -1, 0], [0, 1, 0], [-1, 0, Math.PI / 2], [1, 0, Math.PI / 2]]) B.boxC(mx + rx * w / 2, y, mz + rz * w / 2, w, 0.05, 0.05, 'steel', STL, 0, ry, 0);
  }
  solid(mx - 1.4, 0, mz - 1.4, mx + 1.4, 0.5, mz + 1.4, 'concrete', CON2);
  solid(mx - 0.4, 0, mz - 0.4, mx + 0.4, 6, mz + 0.4, 'steel', STL, 'metal', false);
  // --- yard cover
  const jeep = (cx, cz, ry) => {
    const c = Math.cos(ry), s = Math.sin(ry);
    B.boxC(cx, 0.75, cz, 1.8, 0.9, 3.8, 'paint', 0x4d5640, 0, ry, 0);
    B.boxC(cx - s * 0.5, 1.5, cz - c * 0.5, 1.7, 0.7, 1.6, 'paint', 0x47503b, 0, ry, 0);
    for (const [ox, oz] of [[-0.85, -1.2], [0.85, -1.2], [-0.85, 1.2], [0.85, 1.2]]) B.cyl(cx + ox * c + oz * s, 0.38, cz - ox * s + oz * c, 0.38, 0.38, 0.28, 'dark', 0x1c1c1c, 0, ry, Math.PI / 2, 12);
    const hx = Math.abs(c) * 0.9 + Math.abs(s) * 1.9, hz = Math.abs(s) * 0.9 + Math.abs(c) * 1.9;
    S.cols.push([cx - hx, 0, cz - hz, cx + hx, 1.5, cz + hz, 'metal']);
    coverFor(cx, cz, Math.max(hx, hz), 2);
  };
  jeep(-11, -15, 0.5);
  const barrier = (cx, cz, ry = 0) => {
    const w = ry ? 0.6 : 2.0, d = ry ? 2.0 : 0.6;
    solid(cx - w / 2, 0, cz - d / 2, cx + w / 2, 0.95, cz + d / 2, 'concrete', 0xa5a399);
    coverFor(cx, cz, 0.6, 2);
  };
  barrier(3, -15); barrier(-3.5, -17); barrier(11, -21); barrier(-17, -8, 1); barrier(17, -4, 1); barrier(-7, -26); barrier(7.5, -27);
  for (const [cx, cz] of [[-6, -12], [8, -17]]) { solid(cx - 0.6, 0, cz - 0.6, cx + 0.6, 1.2, cz + 0.6, 'crate', 0xffffff, 'wood'); B.boxC(cx + 0.1, 1.6, cz, 0.8, 0.8, 0.8, 'crate', 0xffffff, 0, 0.3, 0); coverFor(cx, cz, 0.6, 2); }
  for (let i = 0; i < 5; i++) solid(11 + (i % 3) * 0.75, 0, -10.5 + Math.floor(i / 3) * 0.75, 11.65 + (i % 3) * 0.75, 1.1, -9.85 + Math.floor(i / 3) * 0.75, 'paint', [0x6a3a2a, 0x3f5a4a, 0x6a5a3a][i % 3], 'metal');
  coverFor(11.8, -10, 1.2, 2);
  // guard booth by the north gate
  solid(5.5, 0, -32.2, 7.7, 2.5, -30.2, 'concrete', 0x8c8a82);
  B.boxC(6.6, 2.6, -31.2, 2.6, 0.15, 2.6, 'steel', 0x5a5d58);
  coverFor(6.6, -31.2, 1.1, 1);
  // --- perimeter fence (10 m north gate, 6 m south gap and side breaches)
  const FX0 = -30, FX1 = 30, FZ0 = -30, FZ1 = 26;
  // gate x -5..5 (two truck lanes); breaches: NW, W, E as before + SW, W2, SE and NE-east (snowmobile lanes, assault.js)
  const gaps = GAPS;
  const fenceRun = (ax, az, bx, bz, side) => {
    const L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 3), dx = (bx - ax) / L, dz = (bz - az) / L;
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * L, x = ax + dx * t, z = az + dz * t;
      const u = side === 'n' || side === 's' ? x : z;
      if (gaps[side].some(([a, b]) => u > a + 0.3 && u < b - 0.3)) continue;
      B.cyl(x, 1.2, z, 0.05, 0.05, 2.4, 'steel', STL, 0, 0, 0, 6);
      if (i < n) {
        const t2 = ((i + 0.5) / n) * L, u2 = side === 'n' || side === 's' ? ax + dx * t2 : az + dz * t2;
        if (gaps[side].some(([a, b]) => u2 > a && u2 < b)) continue;
        const cx = ax + dx * t2, cz = az + dz * t2, seg = L / n, ry = side === 'n' || side === 's' ? 0 : Math.PI / 2;
        for (const y of [0.5, 1.2, 1.9, 2.35]) B.boxC(cx, y, cz, seg, 0.025, 0.025, 'steel', 0x3d4042, 0, ry, 0);
        B.boxC(cx, 1.2, cz, seg, 2.2, 0.01, 'fence', 0xffffff, 0, ry, 0); // chain-link panel (alpha-tested texture)
      }
    }
    // colliders between gaps
    let cur = side === 'n' || side === 's' ? Math.min(ax, bx) : Math.min(az, bz);
    const end = side === 'n' || side === 's' ? Math.max(ax, bx) : Math.max(az, bz);
    for (const [a, b] of [...gaps[side], [end, end]].sort((p, q) => p[0] - q[0])) {
      if (a > cur) {
        if (side === 'n' || side === 's') S.cols.push([cur, 0, az - 0.06, a, 2.4, az + 0.06, 'metal', 'fence']);
        else S.cols.push([ax - 0.06, 0, cur, ax + 0.06, 2.4, a, 'metal', 'fence']);
      }
      cur = Math.max(cur, b);
    }
  };
  fenceRun(FX0, FZ0, FX1, FZ0, 'n'); fenceRun(FX0, FZ1, FX1, FZ1, 's'); fenceRun(FX0, FZ0, FX0, FZ1, 'w'); fenceRun(FX1, FZ0, FX1, FZ1, 'e');
  S.entries = [{ x: 0, z: -31 }, { x: -20.5, z: -31 }, { x: -31, z: -12.5 }, { x: 31, z: -4.5 }];
  // open gate leaves
  for (const sx of [-1, 1]) B.boxC(sx * 5.15, 1.2, -31.55, 0.08, 2.2, 3.0, 'steel', 0x4e5458, 0, sx * 0.12, 0);
  // --- outside cover: rocks + concrete blocks along the approach
  const rockAt = (x, z, s) => {
    const y = ground5(x, z);
    const m = new THREE.Mesh(W.geo.rock, W.mat.rock); m.position.set(x, y - 0.2 * s, z); m.scale.set(s * 1.4, s, s * 1.2); m.rotation.y = x * 0.37;
    m.castShadow = m.receiveShadow = true; root.add(m);
    S.cols.push([x - s * 0.9, y - 1, z - s * 0.8, x + s * 0.9, y + s * 0.85, z + s * 0.8, 'rock']);
    coverFor(x, z, s * 0.9, 0);
  };
  for (const [x, z, s] of [[-18, -42, 1.6], [10, -45, 1.8], [-4, -55, 1.5], [24, -40, 1.7], [-30, -47, 1.9], [33, -52, 1.6], [-12, -66, 1.7], [17, -64, 1.8], [-40, -30, 1.6], [42, -24, 1.7], [-38, -6, 1.5], [40, 4, 1.5]]) rockAt(x, z, s);
  for (const [x, z] of [[-7, -36], [8, -37], [-24, -36], [22, -35], [-36, -16], [36, -10]]) {
    const y = ground5(x, z);
    solid(x - 1, y - 0.3, z - 0.3, x + 1, y + 0.95, z + 0.3, 'concrete', 0x9d9b92);
    coverFor(x, z, 0.6, 1);
  }
  // power poles leading in from the south
  for (let i = 0; i < 6; i++) { const z = 30 + i * 22, x = -6 + Math.sin(i) * 2; B.cyl(x, ground5(x, z) + 4, z, 0.12, 0.14, 8, 'wood', 0x5a4632); B.boxC(x, ground5(x, z) + 7.4, z, 1.6, 0.1, 0.1, 'wood', 0x5a4632); }
  // --- trees (instanced)
  const rng = mulberry32(55), mtx = [[], []];
  for (let i = 0; i < 420; i++) {
    const a = rng() * Math.PI * 2, r = 46 + Math.pow(rng(), 0.8) * 200;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (z < -30 && Math.abs(x - 4) < 9) continue; // keep the road clear
    if (z > 26 && Math.abs(x + 1) < 6) continue;
    const s = 0.7 + rng() * 0.8;
    mtx[rng() < 0.5 ? 0 : 1].push(new THREE.Matrix4().compose(new THREE.Vector3(x, ground5(x, z) - 0.3, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rng() * 6.28, 0)), new THREE.Vector3(s, s * (0.85 + rng() * 0.3), s)));
  }
  mtx.push(mtx[1].filter((_, i) => i % 3 === 1)); mtx[1] = mtx[1].filter((_, i) => i % 3 !== 1);
  S.forest = treeMeshes(mtx, { shadow: true }); root.add(S.forest);
  const scrub = [];
  for (let i = 0; i < 260; i++) {
    const x = (rng() - 0.5) * 180, z = (rng() - 0.5) * 180;
    if (Math.abs(x) < 9 && Math.abs(z) < 6) continue;
    const s = 0.6 + rng() * 0.9;
    scrub.push(new THREE.Matrix4().compose(new THREE.Vector3(x, ground5(x, z) - 0.05, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rng() * 6.28, 0)), new THREE.Vector3(s, s, s)));
  }
  const sim = new THREE.InstancedMesh(W.geo.scrub, W.mat.scrub, scrub.length);
  scrub.forEach((m, i) => sim.setMatrixAt(i, m)); sim.computeBoundingSphere(); root.add(sim);
  // --- animated: Soviet-era satellite dish — pedestal tower, geared turntable with yoke + gearbox (yaw), ribbed parabolic
  // reflector with rim ring, hub, feed horn + LNB on a quadripod and its cables (elevation). Concave side = local -z of S.dish.el.
  const seg = (b, a, c, r, key, col, sides = 6) => { _sv.subVectors(c, a); const L = _sv.length(); b.add(new THREE.CylinderGeometry(r, r, L, sides), key, col, new THREE.Matrix4().compose(_sm.addVectors(a, c).multiplyScalar(0.5), _sq.setFromUnitVectors(_sy, _sv.normalize()), _ss)); };
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z), OL = 0x445040, DK = 0x2a2b2c;
  B.boxC(-3.5, R + 0.075, -0.5, 1.5, 0.15, 1.5, 'steel', 0x6f7375);                                       // pedestal base plate + bolts
  for (const [bx, bz] of [[-0.62, -0.62], [0.62, -0.62], [-0.62, 0.62], [0.62, 0.62]]) B.cyl(-3.5 + bx, R + 0.19, -0.5 + bz, 0.04, 0.04, 0.08, 'dark', DK, 0, 0, 0, 6);
  B.cyl(-3.5, R + 1.1, -0.5, 0.42, 0.55, 1.9, 'steel', 0x8a8e8f, 0, 0, 0, 8);                             // tapered tower
  B.cyl(-3.5, R + 1.72, -0.5, 0.455, 0.465, 0.14, 'paint', 0x7a3a2c, 0, 0, 0, 8);                         // stencil band
  B.cyl(-3.5, R + 2.09, -0.5, 0.6, 0.6, 0.08, 'steel', 0x5f6366, 0, 0, 0, 16);                           // flange
  B.boxC(-3.0, R + 0.75, -0.5, 0.05, 0.62, 0.4, 'steel', 0x55585b); B.boxC(-2.97, R + 0.75, -0.38, 0.03, 0.06, 0.05, 'dark', DK); // access hatch
  seg(B, V3(-3.06, R + 0.15, -0.2), V3(-3.1, R + 2.02, -0.28), 0.022, 'dark', DK);                        // cable up the tower
  seg(B, V3(-3.06, R + 0.04, -0.15), V3(-2.1, R + 0.04, 0.75), 0.025, 'dark', DK); seg(B, V3(-2.1, R + 0.04, 0.75), V3(-1.15, R + 0.04, 1.45), 0.025, 'dark', DK); // to the panel
  attachRadio(root,3);
  S.instruments = dressStation(B, root, mats, R);
  B.build(mats, root);                                                                                      // (static dish pedestal parts were added after the main build before: the tower and plate were never drawn)
  const yb = new Builder();
  yb.cyl(0, 0, 0, 0.62, 0.62, 0.16, 'steel', 0x6f7375, 0, 0, 0, 20);                                    // turntable + gear ring
  yb.cyl(0, -0.05, 0, 0.67, 0.67, 0.05, 'dark', DK, 0, 0, 0, 28);
  for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; yb.boxC(Math.cos(a) * 0.69, -0.05, Math.sin(a) * 0.69, 0.05, 0.05, 0.04, 'dark', DK, 0, -a, 0); }
  yb.boxC(0, 0.15, 0.05, 1.5, 0.14, 0.72, 'paint', OL);                                                  // yoke base + arms
  for (const sx of [-1, 1]) { yb.boxC(sx * 0.68, 0.55, 0.05, 0.12, 0.85, 0.5, 'paint', OL); yb.cyl(sx * 0.7, 0.85, 0.05, 0.16, 0.16, 0.22, 'dark', DK, 0, 0, Math.PI / 2, 12); }
  yb.boxC(0.98, 0.45, 0.22, 0.34, 0.44, 0.4, 'paint', OL); yb.cyl(0.98, 0.45, 0.52, 0.12, 0.12, 0.28, 'dark', DK, Math.PI / 2, 0, 0, 10); yb.boxC(0.98, 0.72, 0.1, 0.18, 0.12, 0.16, 'steel', 0x55585b); // gearbox, motor, junction box
  seg(yb, V3(0.98, 0.25, 0.3), V3(0.4, 0.08, 0.45), 0.02, 'dark', DK);
  const db = new Builder(), DZ = -0.35, FOC = 1.25, RR = 2.0, zAt = (r) => DZ - (r * r) / (4 * FOC);
  const prof = []; for (let i = 0; i <= 14; i++) { const r = (i / 14) * RR; prof.push(new THREE.Vector2(r, (r * r) / (4 * FOC))); }
  const dishGeo = new THREE.LatheGeometry(prof, 36); dishGeo.rotateX(-Math.PI / 2); dishGeo.translate(0, 0, DZ);
  db.add(dishGeo, 'dish', 0xffffff, null);                                                               // reflector (double-sided)
  db.add(new THREE.TorusGeometry(RR, 0.045, 6, 48), 'steel', 0x8b8f90, mat4(0, 0, zAt(RR)));             // rim ring
  db.add(new THREE.TorusGeometry(1.2, 0.03, 5, 36), 'steel', 0x6f7375, mat4(0, 0, zAt(1.2) + 0.08));     // back truss ring
  for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a);    // radial back ribs
    for (const [r0, r1] of [[0.32, 0.9], [0.9, 1.5], [1.5, RR]]) seg(db, V3(c * r0, sn * r0, zAt(r0) + 0.07), V3(c * r1, sn * r1, zAt(r1) + 0.07), 0.032, 'steel', 0x6f7375, 4); }
  db.cyl(0, 0, DZ + 0.13, 0.38, 0.38, 0.24, 'steel', 0x6f7375, Math.PI / 2, 0, 0, 16);                   // hub
  db.boxC(0, 0, 0.0, 0.62, 0.62, 0.34, 'paint', OL);                                                     // mount block on the axle
  db.cyl(0, 0, 0, 0.07, 0.07, 1.5, 'dark', DK, 0, 0, Math.PI / 2, 8);                                    // elevation axle
  const FZ = DZ - FOC;                                                                                     // focus
  db.cyl(0, 0, FZ - 0.05, 0.07, 0.21, 0.36, 'steel', 0x5f6366, -Math.PI / 2, 0, 0, 12);                  // feed horn, mouth toward the dish
  db.boxC(0, 0, FZ - 0.32, 0.17, 0.17, 0.24, 'dark', DK);                                                // LNB
  for (let k = 0; k < 4; k++) { const a = Math.PI / 4 + (k * Math.PI) / 2, r = RR;                // quadripod
    seg(db, V3(Math.cos(a) * r, Math.sin(a) * r, zAt(r)), V3(Math.cos(a) * 0.1, Math.sin(a) * 0.1, FZ - 0.2), 0.026, 'steel', 0x8b8f90); }
  { const a = Math.PI * 1.25, r = RR * 0.97; seg(db, V3(Math.cos(a) * 0.14, Math.sin(a) * 0.14, FZ - 0.3), V3(Math.cos(a) * r, Math.sin(a) * r - 0.05, zAt(r) - 0.03), 0.013, 'dark', DK); // feed cable down a strut,
    seg(db, V3(Math.cos(a) * r, Math.sin(a) * r - 0.05, zAt(r) + 0.1), V3(Math.cos(a) * 0.4, Math.sin(a) * 0.4, DZ + 0.15), 0.013, 'dark', DK); } // round the rim to the hub
  const dishYaw = new THREE.Group(); dishYaw.position.set(-3.5, R + 2.2, -0.5); root.add(dishYaw); yb.build(mats, dishYaw);
  const dishEl = new THREE.Group(); dishEl.position.set(0, 0.85, 0.05); dishYaw.add(dishEl); db.build(mats, dishEl);
  S.feedLocal = new THREE.Vector3(0, 0, FZ - 0.3);
  S.dish = { yaw: dishYaw, el: dishEl, aimYaw: 2.6, aimEl: 0.55, off: 0 };
  dishYaw.rotation.y = 2.6; dishEl.rotation.x = 0.55;
  const rb = new Builder();
  rb.boxC(0, 0, 0, 7, 0.9, 0.18, 'steel', 0x8b8f90); rb.boxC(0, 0.2, 0.25, 6.6, 0.12, 0.3, 'steel', 0x6d7173);
  rb.cyl(0, -0.6, 0, 0.18, 0.22, 1.0, 'steel', 0x45484a);
  const radar = new THREE.Group(); radar.position.set(mx, MH + 0.6, mz); root.add(radar); rb.build(mats, radar);
  S.radar = radar;
  // --- south door: two steel leaves hinged at the jambs, opening inward (open during the fight, closed for the finale)
  const leaf = (sx) => {
    const piv = new THREE.Group(); piv.position.set(sx * 1.0, 0.15, 4.72); root.add(piv);
    const lb = new Builder(), cx = -sx * 0.5;
    lb.boxC(cx, 1.1, 0, 0.98, 2.18, 0.05, 'paint', 0x4f5a4c);
    lb.boxC(cx, 0.2, -0.03, 0.9, 0.3, 0.012, 'steel', 0x5c5f61);
    for (const y of [0.55, 1.1, 1.65]) lb.boxC(cx, y, -0.028, 0.86, 0.04, 0.01, 'paint', 0x434c41);
    lb.boxC(-sx * 0.88, 1.05, -0.05, 0.03, 0.16, 0.05, 'steel', 0x2a2c2e);
    lb.boxC(-sx * 0.88, 1.05, 0.05, 0.03, 0.16, 0.05, 'steel', 0x2a2c2e);
    lb.build(mats, piv);
    return piv;
  };
  S.door = { l: leaf(-1), r: leaf(1), ang: 1.62, tgt: 1.62, vel: 0, blown: null };
  S.door.l0 = S.door.l.position.clone();
  // --- uplink operator panel on the front of the west console (screen + guarded transmit key), facing +x
  {
    const pg = new THREE.Group(); pg.position.set(-6.27, 0.15, -2.6); root.add(pg);
    const pb = new Builder();
    pb.boxC(0.03, 0.62, 0, 0.07, 0.52, 0.8, 'steel', 0x3b3f40);
    pb.boxC(0.068, 0.36, 0.24, 0.02, 0.16, 0.2, 'steel', 0x222425);
    pb.boxC(0.085, 0.36, 0.24, 0.02, 0.012, 0.16, 'paint', 0xc8b020);
    pb.boxC(0.095, 0.44, 0.24, 0.05, 0.012, 0.14, 'paint', 0x8a1a14, 0, 0, -0.9); // flipped-up guard
    pb.build(mats, pg);
    const c = document.createElement('canvas'); c.width = 256; c.height = 128;
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.3), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    scr.position.set(0.068, 0.7, -0.05); scr.rotation.y = Math.PI / 2; pg.add(scr);
    const key = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.04, 16), new THREE.MeshStandardMaterial({ color: 0x7a1010, emissive: 0xff2010, emissiveIntensity: 0.6, roughness: 0.4 }));
    key.rotation.z = Math.PI / 2; key.position.set(0.095, 0.36, 0.24); pg.add(key);
    S.uplink = { c, ctx: c.getContext('2d'), tex, key, state: '', pct: -1 };
    S.keyPos = new THREE.Vector3(-6.17, 0.51, -2.36);
    setUplink('off', 0);
  }
  // interior light (enabled when powered)
  const pl = new THREE.PointLight(0xffd9a0, 0, 14, 1.6); pl.position.set(0, 3.4, 0); root.add(pl); S.lamp = pl;
}

export function stationColliders() {
  for (const c of S.cols) { const b = addBox(c[0], c[1], c[2], c[3], c[4], c[5], c[6] || 'concrete'); if (c[7]) b.tag = c[7]; }
  for (const p of S.panes || []) { p.mesh.visible = true; p.box = addBox(...p.col, 'glass', 'glass'); p.box.pane = p; } // every restart: whole panes
  for (const c of S.cover) c.used = null;
}

// uplink panel screen: 'off' | 'up' (live %) | 'wait' (99%, manual send) | 'done'
// a round through a pane: it vanishes into a shower of shards (falling mostly along the shot), a glitter of light,
// the crash and tinkle; the opening is clear from then on
const _gp = new THREE.Vector3();
function breakGlass(box, pt, dir) {
  box.enabled = false;
  const p = box.pane; if (!p || !p.mesh.visible) return;
  p.mesh.visible = false;
  const fx = G.fx; if (!fx) return;
  for (let i = 0; i < 22; i++) {
    const u = (Math.random() - 0.5) * p.w, v = (Math.random() - 0.5) * p.h;
    _gp.set(p.c.x + (p.rotY ? 0 : u), p.c.y + v, p.c.z + (p.rotY ? u : 0));
    fx.debrisBurst(_gp, 1, { mat: 'glass', shape: 'shard', speed: 1.5 + Math.random() * 2.5, size: 0.16, min: 0.03, dir });
  }
  for (let i = 0; i < 14; i++) fx.add.spawn(pt.x, pt.y, pt.z, dir.x * 3 + (Math.random() - 0.5) * 4, dir.y * 3 + Math.random() * 2, dir.z * 3 + (Math.random() - 0.5) * 4, { life: 0.25 + Math.random() * 0.3, size: 0.03, c: [0.9, 0.95, 1], grav: 10, drag: 1 });
  play('glass', { pos: pt, vol: 0.9, ref: 5 });
}
G.onGlass = breakGlass;

export function setUplink(state, pct = 0) {
  const u = S.uplink; if (!u) return;
  pct = Math.floor(pct);
  if (u.state === state && u.pct === pct) return;
  u.state = state; u.pct = pct;
  const x = u.ctx, W = 256, H = 128;
  x.fillStyle = state === 'off' ? '#020302' : state === 'done' ? '#03160a' : '#0a0a04'; x.fillRect(0, 0, W, H);
  if (state !== 'off') {
    const col = state === 'done' ? '#62ff8a' : state === 'wait' ? '#ffb43a' : '#9fe8a8';
    x.fillStyle = col; x.textAlign = 'center'; x.font = 'bold 22px monospace';
    if (state === 'done') { x.font = 'bold 25px monospace'; x.fillText('ПЕРЕДАЧА', W / 2, 52); x.fillText('ЗАВЕРШЕНА', W / 2, 84); x.font = '15px monospace'; x.fillText('100% ▮▮▮▮▮▮▮▮▮▮', W / 2, 110); }
    else {
      x.fillText(`ПЕРЕДАЧА ${pct}%`, W / 2, 40);
      x.strokeStyle = col; x.lineWidth = 2; x.strokeRect(24, 56, W - 48, 18); x.fillRect(28, 60, (W - 56) * pct / 100, 10);
      x.font = '15px monospace';
      if (state === 'wait') x.fillText('ОЖИДАНИЕ ПОДТВЕРЖДЕНИЯ', W / 2, 104); else x.fillText('КАНАЛ: СПУТНИК-3', W / 2, 104);
    }
  }
  u.tex.needsUpdate = true;
  u.key.material.emissive.setHex(state === 'done' ? 0x20ff40 : 0xff2010);
  u.key.material.emissiveIntensity = state === 'off' ? 0.15 : state === 'wait' ? 1.4 : 0.6;
}
// door: ang 0 = closed, ~1.62 = open against nothing; kick() slams it open with a bounce
export function setDoor(ang, instant = true) {
  const d = S.door; if (!d) return;
  if (d.blown) { d.blown = null; d.l.position.copy(d.l0); d.l.rotation.set(0, ang, 0); d.r.rotation.set(0, -ang, 0); } // restore a blown-in leaf
  d.tgt = ang; if (instant) { d.ang = ang; d.vel = 0; }
}
// breaching charge (finale): the left leaf is torn off its hinges and thrown flat onto the floor inside, the right one slams open
export function blowDoor() {
  const d = S.door; if (!d) return;
  d.blown = { t: 0, p0: d.l.position.clone(), p1: new THREE.Vector3(-0.25, 0.19, 3.15), y1: 0.45, z0: d.l.rotation.y }; d.l.rotation.order = 'YXZ'; // flat first, then yaw
  d.tgt = 1.85; d.vel = 34;
}
export function kickDoor() { const d = S.door; if (!d) return; d.tgt = 1.55; d.vel = 13; }

export function setPower(on) {
  S.powered = on;
  S.mats.light.emissiveIntensity = on ? 5 : 0;
  S.mats.screen.emissiveIntensity = on ? 2.2 : 0;
  S.lamp.intensity = on ? 10.5 : 0;
  S.instruments(0, on, S.uplink, S.dish, true);
}

export function updateStation(dt) {
  S.forest?.userData.refresh(G.camera.position.x,G.camera.position.z);
  if (!S.built) return;
  if (S.powered) S.radar.rotation.y += dt * 1.1;
  S.instruments(dt, S.powered, S.uplink, S.dish);
  const dr = S.door;
  if (dr) {
    dr.vel += ((dr.tgt - dr.ang) * 60 - dr.vel * 7) * dt; dr.ang += dr.vel * dt;
    if (dr.ang > 1.85) { dr.ang = 1.85; dr.vel *= -0.35; }
    if (dr.blown) { // flight of the torn-off leaf: short arc, tumbling, lands flat (pivot = hinge edge, so the leaf lies toward -z)
      const b = dr.blown, u = Math.min(1, (b.t += dt) / 0.55), e = u * u;
      dr.l.position.lerpVectors(b.p0, b.p1, u); dr.l.position.y += Math.sin(u * Math.PI) * 0.9;
      dr.l.rotation.set(-Math.PI / 2 * e, lerp(b.z0, b.y1, u), Math.sin(u * Math.PI) * 0.9);
      if (u >= 1 && !b.landed) { b.landed = true; G.fx?.debrisBurst?.(dr.l.position.clone().setZ(dr.l.position.z - 1), 6, { speed: 2, size: 0.08 }); }
    } else dr.l.rotation.y = dr.ang;
    dr.r.rotation.y = -dr.ang;
  }
  const d = S.dish;
  const ty = d.aimYaw + d.off, te = d.aimEl - d.off * 0.6;
  d.yaw.rotation.y += (ty - d.yaw.rotation.y) * Math.min(1, dt * 3);
  d.el.rotation.x += (te - d.el.rotation.x) * Math.min(1, dt * 3);
  if (d.off > 0.5 && dt > 0 && S.feedLocal) { // hit: the feed smokes and sparks until realigned
    if (Math.random() < dt * 7) { _sf.copy(S.feedLocal).applyMatrix4(d.el.matrixWorld); G.fx?.smoke?.(_sf, { size: 0.4, grow: 3, life: 2.5, color: 0x26241f, alpha: 0.5, vy: 1.2, wind: 1 }); }
    if (Math.random() < dt * 2.5) { _sf.copy(S.feedLocal).applyMatrix4(d.el.matrixWorld); for (let i = 0; i < 5; i++) G.fx?.add?.spawn(_sf.x, _sf.y, _sf.z, (Math.random() - 0.5) * 4, Math.random() * 3, (Math.random() - 0.5) * 4, { life: 0.3, size: 0.05, c: [1, 0.8, 0.45], grav: 12, drag: 0.5 }); }
  }
}

export function hideStation() { if (S.root) S.root.visible = false; }
