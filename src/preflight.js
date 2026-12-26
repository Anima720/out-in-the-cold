// Compile the exact lighting / skinning permutations together. Calling render() first
// forces the driver to wait for each link in turn. No simulated time during preparation.
import { THREE, G } from './core.js';
import { PP } from './post.js';

let badge, note, job, ready;
const labels = {1:'矿井深处',3:'主井提升机',2:'运矿支线',5:'废弃雷达站',8:'北线 · 十四号道岔'};
const resources = ['map','roughnessMap','metalnessMap','aoMap','normalMap','emissiveMap','alphaMap','bumpMap'];
const uploaded = new WeakMap();
const screen = new THREE.Scene(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2,2));
screen.add(quad);

function banner(show) {
  if (!badge) {
    badge = document.createElement('section');
    badge.className = 'staging';
    badge.setAttribute('role','status');
    badge.innerHTML = '<div><b></b><i></i><small></small></div>';
    note = badge.querySelector('small');
    document.body.append(badge);
  }
  badge.hidden = !show;
  if (show) badge.querySelector('b').textContent = G.north?.location || labels[G.lvl] || '行动准备';
}

function launch(r, vm, key) {
  const now = performance.now();
  const old = r.getRenderTarget(), textures = new Set(), programs = new Set();
  function compile(scene,cam,viewmodel=false) {
    const variants = new Set();
    const flat = new THREE.Group();
    // References only. Do not reparent meshes or add a second copy of the lights.
    const visit = obj => {
      if (!obj.material) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      const sig = mats.map(m=>m.id).join(',')+'-'+obj.type+(obj.instanceColor?'c':'')+(obj.isInstancedMesh?'i':'');
      if (variants.has(sig)) return;
      variants.add(sig);
      flat.children.push(obj);
      for (const m of mats) for (const name of resources) {
        const t = m[name];
        if (t?.isTexture && !t.isRenderTargetTexture && t.image && t.image.complete !== false && uploaded.get(t) !== t.version)
          textures.add(t);
      }
    };
    if (viewmodel) scene.traverse(visit);
    else scene.traverseVisible(visit);
    r.compile(flat,cam,scene);
  }
  try {
    r.setRenderTarget(PP.scene.rt);
    compile(G.scene,G.camera);
    compile(vm.scene,vm.cam,true);
    // The chain writes to linear intermediate buffers, then the display.
    const passes = [PP.scene.resolve, PP.output.material];
    if (PP.bloom.enabled) {
      passes.push(PP.bloom.step);
    }
    if (PP.gtao?.enabled) {
      const a=PP.gtao;
      passes.push(a.gtaoMaterial,a.pdMaterial,a.copyMaterial,a.blendMaterial);
    }
    quad.material = passes.filter(Boolean);
    r.compile(screen,G.camera);
    r.setRenderTarget(null);
    quad.material = PP.film.material;
    r.compile(screen,G.camera);
    for (const p of r.info.programs || []) if (p.isReady && !p.isReady()) programs.add(p);
  } finally {
    r.setRenderTarget(old);
  }
  return { key, textures:[...textures], programs, started:now };
}

export function invalidateStage() {
  job = ready = null;
  if (badge) badge.hidden = true;
}

const section=()=>G.north?'north-'+G.north.zone:G.lvl;
export function needsStage() {
  return (G.state === 'play' || G.state === 'cine') && ready !== section();
}

// 1 holds the loading display. -1 draws the first fully prepared frame with dt=0.
export function stage(vm) {
  if (!needsStage()) return 0;
  if (G.paused) { if (badge) badge.hidden = true; return 1; }
  if (!job || job.key !== section()) {
    job = {key:section()};
    banner(true);
    note.textContent = '准备场景';
    return 1;
  }
  if (badge.hidden) banner(true);
  const r=G.renderer;
  if (!job.programs) {
    note.textContent = '准备光照';
    job = launch(r, vm, section());
  }
  const deadline = performance.now()+7;
  while (job.textures.length && performance.now()<deadline) {
    const t=job.textures.pop();
    if (!t.image || t.image.complete === false) continue;
    r.initTexture(t);
    uploaded.set(t,t.version);
  }
  for (const p of job.programs) if (p.isReady()) job.programs.delete(p);
  if (job.textures.length || (job.programs.size && performance.now()-job.started<10000)) {
    note.textContent = job.textures.length ? '装载材质' : '准备光照';
    return 1;
  }
  ready = section(); job = null;
  return -1;
}

export function staged() {
  if (badge) badge.hidden = true;
}
