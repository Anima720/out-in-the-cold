// Rocketbox avatar -> compact skinned mesh (run in a browser page that has THREE, FBXLoader as loadFBX and mergeVertices;
// Assets/ = the Microsoft-Rocketbox repository's Assets folder). Output JSON feeds tools/make_avatars.py.
// Y-up metres, fingers curled round a grip and folded into the hands, face
// bones folded into the head, toes into the feet; 20 bones; UVs moved into a 2048 atlas (see ATLAS).
const KEEP = ['Bip01_Pelvis', 'Bip01_Spine', 'Bip01_Spine1', 'Bip01_Spine2', 'Bip01_Neck', 'Bip01_Head',
  'Bip01_L_Clavicle', 'Bip01_L_UpperArm', 'Bip01_L_Forearm', 'Bip01_L_Hand', 'Bip01_R_Clavicle', 'Bip01_R_UpperArm', 'Bip01_R_Forearm', 'Bip01_R_Hand',
  'Bip01_L_Thigh', 'Bip01_L_Calf', 'Bip01_L_Foot', 'Bip01_R_Thigh', 'Bip01_R_Calf', 'Bip01_R_Foot'];
const ATLAS = { body: [0, 0, 0.5, 0.5], head: [0.5, 0, 1, 0.5], helmet: [0, 0.5, 0.5, 1], equipment: [0.5, 0.5, 1, 0.75], combat_knife: [0.5, 0.75, 0.75, 1], pistol: [0.75, 0.75, 1, 1] };
window.convert = async (dir, curl = [1.05, 1.25, 0.75], thumbCurl = [0.25, 0.45, 0.35]) => {
  const o = await loadFBX(`Assets/Avatars/Professions/${dir}/Export/${dir}.fbx`);
  let m; o.traverse((c) => { if (c.isSkinnedMesh) m = c; });
  const g = m.geometry, mats = [].concat(m.material).map((x) => x.name), bones = m.skeleton.bones, names = bones.map((b) => b.name);
  const bindW = m.skeleton.boneInverses.map((x) => x.clone().invert()), BM = m.bindMatrix, NM = new THREE.Matrix3().getNormalMatrix(BM);
  const bpos = (n) => new THREE.Vector3().setFromMatrixPosition(bindW[names.indexOf(n)]);
  // finger curl: each joint rotates its subtree toward the palm about (bone dir x palm normal)
  const T = bones.map(() => new THREE.Matrix4());
  for (const s of ['L', 'R']) {
    const hp = bpos(`Bip01_${s}_Hand`), a = bpos(`Bip01_${s}_Finger1`).sub(hp), b = bpos(`Bip01_${s}_Finger4`).sub(hp);
    const n = new THREE.Vector3().crossVectors(a, b).normalize(); if ((s === 'L' && n.x > 0) || (s === 'R' && n.x < 0)) n.negate();
    for (let f = 0; f <= 4; f++) {
      const chain = [`Bip01_${s}_Finger${f}`, `Bip01_${s}_Finger${f}1`, `Bip01_${s}_Finger${f}2`].map((x) => names.indexOf(x)), ang = f === 0 ? thumbCurl : curl;
      let acc = new THREE.Matrix4();
      for (let k = 0; k < 3; k++) {
        const bi = chain[k], p = new THREE.Vector3().setFromMatrixPosition(bindW[bi]).applyMatrix4(acc);
        const tip = k < 2 ? new THREE.Vector3().setFromMatrixPosition(bindW[chain[k + 1]]) : new THREE.Vector3().setFromMatrixPosition(bindW[bi]).add(new THREE.Vector3().setFromMatrixPosition(bindW[bi]).sub(new THREE.Vector3().setFromMatrixPosition(bindW[chain[k - 1]])).multiplyScalar(0.8));
        const d = tip.applyMatrix4(acc).sub(p).normalize(), nn = n.clone().transformDirection(acc);
        const axis = new THREE.Vector3().crossVectors(d, nn).normalize();
        const R = new THREE.Matrix4().makeTranslation(p.x, p.y, p.z).multiply(new THREE.Matrix4().makeRotationAxis(axis, ang[k])).multiply(new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z));
        acc = R.multiply(acc); T[bi].copy(acc);
      }
    }
  }
  const target = (n) => { // which kept bone a source bone's weight goes to
    if (KEEP.includes(n)) return KEEP.indexOf(n);
    if (n === 'Bip01') return 0;
    const mm = n.match(/^Bip01_([LR])_(Finger|Toe)/); if (mm) return KEEP.indexOf(`Bip01_${mm[1]}_${mm[2] === 'Finger' ? 'Hand' : 'Foot'}`);
    return 5; // face, eyes, jaw -> head
  };
  const tgt = names.map(target);
  const P = g.attributes.position, N = g.attributes.normal, UV = g.attributes.uv, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight, vn = P.count;
  const mi = new Int8Array(vn); for (const gr of g.groups) for (let i = gr.start; i < gr.start + gr.count; i++) mi[i] = gr.materialIndex;
  let pos = new Float32Array(vn * 3), nrm = new Float32Array(vn * 3), uv = new Float32Array(vn * 2), si = new Float32Array(vn * 4), sw = new Float32Array(vn * 4);
  const v = new THREE.Vector3(), nv = new THREE.Vector3(), acc = new THREE.Vector3(), accN = new THREE.Vector3(), tmp = new THREE.Vector3(), nm3 = new THREE.Matrix3();
  for (let i = 0; i < vn; i++) {
    v.fromBufferAttribute(P, i).applyMatrix4(BM); nv.fromBufferAttribute(N, i).applyMatrix3(NM).normalize();
    acc.set(0, 0, 0); accN.set(0, 0, 0); const w = new Float32Array(KEEP.length);
    for (let c = 0; c < 4; c++) { const bi = SI.getComponent(i, c), ww = SW.getComponent(i, c); if (!ww) continue; acc.addScaledVector(tmp.copy(v).applyMatrix4(T[bi]), ww); accN.addScaledVector(tmp.copy(nv).transformDirection(T[bi]), ww); w[tgt[bi]] += ww; }
    acc.multiplyScalar(0.01); accN.normalize();
    pos.set([acc.x, acc.y, acc.z], i * 3); nrm.set([accN.x, accN.y, accN.z], i * 3);
    const order = [...w.keys()].sort((a, b) => w[b] - w[a]).slice(0, 4), tot = order.reduce((s, k) => s + w[k], 0) || 1;
    order.forEach((k, c) => { si[i * 4 + c] = w[k] > 0 ? k : 0; sw[i * 4 + c] = w[k] / tot; });
    const part = Object.keys(ATLAS).find((k) => mats[mi[i]].includes(k)) || 'body', r = ATLAS[part];
    const u0 = UV.getX(i), v0 = UV.getY(i);
    uv[i * 2] = r[0] + u0 * (r[2] - r[0]); uv[i * 2 + 1] = 1 - (r[1] + (1 - v0) * (r[3] - r[1]));
  }
  // drop alpha-card parts (eyelashes, hair cards: the 'opacity' material) - the runtime material is opaque
  const keepT = []; for (let t = 0; t < vn / 3; t++) if (!/opacity/.test(mats[mi[t * 3]])) keepT.push(t);
  if (keepT.length * 3 < vn) {
    const pick = (a, k) => { const o2 = new Float32Array(keepT.length * 3 * k); keepT.forEach((t, n) => o2.set(a.subarray(t * 3 * k, (t + 1) * 3 * k), n * 3 * k)); return o2; };
    const P2 = pick(pos, 3), N2 = pick(nrm, 3), U2 = pick(uv, 2), I2 = pick(si, 4), W2 = pick(sw, 4);
    pos = P2; nrm = N2; uv = U2; si = I2; sw = W2;
  }
  const ng = new THREE.BufferGeometry();
  ng.setAttribute('position', new THREE.BufferAttribute(pos, 3)); ng.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); ng.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  ng.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); ng.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  const mg = mergeVertices(ng, 1e-5);
  const n2 = mg.attributes.position.count, idx = mg.index.array;
  const b64 = (ta) => { const u8 = new Uint8Array(ta.buffer, ta.byteOffset, ta.byteLength); let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
  const q = (a, k) => { const o2 = new Uint8Array(a.length); for (let i = 0; i < a.length; i++) o2[i] = Math.round(a[i] * k); return o2; };
  const mp = mg.attributes.position.array, mn = mg.attributes.normal.array, mu = mg.attributes.uv.array, msi = mg.attributes.skinIndex.array, msw = mg.attributes.skinWeight.array;
  const nI8 = new Int8Array(mn.length); for (let i = 0; i < mn.length; i++) nI8[i] = Math.round(mn[i] * 127);
  const uvU16 = new Uint16Array(mu.length); for (let i = 0; i < mu.length; i++) uvU16[i] = Math.round(Math.min(1, Math.max(0, mu[i])) * 65535);
  const bw = KEEP.map((nm) => { const M = bindW[names.indexOf(nm)].clone(); const p = new THREE.Vector3().setFromMatrixPosition(M).multiplyScalar(0.01); M.setPosition(p); return Array.from(M.elements).map((x) => +x.toFixed(5)); });
  return JSON.stringify({ dir, mats, verts: n2, tris: idx.length / 3, bones: KEEP, bind: bw,
    pos: b64(new Float32Array(mp)), nrm: b64(nI8), uv: b64(uvU16), si: b64(q(msi, 1)), sw: b64(q(msw, 255)), idx: b64(new Uint16Array(idx)) });
};
