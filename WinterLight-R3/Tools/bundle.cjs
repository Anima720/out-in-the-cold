// Overlay only render paths. Keep the installed R2 source copy and HTML intact.
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),origin=path.join(root,'Origin'),native=path.join(root,'Native');
const esbuild=require(path.join(origin,'node_modules/esbuild'));
const read=f=>require('./taiga.cjs').source(f,fs.readFileSync(f,'utf8').replace(/\r/g,''));
const isQA=process.argv.includes('--qa'),player=process.argv.includes('--player');
if(isQA&&player)throw Error('Refusing a test bundle in the release folder');
const app=path.join(root,player?'Build/WinterLight':'','Offscreen/resources/app');
// Keep R2's documented selection order, distance falloff, opacity budget
// and per-quality ray counts. Only the actual integration moves to Vulkan.
const combustion=read(path.join(origin,'src/combustion.js'));
const gather=combustion.slice(combustion.indexOf("    const high=q==='high';",combustion.indexOf('  render(r,camera,rt,')),combustion.indexOf('    let count=0;',combustion.indexOf('    pending.sort((a,b)=>b.d-a.d);')));
if(!gather.includes('pending.sort((a,b)=>b.d-a.d);')||gather.length>3000)throw Error('Update volume hooks');
const costs=isQA&&process.argv.includes('--costs')?require('./costs.cjs'):null;
const patches={
 'station-finish.js':[
  ["const glass=panes[0].mesh.material;","const glass=panes[0].mesh.material;\n  glass.name='Relay / needle ice';"]
 ],
 'signals.js':[
  ["export function countSignals() {","export const wlDeskRadio=()=>props[0]?.visible===true;\nexport function countSignals() {"]
 ],
 'cave.js':[
  ["const CV = { root:","export const wlDeskComputer=()=>CV.laptopGrp?.visible===true;\nconst CV = { root:"]
 ],
 'combustion.js':[
  ['  quality(q,w,h){',`  gather(camera,q){
    const pending=this.pending.slice(),prime=false;
    if(!pending.length||q==='low')return null;
    ${gather}
    return {points:pending,steps:high?(fill>1.38?16:22):12};
  }
  quality(q,w,h){`]
 ],
 'main.js':[
  ['function goHome() {','function goHome() {\n  if(__winterFinal.on)winterFinalClean();'],
  ['function begin(k,step,keysOnly=false) {',`import {FIN as __winterFinal,finaleCleanup as winterFinalClean} from './finale.js';
function begin(k,step,keysOnly=false) {
  if(__winterFinal.on && (k===NORTH||k===SURVIVAL))winterFinalClean();`],
  ['requestAnimationFrame(frame);','window.winter3d.schedule(frame);',2],
  ['window.__fatal = String(e && e.stack || e);','window.__fatal=String(e?.stack||e);window.winter3d.flash("error",window.__fatal);'],
  ['const params = Object.fromEntries(new URLSearchParams(location.search));',isQA?'const params = {profile:1,...Object.fromEntries(new URLSearchParams(location.search))};':'const params = {};'],
  ["if (params.autostart) begin(","if (params.autostart) begin("],
  ['  await prepareEpilogue(progress);','  await prepareEpilogue(progress);']
 ],
 'pacing.js':[
  ['const ms=raw*1000;','const ms=G.nativeMeter?.[0]||raw*1000;'],
  ['const c=G.sceneTarget||G.renderer.domElement;','const c=G.nativeMeter?{width:G.nativeMeter[2],height:G.nativeMeter[3]}:G.renderer.domElement;'],
  ['const cost=Math.min(50,ms);','const cost=Math.min(50,G.nativeMeter?.[1]>0?G.nativeMeter[1]+2.2:ms);'],
  ['if (ms>20.5)', 'if (cost>20.5)']
 ],
 'flightdeck.js':[
  ['function pilot(b,g,s,detail){',read(path.join(native,'flight.inc'))+'\nfunction pilot(b,g,s,detail){'],
  ["  face.name='flight crew';", "  face.material._pilot='flightface';face.material.normalMap=model.tex.normalMap; face.name='flight crew';"],
  ["  h.build(head);", "  h.build(head,{...finishes(true),cloth:finishes(true).shell});headsetTrim(head);",2],
  ["  const face=crewFace(head,s>0);","  const face=crewFace(head,s>0);pilotVest(g,x,z);"]
 ],
 'airframe-kit.js':[
  ['  m.rotor.forceSinglePass=m.smear.forceSinglePass=true;',`  if(rescue){
    m.hardware=basic(1);
    m.shell=m.cloth.clone();
    m.shell._pilot='headset';m.hardware._pilot='hardware';m.cloth._pilot='flightsuit';m.cabin._pilot='cabin';
  }
  m.rotor.forceSinglePass=m.smear.forceSinglePass=true;`]
 ],
 'cine.js':[
  ['  cam.focus=Math.max(.5,cam.position.distanceTo(_l));',`  cam.focus=Math.max(.5,cam.position.distanceTo(_l));
  // Retain the precise camera path. On the three tight search cuts, focus
  // on the articulated eyes, winch operator and hook in camera space.
  if(C.heli&&t>=NIGHT+5.06&&t<BLACK){
    const k=t-NIGHT,h=C.heli;
    const subject=k<7.83?h.pilot:k<9.34?h.operator:h.hook;
    if(subject){
      const pt=subject.getWorldPosition(_l);
      cam.focus=Math.max(.5,-cam.worldToLocal(pt).z);
    }
  }`],
  ['    await warmScene(async ()=>{','    return; await warmScene(async ()=>{']
 ],
 'geom.js':[
  ["const g = c.getContext('2d');","const g = c.getContext('2d',{willReadFrequently:true});"]
 ],
 'ice-valley.js':[
  ['mirror.ice=terrain.ice;mirror.mist=mist;', 'mirror.ice=terrain.ice;mirror.mist=mist;mist.traverse(o=>o._noMirror=true);'],
  ['mat.normalScale.setScalar(.39);',`mat.normalScale.setScalar(.39);
   mat._river={...mirror.ruts.uniforms,iceBreak:{value:cracks},snowGrain:{value:M.snow.map},skyField:W.sky.material.uniforms.lattice,
     rimFog:{value:W.fogColor},zenith:W.sky.material.uniforms.top};`],
  ['mat.normalScale.setScalar(.44);','mat.normalScale.setScalar(.44);mat._river={slate:{value:M.rock.map}};']
 ],
 'trees.js':[
  ['  r.clear(); r.render(scene,cam);',`  r.clear(); r.render(scene,cam);
  // A static cutout atlas for the far LOD, baked once by the source asset generator.
  const leafRGBA=new Uint8Array(256*512*4);
  r.readRenderTargetPixels(rt,0,0,256,512,leafRGBA);
  for(let k=0;k<leafRGBA.length;k+=4){
    for(let j=k;j<k+3;j++){
      const a=leafRGBA[j]/255;
      leafRGBA[j]=Math.round(255*(a<.0031308?12.92*a:1.055*Math.pow(a,1/2.4)-.055))
    }
  }
  const leafAtlas=new THREE.DataTexture(leafRGBA,256,512);
  leafAtlas.colorSpace=THREE.SRGBColorSpace;leafAtlas.name='Frosted spruce';leafAtlas.needsUpdate=true;`],
  ['map:rt.texture,alphaTest:.28','map:leafAtlas,alphaTest:.28']
 ],
 'carried-arms.js':[
  ["  m.customProgramCacheKey = () => 'carried-arms';","  m._armPrints={ink,stamps};m.customProgramCacheKey = () => 'carried-arms';"]
 ],
 'watch.js':[
  ["  m.customProgramCacheKey = () => 'fieldWatchV2';","  m._dial=directions;m.customProgramCacheKey = () => 'fieldWatchV2';"]
 ],
 'station-armory.js':[
  ["  const base=armMaterial(),m=base.clone();","  const base=armMaterial(),m=base.clone();m._armPrints=base._armPrints;"]
 ],
 'worker-face.js':[
  ["    sh.uniforms.uSkin = { value: mask };","    sh.uniforms.uSkin = { value: mask };"],
  ["  m.customProgramCacheKey = () => 'crew-skin';","  m._worker={mask,operator:!!anya,rescuer};m.customProgramCacheKey = () => 'crew-skin';"]
 ],
 'kit.js':[
  ["  m.customProgramCacheKey = () => key;","  m._badge={patch,fade,watch};m.customProgramCacheKey = () => key;"]
 ],
 'winter-kit.js':[
  ["    m.onBeforeCompile=sh=>{","    m._frost={patch,finish,uvScale,stuck,dark,up};m.onBeforeCompile=sh=>{"]
 ],
 'mats.js':[
  ["  m.customProgramCacheKey = () => 'gunwear'","  m._rubbed=k;m.customProgramCacheKey = () => 'gunwear'"]
 ],
 'avatars.js':[
  ['    Object.assign(sh.uniforms, U);','    Object.assign(sh.uniforms, U);'],
  ['  m.onBeforeCompile = (sh) => {\n    Object.assign(sh.uniforms, U);','  m._uniform=U;m._fatigues={fac,model:model.name,watch};m.onBeforeCompile = (sh) => {\n    Object.assign(sh.uniforms, U);']
 ],
 'hud.js':[
  // The off-screen window reports sizes via R2's own ResizeObserver.
  // Reading either width between two mutations forces a synchronous layout
  // of the entire letterbox, subtitle, mission card and minimap at once.
  ['HUD.stripW || HUD.comp.clientWidth || 560','HUD.stripW || 560'],
  ['MM.width || MM.el.clientWidth || 176','MM.width || 176'],
  ["HUD.obj.classList.remove('on'); void HUD.obj.offsetWidth; HUD.obj.classList.add('on', 'flash');",
   "HUD.obj.classList.add('on', 'flash');"],
  ["HUD.loc.classList.remove('on','primed'); void HUD.loc.offsetWidth; HUD.loc.classList.add('on');",
   `if(HUD.loc.classList.contains('on'))HUD.loc.animate([{opacity:0},{opacity:1}],{duration:320,easing:'ease-out'});
   HUD.loc.classList.remove('primed');HUD.loc.classList.add('on');`]
 ],
 'actor-detail.js':[
  ['export function primeDetail(av){',`export function primeDetail(av,keep){
  if(keep){
    const levels=prepare(av);
    const original=av.mesh.geometry;
    keep(av.mesh);
    if(levels)for(const g of [levels.near,levels.distant]){
      av.mesh.geometry=g;keep(av.mesh);
    }
    av.mesh.geometry=original;
    if(G.quality==='high'&&av.clothing){
      const jacket=av.mesh.children[0],prev=jacket.geometry;
      jacket.geometry=av.clothing.mid;keep(jacket);jacket.geometry=prev;
    }
  }`]
 ],
 'field-geometry.js':[
  ['export function eachLoadout(visit){',`export function eachMiddle(visit){
  for(const {views} of library.values())visit(views[1]);
}
export function eachLoadout(visit){`]
 ],
 'preflight.js':[
  ["       firstDraw.normal=true;".trimStart(),"firstDraw.normal=true;"],
  ["      firstDraw=null;\n      return -2;",`      if(G.renderQuality==='high'&&G.state==='play'&&!G.opening&&!G.wingFilm&&(firstDraw.district=(firstDraw.district||0)+1)<=6)return -3;
      firstDraw=null;
      return -2;`],
  ["firstDraw={key:section(),normal,start:performance.now(),fence:gl.fenceSync","firstDraw={key:section(),normal,start:performance.now(),fence:gl.fenceSync"],
  ['    job = launch(r, G.state===\'cine\'?null:vm, section());',`    if(G.state==='play'&&!G.wingFilm&&!G.opening&&G.lvl!==8){
      if(!job.kit){
        job.kit=true;
        const keep=window.winter3d.reserve;
        window.winter3d.supplies();
        visitLoadouts(keep);
        // Cache both distance levels, the kit and the badge textures. The
        // samples are never added to the squad and have no AI or animation.
        for(const type of G.lvl===5?[0,1,2,'jugg']:[0,1,2]){
          const av=makeAvatar(type,type==='jugg'?'jg':'ru','');
          if(av)try{primeDetail(av,keep);av.mesh.traverse(keep);}finally{av.dispose();}
        }
        note.textContent='准备装备与服装';
        return 1;
      }
    }
    if(G.state==='play'&&!G.wingFilm&&!G.opening&&(G.lvl===2||G.lvl===40||G.lvl===5)){
      const keep=window.winter3d.reserve;
      if(!job.snowmobiles){
        job.snowmobiles=true;
        sledMesh().traverse(keep);
        if(G.lvl===40){note.textContent='准备冰面车辆';return 1;}
      }
      if(G.lvl===5&&!job.column){
        job.column=true;
        G.relayColumn?.node?.traverse(keep);
        G.survival?.battlefield?.traverse?.(keep);
        G.stationBattle?.battlefield?.traverse?.(keep);
        if(!G.survival)G.stationBattle?.visitVehicles?.(window.winter3d.park);
        note.textContent='准备阵地与增援';return 1;
      }
      if(G.lvl===40&&!job.flanks){
        job.flanks=true;
        G.coldRoad?.warmPursuit?.(keep);
        note.textContent='准备追击场景';return 1;
      }
      if(G.lvl===2||G.lvl===40)G.scene.getObjectByName('Mounted gun')?.traverse(keep);
    }
    if(G.state==='play'&&G.lvl===3&&!job.carrier&&!G.sleds.some(v=>v.kind==='btr')){
      job.carrier=true;
      stageCarrier().group.traverse(window.winter3d.park);
      note.textContent='准备装甲车';return 1;
    }
    G.survival?.flightRig?.submit(r);ready=section(); job=null; return -1;`],
  ['  const gl=G.renderer.getContext();\n  // Compilation alone','  firstDraw={key:section(),normal,start:performance.now(),district:firstDraw?.district||0,fence:null};return;\n  const gl=G.renderer.getContext();\n  // Compilation alone']
 ],
 'cloud-filter.js':[
  ['r.setRenderTarget(this.rt);this.quad.render(r);','/* Native 192px transmittance surface. Keep authored uniforms only. */']
 ],
 'post.js':[
  ['  if(!glass){PP.composer.render(dt);return;}','  return window.winter3d.display(W,PP.vm.get(),PP.scene.cover);']
 ],
 'wing-apron.js':[
  ["  m.customProgramCacheKey=()=> 'wing-wet-apron';","  m._carrierDeck=true;m.customProgramCacheKey=()=> 'wing-wet-apron';"]
 ],
 'wing-wake.js':[
  ["  mat.customProgramCacheKey=()=> 'wing-vortex-2';","  mat._wake={time,field};mat.customProgramCacheKey=()=> 'wing-vortex-2';"]
 ],
 'wing-intro.js':[
  ['if(render){renderer.clear();renderer.render(scene,camera);}',"if(render)window.winter3d.view(scene,camera,0,'carrier',{flightAt:t});"]
 ],
 'opening.js':[
  ['      renderer.setRenderTarget(target);renderer.clear();\n      renderSunScene(renderer,scene,camera,inside?null:yard.sun);', "      window.winter3d.blast(camera,t,yard.bird);return window.winter3d.view(scene,camera,0,inside?'shaft':'quarry',{gas:post.gas,fade:smooth(t/.88)*(1-smooth((t-13.45)/.36)),time:t});"]
 ],
 'sortie-stage.js':[
  ['      loadCockpit().compile(r);','      loadCockpit();'],
  ['    submitted=true;', '    submitted=true;releaseVehicles();return;']
 ],
 'north-pump.js':[
  ["  S.water=floodSurface(S.root,reflect,S.mats.common);","  for(const mesh of reflect)mesh._pumpProxy=true;\n  S.water=floodSurface(S.root,reflect,S.mats.common);"]
 ],
 'player.js':[
  ['export function resetPlayer(pos, yaw = 0) {','export function resetPlayer(pos, yaw = 0) { window.winter3d.clearSnow();'],
  ["  footstep(surf, { vol: v,", "  if(surf==='snow')window.winter3d.boot(P,loud);\n  footstep(surf, { vol: v,"]
 ],
 'survival-ui.js':[
  ['<div class="watch-command"><kbd>B</kbd> 整备　<kbd>Tab</kbd> 支援</div>',
   '<div class="watch-command"><span><kbd>B</kbd> 整备</span> <span><kbd>Tab</kbd> 支援</span></div>']
 ],
 'watch-clouds.js':[
  ['  flakes.instanceCount=count;',`  flakes.instanceCount=count;
  const flurry=new T.DataTexture(seeds,count+flakesNear,1,T.RGBAFormat,T.FloatType);
  flurry.needsUpdate=true;`],
  ['    draw(r,true,true);','    return;'],
  ['    if(!disposed&&!visible)draw(r,true);','    return;'],
  ['    draw(renderer);',`    uniforms.aspect.value=clamp(innerWidth/Math.max(1,innerHeight),.23,5);window.winter3d.crossing(uniforms,flurry,flakes.instanceCount,scale,limit);`],
  ['    tri.dispose();flakes.dispose();','    flurry.dispose();tri.dispose();flakes.dispose();']
 ],
 'watch-battery-film.js':[
  ['      r.setRenderTarget(view.target);','      /* Native camera submits on demand. */'],
  ['      r.compile(scene,camera);',''],
  ['      view.prime(r);','']
 ],
 'sortie-cockpit.js':[
  ['renderer.clearDepth();renderer.render(scene,camera);',"window.winter3d.view(scene,camera,1,'cockpit');"]
 ],
 'naval-finish.js':[
  ['  armour(kit.mats.strake);',`  armour(kit.mats.strake);
   kit.mats.strake._hull=paintWear();
   kit.mats.planking._planks=paintWear();`],
  ['  Object.assign(surface.material.uniforms,u);',`  Object.assign(surface.material.uniforms,u);
   surface._deckBasis=()=>{
    ship.updateWorldMatrix(true,false);
    return [new T.Vector3(0,7.93,-81).applyMatrix4(ship.matrixWorld).toArray(),new T.Vector3(0,1,0).transformDirection(ship.matrixWorld).toArray()];
   };`],
  ['deck.push(o);','{deck.push(o);if(o.material===kit.mats.contact)o._noMirror=true;}']
 ],
 'battery-optics.js':[
  ['    const {sun,naval,dir}=key;', `    const {sun,naval,dir}=key;
    camera.updateMatrixWorld(true);
    if(this.quality==='low')u.aperture.value.set(0,0,0,0);
    else batteryFocus(u,camera,target.height,naval,t,frame.barrels);
    const ocean=naval?scene.getObjectByName('swell and bow wake'):null;
    const pulse=frame.shock.toArray();
    if(this.quality==='low')pulse[2]=0;
    this.gas.u.keyDir.value.copy(dir);
    this.gas.u.day.value=naval?.427:.82;
    this.winter={scene,camera,naval,gas:this.gas,battery:{
      t,res:[target.width,target.height],focus:u.aperture.value.toArray(),
      flash:this.quality==='low'?0:frame.flash,ring:pulse,quality:this.quality,ao:prefs.occlusion,
      plane:ocean&&t>=.78&&t<2.08?ocean._deckBasis():null,
      pressure:ocean?.material.uniforms.pressure.value.map(x=>x.w)??null
    }};
    return;`],
  ['  blit(r,rect){',`  blit(r,rect){
    if(this.winter){
      const {scene,camera,naval,gas,battery}=this.winter;
      window.winter3d.view(scene,camera,2,naval?'sea':'battery',{battery,gas,rect:[rect.left,rect.top,rect.width,rect.height,innerWidth,innerHeight]});
    }
    return;`]
 ],
 'wing-feed.js':[
  ['  function warm(renderer,group){','  function warm(renderer,group){ensureFeed();return;'],
  ['      renderer.setRenderTarget(feed.target);','      /* Godot owns this camera. */'],
  ['renderer.clear();renderer.render(world,camera);',"window.winter3d.view(world,camera,2,'air');"],
  ['    renderer.render(scene,cam);','    window.winter3d.tile([margin,y-pad-h,w,h,x,y,fade],t,label.texture,noise,target);'],
  ['if(shot!==cut||t-last>=feed.period-1e-6)capture(renderer,t,shot);','capture(renderer,t,shot);']
 ],
 'still-lens.js':[
  ['function halton(index,base){','export function halton(index,base){'],
  ['function view(cam,s,x,y,jx,jy,hand){','export function view(cam,s,x,y,jx,jy,hand){']
 ],
 'photo.js':[
  ['import { G,clamp }', 'import { G,clamp,THREE as T }'],
  ['import { frameCount,stops,darkroom,lensMM }','import { view,halton,frameCount,stops,darkroom,lensMM }'],
  ["    window.removeEventListener('keydown',key,true);","    document.removeEventListener('wl-photo',saved);window.removeEventListener('keydown',key,true);"],
  ['s=defaults(),lab=darkroom();','s=defaults(),lab={dispose(){}};'],
  ['if(PP.scene.width!==c.width||PP.scene.height!==c.height)PP.composer.setSize(c.width,c.height);','if(c.width!==innerWidth||c.height!==innerHeight)r.setDrawingBufferSize(innerWidth,innerHeight,1);'],
  [/  function download\(\)\{[\s\S]+?(?=  function close\(menu=true\))/,read(path.join(native,'photo.inc'))]
 ]
};
require('./acoustics.cjs')(patches);
require('./actors.cjs')(patches);
require('./armory.cjs')(patches);
require('./taiga.cjs')(patches);
require('./motorpool.cjs')(patches);
require('./embers.cjs')(patches);
function apply(s,items,name){
 for(const [from,to,n=1] of items){
  const count=typeof from==='string'?s.split(from).length-1:Number(from.test(s));
  if(count!==n)throw Error(name+' outdated hook '+String(from).slice(0,78)+' matches '+count);
  s=typeof from==='string'?s.split(from).join(to):s.replace(from,()=>to);
 }
 return s;
}
async function build(){
 for(const name of fs.readdirSync(native)){
  if(name.endsWith('.js')&&fs.existsSync(path.join(origin,'src',name)))throw Error('Renderer module shadows R2: '+name);
 }
 const html=read(path.join(origin,'index.html'));
 const digest=crypto.createHash('sha256').update(html).digest('hex');
 if(digest!=='74595d448214d1f3e383683a89e7456f548187052030281fa1d0871e604c007f')throw Error('R2 changed, re-audit the content baseline');
 const common={absWorkingDir:origin,bundle:true,format:'iife',minify:true,write:false,target:'es2020',legalComments:'none',logLevel:'warning',metafile:true};
 const bank=await esbuild.build({...common,entryPoints:['src/bank-worker.js']});
 const touched=[];
 const bundle=await esbuild.build({...common,entryPoints:['src/main.js'],define:{__WINTER_QA__:String(isQA),__BANK_SOURCE__:JSON.stringify(bank.outputFiles[0].text)},
 plugins:[{name:'render-in-godot',setup(build){
   build.onLoad({filter:/[\\/]src[\\/][^\\/]+\.js$/},arg=>{
    const key=path.basename(arg.path);
    if(!Object.hasOwn(patches,key))return costs&&key==='ice-run.js'?{contents:costs(key,read(arg.path)),loader:'js'}:undefined;
    touched.push(key);
    let text=apply(read(arg.path),patches[key],key);
    if(key==='main.js')text="import './live.js';\n"+(isQA?"import {wavePlan as plan} from './survival-rules.js'; window.winterStressPlan=plan;\n":"")+text;
    return {contents:costs?costs(key,text):text,loader:'js'};
   });
   build.onResolve({filter:/^\.\/(live|unpack|billows|finishes|desktop|ranges|shadow-stream|impressions)\.js$/},arg=>({path:path.join(native,path.basename(arg.path))}));
   build.onLoad({filter:/[\\/]Native[\\/](live|unpack|billows|finishes|desktop|ranges|shadow-stream|impressions)\.js$/},arg=>({contents:costs?costs(path.basename(arg.path),read(arg.path)):read(arg.path),loader:'js',resolveDir:path.join(origin,'src')}));
 }}]});
 if(touched.length!==Object.keys(patches).length)throw Error('Unapplied patches '+touched.join());
 const at=html.lastIndexOf('<script>'),end=html.lastIndexOf('</script>');
 if(at<50000000||end<=at)throw Error('missing HTML data bank');
 const css='<style>html,body{background:transparent!important} #view{opacity:0!important} .staging{z-index:2800} #ui{isolation:isolate} '+read(path.join(native,'screen.css'))+'</style>';
 const probe=isQA?read(path.join(origin,'tools/test_title_theme.py')).split('probe="""')[1].split('"""')[0]:'';
 const testing=isQA?'<script>'+read(path.join(root,'Tools/qa.inc'))+'\nif(location.search.includes("cover_probe=1")){'+probe+'}\n</script>':'';
 const final=html.slice(0,at).replace('</head>',css+'</head>')+testing+'<script>'+bundle.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')+html.slice(end);
 fs.mkdirSync(app,{recursive:true});
 fs.writeFileSync(path.join(app,'game.html'),final);
 for(const f of ['package.json','host.cjs','isolate.cjs','panels.cjs','carry.cjs'])fs.copyFileSync(path.join(native,f),path.join(app,f));
 if(testing){
  const host=read(path.join(native,'host.cjs')).replace(' if(o.quit)return stop();',' if(o.quit)return stop();\n'+read(path.join(root,'Tools/inspect.inc')));
  const QAFlags="if(qa){for(const f of (process.env.WINTER_COMPARE||'').split(','))if(['disable-accelerated-2d-canvas','disable-gpu-compositing','disable-gpu-vsync','disable-gpu-rasterization','disable-frame-rate-limit','enable-gpu-rasterization'].includes(f))app.commandLine.appendSwitch(f);}";
  const qaSource=host.replace("const home='cold://game/index.html';",QAFlags+"\nconst home='cold://game/index.html'+(qa&&process.env.WINTER_QUERY?'?'+new URLSearchParams(process.env.WINTER_QUERY).toString():'');");
  fs.writeFileSync(path.join(app,'host.cjs'),qaSource+'\n'+read(path.join(root,'Tools/process_probe.inc')));
 }
 const use=Object.keys({...bank.metafile.inputs,...bundle.metafile.inputs}).filter(p=>p.startsWith('src/')).sort();
 fs.mkdirSync(path.join(root,'QA'),{recursive:true});
 fs.writeFileSync(path.join(root,player?'QA/player.json':'QA/bundle.json'),JSON.stringify({sha256:digest,renderHooks:touched,inputs:use,bytes:Buffer.byteLength(final)},null,2));
 console.log('R2 simulation bundle',use.length,'source modules',Buffer.byteLength(final),'bytes. Display via Godot.');
}
build().catch(e=>{console.error(e);process.exitCode=1});

