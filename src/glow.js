// A compact light pyramid. Each step integrates four bilinear footprints.
// Fold the smaller images back into the next level before the ACES transform.
import * as THREE from 'three';
import { gearUniforms,gearContact,closeLens } from './optic-contact.js';
import { Pass, FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

const vertexShader = 'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
function layer(packed) {
  // The light pyramid is non-negative, opaque and never multisampled.
  return new THREE.WebGLRenderTarget(4,4,{
    type:THREE.HalfFloatType,depthBuffer:false,stencilBuffer:false,
    format:packed?THREE.RGBFormat:THREE.RGBAFormat, internalFormat:packed?'R11F_G11F_B10F':null,
  });
}
function screen(uniforms,fragmentShader) {
  return new THREE.ShaderMaterial({uniforms,vertexShader,fragmentShader,toneMapped:false,depthTest:false,depthWrite:false});
}
export class Glow extends Pass {
  constructor(packed=false) {
    super();
    this.needsSwap=false;
    this.factor=2;
    this.levels=5;
    this.down=Array.from({length:5},()=>layer(packed));
    this.up=Array.from({length:4},()=>layer(packed));
    this.step=screen({
      src:{value:null},base:{value:null},px:{value:new THREE.Vector2()},
      extract:{value:false},merge:{value:false},
    },`
    varying vec2 vUv;
    uniform sampler2D src,base;
    uniform vec2 px;
    uniform bool extract,merge;
    void main(){
      vec2 d=vec2(px.x,-px.y);
      vec3 c=.25*(texture2D(src,vUv+px).rgb+texture2D(src,vUv-px).rgb
                 +texture2D(src,vUv+d).rgb+texture2D(src,vUv-d).rgb);
      if (extract) {
        // One invalid HDR sample can poison every successive level of
        // the blur pyramid. Keep a bad edge local to its original pixel.
        if (any(isnan(c)) || any(isinf(c))) c=vec3(0.);
        // Scatter the excess radiance only. A broad patch of snow just
        // above white must not contribute its entire energy a second time.
        float peak=max(c.r,max(c.g,c.b));
        float l=max(dot(c,vec3(.23,.68,.09)),.52*peak);
        float excess=max(0.,l-.88);
        float shoulder=6.8/(6.8+max(0.,l-2.1));
        c*=excess*excess*shoulder/(max(l,.001)*(excess+.32));
      }
      if (merge) c=mix(texture2D(base,vUv).rgb,c,.7);
      gl_FragColor=vec4(c,1.);
    }`);
    this.quad=new FullScreenQuad(this.step);
    this.output=screen({
      ...gearUniforms(),
      tDiffuse:{value:null},halation:{value:this.up[0].texture},gain:{value:.72},toneMappingExposure:{value:1},
    },`
      #include <tonemapping_pars_fragment>
      uniform sampler2D tDiffuse,halation;
      uniform float gain;
      varying vec2 vUv;
      ${gearContact}
      ${closeLens}
      void main(){
        vec3 c=texture2D(tDiffuse,vUv).rgb;
        if(any(isnan(c)) || any(isinf(c))) c=vec3(0.);
        c=carriedImage(tDiffuse,c);
        if(gain>0.) c+=texture2D(halation,vUv).rgb*(gain*vec3(1.,.98,.95));
        // A fixed, luminance-driven toe keeps the mine's timber legible.
        // Black stays black; a muzzle flash cannot change exposure elsewhere.
        c=max(c,vec3(0.));
        float l=dot(c,vec3(.2126,.7152,.0722))*toneMappingExposure;
        float lift=1.+.24/(1.+35.*l);
        vec3 mapped=ACESFilmicToneMapping(c*lift);
        mapped+=(1.-mapped)*c*(.19*toneMappingExposure/(1.+38.*l));
        gl_FragColor=sRGBTransferOETF(vec4(mapped,1.));
      }`);
  }
  setSize(w,h) {
    this.width=w; this.height=h;
    w=Math.max(1,Math.ceil(w/this.factor)); h=Math.max(1,Math.ceil(h/this.factor));
    for(let i=0;i<this.down.length;i++){
      this.down[i].setSize(w,h); this.up[i]?.setSize(w,h);
      w=Math.max(1,Math.ceil(w/2)); h=Math.max(1,Math.ceil(h/2));
    }
  }
  quality(name) {
    this.enabled=name!=='low';
    this.output.uniforms.gain.value=this.enabled ? .72 : 0;
    this.levels=name==='high'?5:4;
    const f=name==='high'?2:3;
    if(this.factor!==f){ this.factor=f; this.setSize(this.width,this.height); }
  }
  render(r,write,read) {
    const u=this.step.uniforms;
    let src=read;
    u.merge.value=false; u.base.value=read.texture;
    for(let i=0;i<this.levels;i++) {
      const target=this.down[i];
      u.src.value=src.texture; u.extract.value=i===0;
      // On the bright extraction level integrate contiguous source
      // footprints. Wider taps here flicker on moving subpixel sparks.
      const radius=i===0?(this.factor===2 ? .25 : .32):.48;
      u.px.value.set(radius/target.width,radius/target.height);
      r.setRenderTarget(target); this.quad.render(r); src=target;
    }
    u.merge.value=true;
    for(let i=this.levels-2;i>=0;i--){
      const target=this.up[i];
      u.src.value=src.texture; u.base.value=this.down[i].texture;
      u.px.value.set(.86/src.width,.86/src.height);
      r.setRenderTarget(target); this.quad.render(r); src=target;
    }
  }
  dispose(){
    for(const t of [...this.down,...this.up]) t.dispose();
    this.step.dispose(); this.quad.dispose(); this.output.dispose();
  }
}
