import { G, THREE, clamp, smooth } from './core.js';

// Rocketbox bind space is in metres, Y up and +Z forward. The two sides
// of the lip line occupy separate islands on the 2048px reference atlas.
// Match the duplicated skin / mouth vertices so every UV split moves as
// one, while the upper and lower rims can part even if they overlap in Y.
const HEAD = 5, JAW = 20, TOP = 21, BOTTOM = 22, CORNER = 23, LID = 24, EYE = 25;
const models = new WeakMap(), faces = new WeakMap(), covers = new WeakMap();
const supported = new Set(['mm01', 'mm03', 'mm04', 'price', 'yuri', 'kras', 'jugg']);
const unit = v => Number.isFinite(v) ? clamp(v, 0, 1) : 0;

// In the oral atlas the tongue sits between the two dental arches. Their
// island rectangles intersect at the corners, so clip the sloping edges.
// A fixed blend for the whole tongue avoids pulling its tips onto a tooth.
export function innerJaw(u, v) {
  const d = Math.abs(v - 832);
  if (d < 32 && u > 1063 + Math.max(0, d - 11) && u < 1125 - Math.max(0, d - 12) / 3) return .65;
  if (v > 748 && v < 915.5) {
    if (u < 1089) return 1;
    if (u > 1099 && u < 1165 - .2 * Math.max(0, d - 24)) return 0;
  }
  return null;
}

function skinCopy(base) {
  const g = new THREE.BufferGeometry();
  for (const [key, a] of Object.entries(base.attributes))
    g.setAttribute(key, key === 'skinWeight' || key === 'skinIndex' ? a.clone() : a);
  g.setIndex(base.index);
  g.boundingSphere = base.boundingSphere;
  return g;
}

// Winter scarves that cover the mouth are a separate skinned garment.
// Ease the front folds with the chin. Preserve their neck weights and
// keep the top seam against the nose. Low collars do not reach this zone.
function dressCover(base, name) {
  const { position: p, skinIndex: si, skinWeight: sw } = base.attributes;
  // Leave room for the nose and for mm01's headset under the fabric.
  // Fit only full-height wraps, above the low-collar edge at 1.57 m.
  function clearance(x,y,z) {
    const nose = .011 * smooth((y-1.62)/.022) * smooth((1.666-y)/.016);
    const mic = name === 'mm01' ? .019 * smooth((y-1.577)/.024) * smooth((1.653-y)/.029) : 0;
    return (nose+mic) * smooth((.073-Math.abs(x))/.054) * smooth((z-.085)/.044);
  }
  let g;
  for (let i = 0; i < p.count; i++) {
    if (si.getX(i) !== 4 || si.getY(i) !== HEAD || !sw.getY(i)) continue;
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const t = smooth((y-1.566)/.03) * smooth((1.649-y)/.03) * smooth((z-.067)/.07) * smooth((.082-Math.abs(x))/.047);
    const head = sw.array[i*4+1], jaw = Math.round(.5 * head * t), lip = Math.round(.19 * head * t);
    const dz = clearance(x,y,z);
    if (!jaw && !lip && !dz) continue;
    if (!g) {
      g = skinCopy(base);
      g.setAttribute('position', p.clone());
      g.setAttribute('normal', base.attributes.normal.clone());
    }
    if (dz) {
      g.attributes.position.setZ(i, z+dz);
      const n = new THREE.Vector3().fromBufferAttribute(g.attributes.normal,i);
      n.x -= n.z * (clearance(x+.001,y,z)-clearance(x-.001,y,z)) * 500;
      n.y -= n.z * (clearance(x,y+.001,z)-clearance(x,y-.001,z)) * 500;
      n.normalize();
      g.attributes.normal.setXYZ(i,n.x,n.y,n.z);
    }
    g.attributes.skinIndex.array.set([4,HEAD,JAW,TOP], i*4);
    g.attributes.skinWeight.array.set([255-head,head-jaw-lip,jaw,lip], i*4);
  }
  return g || base;
}

function makeFace(model) {
  const base = model.g, masked = model.name === 'jugg';
  const { position: pos, uv, skinIndex, skinWeight } = base.attributes;
  const points = new Map();
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < 1.54 || y > 1.65) continue;
    const x = pos.getX(i), z = pos.getZ(i);
    if (Math.abs(x) > .06 || z < .05 || skinIndex.getX(i) !== HEAD || skinWeight.getX(i) !== 1) continue;
    const u = 2048 * uv.getX(i), v = 2048 * (1 - uv.getY(i));
    const skin = u > 1280 && u < 1792 && (masked ? v > 230 && v < 444 : v > 340 && v < 660);
    const mouth = !masked && u > 1024 && u < 1226 && v > 640 && v < 1024;
    if (!skin && !mouth) continue;
    const key = x + ',' + y + ',' + z;
    let p = points.get(key);
    if (!p) {
      p = { ax: Math.abs(x), y, z, ids: [], skin: false, u: 0, inner: null };
      points.set(key, p);
    }
    p.ids.push(i);
    if (skin) p.skin = true;
    if (mouth) {
      p.u = u;
      // A slot on the mouth lining can share an exact position with
      // the tongue or a dental shell. Preserve that shell's constraint.
      p.inner ??= innerJaw(u, v);
    }
  }
  let cy = 1.614, cz = .128, span = .025, edge = cy;
  if (!masked) {
    const rim = [...points.values()].filter(p => p.skin && p.u);
    const centre = rim.filter(p => p.ax < .001);
    if (centre.length !== 2 || rim.length < 12) return null;
    cy = (centre[0].y + centre[1].y) * .5;
    cz = (centre[0].z + centre[1].z) * .5;
    span = Math.max(...rim.map(p => p.ax));
    const ends = rim.filter(p => p.ax > .92 * span);
    edge = ends.reduce((sum, p) => sum + p.y, 0) / ends.length;
  }

  // Workers reuse the base assets. Clone only the two packed byte
  // attributes and leave their mesh and skeleton completely untouched.
  const g = skinCopy(base);
  const indices = g.attributes.skinIndex.array, weights = g.attributes.skinWeight.array;
  for (const p of points.values()) {
    const { ax, y, z, u } = p, side = ax / span;
    const dy = y - (cy + (edge - cy) * Math.min(1, side * side));
    let jaw = 0, lip = 0, corner = 0, upper = dy >= 0;
    if (p.skin) {
      if (!masked) {
        if (u) { upper = u < 1090; lip = 1; }
        else lip = smooth((1.66 - side) / .82) * smooth((z - cz + .035) / .019) * smooth((.019 - Math.abs(dy)) / .014);
        corner = smooth((side - .34) / .66);
      }
      jaw = (1 - lip) * smooth((masked ? .012 - dy : -dy) / (masked ? .03 : .013)) *
        smooth((.059 - ax) / .031) * smooth((z - .052) / .046) * smooth((y - 1.544) / .036);
    } else {
      // The tongue and teeth are separate shells. Keep the upper teeth
      // anchored to the skull, even at their tips below the lip line.
      jaw = p.inner ?? smooth((.003 - dy) / .006);
    }
    const a = Math.round(255 * jaw), b = Math.min(255 - a, Math.round(255 * lip)), c = Math.round(b * corner);
    if (!a && !b) continue;
    for (const i of p.ids) {
      indices.set([HEAD, JAW, upper ? TOP : BOTTOM, CORNER], i * 4);
      weights.set([255 - a - b, a, b - c, c], i * 4);
    }
  }
  weightLids(g,masked);
  return { model: Object.assign(Object.create(model), { g }), hy: cy + .033, hz: cz - .088, masked };
}

// Call at creation, before the first actor-detail index view is cached.
// Each extra palette entry reads the live head matrix, so head tracking,
// body animation and shadows all use the same pose. 20 and 26 matrices
// both fit in the original 12 x 12 bone texture.
export function prepareSoldierFace(av) {
  if (faces.has(av)) return true;
  if (!av || av.crew || !supported.has(av.model?.name) || av.mesh?.geometry !== av.model.g) return false;
  const sk = av.mesh.skeleton;
  if (!sk || sk.bones.length !== JAW) return false;
  if (!models.has(av.model)) models.set(av.model, makeFace(av.model));
  const rig = models.get(av.model);
  if (!rig) return false;
  av.model = rig.model;
  av.mesh.geometry = rig.model.g;
  for (const layer of av.mesh.children) {
    if (layer.skeleton !== sk) continue;
    const base = layer.geometry;
    if (!covers.has(base)) covers.set(base, dressCover(base, rig.model.name));
    layer.geometry = covers.get(base);
  }
  // THREE.Skeleton normally retains the model's inverse array by reference.
  sk.boneInverses = sk.boneInverses.slice();
  for (let i = JAW; i <= EYE; i++) {
    sk.bones.push(sk.bones[HEAD]);
    sk.boneInverses.push(sk.boneInverses[HEAD]);
  }
  if (!sk.boneTexture) sk.init();
  faces.set(av, { rig, inv: sk.boneInverses, active: false, matrices: null });
  return true;
}

// Call for the speaker and again with null when audio stops or is cut.
export function poseSoldierFace(av, h, speech) {
  const face = faces.get(av);
  if (!face || (!speech && !face.active)) return;
  const { rig, inv } = face;
  let gain = speech && av.mesh.visible && h?.alive !== false ? 1 : 0;
  if (gain && G.camera?.isPerspectiveCamera) {
    const zoom = 1.37638192 / G.camera.projectionMatrix.elements[5];
    const d2 = av.mesh.position.distanceToSquared(G.camera.position) * zoom * zoom;
    gain *= smooth((225 - d2) / 125);
  }
  if (rig.masked) gain *= .25;
  else if (h?.faction === 'ru') gain *= .65;
  const open = gain * unit(speech?.open), round = gain * unit(speech?.round), wide = gain * unit(speech?.wide);
  if (!(open || round || wide)) {
    if (face.active) for (let i = JAW; i <= CORNER; i++) inv[i] = inv[HEAD];
    face.active = false;
    return;
  }
  face.active = true;
  const m = face.matrices ||= Array.from({ length: 4 }, () => new THREE.Matrix4());
  const c = Math.cos(.148 * open), s = Math.sin(.148 * open);
  const ty = rig.hy * (1 - c) + rig.hz * s, tz = rig.hz * (1 - c) - rig.hy * s;
  const sx = 1 - .29 * round + .16 * wide, forward = .0055 * round - .0014 * wide;
  const lift = open * (.0026 - .00078 * round + .0005 * wide);
  inv[JAW] = m[0].set(1,0,0,0, 0,c,-s,ty, 0,s,c,tz, 0,0,0,1).premultiply(inv[HEAD]);
  inv[TOP] = m[1].set(sx,0,0,0, 0,1,0,lift, 0,0,1,forward, 0,0,0,1).premultiply(inv[HEAD]);
  inv[BOTTOM] = m[2].set(sx,0,0,0, 0,c,-s,ty-.001*open, 0,s,c,tz+forward, 0,0,0,1).premultiply(inv[HEAD]);
  inv[CORNER] = m[3].set(1-.33*round+.18*wide,0,0,0, 0,1,0,-.0036*open+.0025*wide,
    0,0,1,.0018*round-.0017*wide-.0016*open, 0,0,0,1).premultiply(inv[HEAD]);
}

// Eye shells and lids are separate islands of the atlas. The upper lid
// rolls over the eye and the eye retreats slightly, without affecting the
// goggles, nose, speech weights, or the camera used by the aiming rig.
function weightLids(g,masked){
  const {position:p,uv,skinIndex:indices,skinWeight:weights}=g.attributes;
  for(let i=0;i<p.count;i++){
    const x=Math.abs(p.getX(i)),y=p.getY(i),z=p.getZ(i);
    if(x<.012||x>.056||y<1.662||y>1.708||z<.089||z>.126)continue;
    if(indices.getX(i)!==HEAD||weights.getX(i)<1)continue;
    const u=uv.getX(i)*2048,v=(1-uv.getY(i))*2048;
    const lens=masked?u>1476&&u<1597&&v<121:u>1232&&u<1354&&v>891&&v<1017;
    const face=masked?v>121&&v<218&&u>1280&&u<1792:v<401&&u>1280&&u<1792;
    if(!lens&&!face)continue;
    const border=smooth((z-.092)/.012)*smooth((x-.013)/.01)*smooth((.054-x)/.011);
    const fold=smooth((y-1.666)/.012)*smooth((1.702-y)/.012);
    const amount=lens?255:Math.round(255*border*fold);
    if(!amount)continue;
    indices.array.set([HEAD,lens?EYE:LID,0,0],i*4);
    weights.array.set([255-amount,amount,0,0],i*4);
  }
}

export function animateGaze(av,h){
  const face=faces.get(av);
  if(!face)return;
  const {inv}=face;
  const cam=G.camera,zoom=cam?.isPerspectiveCamera?cam.projectionMatrix.elements[5]/1.37638192:1;
  if(!h||h.hidden||!av.mesh.visible||(cam&&av.mesh.position.distanceToSquared(cam.position)>100*zoom*zoom)){
    inv[LID]=inv[EYE]=inv[HEAD];
    return;
  }
  const offset=(h.slot||0)*1.619+(h.faction==='us'?.731:1.613);
  const t=G.t+offset,bias=Math.sin(offset*5.78);
  const phase=(t+.18*Math.sin(t*1.57))%(3.53+.78*bias);
  const blink=smooth((phase-.967)/.068)*(1-smooth((phase-1.056)/.119));
  const focus=unit(h.aimT),hit=unit(h.flinch);
  const closed=h.alive===false?.897:Math.min(1,.038+blink+.082*focus+.914*hit);
  const dart=Math.tanh(7*Math.sin(t*1.347+Math.sin(t*1.173)));
  const free=(1-closed)*(1-.81*focus);
  const m=face.gaze||=[new THREE.Matrix4(),new THREE.Matrix4()];
  const hinge=1.6825,d=.966*closed;
  inv[LID]=m[0].set(1,0,0,0, 0,1-d,0,hinge*d, 0,0,1,.00255*closed, 0,0,0,1).premultiply(inv[HEAD]);
  inv[EYE]=m[1].makeTranslation(.00146*dart*free,.00049*Math.sin(t*3.51)*free,
    -.0071*closed).premultiply(inv[HEAD]);
}
