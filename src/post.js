// Post-processing chain: MSAA scene -> GTAO (world only) -> viewmodel -> bloom -> tone map -> film grade.
// Pipeline layout follows wquguru/fable52-fps-repro (MIT).
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { Glow } from './glow.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { Pass, FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { IN } from './indoor.js';
import { G } from './core.js';
import { airShader, RidgeView } from './atmosphere.js';
import { prepareFoliage } from './foliage.js';
import { updateActorDetail } from './actor-detail.js';
import { W } from './world.js';
import { placeSun, prepareSunCull } from './sunlight.js';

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
  constructor(samples) {
    super();
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples });
    this.rt.depthTexture = new THREE.DepthTexture(4, 4);
    this.resolve = airShader(this.rt);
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
    this.resolve.uniforms.scenePixels.value.set(w,h);
  }
  render(r, writeBuffer) {
    const fx=G.fx, wave=fx.wave, u=this.resolve.uniforms, camera=G.camera;
    u.dust.value = G.lvl === 1 && G.quality !== 'low' ? 1 : 0;
    u.flicker.value = G.workLamp ?? 1;
    // Simulation moves the player after updateWorld. Use the camera being
    // drawn for both the light grid and the camera-relative weather.
    placeSun(W,camera);
    prepareFoliage(camera,W.sun);
    updateActorDetail(camera);
    prepareSunCull(W,camera);
    for(const view of this.surfaces)view.update(camera);
    W.sky.position.copy(camera.position);
    W.snow.material.uniforms.uCam.value.copy(camera.position);
    if(W.mtn?.visible){
      W.mtn.position.set(camera.position.x,0,camera.position.z);
      if(this.ridges?.mesh!==W.mtn)this.ridges=new RidgeView(W.mtn);
      this.ridges.update(camera);
    }
    u.refraction.value=0;
    if(wave&&G.quality!=='low'&&wave.age<.26) {
      const q=u.pressure.value;
      q.set(wave.p.x,wave.p.y,wave.p.z,1).applyMatrix4(camera.matrixWorldInverse);
      if(q.z<-.6&&q.z>-55) {
        const t=wave.age/.26;
        q.w=(.63+8.1*t*(1.32-.41*t))*wave.size;
        u.refraction.value=.014*(1-t)*Math.min(1,12/-q.z);
      }
    }
    // Three clears colour and depth for a solid scene background. Only copy
    // multisample depth when a subsequent pass actually consumes it.
    const gas=fx.alpha.n || fx.add.n;
    this.rt.resolveDepthBuffer=!!(gas || u.dust.value || u.refraction.value);
    r.setRenderTarget(this.rt);
    if(!G.scene.background?.isColor)r.clear();
    r.render(G.scene,camera);
    r.setRenderTarget(this.renderToScreen ? null : writeBuffer); this.fsq.render(r);
    if(gas) {
      fx.alpha.mesh.material.uniforms.sceneDepth.value=this.rt.depthTexture;
      fx.add.mesh.material.uniforms.sceneDepth.value=this.rt.depthTexture;
      r.render(fx.vapor,camera);
    }
  }
}

class ViewmodelPass extends Pass {
  constructor(get) { super(); this.needsSwap = false; this.get = get; }
  render(r, writeBuffer, readBuffer) {
    const v = this.get(); if (!v) return;
    r.setRenderTarget(readBuffer);
    const ac = r.autoClear; r.autoClear = false; r.clearDepth();
    const sc = IN.u.uSnowCov.value; IN.u.uSnowCov.value = 0; // the gun sits at the origin of its own scene: no world weathering
    r.render(v.scene, v.cam);
    IN.u.uSnowCov.value = sc;
    r.autoClear = ac;
  }
}

const FILM = {
  uniforms: { tDiffuse: { value: null }, uLow: { value: 0 }, uSlow: { value: 0 }, uGrain: { value: 0.018 }, uPixel: {value:new THREE.Vector2()}, uSharp:{value:0} },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uLow, uSlow, uGrain, uSharp; uniform vec2 uPixel; varying vec2 vUv;
    float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    float lum(vec3 rgb) { return dot(rgb,vec3(.23,.67,.10)); }
    // Resolve the weapon too: its separate camera is drawn after scene MSAA.
    // Reuse the sharpening taps to steer a short filter along high-contrast edges.
    vec3 resolveEdge(vec3 mid) {
      vec2 dx=vec2(uPixel.x,0.),dy=vec2(0.,uPixel.y);
      vec3 n=texture2D(tDiffuse,vUv+dy).rgb,s=texture2D(tDiffuse,vUv-dy).rgb;
      vec3 e=texture2D(tDiffuse,vUv+dx).rgb,w=texture2D(tDiffuse,vUv-dx).rgb;
      vec3 avg=(n+s+e+w)*.25;
      float N=lum(n),S=lum(s),E=lum(e),W=lum(w),M=lum(mid);
      float hi=max(M,max(max(N,S),max(E,W))),lo=min(M,min(min(N,S),min(E,W)));
      float contrast=hi-lo, threshold=.038+.12*hi;
      float edge=smoothstep(threshold,threshold*1.95,contrast);
      vec3 detail=clamp((mid-avg)*uSharp,vec3(-.016),vec3(.016));
      if(uSharp<.1) return mix(mid+detail,avg,edge*.34); // five taps on low
      if(edge<.002) return mid+detail;
      vec2 dir=vec2(S-N,E-W);
      float extent=max(abs(dir.x),abs(dir.y));
      vec2 offset=dir*uPixel*(1.16/max(extent,.002));
      vec3 side=.5*(texture2D(tDiffuse,vUv+offset).rgb+texture2D(tDiffuse,vUv-offset).rgb);
      // Subpixel specular glints have no stable tangent. Retain their energy locally.
      float thin=1.-smoothstep(.04,.62,extent/contrast);
      float sub=smoothstep(.09,.72,abs(lum(avg)-M)/contrast);
      vec3 aa=mix(mid,side,.42);
      aa=mix(aa,avg,.073+sub*.18+thin*.11);
      return mix(mid+detail,aa,edge);
    }
    void main(){
      vec2 c = vUv - .5; float r2 = dot(c, c);
      vec3 col=resolveEdge(texture2D(tDiffuse,vUv).rgb);
      if(uSlow>0.){
        vec2 o=c*r2*.004*uSlow;
        col.rb=mix(col.rb,vec2(texture2D(tDiffuse,vUv+o).r,texture2D(tDiffuse,vUv-o).b),.7);
      }
      float l = dot(col, vec3(.2126, .7152, .0722));
      col = mix(col, col * vec3(.9, .98, 1.08), (1.0 - l) * .6);      // cold shadows
      col = mix(col, col * vec3(1.04, 1.0, .96), l * .35);             // faintly warm highlights
      col = mix(vec3(l), col, .92 - uLow * .5 - uSlow * .35);          // slight desaturation (more when hurt / slow-mo)
      col = col * col * (3.0 - 2.0 * col) * .17 + col * .83;            // gentle S-curve
      col *= 1.0 - smoothstep(.16, .85, r2) * (.42 + uSlow * .3);      // vignette
      // Anchor the grain to the display. It no longer changes seed every
      // frame or when the internal scene resolution changes.
      col += (h(gl_FragCoord.xy) - .5) * uGrain * (1.0 - l * .6);
      gl_FragColor = vec4(col, 1.0);
    }`,
};

export function initPost(renderer, Q, getVM) {
  // Composer dimensions are physical scene pixels. Only the final film pass
  // targets the display, using the HDR image's texel pitch for reconstruction.
  const {width:w,height:h}=renderer.domElement;
  const composer=new EffectComposer(renderer,new THREE.WebGLRenderTarget(w,h,{type:THREE.HalfFloatType}));
  composer.setPixelRatio(1);
  PP.scene = new ScenePass(Q.msaa || 0);
  G.sceneTarget=PP.scene;
  // The gas scene needs the no-light, linear-HDR variant even in chapters
  // where no smoke is visible at load. Compile while the target is still 4×4.
  const target=renderer.getRenderTarget();
  try {
    renderer.setRenderTarget(PP.scene.rt);
    renderer.compile(G.fx.vapor,G.camera);
  } finally { renderer.setRenderTarget(target); }
  composer.addPass(PP.scene);
  PP.gtao = new GTAOPass(G.scene, G.camera, w, h);
  { const ss = PP.gtao.setSize.bind(PP.gtao); PP.gtao.setSize = (a, b) => ss(Math.ceil(a * 0.5), Math.ceil(b * 0.5)); PP.gtao.setSize(w, h); }
  PP.gtao.updateGtaoMaterial({ radius: 0.7, distanceExponent: 1.4, thickness: 1.4, scale: 1.1, samples: 8, distanceFallOff: 1, screenSpaceRadius: false });
  PP.gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, radiusExponent: 1.5, rings: 2, samples: 12 });
  PP.gtao.blendIntensity = 0.9;
  // The normals pass follows the world pass with the same camera. Its
  // unlit material needs neither another shadow map nor another transform walk.
  const normals=PP.gtao.renderOverride;
  PP.gtao.renderOverride=function(r,...args){
    const map=r.shadowMap,scene=this.scene;
    const auto=map.autoUpdate,dirty=map.needsUpdate,matrices=scene.matrixWorldAutoUpdate;
    map.autoUpdate=false;map.needsUpdate=false;scene.matrixWorldAutoUpdate=false;
    try{return normals.call(this,r,...args);}
    finally{map.autoUpdate=auto;map.needsUpdate=dirty;scene.matrixWorldAutoUpdate=matrices;}
  };
  // Cutout spruce cards and translucent effects would become opaque quads.
  // Record only objects hidden for this pass; leave inactive chapters alone.
  const omitted=[];
  PP.gtao.overrideVisibility = function () {
    this.scene.traverseVisible(o=>{
      const m=o.material;
      if(o.isPoints||o.isLine||m&&(m.transparent||m.alphaTest>0)){
        o.visible=false;omitted.push(o);
      }
    });
    for(const o of PP.noAO)if(o.visible){o.visible=false;omitted.push(o);}
  };
  PP.gtao.restoreVisibility = function () {
    for(const o of omitted)o.visible=true;
    omitted.length=0;
  };
  composer.addPass(PP.gtao);
  PP.vm = new ViewmodelPass(getVM); composer.addPass(PP.vm);
  PP.bloom = new Glow();
  composer.addPass(PP.bloom);
  PP.output = new ShaderPass(PP.bloom.output); composer.addPass(PP.output);
  PP.film = new ShaderPass(FILM); composer.addPass(PP.film);
  // The film pass writes only to the display. Without AO there are then
  // exactly two swaps: linear HDR -> the tone-mapped sRGB intermediate.
  PP.film.needsSwap=false;
  PP.composer = composer;
  applyPost(Q);
  return PP;
}

export function applyPost(Q) {
  if (!PP.composer) return;
  PP.gtao.enabled = !!Q.ao;
  PP.bloom.quality(Q.name);
  G.quality = Q.name;
  PP.film.uniforms.uGrain.value = Q.name === 'low' ? 0.01 : 0.017;
  PP.film.uniforms.uSharp.value = Q.name === 'low' ? 0.065 : Q.name === 'medium' ? 0.14 : 0.18;
  const rt=PP.scene.rt, samples=Q.msaa || 0;
  const packed=Q.name==='medium' && packedWorld(G.renderer,samples);
  const format=packed?THREE.RGBFormat:THREE.RGBAFormat;
  if(rt.samples!==samples || rt.texture.format!==format) {
    rt.dispose();rt.samples=samples;
    rt.texture.format=format;
    rt.texture.internalFormat=packed?'R11F_G11F_B10F':null;
  }
  // AO needs both HDR buffers. Otherwise the second one only holds the
  // display-referred image and has no depth consumer.
  const c=PP.composer, dst=c.renderTarget2, type=Q.ao?THREE.HalfFloatType:THREE.UnsignedByteType;
  if(dst.texture.type!==type) {
    dst.dispose();
    dst.texture.type=type;
    dst.depthBuffer=!!Q.ao;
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

export function renderPost(dt, low, slow) {
  const u = PP.film.uniforms;
  u.uPixel.value.set(1/PP.scene.width, 1/PP.scene.height);
  u.uLow.value = low; u.uSlow.value = slow;
  PP.output.uniforms.toneMappingExposure.value=G.renderer.toneMappingExposure;
  PP.composer.render(dt);
}
