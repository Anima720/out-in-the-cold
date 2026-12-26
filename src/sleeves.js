// First-person fabric is cut in the forearm frame, in millimetres. One continuous
// cloth surface runs from the turned-back hem to the elbow. Folds are baked at
// construction, so arm motion requires only the viewmodel's existing transforms.
import { THREE, lerp, smooth, V3 } from './core.js';
import { TX } from './mats.js';
import { canvasTex, mat4, rbox } from './geom.js';
import { fabricMaps } from './fabric.js';
import { fieldWatch, watchMaterial } from './watch.js';

const TAU = 2 * Math.PI;
const { sin, cos, exp } = Math;
function stitch(g, x, y, a, b, w = 2) {
  g.beginPath(); g.moveTo(x, y); g.lineTo(a, b);
  g.lineWidth = w * 2.3; g.strokeStyle = '#1519119c'; g.stroke();
  g.setLineDash([w * 3, w * 1.75]);
  g.lineWidth = w; g.strokeStyle = '#ead7a9b0'; g.stroke();
  g.setLineDash([]);
}

// Keep the camouflage used on the rest of the uniform. Soften its printed
// contrast, then lay down ripstop yarn, doubled longitudinal seams and dirt.
function shellMap() {
  return canvasTex(1024, 1024, (g, w, h, rand) => {
    g.drawImage(TX.camoUS.map.image, 0, 0, w, h);
    g.fillStyle = '#726d533b'; g.fillRect(0, 0, w, h);
    const im = g.getImageData(0, 0, w, h), p = im.data;
    for (let y = 0, i = 0; y < h; y++) {
      const warp = rand() * 6 - 3;
      for (let x = 0; x < w; x++, i += 4) {
        const yarn = ((x + (y & 2)) & 3) < 2 ? 5 : -5;
        const seam = x % 32 === 0 || y % 32 === 0 ? -11 : x % 32 === 1 || y % 32 === 1 ? 7 : 0;
        const n = (rand() - .5) * 22 + warp + yarn + seam;
        p[i] += n; p[i + 1] += n; p[i + 2] += n;
      }
    }
    g.putImageData(im, 0, 0);
    for (const x of [203, 721]) {
      const grad = g.createLinearGradient(x - 28, 0, x + 32, 0);
      grad.addColorStop(0, '#14181100'); grad.addColorStop(.33, '#12191090');
      grad.addColorStop(.43, '#e9e3c249'); grad.addColorStop(.89, '#221d1704'); grad.addColorStop(1, '#221d1700');
      g.fillStyle = grad; g.fillRect(x - 28, 0, 60, h);
      stitch(g, x, 0, x, h); stitch(g, x + 17, 0, x + 17, h);
    }
    for (const y of [12, 25, 47]) stitch(g, 0, y, w, y, 1.65);
  });
}

// Sleeve trim, gusset and buckle use the same draw. The top half of the atlas
// is a warm suede cuff, the bottom half is ribbed webbing with bound edges.
function trimMap() {
  return canvasTex(768, 384, (g, w, h, rand) => {
    g.fillStyle = '#988164'; g.fillRect(0, 0, w, h / 2);
    g.fillStyle = '#47463c'; g.fillRect(0, h / 2, w, h / 2);
    for (let i = 0; i < w; i += 3) {
      g.fillStyle = i % 6 === 0 ? '#15171247' : '#ffe4b817';
      g.fillRect(i, 0, 1.6, h / 2); g.fillRect(i, h / 2, 2.35, h / 2);
    }
    for (let i = 0; i < h; i += 2) {
      g.fillStyle = i % 4 === 0 ? '#201b161c' : '#fff5d31d'; g.fillRect(0, i, w, 1);
    }
    for (let i = 0; i < 9600; i++) {
      g.fillStyle = i % 2 ? '#140f0b2f' : '#f8e9c628'; g.fillRect(rand() * w, rand() * h, 1.3, 1.8);
    }
    for (let x = 28; x <= w; x += 192) {
      g.fillStyle = '#17181056'; g.fillRect(x, 0, 12, 192);
      stitch(g, x - 4, 0, x - 4, 192, 1.55); stitch(g, x + 16, 0, x + 16, 192, 1.55);
    }
    for (const y of [7, 20, 170, 212, 225, 350, 364]) stitch(g, 0, y, w, y, y > 192 ? 2.25 : 1.6);
    for (const y of [200, 375]) { g.fillStyle = '#161713'; g.fillRect(0, y - 5, w, 10); }
  });
}

export function sleeveMaterials() {
  const cloth = (map, density) => {
    const n = fabricMaps().normalMap.clone(); n.repeat.set(density, density); n.needsUpdate = true;
    return new THREE.MeshStandardMaterial({
      map, normalMap: n, normalScale: new THREE.Vector2(.68, .68),
      roughness: .88, metalness: 0, envMapIntensity: .82, vertexColors: true,
    });
  };
  const glove = cloth(trimMap(), 2.2), sleeve = cloth(shellMap(), 3);
  glove.name = 'reinforced cuff'; sleeve.name = 'sleeve';
  return { glove, sleeve, fieldWatch: watchMaterial() };
}

// Samples are [axial distance, half width, half depth, ambient occlusion, v].
// Angle zero is +Z. Duplicate the seam for UVs but average its normals.
function loft(b, key, transform, rows, shape, phase = 0, count = 32) {
  const p = [], uv = [], tint = [], tri = [];
  for (let j = 0; j < rows.length; j++) {
    for (let i = 0; i <= count; i++) {
      const u = i / count, a = phase + TAU * u;
      const [d, rx, rz, c, v] = shape ? shape(rows[j], a, j) : rows[j];
      p.push(rx * sin(a), d, rz * cos(a)); tint.push(c, c, c); uv.push(u, v);
      if (j && i) {
        const k = j * (count + 1) + i;
        tri.push(k - count - 2, k - count - 1, k, k - count - 2, k, k - 1);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
  geo.setIndex(tri); geo.computeVertexNormals();
  const n = geo.attributes.normal, x = V3(), y = V3();
  for (let j = 0; j < rows.length; j++) {
    const i = j * (count + 1);
    x.fromBufferAttribute(n, i).add(y.fromBufferAttribute(n, i + count)).normalize();
    n.setXYZ(i, x.x, x.y, x.z); n.setXYZ(i + count, x.x, x.y, x.z);
  }
  b.add(geo, key, 'keep', transform, 0);
}

// Swept compression ridges. The narrow side of each fold sits in the shadow
// of its broad lip. Their peaks lean and taper independently around the arm.
const folds = [
  // distance, bias, phase, width, height, coverage
  [13, 6, .7, 7, 3.4, .52], [29, -13, 1.1, 7, 4.2, .35],
  [52, 22, 2.5, 9, 6, .72], [74, -17, -.8, 9, 4.9, .67],
  [100, 23, -.6, 11, 5, .47], [139, -32, 1.8, 13, 7.1, .76],
  [184, 34, 2.8, 16, 6.4, .52], [237, -25, .45, 19, 7.3, .7],
  [297, 38, -.9, 22, 7, .52], [380, -32, 1.5, 22, 6, .54],
];
function jacket(b, frame, length, left, r0, r1, hem = true) {
  const phase = left ? .39 : -1.2, rows = [];
  // Gathered hem is turned back under the cloth, leaving no open plane between
  // the strap and jacket. Denser rows close to the eye resolve the sharp folds.
  const edge = [[47, 29, .28], [46, r0 - 6, .34], [46.6, r0 - 2, .69], [48.5, r0, .98],
    [51, r0 + .6, 1.04], [54, r0, .86], [61, r0 + .6, .8], [65, r0 + 1.2, 1],
    [67, r0, .55], [68, r0 - 1, .38]];
  if (hem) rows.push(...edge);
  for (let y = hem ? 70 : 0; y < length; y += y < 142 ? 4 : y < 246 ? 6.8 : y < 356 ? 12 : 26) rows.push([y]);
  rows.push([length]);
  loft(b, 'sleeve', frame, rows, ([y, edgeR, ao], a, j) => {
    const t = hem ? y - 68 : y, q = a + phase, pinch = sin(q * 5 + y * .009) + .55 * sin(q * 9 - .8) + .3 * cos(q * 12);
    const arc = sin(q * 2 + .1) * 1.8 + cos(q + .8) * 1.25;
    if (edgeR !== undefined) {
      const r = edgeR + pinch * .91;
      return [y + arc, r * 1.061, r * .875, ao * (.91 + .07 * pinch), .92 + (j < 3 ? j * 2 / 304 : (y - 43) / 304)];
    }
    const swell = smooth(t / 85), turn = smooth(t / 172);
    let crumple = pinch * (1.85 - .74 * swell) + 1.8 * sin(3 * q - t * .014) + .78 * cos(6 * q + t * .036);
    let shade = 0;
    for (const [d, sweep, axis, w, height, taper] of folds) {
      if (Math.abs(t - d) > Math.abs(sweep) + 3.5 * w) continue;
      const rel = q + axis;
      const v = (t - d + sweep * sin(rel) + w * .41 * cos(rel * 2)) / w;
      const f = 1 - taper * (.5 - .5 * cos(rel - .53));
      const crest = exp(-v * v), trench = exp(-2.5 * (v + 1.04) ** 2);
      crumple += height * f * (crest - .68 * trench);
      shade += (.06 * crest - .32 * trench) * f;
    }
    const ease = smooth(t / 10), r = lerp(r0 - 1, r1 + 3, swell) + 3.4 * sin(Math.min(1, t / length) * Math.PI)
      + lerp(pinch * .91, crumple, ease);
    const c = (.88 + .04 * crumple + shade) * (.55 + .45 * ease);
    return [y + arc + 1.45 * sin(q * 3 + .02 * y) * ease, r * lerp(1.061, 1.013, turn),
      r * lerp(.875, .96, turn), Math.max(.29, c), 1.002 + t / 294];
  }, left ? -2.3 : .8, 30);
}

// The finale animates separate upper and lower bones in local +Z.
export function upperSleeve(b, length) {
  const frame = mat4(0, 0, 0, Math.PI / 2, 0, 0, .001, .001, .001);
  jacket(b, frame, length * 1000, false, 47, 52, false);
}

// The first rings roll into the wrist, the last disappear under the jacket.
// The strap runs over this narrower gaiter and never intersects the handguard.
const cuff = [
  [-14, 18, 14, .52, .99], [-11, 26, 20, .72, .985], [-6, 31, 24, .86, .962],
  [-1, 34, 26.5, 1, .932], [3, 34.5, 27, .97, .9], [5, 34.1, 26.7, .74, .866],
  [10, 33.7, 26, .63, .831], [16, 34, 26, .75, .77], [34, 34, 26, .72, .65],
  [38, 34.7, 27.5, .81, .61], [42, 35, 28.4, .71, .558], [48, 35, 28.8, .47, .52],
  [55, 34, 28, .32, .51],
];
const web = [
  [12, 32, 25, .25, .497], [11.8, 35.5, 27.5, .57, .486],
  [12.7, 36.5, 28.8, 1.06, .462], [14, 36.7, 29, .95, .417],
  [24, 36.5, 28.7, .92, .25], [34, 36.9, 29.5, .95, .08],
  [35.4, 36.7, 29.1, 1.1, .04], [36.3, 35.8, 28, .55, .015], [36.4, 33, 26, .22, .005],
];
export function forearm(b, o, wrist, hand, key) {
  const left = o.side === 'L';
  // Anchor both cuff and elbow to the wrist after the palm contact solve.
  const y = o.elbow ? V3(...o.elbow).sub(wrist) : V3().setFromMatrixColumn(hand, 2);
  const length = y.length() * 1000; y.normalize();
  const x = V3().setFromMatrixColumn(hand, 0).projectOnPlane(y);
  if (x.lengthSq() < .001) x.setFromMatrixColumn(hand, 1).projectOnPlane(y);
  x.normalize();
  const z = V3().crossVectors(x, y);
  const frame = new THREE.Matrix4().makeBasis(x, y, z).scale(V3(.001, .001, .001)).setPosition(wrist);
  loft(b, key, frame, cuff, ([d, rx, rz, ao, v], a) => {
    const t = sin(a * 4 + d * .16) + .46 * cos(a * 7 - .13 * d);
    return [d + .65 * t, rx + t * .5, rz + t * .43, ao * (.98 + .073 * t), v];
  }, -.2, 26);
  loft(b, key, frame, web, null, 0, 28);
  if (left) {
    const up = V3(-.09, 1, .67);
    fieldWatch(b, frame, Math.atan2(up.dot(x), up.dot(z)));
  } else {
    // Folded end and keeper loop on the free wrist.
    const loop = frame.clone().multiply(mat4(0, 24, -29, 0, 0, -.06));
    const keeper = rbox(.15, .275, .046, .011).scale(100, 100, 100);
    const p = keeper.attributes.position, uv = new Float32Array(2 * p.count);
    for (let i = 0; i < p.count; i++) {
      uv[2 * i] = .28 + p.getX(i) * .005;
      uv[2 * i + 1] = .25 - p.getY(i) * .0162;
    }
    keeper.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    keeper.setAttribute('color', new THREE.BufferAttribute(new Float32Array(3 * p.count).fill(.54), 3));
    b.add(keeper, key, 'keep', loop, 0);
  }
  if (o.elbow) jacket(b, frame, length + (o.sleeveTail ?? 0)*1000, left, 1000 * (o.r0 ?? .041), 1000 * (o.r1 ?? .05));
}
