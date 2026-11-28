// Interiors. Inside the listed boxes the sky fill (hemisphere + image-based light) is cut back, so a room reads darker than the
// snowfield seen through its openings, and every opening leaks soft daylight back in. The ground blizzard sheets and falling
// snow are clipped away indoors. Materials opt in with indoor(m); the viewmodel (own scene) follows the camera's own factor.
import { G, THREE, clamp } from './core.js';

const NB = 4, NW = 12;
export const IN = {
  u: {
    uInN: { value: 0 }, uInMin: { value: Array.from({ length: NB }, () => new THREE.Vector3()) }, uInMax: { value: Array.from({ length: NB }, () => new THREE.Vector3()) },
    uInWN: { value: 0 }, uInW: { value: Array.from({ length: NW }, () => new THREE.Vector4()) }, uInK: { value: 0.28 },
  },
  boxes: [], wins: [], cam: 0,
};
export const GLSL = `
uniform int uInN; uniform vec3 uInMin[${NB}]; uniform vec3 uInMax[${NB}]; uniform int uInWN; uniform vec4 uInW[${NW}]; uniform float uInK;
float indoorK(vec3 p){
  float k = 0.0;
  for (int i = 0; i < ${NB}; i++) { if (i >= uInN) break; vec3 q = min(p - uInMin[i], uInMax[i] - p); k = max(k, smoothstep(-0.06, 0.1, min(q.x, min(q.y, q.z)))); }
  if (k <= 0.0) return 0.0;
  float w = 0.0;
  for (int i = 0; i < ${NW}; i++) { if (i >= uInWN) break; vec3 d = p - uInW[i].xyz; w += exp(-dot(d, d) / (uInW[i].w * uInW[i].w)); }
  return k * (1.0 - min(w, 0.8));
}`;
const FRAG = `
{ vec3 inWP = cameraPosition + (vec4(-vViewPosition, 0.0) * viewMatrix).xyz; float inK = indoorK(inWP);
  reflectedLight.indirectDiffuse *= mix(1.0, uInK, inK); reflectedLight.indirectSpecular *= mix(1.0, uInK * 1.2, inK); }`;

// The default Material.customProgramCacheKey is onBeforeCompile.toString(); read lazily it would return OUR wrapper's source,
// so two materials with different earlier patches would share one program. Snapshot the earlier key at patch time instead.
function baseKey(m) {
  if (Object.prototype.hasOwnProperty.call(m, 'customProgramCacheKey')) return m.customProgramCacheKey.bind(m);
  const k = m.onBeforeCompile ? m.onBeforeCompile.toString() : '';
  return () => k;
}
// Lit materials: dim the indirect terms by the indoor factor of the shaded point (chains any existing onBeforeCompile).
export function indoor(m) {
  if (!m || m.userData.indoor || !(m.isMeshStandardMaterial || m.isMeshPhysicalMaterial)) return m;
  m.userData.indoor = true;
  const prev = m.onBeforeCompile, prevKey = baseKey(m);
  m.onBeforeCompile = (sh, r) => {
    if (prev) prev.call(m, sh, r);
    Object.assign(sh.uniforms, IN.u);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + GLSL).replace('#include <aomap_fragment>', '#include <aomap_fragment>\n' + FRAG);
  };
  m.customProgramCacheKey = () => prevKey() + '|in1';
  m.needsUpdate = true;
  return m;
}
// Unlit sheets (blizzard): discard fragments inside a box.
export function indoorClip(m) {
  if (m.userData.indoor) return m;
  m.userData.indoor = true;
  const prev = m.onBeforeCompile, prevKey = baseKey(m);
  m.onBeforeCompile = (sh, r) => {
    if (prev) prev.call(m, sh, r);
    Object.assign(sh.uniforms, IN.u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vInWP;').replace('#include <project_vertex>', '#include <project_vertex>\nvInWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vInWP;\n' + GLSL).replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (uInN > 0 && indoorK(vInWP) > 0.05) discard;');
  };
  m.customProgramCacheKey = () => prevKey() + '|inc1';
  m.needsUpdate = true;
  return m;
}
// Patch every lit material currently in the scene (call after a level is built; new shared materials are patched as they appear).
export function indoorScene(root = G.scene) {
  root.traverse((o) => { if (!o.material) return; for (const m of Array.isArray(o.material) ? o.material : [o.material]) indoor(m); });
}

// boxes: [[x0,y0,z0,x1,y1,z1], ...]; wins: [[x,y,z,radius], ...]
export function setIndoor(boxes = [], wins = []) {
  const u = IN.u; IN.boxes = boxes; IN.wins = wins;
  u.uInN.value = Math.min(NB, boxes.length); u.uInWN.value = Math.min(NW, wins.length);
  boxes.slice(0, NB).forEach((b, i) => { u.uInMin.value[i].set(b[0], b[1], b[2]); u.uInMax.value[i].set(b[3], b[4], b[5]); });
  wins.slice(0, NW).forEach((w, i) => u.uInW.value[i].set(w[0], w[1], w[2], w[3]));
}
const sst = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// CPU twin of indoorK, used for the camera (viewmodel light, snow/drift fade, ambience)
export function indoorAt(p) {
  let k = 0;
  for (const b of IN.boxes) k = Math.max(k, sst(-0.06, 0.1, Math.min(p.x - b[0], b[3] - p.x, p.y - b[1], b[4] - p.y, p.z - b[2], b[5] - p.z)));
  if (k <= 0) return 0;
  let w = 0;
  for (const q of IN.wins) { const dx = p.x - q[0], dy = p.y - q[1], dz = p.z - q[2]; w += Math.exp(-(dx * dx + dy * dy + dz * dz) / (q[3] * q[3])); }
  return k * (1 - Math.min(w, 0.8));
}
