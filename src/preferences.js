// Checkpoint ids are identifiers, not the narrative order. Accept earlier saves verbatim.
export const CHECKPOINT = new Map([
  [10, '坍塌 · 矿井深处'], [11, '坍塌 · 通往罐笼'], [20, '升井 · 主井提升机'],
  [0, '铁马 · 追上列车'], [1, '铁马 · 向车头推进'], [2, '铁马 · 车载机枪'], [3, '铁马 · 断桥'],
  [30, '桥下余火 · 抢修道'], [31, '桥下余火 · 南闸'],
  [40, '冰河急行 · 薄冰'], [41, '冰河急行 · 峡口'],
  [4, '最后阵地 · 废弃雷达站'], [5, '最后阵地 · 守住链路'], [6, '最后阵地 · 军械库'], [7, '最后阵地 · 手动发送'],
]);

// Keep a session copy even on file:// or in a browser with persistent storage disabled.
const session = new Map();
export function read(k) {
  if (session.has(k)) return session.get(k);
  try { return localStorage.getItem('tiema_' + k); } catch { return null; }
}
export function save(k, v) {
  session.set(k, String(v));
  try { localStorage.setItem('tiema_' + k, String(v)); } catch {}
}
export function previous() {
  const raw = read('ck');
  return raw != null && /^\d{1,2}$/.test(raw) && CHECKPOINT.has(+raw) ? +raw : null;
}

export const sliders = {
  sens: ['鼠标灵敏度', 0.3, 2.5, 0.05, 1],
  fov: ['垂直视野', 60, 90, 1, 72],
  shake: ['镜头震动', 0, 100, 5, 75],
  occlusion: ['环境光遮蔽', 0, 125, 5, 100],
  focus: ['镜头景深', 0, 100, 5, 85],
  music: ['配乐', 0, 100, 1, 80],
  speech: ['对白与喊话', 0, 100, 1, 100],
  effects: ['环境与音效', 0, 100, 1, 100],
  captions: ['字幕大小', 90, 140, 5, 110],
};
// Existing players keep their exact camera settings under Classic. The other
// sliders and the checkpoint remain shared between the two profiles.
const steadyDefaults = { shake: 0, focus: 25, dot: 1 };
export const prefs = { steady: read('motion') !== 'classic' };
const prefKey = k => prefs.steady && Object.hasOwn(steadyDefaults,k) ? 'steady_' + k : k;
function readPref(k) {
  const [, min, max, , fallback] = sliders[k] || ['',0,1,1,0];
  const v = read(prefKey(k));
  return v != null && v !== '' && Number.isFinite(+v) && +v >= min && +v <= max
    ? +v : (prefs.steady ? steadyDefaults[k] ?? fallback : fallback);
}
for (const k of [...Object.keys(sliders),'dot']) prefs[k] = readPref(k);
export function setMotion(steady) {
  prefs.steady = steady;
  save('motion',steady ? 'steady' : 'classic');
  for (const k of Object.keys(steadyDefaults)) prefs[k] = readPref(k);
}
export function setPref(k,v) {
  prefs[k] = v;
  save(prefKey(k),v);
}
// Extra shake in authored shots was previously at full power for the
// original 75% default. Give those shots the same zero as the player camera.
export const shockScale = () => Math.min(1,prefs.shake / 75);
export const formatted = k => k === 'sens' ? prefs[k].toFixed(2) : prefs[k] + (k === 'fov' ? '°' : '%');
