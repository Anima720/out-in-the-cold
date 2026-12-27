// Run with node tools/test_soldier_face.mjs. No browser or graphics device required.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { G, THREE } from '../src/core.js';
import { AV, initAvatars, makeAvatar } from '../src/avatars.js';
import { prepareSoldierFace, poseSoldierFace, animateGaze } from '../src/soldier-face.js';
import { updateActorDetail } from '../src/actor-detail.js';
import { soldierKit } from '../src/soldier-kit.js';

const names = ['mm01', 'mm03', 'mm04', 'price', 'yuri', 'kras', 'jugg'];
globalThis.Image = class {};
globalThis.window = { __AV: {} };
for (const name of names) {
  const mesh = readFileSync(new URL('../assets/avatars/' + name + '.json', import.meta.url), 'utf8');
  window.__AV[name] = { mesh };
}
G.scene = new THREE.Scene();
G.camera = new THREE.PerspectiveCamera(72, 16/9, .01, 200);
G.state = 'play'; G.quality = 'medium';
assert.ok(initAvatars());
const open = { open: 1, round: 0, wide: 0 };
function point(mesh, i) {
  return mesh.applyBoneTransform(i, new THREE.Vector3().fromBufferAttribute(mesh.geometry.attributes.position, i));
}
function atBind(av) {
  av.bones.forEach((b, i) => b.matrixWorld.copy(av.model.bind[i]));
}
function checkSkinOrientation(mesh) {
  const { position: p, uv, skinIndex: si } = mesh.geometry.attributes;
  const ix = mesh.geometry.index.array;
  const normal = (a,b,c) => b.sub(a).cross(c.sub(a));
  for (let i = 0; i < ix.length; i += 3) {
    const a = ix[i], b = ix[i+1], c = ix[i+2];
    if (si.getY(a) !== 20 && si.getY(b) !== 20 && si.getY(c) !== 20) continue;
    const ids = [a,b,c];
    if (ids.some(j => uv.getX(j) * 2048 < 1280)) continue;
    const before = normal(...ids.map(j => new THREE.Vector3().fromBufferAttribute(p,j)));
    const after = normal(...ids.map(j => point(mesh,j)));
    if (before.lengthSq() > 1e-18) assert.ok(before.dot(after) > 0, 'inverted skin triangle ' + ids);
  }
}
function checkMouthShells(g) {
  // Identify whole connected shells independently of the pointwise UV
  // classification in production. No single tooth should stretch or float.
  const { uv, skinIndex: si, skinWeight: sw } = g.attributes;
  const parents = new Int32Array(uv.count).fill(-1);
  for (let i = 0; i < uv.count; i++) {
    const u = 2048 * uv.getX(i), v = 2048 * (1 - uv.getY(i));
    if (u > 1024 && u < 1226 && v > 640 && v < 1024) parents[i] = i;
  }
  function root(i) {
    while (parents[i] !== i) i = parents[i];
    return i;
  }
  const ix = g.index.array;
  for (let i = 0; i < ix.length; i += 3) {
    const a = ix[i], b = ix[i+1], c = ix[i+2];
    if (parents[a] < 0 || parents[b] < 0 || parents[c] < 0) continue;
    parents[root(b)] = root(a);
    parents[root(c)] = root(a);
  }
  const shells = new Map();
  for (let i = 0; i < uv.count; i++) if (parents[i] >= 0) {
    const k = root(i);
    if (!shells.has(k)) shells.set(k, []);
    shells.get(k).push(i);
  }
  let found = 0;
  for (const ids of shells.values()) {
    const row = ids.reduce((s, i) => s + 2048*(1-uv.getY(i)), 0) / ids.length;
    if (ids.length < 20 || Math.abs(row - 832) > 3) continue;
    const weight = ids.length > 70 ? 0 : ids.length > 40 ? 1 : .65;
    for (const i of ids) {
      const value = si.getY(i) === 20 ? sw.getY(i) : 0;
      assert.ok(Math.abs(value - weight) < .002, 'jaw weight ' + value + ' at ' + i + ', expected ' + weight);
    }
    found++;
  }
  assert.equal(found, 3);
}
function exercise(name) {
  // Officer material skips the canvas-based accessories in this headless test.
  const source = AV.models[name], a = makeAvatar(name, 'kr'), b = makeAvatar(name, 'kr');
  const { mesh } = a, sk = mesh.skeleton;
  const h = { av: a, faction: 'us', alive: true };
  G.humans = [h]; G.camera.position.set(0, 1.65, 1);
  assert.equal(prepareSoldierFace({ ...a, crew: true }), false);
  if (name === 'mm03') sk.computeBoneTexture(); // also support pre-warmed materials
  assert.ok(prepareSoldierFace(a), name);
  assert.ok(prepareSoldierFace(a));
  assert.ok(prepareSoldierFace(b));
  atBind(a); atBind(b);
  assert.equal(a.bones.length, 20);
  assert.equal(source.inv.length, 20);
  assert.equal(sk.bones.length, 26);
  assert.equal(b.model.g, a.model.g);
  assert.notEqual(sk.boneInverses, b.mesh.skeleton.boneInverses);
  assert.notEqual(source.g, a.model.g);
  assert.equal(source.g.index, a.model.g.index);
  if (!sk.boneTexture) sk.computeBoneTexture();
  assert.equal(sk.boneTexture.image.width, 12);
  assert.equal(sk.boneTexture.image.height, 12);
  const { position: p, skinIndex: si, skinWeight: sw } = a.model.g.attributes;
  assert.equal(p, source.g.attributes.position);
  assert.notEqual(si, source.g.attributes.skinIndex);
  assert.notEqual(sw, source.g.attributes.skinWeight);
  const moved = [], pairs = new Map();
  let top = -1, bottom = -1, end = -1, maxX = 0;
  for (let i = 0; i < p.count; i++) {
    if (si.getY(i) !== 20) continue;
    const x = Math.abs(p.getX(i)), y = p.getY(i), z = p.getZ(i);
    assert.ok(x < .06 && y < 1.65 && y > 1.54 && z > .05);
    assert.equal(source.g.attributes.skinIndex.getX(i), 5);
    assert.equal(source.g.attributes.skinWeight.getX(i), 1);
    assert.equal(sw.array.slice(4*i, 4*i+4).reduce((s,v) => s+v, 0), 255);
    assert.ok(point(mesh, i).distanceTo(new THREE.Vector3().fromBufferAttribute(p, i)) < 1e-6);
    moved.push(i);
    const key = [p.getX(i), y, z].join('/');
    if (!pairs.has(key)) pairs.set(key, []);
    pairs.get(key).push(i);
  }
  const seams = [...pairs.values()].filter(ids => ids.length > 1 && sw.getZ(ids[0]) + sw.getW(ids[0]) > .999);
  for (const [i] of seams) {
    const x = Math.abs(p.getX(i));
    if (x < .001 && si.getZ(i) === 21) top = i;
    if (x < .001 && si.getZ(i) === 22) bottom = i;
    if (x > maxX) { end = i; maxX = x; }
  }
  assert.ok(moved.length > (name === 'jugg' ? 8 : 180));
  const rest = moved.map(i => point(mesh, i));
  sk.update();
  const idle = sk.boneMatrices.slice();
  poseSoldierFace(a, h, open);
  sk.update();
  assert.notDeepEqual(sk.boneMatrices, idle);
  assert.deepEqual(sk.boneMatrices.slice(0, 20*16), idle.slice(0, 20*16));
  let peak = 0;
  moved.forEach((i, j) => {
    peak = Math.max(peak, point(mesh, i).distanceTo(rest[j]));
    assert.ok(point(b.mesh, i).distanceTo(rest[j]) < 1e-7, 'another avatar moved');
  });
  assert.ok(peak > .001 && peak < .022);
  let gap = 0;
  if (name !== 'jugg') {
    checkMouthShells(a.model.g);
    assert.ok(top >= 0 && bottom >= 0 && end >= 0 && seams.length >= 16);
    assert.equal(sw.getZ(top), 1);
    assert.equal(sw.getZ(bottom), 1);
    gap = point(mesh, top).y - point(mesh, bottom).y;
    assert.ok(gap > .012 && gap < .021, name + ': centre gap ' + gap);
    assert.ok(point(mesh, top).y > p.getY(top) + .002);
    assert.ok(point(mesh, bottom).y < p.getY(bottom) - .011);
    for (const pose of [open, {open:.55,round:1}, {open:.45,wide:1}]) {
      poseSoldierFace(a, h, pose);
      checkSkinOrientation(mesh);
      const width = Math.abs(point(mesh, end).x);
      if (pose.round) assert.ok(width < maxX * .78);
      if (pose.wide) assert.ok(width > maxX * 1.12);
      for (const [i,...ids] of seams)
        for (const j of ids) assert.ok(point(mesh,i).distanceTo(point(mesh,j)) < 1e-7, 'split lip seam');
    }
    // The pose follows the live head, even if animation runs after speech.
    const pt = point(mesh, bottom);
    const motion = new THREE.Matrix4().makeRotationY(.9).setPosition(.52,-.34,1);
    a.bones[5].matrixWorld.premultiply(motion);
    assert.ok(point(mesh,bottom).distanceTo(pt.applyMatrix4(motion)) < 1e-7);
    atBind(a);
  } else assert.ok(peak < .005);
  for (const reset of [null, {open:NaN,round:-2,wide:Infinity}, {open:0}]) {
    poseSoldierFace(a, h, open); poseSoldierFace(a, h, reset); sk.update();
    assert.deepEqual(sk.boneMatrices, idle);
  }
  // Independent blink palette, no influence on lip seams, optics or
  // another instance's eye position. Force the full closure with a hit.
  const lids=[],iris=[];
  for(let i=0;i<p.count;i++){
    if(si.getY(i)===24&&sw.getY(i)>.7)lids.push(i);
    if(si.getY(i)===25&&sw.getY(i)>.99)iris.push(i);
  }
  assert.ok(lids.length>=16&&iris.length>=120,'unmatched eye islands '+name+' '+lids.length+'/'+iris.length);
  const height=()=>Math.max(...lids.map(i=>point(mesh,i).y))-Math.min(...lids.map(i=>point(mesh,i).y));
  const aperture=height(),limit=point(mesh,iris[0]),lip=point(mesh,moved[0]);
  animateGaze(a,{alive:true,slot:2,flinch:1,aimT:.7});
  assert.ok(height()<aperture*.46,'eyelids did not close');
  assert.ok(limit.z-point(mesh,iris[0]).z>.006);
  assert.ok(limit.distanceTo(point(b.mesh,iris[0]))<1e-7);
  assert.ok(lip.distanceTo(point(mesh,moved[0]))<1e-7);
  const originT=G.t;
  let closures=0,shut=false,minIris=Infinity,maxIris=-Infinity;
  for(let i=0;i<640;i++){
    G.t=i*.02;
    animateGaze(a,{alive:true,slot:2});
    const x=point(mesh,iris[0]).x;
    minIris=Math.min(minIris,x);maxIris=Math.max(maxIris,x);
    const blinking=height()<aperture*.45;
    if(!shut && blinking)closures++;
    shut=blinking;
  }
  assert.ok(closures>=2 && closures<=6 && maxIris-minIris>.0024);
  G.t=originT;
  animateGaze(a,null);
  sk.update();assert.deepEqual(sk.boneMatrices,idle);

  poseSoldierFace(a,h,open); mesh.visible = false;
  poseSoldierFace(a,h,open); sk.update();
  assert.deepEqual(sk.boneMatrices, idle);
  mesh.visible = true;
  updateActorDetail(G.camera);
  const near = mesh.geometry;
  G.camera.position.z = 20;
  updateActorDetail(G.camera);
  if (name.startsWith('mm')) assert.notEqual(near, mesh.geometry);
  assert.equal(mesh.geometry.attributes.skinWeight, sw);
  poseSoldierFace(a,h,open); sk.update();
  assert.deepEqual(sk.boneMatrices, idle);
  G.camera.zoom = 3; G.camera.updateProjectionMatrix();
  updateActorDetail(G.camera); assert.equal(mesh.geometry, near);
  poseSoldierFace(a,h,open); sk.update();
  assert.notDeepEqual(sk.boneMatrices, idle);
  h.alive = false; poseSoldierFace(a,h,open); sk.update();
  assert.deepEqual(sk.boneMatrices, idle);
  G.camera.zoom = 1; G.camera.updateProjectionMatrix();
  a.dispose(); b.dispose();
  console.log(name, moved.length, 'vertices,', seams.length, 'lip seams,', (1000*gap).toFixed(2), 'mm opening,', (1000*peak).toFixed(2), 'mm max motion');
}
function checkCover(name) {
  const model = AV.models[name];
  const bones = model.bind.map(m => {
    const b = new THREE.Bone();
    b.matrixWorld.copy(m);
    return b;
  });
  const sk = new THREE.Skeleton(bones, model.inv);
  const mesh = new THREE.SkinnedMesh(model.g);
  mesh.bind(sk, new THREE.Matrix4());
  const cover = soldierKit(model, 'ru'), collar = soldierKit(model, 'us');
  const scarf = new THREE.SkinnedMesh(cover), low = new THREE.SkinnedMesh(collar);
  for (const layer of [scarf,low]) {
    layer.bind(sk, new THREE.Matrix4());
    mesh.add(layer);
  }
  const av = { mesh, bones, model }, h = { av, alive:true, faction:'ru' };
  G.camera.position.set(0, 1.6, .5);
  assert.ok(prepareSoldierFace(av));
  assert.equal(low.geometry, collar);
  assert.notEqual(scarf.geometry, cover);
  assert.equal(scarf.geometry.index, cover.index);
  const { position:p, skinIndex:si, skinWeight:sw } = scarf.geometry.attributes;
  const rest = [];
  let room = 0;
  for (let i=0; i<p.count; i++) {
    const delta = p.getZ(i) - cover.attributes.position.getZ(i);
    if (delta || si.getZ(i) === 20) {
      assert.equal(si.getX(i), 4);
      assert.equal(si.getY(i), 5);
      assert.equal(sw.getX(i), cover.attributes.skinWeight.getX(i));
      assert.equal(sw.array.slice(4*i,4*i+4).reduce((a,b)=>a+b,0), 255);
      assert.ok(p.getY(i) > 1.56 && p.getY(i) < 1.67 && p.getZ(i) > .066);
      room = Math.max(room,delta);
      rest.push([i,point(scarf,i)]);
    }
  }
  assert.ok(room > (name === 'mm01' ? .017 : .008));
  poseSoldierFace(av,h,open);
  const motion = Math.max(...rest.map(([i,v])=>point(scarf,i).distanceTo(v)));
  assert.ok(motion > .002 && motion < .008);
  poseSoldierFace(av,h,null);
  for (const [i,v] of rest) assert.ok(point(scarf,i).distanceTo(v) < 1e-7);
  console.log(name, 'scarf motion', (1000*motion).toFixed(2), 'mm');
  sk.dispose();
}
names.forEach(exercise);
names.filter(n=>n.startsWith('mm')).forEach(checkCover);
assert.equal(AV.live.size, 0);
assert.equal(G.scene.children.length, 0);
