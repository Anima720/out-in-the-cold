// Post-processing chain: MSAA scene -> contact + air -> viewmodel -> bloom -> tone map -> film grade.
// Pipeline layout follows wquguru/fable52-fps-repro (MIT).
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { Glow } from './glow.js';
import { scopeGLSL,setLongGlass } from './long-glass.js';
import { worldFocus } from './focus.js';
import { exposeProbe } from './scene-probe.js';
import { setGear,setHandLens } from './optic-contact.js';
import { SkyCover } from './cloud-filter.js';
import { HorizonAO } from './horizon.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { Pass, FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { smokeShadows } from './soot-shadow.js';
import { thermalActive, renderThermal } from './sortie-sensor.js';
import { IN } from './indoor.js';
import { G } from './core.js';
import { prefs, shockScale } from './preferences.js';
import { SunVolume } from './sun-volume.js';
import { lightCanopy } from './trees.js';
import { airShader, RidgeView } from './atmosphere.js';
import { placeRange } from './alpine.js';
import { prepareFoliage } from './foliage.js';
import { relayOnCloth } from './actor-shade.js';
import { updateActorDetail } from './actor-detail.js';
import { W } from './world.js';
import { placeSun, prepareSunCull, illuminateCarried } from './sunlight.js';

export const PP = { composer: null, noAO: [] };

// The world is opaque after blending. Packed linear HDR retains emissive
// values above one without storing an unused destination alpha channel.
// Require matched colour and depth sample counts (some drivers round up).
function packedWorld(renderer,samples) {
  const gl=renderer.getContext();
  if(!renderer.extensions.has('EXT_color_buffer_float'))return false;
  const count=format=>{
    const supported=gl.getInternalformatParameter(gl.RENDERBUFFER,format,gl.SAMPLES);
    let n=Infinity;
    for(const s of supported)if(s>=samples)n=Math.min(n,s);
    return n;
  };
  const n=count(gl.R11F_G11F_B10F);
  return Number.isFinite(n) && n===count(gl.DEPTH_COMPONENT24);
}

class ScenePass extends Pass {
  constructor(samples,rg) {
    super();
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples });
    this.rt.depthTexture = new THREE.DepthTexture(4, 4);
    this.resolve = airShader(this.rt);
    this.ao = new HorizonAO(this.resolve.uniforms,rg);
    this.volume = new SunVolume(this.resolve.uniforms);
    this.cover = new SkyCover();
    this.fsq = new FullScreenQuad(this.resolve);
    this.surfaces=[];
    this.surfaceViews=new WeakMap();
  }
  addSurface(mesh) {
    // The yard and radar compound have large, indexed height fields. Keep
    // their original index data through re-entry and quality changes.
    if(!this.surfaceViews.has(mesh))this.surfaceViews.set(mesh,new RidgeView(mesh,192));
    this.surfaces.push(this.surfaceViews.get(mesh));
  }
  get width(){return this.rt.viewport.z;}
  get height(){return this.rt.viewport.w;}
  setSize(w,h) {
    // Keep the multisample colour and depth allocation stable across
    // adaptive changes. Limit rasterization to the active viewport; leave
    // clear and resolve unscissored for native whole-surface MSAA resolves.
    const c=G.renderer.domElement,rt=this.rt;
    rt.setSize(c.width,c.height);
    rt.viewport.set(0,0,w,h);
    this.ao.setSize(w,h);
    this.volume.setSize(w,h);
    this.resolve.uniforms.scenePixels.value.set(w,h);
  }
  render(r, writeBuffer) {
    const fx=G.fx, wave=fx.wave, u=this.resolve.uniforms, camera=G.camera;
    // A late look, side lean or cut can arrive after the last simulation
    // step. Every CPU culler and lighting pass needs the very same eye
    // that WebGLRenderer will use later in the frame.
    camera.updateMatrixWorld(true);
    if(G.photo)u.aperture.value.set(0,0,0,0);
    else worldFocus(u,camera,PP.vm.get(),thermalActive());
    u.dust.value = G.lvl === 1 && G.quality !== 'low' ? 1 : 0;
    if (u.dust.value && G.mineLamps) u.mineHeads.value = G.mineLamps.field;
    // Simulation moves the player after updateWorld. Use the camera being
    // drawn for both the light grid and the camera-relative weather.
    exposeProbe(r,camera,false);
    placeSun(W,camera);
    this.cover.update(r,W,camera,this.primeGas);
    lightCanopy(W);
    prepareFoliage(camera,W.sun);
    relayOnCloth(G.lvl===5?G.relayLighting:null);
    updateActorDetail(camera);
    prepareSunCull(W,camera);
    for(const view of this.surfaces)view.update(camera);
    W.sky.position.copy(camera.position);
    W.snow.material.uniforms.uCam.value.copy(camera.position);
    if(W.mtn?.visible){
      if(G.state==='cine'||G.state==='end')W.mtn.position.set(camera.position.x,0,camera.position.z);
      else placeRange(W.mtn,camera.position,G.s);
      if(this.ridges?.mesh!==W.mtn)this.ridges=new RidgeView(W.mtn);
      this.ridges.update(camera);
    }
    u.refraction.value=0;
    if(wave&&G.quality!=='low'&&wave.age<.26&&prefs.shake>0) {
      const q=u.pressure.value;
      q.set(wave.p.x,wave.p.y,wave.p.z,1).applyMatrix4(camera.matrixWorldInverse);
      if(q.z<-.6&&q.z>-55) {
        const t=wave.age/.26;
        q.w=(.63+8.1*t*(1.32-.41*t))*wave.size;
        u.refraction.value=.014*(1-t)*Math.min(1,12/-q.z)*shockScale();
      }
    }
    // Three clears colour and depth for a solid scene background. Only copy
    // multisample depth when a subsequent pass actually consumes it.
    const prime=this.primeGas;this.primeGas=false;
    const clouds=fx.clouds,q=G.renderQuality||G.quality;
    clouds.collect((G.sunI??1.3)/1.95,W.sunDir);
    smokeShadows(u,clouds,camera,
      q==='high'&&G.lvl!==1&&!thermalActive()?Math.min(1,.26+W.sun.intensity*.314):0);
    if(clouds.pending.length)for(const slot of fx.lights)clouds.illuminate(slot.l,camera);
    const gas=prime || fx.alpha.n || fx.add.n || clouds.pending.length;
    const needDepth=!!(G.photo || gas || u.dust.value || u.refraction.value || u.aperture.value.z>=.48 || this.ao.enabled || this.volume.enabled);
    const direct=!this.rt.samples && !needDepth;
    this.rt.resolveDepthBuffer=needDepth;
    const road=G.coldRoad;
    if(road?.iceMirror)road.iceMirror.capture(r,G.scene,camera,W,q,road.time,G.s,prime);
    r.setRenderTarget(direct?writeBuffer:this.rt);
    if(!G.scene.background?.isColor)r.clear();
    if(thermalActive())renderThermal(r,G.scene,camera,G.survival);
    else r.render(G.scene,camera);
    if(prime)exposeProbe(r,camera,true);
    if(direct)return;
    this.volume.render(r,W,camera,thermalActive(),prime&&G.lvl===3);
    if(prime)this.ao.incident.reset();
    this.ao.render(r,camera,W.sunDir,W.sun.castShadow?Math.min(1,W.sun.intensity*.68):0,
      thermalActive()?0:prefs.occlusion/100,G.scene,G.lvl);
    r.setRenderTarget(this.renderToScreen ? null : writeBuffer); this.fsq.render(r);
    if(gas) {
      clouds.render(r,camera,this.rt,this.width,this.height,q,prime);
      fx.alpha.mesh.material.uniforms.sceneDepth.value=this.rt.depthTexture;
      fx.add.mesh.material.uniforms.sceneDepth.value=this.rt.depthTexture;
      if(prime){
        // Draw both instance streams against the true resolved depth
        // attachment. No fake projectile, sound or simulation is required.
        const a=fx.alpha.mesh.geometry,b=fx.add.mesh.geometry;
        const ac=a.instanceCount,bc=b.instanceCount;
        a.instanceCount=ac||1;b.instanceCount=bc||1;
        try{r.render(fx.vapor,camera);}
        finally{a.instanceCount=ac;b.instanceCount=bc;clouds.resolve.visible=false;}
      }else r.render(fx.vapor,camera);
    }
  }
}

class ViewmodelPass extends Pass {
  constructor(get) { super(); this.needsSwap = false; this.get = get; this.receive=.94; this.rigShadow=true; }
  render(r, writeBuffer, readBuffer) {
    this.draw(r,readBuffer,this.get());
  }
  draw(r,readBuffer,v) {
    const thermal=thermalActive();
    const contact=G.quality==='high'&&!thermal?prefs.occlusion/100:0;
    setHandLens(PP.output.uniforms,v,readBuffer.height,thermal);
    setGear(PP.output.uniforms,readBuffer.depthTexture,v?.cam,readBuffer.height,contact);
    if (!v) return;
    r.setRenderTarget(readBuffer);
    const ac = r.autoClear; r.autoClear = false; r.clearDepth();
    const sc = IN.u.uSnowCov.value; IN.u.uSnowCov.value = 0; // the gun sits at the origin of its own scene: no world weathering
    try {
      illuminateCarried(r,W,G.camera,v,thermalActive()?0:this.receive,this.rigShadow);
    } finally {
      IN.u.uSnowCov.value = sc;
      r.autoClear = ac;
    }
  }
}

const FILM = {
  uniforms: { ocular:{value:new THREE.Vector4()}, glints:{value:new THREE.Vector4()},
    tDiffuse: { value: null }, uThermal: { value: 0 }, uLow: { value: 0 }, uSlow: { value: 0 }, uGrain: { value: 0.018 }, uPixel: {value:new THREE.Vector2()}, uSharp:{value:0} },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uLow, uSlow, uGrain, uSharp, uThermal; uniform vec2 uPixel; varying vec2 vUv;
    float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    ${scopeGLSL}
    float lum(vec3 rgb) { return dot(rgb,vec3(.23,.67,.10)); }
    // Resolve the weapon too: its separate camera is drawn after scene MSAA.
    // Reuse the sharpening taps to steer a short filter along high-contrast edges.
    vec3 resolveEdge(vec3 mid,vec2 imageUv) {
      vec2 dx=vec2(uPixel.x,0.),dy=vec2(0.,uPixel.y);
      vec3 n=texture2D(tDiffuse,imageUv+dy).rgb,s=texture2D(tDiffuse,imageUv-dy).rgb;
      vec3 e=texture2D(tDiffuse,imageUv+dx).rgb,w=texture2D(tDiffuse,imageUv-dx).rgb;
      vec3 avg=(n+s+e+w)*.25;
      float N=lum(n),S=lum(s),E=lum(e),W=lum(w),M=lum(mid);
      float hi=max(M,max(max(N,S),max(E,W))),lo=min(M,min(min(N,S),min(E,W)));
      float contrast=hi-lo, threshold=.038+.12*hi;
      float edge=smoothstep(threshold,threshold*1.95,contrast);
      vec3 detail=clamp((mid-avg)*uSharp,vec3(-.014),vec3(.014));
      if(uSharp<.1) return mix(mid+detail,avg,edge*.34); // five taps on low
      if(edge<.002) return mid+detail;
      vec2 dir=vec2(S-N,E-W);
      float extent=max(abs(dir.x),abs(dir.y));
      vec2 offset=dir*uPixel*(1.16/max(extent,.002));
      vec3 side=.5*(texture2D(tDiffuse,imageUv+offset).rgb+texture2D(tDiffuse,imageUv-offset).rgb);
      // Subpixel specular glints have no stable tangent. Retain their energy locally.
      float thin=1.-smoothstep(.04,.62,extent/contrast);
      float sub=smoothstep(.09,.72,abs(lum(avg)-M)/contrast);
      // At a corner the apparent tangent can cross an unrelated edge.
      // Limit that sample's influence while keeping subpixel coverage.
      float across=smoothstep(.19,.67,abs(lum(side)-M)/contrast);
      vec3 aa=mix(mid,side,.42-.29*across);
      aa=mix(aa,avg,.073+sub*.18+thin*.11);
      return mix(mid+detail,aa,edge);
    }
    void main(){
      vec2 c = vUv - .5; float r2 = dot(c, c);
      vec2 imageUv=vUv;
      #ifdef LONG_GLASS
        vec2 p=c*vec2(uPixel.y/uPixel.x,1.)/.37;
        p=mat2(ocular.z,ocular.w,-ocular.w,ocular.z)*p;
        float window=apertureStop(p);
        vec3 tube=eyecup(p,window);
        if(window>1.008){gl_FragColor=vec4(tube,1.);return;}
        // Leave the entrance pupil's central rays unchanged. A restrained
        // pincushion only at the edge gives depth to the objective.
        imageUv-=c*.017*smoothstep(.49,1.,dot(p,p));
      #endif
      vec3 col=resolveEdge(texture2D(tDiffuse,imageUv).rgb,imageUv);
      if(uSlow>0.){
        vec2 o=c*r2*.0017*uSlow;
        col.rb=mix(col.rb,vec2(texture2D(tDiffuse,vUv+o).r,texture2D(tDiffuse,vUv-o).b),.45);
      }
      float l = dot(col, vec3(.2126, .7152, .0722));
      if(uThermal>.5){
        // Compress diffuse snow and stretch warm skin, engines and flashes
        // independently. Grain stays attached to display pixels on a zoom.
        float hot=smoothstep(.615,.925,l);
        float v=mix(.092+.62*l,.981,hot);
        v*=1.-.3*smoothstep(.093,.64,r2);
        v+=(h(gl_FragCoord.xy)-.5)*.031;
        gl_FragColor=vec4(vec3(v),1.);
        return;
      }
      col = mix(col, col * vec3(.92, .984, 1.066), (1.0 - l) * .56);
      col = mix(col, col * vec3(1.026, 1.0, .973), l * .26);
      col = mix(vec3(l), col, .92 - uLow * .5 - uSlow * .35);          // slight desaturation (more when hurt / slow-mo)
      col = col * col * (3.0 - 2.0 * col) * .105 + col * .895;
      col *= 1.0 - smoothstep(.16, .85, r2) * (.23 + uSlow * .17);
      // Anchor the grain to the display. It no longer changes seed every
      // frame or when the internal scene resolution changes.
      col += (h(gl_FragCoord.xy) - .5) * uGrain * (1.0 - l * .6);
      #ifdef LONG_GLASS
        col=throughGlass(col,p,window,imageUv,tube);
      #endif
      gl_FragColor = vec4(col, 1.0);
    }`,
};

export function initPost(renderer, Q, getVM) {
  // Composer dimensions are physical scene pixels. Only the final film pass
  // targets the display, using the HDR image's texel pitch for reconstruction.
  const {width:w,height:h}=renderer.domElement;
  const composer=new EffectComposer(renderer,new THREE.WebGLRenderTarget(w,h,{type:THREE.HalfFloatType}));
  composer.setPixelRatio(1);
  // Only the first buffer receives the viewmodel. Do this after composer
  // clones its targets so the second one remains colour-only.
  composer.renderTarget1.depthTexture=new THREE.DepthTexture(w,h);
  const floatColor=renderer.extensions.has('EXT_color_buffer_float');
  PP.scene = new ScenePass(Q.msaa || 0,floatColor);
  PP.gtao = PP.scene.ao;
  G.sceneTarget=PP.scene;
  // The gas scene needs the no-light, linear-HDR variant even in chapters
  // where no smoke is visible at load. Compile while the target is still 4×4.
  const target=renderer.getRenderTarget();
  try {
    renderer.setRenderTarget(PP.scene.rt);
    renderer.compile(G.fx.vapor,G.camera);
  } finally { renderer.setRenderTarget(target); }
  composer.addPass(PP.scene);
  PP.vm = new ViewmodelPass(getVM); composer.addPass(PP.vm);
  PP.bloom = new Glow(floatColor);
  composer.addPass(PP.bloom);
  PP.output = new ShaderPass(PP.bloom.output); composer.addPass(PP.output);
  PP.film = new ShaderPass(FILM); composer.addPass(PP.film);
  // Exactly two swaps at every preset keep the two depth sources separate.
  PP.film.needsSwap=false;
  // A distinct program, pre-linked before takeoff. Every frame still
  // ends in one film pass and the two variants share the exposure state.
  PP.longGlass=PP.film.material.clone();
  PP.longGlass.name='Long glass / ocular';
  PP.longGlass.defines.LONG_GLASS=1;
  PP.longGlass.uniforms=PP.film.uniforms;
  PP.composer = composer;
  applyPost(Q);
  return PP;
}

export function applyPost(Q) {
  if (!PP.composer) return;
  PP.gtao.quality(Q.name,!!Q.ao);
  PP.bloom.quality(Q.name);
  PP.scene.volume.quality(Q.name);
  G.quality = Q.name;
  PP.film.uniforms.uGrain.value = Q.name === 'low' ? 0.006 : 0.008;
  PP.film.uniforms.uSharp.value = Q.name === 'low' ? 0.065 : Q.name === 'medium' ? 0.14 : 0.18;
  const rt=PP.scene.rt, samples=Q.msaa || 0;
  const packed=Q.name==='medium' && packedWorld(G.renderer,samples);
  const format=packed?THREE.RGBFormat:THREE.RGBAFormat;
  if(rt.samples!==samples || rt.texture.format!==format) {
    rt.dispose();rt.samples=samples;
    rt.texture.format=format;
    rt.texture.internalFormat=packed?'R11F_G11F_B10F':null;
  }
  // The second buffer only holds the display-referred image. Preserve
  // gradients at half float on high but never allocate depth for it.
  const c=PP.composer, dst=c.renderTarget2, type=Q.name==='high'?THREE.HalfFloatType:THREE.UnsignedByteType;
  if(dst.texture.type!==type || dst.depthBuffer) {
    dst.dispose();
    dst.texture.type=type;
    dst.depthBuffer=false;
  }
  c.writeBuffer=c.renderTarget1;
  c.readBuffer=dst;
}

export function resizePost(scale) {
  if (!PP.composer) return;
  const w=Math.max(1,Math.floor(innerWidth*scale)),h=Math.max(1,Math.floor(innerHeight*scale));
  const c=G.renderer.domElement,rt=PP.scene.rt;
  if (PP.scene.width!==w || PP.scene.height!==h || rt.width!==c.width || rt.height!==c.height) PP.composer.setSize(w,h);
}

export function renderPost(dt, low, slow, glass=null) {
  const u = PP.film.uniforms;
  u.uPixel.value.set(1/PP.scene.width, 1/PP.scene.height);
  u.uLow.value = low; u.uSlow.value = prefs.steady ? 0 : slow;
  u.uThermal.value=thermalActive()?1:0;
  PP.output.uniforms.toneMappingExposure.value=G.renderer.toneMappingExposure;
  if(!glass){PP.composer.render(dt);return;}
  setLongGlass(u,glass,W);
  const plain=PP.film.material;
  try{
    PP.film.material=PP.longGlass;
    PP.composer.render(dt);
  }finally{PP.film.material=plain;}
}
