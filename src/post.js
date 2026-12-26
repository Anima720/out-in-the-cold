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
import { airShader } from './atmosphere.js';

export const PP = { composer: null, noAO: [] };

class ScenePass extends Pass {
  constructor(samples) {
    super();
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples });
    this.rt.depthTexture = new THREE.DepthTexture(4, 4);
    this.resolve = airShader(this.rt);
    this.fsq = new FullScreenQuad(this.resolve);
  }
  setSize(w, h) { this.rt.setSize(w, h); }
  render(r, writeBuffer) {
    this.resolve.uniforms.dust.value = G.lvl === 1 && G.quality !== 'low' ? 1 : 0;
    this.resolve.uniforms.flicker.value = G.workLamp ?? 1;
    r.setRenderTarget(this.rt); r.clear(); r.render(G.scene, G.camera);
    r.setRenderTarget(this.renderToScreen ? null : writeBuffer); this.fsq.render(r);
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
  uniforms: { tDiffuse: { value: null }, uT: { value: 0 }, uLow: { value: 0 }, uSlow: { value: 0 }, uCA: { value: 0.065 }, uGrain: { value: 0.018 }, uPixel: {value:new THREE.Vector2()}, uSharp:{value:0} },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uT, uLow, uSlow, uCA, uGrain, uSharp; uniform vec2 uPixel; varying vec2 vUv;
    float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    void main(){
      vec2 c = vUv - .5; float r2 = dot(c, c); vec2 o = c * r2 * uCA * .022 * (1.0 + uSlow * 2.0);
      vec3 col = vec3(texture2D(tDiffuse, vUv + o).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - o).b);
      if(uSharp>0.){
        vec3 n=texture2D(tDiffuse,vUv+vec2(uPixel.x,0.)).rgb;
        vec3 s=texture2D(tDiffuse,vUv-vec2(uPixel.x,0.)).rgb;
        vec3 e=texture2D(tDiffuse,vUv+vec2(0.,uPixel.y)).rgb;
        vec3 w=texture2D(tDiffuse,vUv-vec2(0.,uPixel.y)).rgb;
        vec3 edge=col-(n+s+e+w)*.25;
        col+=clamp(edge*uSharp,vec3(-.028),vec3(.028));
      }
      float l = dot(col, vec3(.2126, .7152, .0722));
      col = mix(col, col * vec3(.9, .98, 1.08), (1.0 - l) * .6);      // cold shadows
      col = mix(col, col * vec3(1.04, 1.0, .96), l * .35);             // faintly warm highlights
      col = mix(vec3(l), col, .92 - uLow * .5 - uSlow * .35);          // slight desaturation (more when hurt / slow-mo)
      col = col * col * (3.0 - 2.0 * col) * .17 + col * .83;            // gentle S-curve
      col *= 1.0 - smoothstep(.16, .85, r2) * (.42 + uSlow * .3);      // vignette
      col += (h(gl_FragCoord.xy + fract(uT) * 917.0) - .5) * uGrain * (1.0 - l * .6);
      gl_FragColor = vec4(col, 1.0);
    }`,
};

export function initPost(renderer, Q, getVM) {
  const pr = PP.ratio = renderer.getPixelRatio();
  const w = innerWidth, h = innerHeight;
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(w * pr, h * pr, { type: THREE.HalfFloatType }));
  composer.setPixelRatio(pr); composer.setSize(w, h);
  PP.scene = new ScenePass(Q.msaa || 0); composer.addPass(PP.scene);
  PP.gtao = new GTAOPass(G.scene, G.camera, w, h);
  { const ss = PP.gtao.setSize.bind(PP.gtao); PP.gtao.setSize = (a, b) => ss(Math.ceil(a * 0.5), Math.ceil(b * 0.5)); PP.gtao.setSize(w * pr, h * pr); }
  PP.gtao.updateGtaoMaterial({ radius: 0.7, distanceExponent: 1.4, thickness: 1.4, scale: 1.1, samples: 8, distanceFallOff: 1, screenSpaceRadius: false });
  PP.gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, radiusExponent: 1.5, rings: 2, samples: 12 });
  PP.gtao.blendIntensity = 0.9;
  // GTAO's override material treats transparent effects and cutout spruce cards as solid rectangles.
  // The pass restores the visibility map after the normal render, including previously hidden actors.
  PP.gtao.overrideVisibility = function () {
    const cache = this._visibilityCache;
    G.scene.traverse(o => {
      cache.set(o, o.visible);
      const m = o.material;
      if (o.isPoints || o.isLine || (m && (m.transparent || m.alphaTest > 0))) o.visible = false;
    });
    for (const o of PP.noAO) o.visible = false;
  };
  composer.addPass(PP.gtao);
  PP.vm = new ViewmodelPass(getVM); composer.addPass(PP.vm);
  PP.bloom = new Glow();
  composer.addPass(PP.bloom);
  PP.output = new ShaderPass(PP.bloom.output); composer.addPass(PP.output);
  PP.film = new ShaderPass(FILM); composer.addPass(PP.film);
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
  PP.film.uniforms.uSharp.value = Q.name === 'low' ? 0 : Q.name === 'medium' ? 0.17 : 0.23;
  if (PP.scene.rt.samples !== (Q.msaa || 0)) { PP.scene.rt.dispose(); PP.scene.rt.samples = Q.msaa || 0; }
}

export function resizePost(renderer) {
  if (!PP.composer) return;
  const w=renderer.domElement.width, h=renderer.domElement.height;
  if (PP.scene.rt.width===w && PP.scene.rt.height===h) return;
  // Three resizes all passes when changing its pixel ratio. Use the exact
  // backing dimensions here to prevent two consecutive reallocations.
  PP.composer.setSize(w/PP.ratio,h/PP.ratio);
}

export function renderPost(dt, low, slow) {
  const u = PP.film.uniforms;
  u.uPixel.value.set(1/PP.scene.rt.width, 1/PP.scene.rt.height);
  u.uT.value += dt; u.uLow.value = low; u.uSlow.value = slow;
  PP.output.uniforms.toneMappingExposure.value=G.renderer.toneMappingExposure;
  PP.composer.render(dt);
}
