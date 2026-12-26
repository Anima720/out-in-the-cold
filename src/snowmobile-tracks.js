// A short pair of ski grooves and the tread impression belong to the snow.
// Sample only when a new strip is laid, never resample the existing trail.
import { THREE, G } from './core.js';
import { groundY } from './physics.js';
import { canvasTex } from './geom.js';

const rows = 35, cols = 5, stride = 6 * (cols - 1), width = 1.2;
// The station mesh samples its rolling approaches every 560 / 180 metres.
// Interpolate the three vertices under the ski so a crest between samples
// cannot lift a running board clear of the rendered snow.
export function snowHeight(x, z) {
  if (G.lvl !== 5 || !G.groundFn) return groundY(x,z);
  const step = 560 / 180;
  const u = (x + 280) / step, v = (z + 280) / step;
  const i = Math.floor(u), j = Math.floor(v), dx = u - i, dz = v - j;
  const a = i * step - 280, b = j * step - 280, g = G.groundFn;
  const l = g(a,b+step), r = g(a+step,b);
  if (dx + dz <= 1) return (1 - dx - dz) * g(a,b) + dx*r + dz*l - .01;
  return (dx + dz - 1) * g(a+step,b+step) + (1-dx)*l + (1-dz)*r - .01;
}
let material;
function imprint(g, w, h, rand) {
  const blue = 'rgba(47,70,98,.36)', frost = 'rgba(244,249,255,.55)';
  for (const x of [14, 114]) {
    g.fillStyle = blue; g.fillRect(x - 5, 0, 10, h);
    g.fillStyle = frost; g.fillRect(x - 7, 0, 2, h);
    g.fillStyle = 'rgba(45,68,88,.51)'; g.fillRect(x - 2, 0, 2, h);
  }
  g.fillStyle = 'rgba(48,72,106,.22)'; g.fillRect(37, 0, 54, h);
  for (let y = -4; y < h + 8; y += 16) {
    for (const c of [blue, frost]) {
      const dy = c === blue ? 0 : 4;
      g.lineWidth = c === blue ? 5 : 2;
      g.strokeStyle = c; g.beginPath();
      g.moveTo(38, y + dy); g.lineTo(64, y + 3 + dy); g.lineTo(90, y + dy); g.stroke();
    }
  }
  for (let i = 0; i < 1600; ++i) {
    const x = [10, 19, 37, 90, 109, 118][i % 6];
    g.fillStyle = i % 3 ? frost : blue;
    g.fillRect(x + rand()*9 - 4.5, rand()*h, 1, 1);
  }
}

export function tracks(group) {
  if (!material) {
    const map = typeof document === 'undefined' ? null : canvasTex(128, 128, imprint, { seed: 4756 });
    material = new THREE.MeshBasicMaterial({
      map, vertexColors: true, transparent: true, opacity: .57, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1
    });
  }
  const geo = new THREE.BufferGeometry(), n = rows*cols;
  const p = new THREE.BufferAttribute(new Float32Array(3*n), 3).setUsage(THREE.DynamicDrawUsage);
  const uv = new THREE.BufferAttribute(new Float32Array(2*n), 2).setUsage(THREE.DynamicDrawUsage);
  const colors = new THREE.BufferAttribute(new Float32Array(4*n), 4);
  const idx = [];
  for (let i = 0; i < n; ++i) {
    const j = Math.floor(i / cols);
    colors.setXYZW(i, 1, 1, 1, Math.min(1, (rows-1-j) / 12));
    if (j < rows - 1 && i % cols < cols - 1)
      idx.push(i, i+cols, i+1, i+1, i+cols, i+cols+1);
  }
  geo.setAttribute('position', p); geo.setAttribute('uv', uv);
  geo.setAttribute('color', colors); geo.setIndex(idx); geo.setDrawRange(0,0);
  geo.boundingSphere = new THREE.Sphere();
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'snow-tracks'; mesh.visible = false; mesh.matrixAutoUpdate = false;
  group.add(mesh); group.addEventListener('removed', () => geo.dispose());
  return { mesh, p, uv, geo, length: 0, at: -1 };
}

const origin = new THREE.Matrix4();
export function lay(track, v, metres, wind) {
  const { mesh, geo, p, uv } = track;
  const slide = wind ? G.s : 0;
  mesh.matrix.copy(v.group.matrixWorld).invert().multiply(origin.makeTranslation(0,0,slide));
  mesh.matrixWorldNeedsUpdate = true;
  if (v.dead || metres - track.at < .57) return;
  const s = Math.sin(v.yaw), c = Math.cos(v.yaw);
  const x = v.pos.x + s * .524, z = v.pos.z + c * .524;
  const len = track.length = Math.min(rows, track.length + 1);
  p.array.copyWithin(3*cols, 0, (len-1)*3*cols); uv.array.copyWithin(2*cols, 0, (len-1)*2*cols);
  for (let i = 0; i < cols; ++i) {
    const u = i / (cols-1), dx = width * (u - .5);
    const a = x + c * dx, b = z - s * dx;
    p.setXYZ(i, a, snowHeight(a,b) + .017, b - slide);
    uv.setXY(i, u, metres / .971);
  }
  p.needsUpdate = true; uv.needsUpdate = true;
  geo.setDrawRange(0, stride * (len-1)); track.at = metres;
  const sphere = geo.boundingSphere;
  sphere.center.fromBufferAttribute(p, 2);
  sphere.radius = 2 + Math.abs(metres - uv.getY((len-1)*cols) * .971);
  mesh.visible = len > 1;
}
