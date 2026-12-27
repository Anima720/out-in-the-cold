import { prepareFieldArm } from './field-geometry.js';
import { visitLoadouts } from './carried-arms.js';
import { primeDetail } from './actor-detail.js';
// Compile the exact lighting / skinning permutations together. Calling render() first
// forces the driver to wait for each link in turn. No simulated time during preparation.
import { THREE, G } from './core.js';
import { PP } from './post.js';
import { W } from './world.js';
import { forgetProbe, scheduleProbe } from './scene-probe.js';
import { primeRigShadow } from './rig-shadow.js';
import { stageCarrier } from './carrier.js';
import { sledMesh } from './snowmobile.js';
import { screenModel } from './screen-models.js';
import { fragShell } from './frag-model.js';
import { HR } from './humans.js';
import { makeAvatar } from './avatars.js';
import { FoliageGroup } from './foliage.js';
import { uploadSet } from './first-draw.js';
import { stagePacing } from './pacing.js';

let badge, note, job, ready, firstDraw;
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
    badge.classList.toggle('mine-loading',!!G.opening&&!G.opening.skipped);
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
  const old = r.getRenderTarget(), textures = new Set(), programs = new Set(), links=[], uploads=[];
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
    const batch=uploadSet(scene,cam);
    if(G.state==='play'&&r.render)uploads.push(batch);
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
      if(!obj?.material||!obj.geometry)return;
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
    const loadModel=o=>{batch.add(o);visit(o);};
    if(viewmodel)scene.traverse(loadModel);
    else{
      clearSurfaces();
      scene.traverseVisible(obj=>{
        visit(obj);
        // Visibility in a reused forest belongs to the previous camera.
        // Pre-link both ranges, including trunks outside a ground-level
        // frustum which will first enter view during a flight.
        if(obj instanceof FoliageGroup)for(const batch of obj.batches)
          for(const mesh of batch.meshes)if(!mesh.visible)visit(mesh);
        if((obj.material===W.mat.snow || obj.userData.snowSurface) && !obj.castShadow && obj.geometry.index?.count>48000)
          PP.scene.addSurface(obj);
      });
      // The first anonymous soldier can start outside accessory range.
      // Include its skinned close-up kit before an encounter brings it in.
      // The first close-up on the moving train can belong to a named
      // passenger left outside the original camera frustum. Pre-draw all
      // bodies in this mission, including hidden attachments and faces.
      for(const h of G.humans)if(h.av?.mesh)h.av.mesh.traverse(loadModel);
      // The thrown grenade is drawn under world lights, not the arm camera.
      // Anonymous soldiers use different clothing and normal maps from the
      // named squad. The first sight of a raider must not link those variants.
      if(G.state==='play'&&G.lvl!==8&&r.render){
        for(const part of [fragShell(),screenModel('smoke'),screenModel('stun')]){
          const prop=new THREE.Mesh(...part);
          prop.castShadow=true;loadModel(prop);
        }
        if(G.lvl===3&&!G.sleds.some(v=>v.kind==='btr'))stageCarrier().group.traverse(loadModel);
        loadModel(scene.getObjectByName('Loose weapon contacts'));
        for(const o of [G.fx?.tracerMesh,G.fx?.debrisMesh,G.fx?.decalMesh,G.fx?.snow?.mesh])loadModel(o);
        if(G.lvl===5){
          loadModel(scene.getObjectByName('Watch / ground contacts'));
          loadModel(scene.getObjectByName('Watch / cast silhouettes'));
        }
        visitLoadouts(loadModel);
        for(const f of Object.values(HR.f))for(const part of f.weapons)loadModel(part);
        if(!G.survival){
          const types=G.lvl===5?[0,1,2,'jugg']:[0,1,2];
          for(const type of types){
            const av=makeAvatar(type,type==='jugg'?'jg':'ru','');
            if(av)try{primeDetail(av);av.mesh.traverse(loadModel);}finally{av.dispose();}
          }
        }
        // The camera starts underground. Submit hidden sky and ridge
        // attributes as well, including tiers without a local HDR survey.
        if(G.lvl===3){
          if(!W.sky.visible)loadModel(W.sky);
          if(W.mtn&&!W.mtn.visible)loadModel(W.mtn);
        }
        visit(W.snow);
        for(const d of W.drift||[])visit(d);
      }
      // Adjacent track cells start behind the fog. Junction traffic and
      // the aircraft stay hidden until the signal, in the same chapter.
      if(W.root.visible)W.root.traverse(visit);
      if(G.lvl===5)G.relayColumn?.node.traverse(loadModel);
      G.survival?.flightRig?.traverse(loadModel);
      G.survival?.battlefield?.traverse?.(loadModel);
      G.survival?.facility?.traverse?.(loadModel);
      G.stationBattle?.battlefield?.traverse?.(loadModel);
      if (G.lvl===5 && !G.survival) G.stationBattle?.visitVehicles?.(loadModel);
      G.survival?.wing?.traverse?.(loadModel);
      if (G.lvl === 2 || G.lvl === 5 || G.lvl === 40) sledMesh().traverse(loadModel);
      G.coldRoad?.warmPursuit?.(loadModel);
      if(G.lvl===2||G.lvl===40)scene.getObjectByName('Mounted gun')?.traverse(loadModel);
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
      if(G.opening&&!G.opening.skipped){
        for(const {scene,camera,target} of G.opening.layers){
          r.setRenderTarget(target);
          scene.traverse(o=>{
            if(o.material)for(const m of Array.isArray(o.material)?o.material:[o.material])material(m);
          });
          r.compile(scene,camera);
        }
      }
      r.setRenderTarget(PP.scene.rt);
      compile(G.scene,G.camera);
      if(vm){
        compile(vm.scene,vm.cam,true);
        if(G.quality==='high'&&G.state==='play'&&r.render)primeRigShadow(r,vm,uploads);
      }
      // The chain writes to linear intermediate buffers, then the display.
      const passes = [PP.scene.resolve, PP.output.material];
      if(G.quality!=='low'&&PP.scene.cover){
        passes.push(PP.scene.cover.quad.material,PP.scene.volume.march);
      }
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
      quad.material = PP.longGlass?[PP.film.material,PP.longGlass]:PP.film.material;
      r.compile(screen,G.camera);
    }
    for (const p of r.info.programs || []) if(!reflected.has(p)){
      if (p.isReady && !p.isReady()) programs.add(p);
      links.push(p);
    }
  } finally {
    r.setRenderTarget(old);
  }
  return { key, textures:[...textures], programs, links, uploads, started:now };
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
  if(firstDraw){
    if(firstDraw.fence)G.renderer.getContext().deleteSync(firstDraw.fence);
    firstDraw=null;
    if(badge)badge.hidden=true;
    ready=null;
  }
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
  forgetProbe();
  releaseDepth();
  ready = null;
  if (badge) badge.hidden = true;
}

const section=()=>G.wingFilm?'deck':G.survival?'watch':G.north?'north-'+G.north.zone:G.lvl;
export function needsStage() {
  return (G.state === 'play' || G.state === 'cine') && ready !== section();
}

// 1 holds the loading display. -1 submits the frozen scene behind the
// curtain. -3 draws the ordinary (non-priming) pass under the same
// screen. -2 releases the simulation after both surfaces have retired.
export function stage(vm) {
  if(firstDraw){
    if(firstDraw.key!==section())cancelPreparation();
    else {
      const gl=G.renderer.getContext(),f=firstDraw.fence;
      if(f&&!gl.isContextLost()&&performance.now()-firstDraw.start<10000&&
          gl.clientWaitSync(f,0,0)===gl.TIMEOUT_EXPIRED)return 1;
      if(f)gl.deleteSync(f);
      firstDraw.fence=null;
      // A prime pass can force different shading paths: empty gas,
      // distant surfaces and the scene-probe capture. Submit the normal
      // pass too, with the live minimap, location and weapon layers. The
      // compositor and WebGL process deliver separate command streams.
      if(!firstDraw.normal&&G.state==='play'&&!G.opening&&!G.wingFilm){
        firstDraw.normal=true;
        return -3;
      }
      firstDraw=null;
      return -2;
    }
  }
  if (!needsStage()) return 0;
  if (G.paused) { if (badge) badge.hidden = true; return 1; }
  if (!job || job.key !== section()) {
    cancelPreparation();
    forgetProbe();
    job = {key:section()};
    banner(true);
    note.textContent = G.wingFilm?'准备海况':'准备场景';
    return 1;
  }
  if (badge.hidden) banner(true);
  const r=G.renderer;
  if (!job.programs) {
    const flight=G.opening?.prepare() || G.wingFilm?.prepare() || G.survival?.flightRig?.prepare(r) || G.survival?.battery?.prepare(r);
    if(flight){note.textContent=flight;return 1;}
    if(G.lvl===5&&!G.survival&&G.state==='play'){
      const convoy=G.stationBattle?.prepare?.();
      if(convoy){note.textContent=convoy;return 1;}
    }
    if(!G.wingFilm&&G.state==='play'&&G.lvl!==8){
      const deadline=performance.now()+7;
      while(prepareFieldArm())if(performance.now()>=deadline){
        note.textContent='准备装备';return 1;
      }
    }
    note.textContent = '准备光照';
    job = launch(r, G.state==='cine'?null:vm, section());
  }
  const pending=advance(r,job,performance.now()+7);
  if(pending){note.textContent=pending;return 1;}
  if(G.opening&&!G.opening.skipped&&!G.opening.black){
    const shots=[.04,4.45,6.19,7.48,9.94,11.98,12.9];
    job.shot??=0;
    if(job.shot<shots.length){
      note.textContent='预渲染矿区与井巷';
      G.opening.draw(shots[job.shot++]);
      return 1;
    }
  }else if(G.opening)badge.classList.toggle('mine-loading',false);
  if(G.wingFilm && !deckSubmitted(r,job)){
    note.textContent='检查起飞甲板';
    return 1;
  }
  if(job.uploads.length){
    note.textContent='预渲染装备与载具';
    job.uploads.shift().submit(r,PP.scene.rt);
    return 1;
  }
  if(G.survival?.wing?.warm&&!job.wingReady){
    job.wingReady=true;
    note.textContent='准备航空支援';
    G.survival.wing.warm(r);
    return 1;
  }
  G.survival?.flightRig?.submit(r);
  if(PP.scene&&!G.wingFilm){
    scheduleProbe(r,W.env,vm);
    PP.scene.primeGas=true;
  }
  ready = section(); job = null;
  return -1;
}

export function submitted(normal=false){
  const gl=G.renderer.getContext();
  // Compilation alone doesn't submit any geometry. Wait asynchronously for
  // VAOs, the complete post chain, first shadow map and any deferred links.
  firstDraw={key:section(),normal,start:performance.now(),fence:gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)};
  if(firstDraw.fence)gl.flush();
  if(note&&!normal)note.textContent='检查画面';
}

export function staged() {
  G.survival?.ui?.ready?.();
  stagePacing();
  if (badge) badge.hidden = true;
}
