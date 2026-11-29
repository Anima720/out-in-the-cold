// Rocketbox motion clips -> compact per-bone rotation tracks for src/avatars.js (run in a browser page that has THREE,
// FBXLoader as loadFBX; Assets/ = the Microsoft-Rocketbox repository's Assets folder). For each kept bone and frame:
// its rotation relative to its kept parent, as a delta from the rest pose (so it can be put on any Rocketbox avatar's
// own bind pose); for the pelvis its world rotation delta and position offset. Locomotion clips travel: their root motion
// is taken out (in place) and kept as the clip's ground speed, so they can be played at the rate that keeps feet planted.
const KEEP = ['Bip01_Pelvis', 'Bip01_Spine', 'Bip01_Spine1', 'Bip01_Spine2', 'Bip01_Neck', 'Bip01_Head',
  'Bip01_L_Clavicle', 'Bip01_L_UpperArm', 'Bip01_L_Forearm', 'Bip01_L_Hand', 'Bip01_R_Clavicle', 'Bip01_R_UpperArm', 'Bip01_R_Forearm', 'Bip01_R_Hand',
  'Bip01_L_Thigh', 'Bip01_L_Calf', 'Bip01_L_Foot', 'Bip01_R_Thigh', 'Bip01_R_Calf', 'Bip01_R_Foot'];
window.convertAnims = async (avatar, clips, fps = 30) => {
  const o = await loadFBX(`Assets/Avatars/Professions/${avatar}/Export/${avatar}.fbx`);
  const bones = {}; o.traverse((c) => { if (c.isBone) bones[c.name] = c; });
  const B = KEEP.map((n) => bones[n]);
  const parent = B.map((b) => { let p = b.parent; while (p && !KEEP.includes(p.name)) p = p.parent; return p ? KEEP.indexOf(p.name) : -1; });
  o.updateMatrixWorld(true);
  const W0 = B.map((b) => b.matrixWorld.clone());
  const rot = (m) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(m));
  const loc = (W, i) => (parent[i] < 0 ? W[i].clone() : W[parent[i]].clone().invert().multiply(W[i]));
  const rest = B.map((_, i) => rot(loc(W0, i)).invert());
  const p0 = new THREE.Vector3().setFromMatrixPosition(W0[0]);
  const b64 = (ta) => { const u8 = new Uint8Array(ta.buffer, ta.byteOffset, ta.byteLength); let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
  const out = { fps, bones: KEEP, parent, clips: {} };
  for (const [name, file, loop] of clips) {
    const a = await loadFBX(`Assets/Animations/${file}`), clip = a.animations[0];
    clip.tracks = clip.tracks.filter((t) => bones[t.name.split('.')[0]]);
    const mixer = new THREE.AnimationMixer(o), act = mixer.clipAction(clip); act.setLoop(THREE.LoopOnce); act.clampWhenFinished = true; act.play();
    const n = Math.max(2, Math.round(clip.duration * fps) + (loop ? 0 : 1));
    const q = new Int16Array(n * KEEP.length * 4), p = new Int16Array(n * 3);
    // the locomotion clips travel (root motion); measure it over the cycle and take it out, leaving the clip in place
    const at = (t) => { mixer.setTime(t); o.updateMatrixWorld(true); return new THREE.Vector3().setFromMatrixPosition(B[0].matrixWorld); };
    const s0 = at(0), trav = at(clip.duration - 1e-4).sub(s0); trav.y = 0; act.reset(); act.play();
    const frames = [];
    for (let f = 0; f < n; f++) { mixer.setTime(f / fps); o.updateMatrixWorld(true); frames.push(B.map((b) => b.matrixWorld.clone())); }
    // the clip's heading (some were recorded turned away from the rest pose's +Z): averaged, then turned back to +Z
    const Rr = rot(W0[0]), hv = new THREE.Vector3();
    for (const W of frames) hv.add(new THREE.Vector3(0, 0, 1).applyQuaternion(rot(W[0]).multiply(Rr.clone().invert())).setY(0));
    const yaw0 = trav.lengthSq() > 1 ? Math.atan2(trav.x, trav.z) : Math.atan2(hv.x, hv.z);
    const Qf = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -yaw0);
    for (let f = 0; f < n; f++) {
      const W = frames[f];
      for (let i = 0; i < KEEP.length; i++) {
        const lr = i === 0 ? Qf.clone().multiply(rot(W[0])) : rot(loc(W, i));
        const d = rest[i].clone().multiply(lr);
        if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w);
        q.set([d.x, d.y, d.z, d.w].map((v) => Math.round(v * 32767)), (f * KEEP.length + i) * 4);
      }
      const pp = new THREE.Vector3().setFromMatrixPosition(W[0]).sub(p0).addScaledVector(trav, -f / fps / clip.duration);
      pp.sub(new THREE.Vector3().setFromMatrixPosition(W0[0]).sub(p0)); // (zero) rest offset
      pp.applyQuaternion(Qf).multiplyScalar(10); // turned to +Z, cm -> mm
      p.set([pp.x, pp.y, pp.z].map(Math.round), f * 3);
    }
    out.clips[name] = { n, loop: !!loop, dur: clip.duration, speed: +(trav.length() / 100 / clip.duration).toFixed(3), q: b64(q), p: b64(p) };
    mixer.stopAllAction(); mixer.uncacheRoot(o);
  }
  return JSON.stringify(out);
};
