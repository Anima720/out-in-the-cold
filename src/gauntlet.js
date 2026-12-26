// The WebXR hand already has a two-piece cutting pattern in the bundled MIT
// source. Keep its seam vertices paired through every grip and skin the guard
// shells from the same triangles as the fabric underneath.
import { THREE } from './core.js';
import { HAND } from './handmesh.js';
import { gloveShell } from './glove-shell.js';
import { canvasTex } from './geom.js';

// assets/hand/right.glb, mesh 0, TEXCOORD_0 in handmesh.js vertex order.
// Pack two round(uv * 4095) values per three bytes, big endian.
const cut = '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';
const coords = new Float32Array(HAND.pos.length / 3 * 2);
const pattern = atob(cut);
for (let i = 0, j = 0; i < pattern.length; i += 3) {
  const t = (pattern.charCodeAt(i) << 16) | (pattern.charCodeAt(i + 1) << 8) | pattern.charCodeAt(i + 2);
  coords[j++] = (t >>> 12) / 4095;
  coords[j++] = 1 - (t & 4095) / 4095;
}
const X = i => coords[2 * i] * 1024, Y = i => (1 - coords[2 * i + 1]) * 1024;
// The left glove is mirrored, but the embroidered label must still read
// left-to-right. Use the spare top-left corner for that small piece of cloth.
const tagDX = 64, tagDY = 472;
const guards = [
  // centre, rotation and half widths in cutting-pattern space
  [348, 581, .11, 34, 26], [341, 675, .34, 35, 27],
  [301, 755, .63, 33, 25], [237, 811, .78, 26, 22],
  [421, 576, -.2, 28, 18], [430, 704, .3, 31, 18],
  [375, 808, .67, 27, 17], [285, 866, 1.1, 22, 15],
  [316, 404, -.55, 25, 15],
];

// Trace the UV islands, including around the gussets between fingers. The
// stitching follows the actual cut edge of the hide through the entire pose.
function outlines() {
  const idx = HAND.idx, edges = new Map(), size = coords.length / 2;
  for (let j = 0; j < idx.length; j++) {
    const i = idx[j], k = idx[j + (j % 3 === 2 ? -2 : 1)];
    if (!edges.delete(k * size + i)) edges.set(i * size + k, [i, k]);
  }
  const next = new Map(edges.values()), path = new Path2D();
  while (next.size) {
    let i = next.keys().next().value;
    path.moveTo(X(i), Y(i));
    while (next.has(i)) {
      const k = next.get(i); next.delete(i); i = k;
      path.lineTo(X(i), Y(i));
    }
    path.closePath();
  }
  return path;
}

function leather(g, w, h, rand) {
  g.scale(w / 1024, h / 1024);
  g.fillStyle = '#503e31'; g.fillRect(0, 0, 1024, 1024);
  g.lineJoin = 'round'; g.lineCap = 'round';
  const stroke = (path, color, width, dash = []) => {
    g.strokeStyle = color; g.lineWidth = width; g.setLineDash(dash); g.stroke(path); g.setLineDash([]);
  };
  function seam(path, scale = 1) {
    g.lineCap = 'butt';
    stroke(path, '#32292383', 9 * scale);
    stroke(path, '#efd0a5', 8.2 * scale, [4.65 * scale, 2.8 * scale]);
    stroke(path, '#645440', 5 * scale);
    stroke(path, '#aa946e', 3.9 * scale);
    stroke(path, '#45382c', 1.9 * scale);
    g.lineCap = 'round';
  }
  function panel(d, fill, scale = 1) {
    const path = typeof d === 'string' ? new Path2D(d) : d;
    g.fillStyle = fill; g.fill(path);
    if (scale) seam(path, scale);
  }
  function pad(x, y, w, h, r, fill, scale) {
    const p = new Path2D(); p.roundRect(x - w / 2, y - h / 2, w, h, r);
    panel(p, fill, scale);
  }
  function channel(d, width = 2.6) {
    const line = new Path2D(d);
    stroke(line, '#dbbf9669', width + 2.5);
    stroke(line, '#47382bc9', width);
  }
  const cutEdge = outlines();
  g.save(); g.clip(cutEdge);
  g.fillStyle = '#9e8867'; g.fillRect(0, 0, 1024, 1024);

  // Back of the glove. Stretch mesh between two diagonal leather overlays,
  // an articulated knuckle welt, a small woven tab and a curved thumb saddle.
  panel('M55 503 Q176 451 284 495 L348 534 L310 693 Q280 790 226 830 Q127 829 42 724 Z', '#776649');
  panel('M101 558 Q141 499 202 494 L260 523 Q285 557 258 612 L200 746 Q154 788 92 721 L78 671 Z', '#a38d67');
  for (let i = 0; i < 4; i++) {
    g.save(); g.translate(152 + i * 22, 542); g.rotate(.29);
    channel('M0 0 Q8 77 -7 124 L0 188', 1.9);
    g.restore();
  }
  panel('M278 535 Q337 510 378 538 Q392 548 385 580 L382 670 Q374 738 325 776 L265 840 Q235 865 199 819 L177 782 Q172 764 195 739 Q246 696 255 620 Z', '#51493e', 1.23);
  panel('M76 724 Q147 745 192 694 Q214 670 219 689 L205 730 Q183 762 150 781 L121 802 Z', '#867459');
  panel('M118 470 Q175 408 281 391 L327 440 Q317 482 365 516 L356 539 Q296 561 257 537 Q180 495 139 525 Z', '#887255');
  channel('M155 477 Q193 461 229 471 Q260 489 271 513');
  channel('M173 457 Q221 440 251 459 L282 488');

  // Suede palm and the narrow strip beside the thumb visible in a rifle grip.
  panel('M598 342 Q648 235 747 252 Q807 260 847 350 L858 452 L776 638 L628 607 Z', '#b19b79');
  panel('M599 362 Q686 320 757 264 L812 296 L813 351 Q739 359 672 412 Q639 441 609 428 Z', '#77654b');
  panel('M695 588 Q687 510 731 460 Q769 401 816 394 L840 454 Q772 515 777 586 L751 628 Z', '#847052');
  channel('M721 558 Q723 517 746 497 L781 476');
  channel('M710 533 Q716 490 758 471');
  channel('M630 392 Q700 338 777 315', 4);
  channel('M643 405 Q710 354 783 333', 3.8);
  panel('M830 326 Q858 302 899 329 Q907 366 897 389 Q889 429 841 462 Q813 480 790 441 Q782 400 808 360 Z', '#8e7a5b');
  g.save(); g.translate(896, 392); g.rotate(-.14);
  pad(0, 0, 76, 99, 23, '#8c7655');
  for (let j = -1; j <= 1; j++) {
    g.save(); g.translate(j * 12, 0); channel('M0 -33 Q-8 -5 2 34', 3.35); g.restore();
  }
  pad(78, 2, 65, 82, 22, '#685844');
  g.restore();

  const tips = [
    // proximal creases, distal pads and reinforced fingertips
    [471, 554, -.54, 97], [492, 722, .24, 135],
    [421, 841, .68, 103], [298, 907, 1.45, 88], [363, 385, -.53, 58],
    [813, 192, -1.26, 110], [710, 154, -1.5, 115],
    [577, 189, -2.33, 88], [527, 310, -2.8, 76],
  ];
  for (const [j, [x, y, a, len]] of tips.entries()) {
    g.save(); g.translate(x, y); g.rotate(a);
    const width = j === 3 || j === 8 ? 46 : 53;
    pad(len * .44, 0, len, width, 15, j < 5 ? '#8d7858' : '#847159', .83);
    pad(len - 9, 0, 52, width + 10, 16, j < 5 ? '#6e5e49' : '#5c513e', .78);
    for (let i = -1; i <= 1; i++) {
      g.save(); g.translate(8 * i, 0); channel('M0 -18 Q-5 0 2 18', 2.6); g.restore();
    }
    g.restore();
  }
  for (const [j, [x, y, a, w, h]] of guards.entries()) {
    g.save(); g.translate(x, y); g.rotate(a);
    pad(0, 0, w * 2 + 9, h * 2 + 10, h * .73, '#574f44', .92);
    pad(0, 0, w * 2, h * 2, h * .81, '#363631', 0);
    pad(0, 0, w * 1.71, h * 1.63, h * .52, '#4a4842', 0);
    for (let i = -1; i <= 1; i++) {
      g.save(); g.translate(i * w * .36, 0);
      const d = new Path2D(); d.moveTo(0, -h * .5); d.lineTo(-3, 0); d.lineTo(0, h * .5);
      stroke(d, '#706b5f', j < 4 ? 6 : 4.9);
      stroke(d, '#242522', j < 4 ? 3.4 : 2.65); g.restore();
    }
    g.restore();
  }
  g.lineCap = 'butt';
  stroke(cutEdge, '#3a2e2489', 12);
  stroke(cutEdge, '#ceb891', 10.5, [5.4, 3.7]);
  stroke(cutEdge, '#766347', 7.1);
  stroke(cutEdge, '#4b3d2e', 2.85);
  g.restore();
  // Pad this extra patch past the affected triangles so mipmaps do not
  // pick up the dark background at the join.
  const k = w / 1024;
  g.drawImage(g.canvas, k * tagDX, 500 * k, 174 * k, 244 * k, 0, 500 - tagDY, 174, 244);
  for (const left of [false, true]) {
    g.save(); g.translate(151 - (left ? tagDX : 0), 625 - (left ? tagDY : 0)); g.rotate(1.82);
    if (left) g.scale(-1, 1);
    pad(0, 0, 118, 48, 7, '#413c32', .95);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#c1ad81';
    g.font = 'bold 25px Consolas,monospace'; g.fillText('N-04', 15, 1);
    g.beginPath(); g.moveTo(-44, 9); g.lineTo(-35, -11); g.lineTo(-25, 9); g.lineTo(-34, 4); g.fill();
    g.restore();
  }

  // Oiled contact patches, mottled dye, loose fibres and a broken twill weave.
  for (let i = 0; i < 950; i++) {
    const x = rand() * 1024, y = rand() * 1024, r = 4 + 44 * rand() ** 3;
    const c = g.createRadialGradient(x, y, 0, x, y, r);
    const tone = i % 3 === 0 ? '234,217,182,' : '42,36,27,';
    c.addColorStop(0, 'rgba(' + tone + '.19)'); c.addColorStop(1, 'rgba(' + tone + '0)');
    g.fillStyle = c; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const image = g.getImageData(0, 0, w, h), p = image.data;
  for (let y = 0, i = 0; y < h; y++) {
    for (let x = 0; x < w; x++, i += 4) {
      const weave = ((x + y) % 5 === 0 ? -11 : 3) + ((x - y) % 4 === 0 ? -8 : 2);
      const v = (rand() - .5) * 37 + weave;
      p[i] += v; p[i + 1] += v; p[i + 2] += v;
    }
  }
  g.putImageData(image, 0, 0);
  return image;
}

export function gauntletMaterial() {
  let image;
  const map = canvasTex(1536, 1536, (...args) => { image = leather(...args); }, { repeat: false, seed: 729 });
  // The seam relief and the stamped pattern share a height field. Keep the
  // shading aligned with the stitches, even when a phalanx fully closes.
  const data = image.data, norm = new Uint8Array(data.length), stride = 4 * image.width;
  for (let i = 0; i < data.length; i += 4) {
    const x = (data[i - 4] || 0) - (data[i + 4] || 0);
    const y = (data[i + stride] || 0) - (data[i - stride] || 0);
    norm[i] = 128 + .65 * x; norm[i + 1] = 128 + .65 * y;
    norm[i + 2] = 249; norm[i + 3] = 255;
  }
  const n = new THREE.DataTexture(norm, image.width, image.height, THREE.RGBAFormat);
  n.flipY = n.generateMipmaps = true; n.minFilter = THREE.LinearMipmapLinearFilter;
  n.magFilter = THREE.LinearFilter; n.anisotropy = 4; n.needsUpdate = true;
  return new THREE.MeshStandardMaterial({
    name: 'work gloves', map, normalMap: n, normalScale: new THREE.Vector2(.87, .87),
    roughness: .81, metalness: .023, vertexColors: true, envMapIntensity: .96,
  });
}

// A small shared barycentric table binds every armour vertex to a particular
// skin triangle. Raised centres can flex, but the skirts remain sewn down.
const layouts = [];
function guardLayout(surface) {
  const I = surface.index.array, anchors = [], idx = [], uv = surface.attributes.uv;
  const X = i => uv.getX(i)*1024, Y = i => (1 - uv.getY(i))*1024;
  // Bucket triangles in atlas space once. Posed hands then reuse the same
  // barycentric anchors even through a full fist or an opposed thumb.
  const cells = new Map(), key = (x,y) => (x>>6) + (y>>6)*32;
  for (let t=0; t<I.length; t+=3) {
    const a=I[t], b=I[t+1], c=I[t+2];
    const x0=Math.min(X(a),X(b),X(c))>>6, x1=Math.max(X(a),X(b),X(c))>>6;
    const y0=Math.min(Y(a),Y(b),Y(c))>>6, y1=Math.max(Y(a),Y(b),Y(c))>>6;
    for(let y=y0;y<=y1;y++) for(let x=x0;x<=x1;x++) {
      const k=x+y*32;
      if (!cells.has(k)) cells.set(k,[]);
      cells.get(k).push(t);
    }
  }
  function anchor(x, y, relief, shade) {
    for (const t of cells.get(key(x,y)) || []) {
      const a = I[t], b = I[t + 1], c = I[t + 2];
      const ax = X(a), ay = Y(a);
      const bx = X(b) - ax, by = Y(b) - ay, cx = X(c) - ax, cy = Y(c) - ay;
      const area = bx * cy - cx * by;
      const u = ((x - ax) * cy - (y - ay) * cx) / area;
      const v = ((y - ay) * bx - (x - ax) * by) / area;
      if (u >= 0 && v >= 0 && u + v <= 1) {
        anchors.push({ a, b, c, u, v, x: x / 1024, y: 1 - y / 1024, relief, shade });
        return true;
      }
    }
    return false;
  }
  const count = 12, profile = [[1, -.00078, .43], [.955, .00048, .73], [.82, .00145, .99], [.52, .00212, 1.05]];
  const round = t => Math.sign(t) * Math.abs(t) ** .68;
  for (const [x, y, theta, rx, ry] of guards) {
    const base = anchors.length, start = idx.length, c = Math.cos(theta), s = Math.sin(theta);
    for (const [j, [r, height, shade]] of profile.entries()) {
      for (let i = 0; i < count; i++) {
        const a = 2 * Math.PI * i / count;
        const h = rx * r * round(Math.cos(a)), v = ry * r * round(Math.sin(a));
        anchor(x + c * h - s * v, y + s * h + c * v, height, shade);
        const n = base + j * count + i, next = base + j * count + (i + 1) % count;
        if (j) idx.push(n - count, n, next, n - count, next, next - count);
        if (j === profile.length - 1) idx.push(n, base + count * profile.length, next);
      }
    }
    anchor(x, y, .00232, 1);
    // A guard whose pattern is no longer on the hand should stay flat.
    if (anchors.length - base !== 1 + count * profile.length) {
      anchors.length = base; idx.length = start;
    }
  }
  const reflected = idx.slice();
  for (let i = 0; i < idx.length; i += 3) {
    reflected[i + 1] = idx[i + 2]; reflected[i + 2] = idx[i + 1];
  }
  return { anchors, idx, reflected };
}

export function addGlove(b, base, frame, mirror, key, H, S, prims, gripDist) {
  const g = gloveShell(H,S,coords,mirror,tagDX,tagDY,prims,gripDist);
  const { anchors, idx, reflected } = layouts[mirror?1:0] ||= guardLayout(g);
  const p = g.attributes.position.array, n = g.attributes.normal.array;
  const pos = new Float32Array(anchors.length * 3), color = new Float32Array(pos.length);
  const uv = new Float32Array(anchors.length * 2);
  for (let i = 0; i < anchors.length; i++) {
    const { a, b, c, u, v, x, y, relief, shade } = anchors[i], w = 1 - u - v;
    for (let j = 0; j < 3; j++) {
      const A = a * 3 + j, B = b * 3 + j, C = c * 3 + j;
      const normal = n[A] * w + n[B] * u + n[C] * v;
      pos[i * 3 + j] = p[A] * w + p[B] * u + p[C] * v + relief * normal;
      color[i * 3 + j] = shade;
    }
    uv[2 * i] = x; uv[2 * i + 1] = y;
  }
  const armor = new THREE.BufferGeometry();
  armor.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  armor.setAttribute('color', new THREE.BufferAttribute(color, 3));
  armor.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  armor.setIndex(mirror ? reflected : idx); armor.computeVertexNormals();
  // Builder.add normally expands faces for flat UV projection. These UVs
  // are already cut. Keep indexed triangles all the way into the one draw.
  if (!b.parts.has(key)) b.parts.set(key, []);
  b.parts.get(key).push(g.applyMatrix4(frame), armor.applyMatrix4(frame));
  // Browser geometry checks use the final, indexed surface before it is
  // batched. Exclude live geometry and functions from exported pose JSON.
  const entry=globalThis.__handLog?.at(-1);
  if(entry && !base) {
    const local=frame.clone().invert();
    if(mirror)local.premultiply(new THREE.Matrix4().makeScale(-1,1,1));
    Object.defineProperty(entry,'shell',{ value:{g,armor,local,
      distance:prims ? p=>gripDist(p,prims) : null} });
  }
}
