import { prepareFieldArm } from './field-geometry.js';
// Compile the exact lighting / skinning permutations together. Calling render() first
// forces the driver to wait for each link in turn. No simulated time during preparation.
import { THREE, G } from './core.js';
import { PP } from './post.js';
import { W } from './world.js';
import { sledMesh } from './snowmobile.js';
import { stagePacing } from './pacing.js';

let badge, note, job, ready;
const labels = {1:'矿井深处',3:'主井提升机',2:'运矿支线',5:'废弃雷达站',8:'北线 · 十四号道岔',30:'桥下余火 · 南岸抢修道',40:'冰河急行 · 冬季便道'};
const resources = ['map','roughnessMap','metalnessMap','aoMap','normalMap','emissiveMap','alphaMap','bumpMap'];
const uploaded = new WeakMap(), reflected = new WeakSet();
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
  if (show) {
    badge.classList.toggle('deck-loading',!!G.wingFilm);
    badge.querySelector('b').textContent = G.wingFilm?'长夜守望 · 北太平洋':
      (G.survival?'长夜守望 · 联合演习':G.north?.location) || labels[G.lvl] || '行动准备';
  }
}

// Every compile uses flat references: traversing an original mesh's children
// would count child lights a second time, changing the generated program.
function reference(group,source,material){
  const obj=Object.create(source);
  obj.material=material;
  obj.children=[];
  group.children.push(obj);
}
function vertexVariant(obj){
  const {attributes:a,morphAttributes:m}=obj.geometry;
  return [obj.type,!!obj.isSkinnedMesh,!!obj.isInstancedMesh,!!obj.instanceColor,
    !!obj.morphTexture,a.color?.itemSize,!!a.tangent,m.position?.length,
    m.normal?.length,m.color?.length].join('/');
}

const shadowSide=[THREE.BackSide,THREE.FrontSide,THREE.DoubleSide];
const channel=map=>map ? map.channel : '-';
let depthCache=[];
const depthUsers=new Map();
function releaseDepth(){
  for(const [o,m] of depthUsers)if(o.customDepthMaterial===m)o.customDepthMaterial=undefined;
  depthUsers.clear();
  for(const m of depthCache)m.dispose();
  depthCache=[];
}
// Three renders PCF casters against an empty scene (no fog or environment)
// but the lights of the active world. Include the map on opaque casters too:
// WebGLPrograms keys on its UV channel even with no alpha test.
function caster(group,variants,obj,m,key){
  const side=m.shadowSide??shadowSide[m.side];
  const id=[key,side,channel(m.map),channel(m.alphaMap),m.alphaTest>0,channel(m.displacementMap)].join(':');
  let mat=variants.get(id);
  if(!mat){
    mat=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side,
      map:m.map??null,alphaMap:m.alphaMap??null,alphaTest:m.alphaTest??0,
      displacementMap:m.displacementMap??null});
    variants.set(id,mat);
    depthCache.push(mat);
    reference(group,obj,mat);
  }
  // Three shares one depth material between ordinary, instanced and skinned
  // meshes. Reuse the matching compiled variant on opaque dynamic casters
  // so adjacent draws don't repeatedly invalidate that material's program.
  if((obj.isSkinnedMesh||obj.isInstancedMesh) && obj.material===m &&
     obj.customDepthMaterial===undefined && !m.transparent && !m.alphaTest &&
     !m.alphaMap && !m.displacementMap && !m.clipShadows){
    obj.customDepthMaterial=mat;
    depthUsers.set(obj,mat);
  }
}

function launch(r, vm, key) {
  const now = performance.now();
  const old = r.getRenderTarget(), textures = new Set(), programs = new Set(), links=[];
  releaseDepth();
  function load(t){
    if(t?.isTexture && !t.isRenderTargetTexture && !t.isDepthTexture &&
       t.image && t.image.complete!==false && uploaded.get(t)!==t.version)textures.add(t);
  }
  function material(m){
    for(const name of resources)load(m[name]);
    if(m.uniforms)for(const u of Object.values(m.uniforms))load(u?.value);
  }
  function compile(scene,cam,viewmodel=false){
    const variants=new Set(),depth=new Map(),normals=new Set();
    const flat=new THREE.Group(),casters=new THREE.Group(),lights=new THREE.Group();
    let shadow=false;
    if(!viewmodel && r.shadowMap.enabled){
      // The sun is disabled underground. High quality still needs the
      // player's shadow-casting spotlight and its skinned depth variants.
      scene.traverseVisible(obj=>{
        if(!obj.isLight)return;
        lights.children.push(obj);
        if(obj.castShadow)shadow=true;
      });
    }
    const ao=!viewmodel&&PP.gtao?.enabled&&PP.gtao.normalMaterial;
    const visit=obj=>{
      if(!obj.material||!obj.geometry)return;
      const key=vertexVariant(obj);
      const mats=Array.isArray(obj.material)?obj.material:[obj.material];
      for(const m of mats){
        const sig=m.id+':'+key;
        if(!variants.has(sig)){
          variants.add(sig);material(m);reference(flat,obj,m);
        }
        if(shadow&&obj.castShadow)caster(casters,depth,obj,m,key);
        if(ao&&obj.isMesh&&!m.transparent&&!m.alphaTest&&!normals.has(key)){
          normals.add(key);reference(flat,obj,PP.gtao.normalMaterial);
        }
      }
    };
    if(viewmodel)scene.traverse(visit);
    else{
      clearSurfaces();
      scene.traverseVisible(obj=>{
        visit(obj);
        if((obj.material===W.mat.snow || obj.userData.snowSurface) && !obj.castShadow && obj.geometry.index?.count>48000)
          PP.scene.addSurface(obj);
      });
      // The first anonymous soldier can start outside accessory range.
      // Include its skinned close-up kit before an encounter brings it in.
      for(const h of G.humans)if(h.av?.detail && !h.av.detail.visible)visit(h.av.detail);
      // Adjacent track cells start behind the fog. Junction traffic and
      // the aircraft stay hidden until the signal, in the same chapter.
      if(W.root.visible)W.root.traverse(visit);
      G.survival?.flightRig?.traverse(visit);
      G.survival?.battlefield?.traverse?.(visit);
      G.survival?.wing?.traverse?.(visit);
      if (G.lvl === 2 || G.lvl === 5 || G.lvl === 40) sledMesh().traverse(visit);
      G.coldRoad?.warmPursuit?.(visit);
      if(G.north?.zone==='rail'){
        scene.getObjectByName('north-junction')?.traverse(visit);
        for(const h of G.north.jumpers||[])h.av?.mesh.traverse(visit);
      }
    }
    r.compile(flat,cam,scene);
    if(casters.children.length)r.compile(casters,cam,lights);
  }
  try {
    if (G.wingFilm) {
      // The carrier goes straight to the back buffer. Its lighting, fog
      // and output color space are distinct from the station's HDR chain.
      const {scene,camera}=G.wingFilm;
      r.setRenderTarget(null);
      scene.traverse(o=>{
        if(o.material)for(const m of Array.isArray(o.material)?o.material:[o.material])material(m);
      });
      r.compile(scene,camera);
    } else {
      r.setRenderTarget(PP.scene.rt);
      compile(G.scene,G.camera);
      if(vm)compile(vm.scene,vm.cam,true);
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
      for(const m of quad.material)material(m);
      r.compile(screen,G.camera);
      r.setRenderTarget(null);
      quad.material = PP.film.material;
      r.compile(screen,G.camera);
    }
    for (const p of r.info.programs || []) if(!reflected.has(p)){
      if (p.isReady && !p.isReady()) programs.add(p);
      links.push(p);
    }
  } finally {
    r.setRenderTarget(old);
  }
  return { key, textures:[...textures], programs, links, started:now };
}

function clearSurfaces(){
  for(const view of PP.scene.surfaces)view.restore();
  PP.scene.surfaces.length=0;
}

function advance(r,job,deadline){
  while (job.textures.length && performance.now()<deadline) {
    const t=job.textures.pop();
    if (!t.image || t.image.complete === false) continue;
    r.initTexture(t);
    uploaded.set(t,t.version);
  }
  for (const p of job.programs) if (p.isReady()) job.programs.delete(p);
  if (job.textures.length || (job.programs.size && performance.now()-job.started<10000)) {
    return job.textures.length ? '装载材质' : '准备光照';
  }
  // Program reflection performs synchronous driver queries. Resolve the
  // uniforms and attributes while the loading screen is still visible.
  while(job.links.length&&performance.now()<deadline){
    const p=job.links.pop();
    p.getUniforms();p.getAttributes();reflected.add(p);
  }
  return job.links.length ? '准备光照' : '';
}

// Boot uses the same program variants, texture uploads and post passes as play.
// It owns no chapter slot and never advances the live simulation.
const yieldDriver=()=>new Promise(resolve=>setTimeout(resolve,8));
export async function warmScene(draw){
  const r=G.renderer;
  try {
    const warm=launch(r,null);
    while(advance(r,warm,performance.now()+7))await yieldDriver();
    await draw();
    // Submission is asynchronous. Wait for the last real draw without gl.finish()
    // or a readback blocking the loading screen on slower GPUs.
    const gl=r.getContext(),fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
    if(fence){
      try {
        gl.flush();
        do { await yieldDriver(); }
        while(!gl.isContextLost() && gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED);
      } finally { gl.deleteSync(fence); }
    }
  } finally {
    clearSurfaces();
    releaseDepth();
  }
}

// The first real draw uploads buffers and compiles late driver state.
// Keep all of it behind the curtain with a stationary camera and silent mix.
function deckSubmitted(r,job){
  const gl=r.getContext();
  if (!job.submitted) {
    G.wingFilm.update(0,true);
    job.submitted=true;
    job.fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
    if(job.fence)gl.flush();
    return false;
  }
  if(job.fence) {
    if(!gl.isContextLost() && gl.clientWaitSync(job.fence,0,0)===gl.TIMEOUT_EXPIRED &&
       performance.now()-job.started<15000)return false;
    discardFence();
  }
  return true;
}
function discardFence(){
  if(!job?.fence)return;
  G.renderer.getContext().deleteSync(job.fence);
  job.fence=null;
}

// A skip, chapter switch or pause-menu restart can dispose materials
// while ANGLE is still polling KHR_parallel_shader_compile. Resolve only
// the abandoned links before their WebGL programs are deleted. This is
// never on the normal frame or loading path.
export function cancelPreparation(){
  if(!job)return;
  if(job.programs?.size){
    const gl=G.renderer.getContext();
    if(!gl.isContextLost())for(const p of job.programs){
      if(p.program&&!p.isReady()){
        gl.getProgramParameter(p.program,gl.LINK_STATUS);
        p.isReady();
      }
    }
  }
  discardFence();
  job=null;
  if(badge)badge.hidden=true;
}

export function invalidateStage() {
  cancelPreparation();
  releaseDepth();
  ready = null;
  if (badge) badge.hidden = true;
}

const section=()=>G.wingFilm?'deck':G.survival?'watch':G.north?'north-'+G.north.zone:G.lvl;
export function needsStage() {
  return (G.state === 'play' || G.state === 'cine') && ready !== section();
}

// 1 holds the loading display. -1 draws the first fully prepared frame with dt=0.
export function stage(vm) {
  if (!needsStage()) return 0;
  if (G.paused) { if (badge) badge.hidden = true; return 1; }
  if (!job || job.key !== section()) {
    cancelPreparation();
    job = {key:section()};
    banner(true);
    note.textContent = G.wingFilm?'准备海况':'准备场景';
    return 1;
  }
  if (badge.hidden) banner(true);
  const r=G.renderer;
  if (!job.programs) {
    const flight=G.wingFilm?.prepare() || G.survival?.flightRig?.prepare(r);
    if(flight){note.textContent=flight;return 1;}
    note.textContent = '准备光照';
    job = launch(r, G.state==='cine'?null:vm, section());
  }
  const deadline = performance.now()+7;
  if(!G.wingFilm&&G.state==='play'&&G.lvl!==8){
    while(prepareFieldArm())if(performance.now()>=deadline){
      note.textContent='准备装备';return 1;
    }
  }
  const pending=advance(r,job,deadline);
  if(pending){note.textContent=pending;return 1;}
  if(G.wingFilm && !deckSubmitted(r,job)){
    note.textContent='检查起飞甲板';
    return 1;
  }
  if(G.survival?.wing?.warm&&!job.wingReady){
    job.wingReady=true;
    note.textContent='准备航空支援';
    G.survival.wing.warm(r);
    return 1;
  }
  G.survival?.flightRig?.submit(r);
  ready = section(); job = null;
  return -1;
}

export function staged() {
  stagePacing();
  if (badge) badge.hidden = true;
}
