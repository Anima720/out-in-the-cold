// A compact light pyramid. Each step integrates four bilinear footprints.
// Fold the smaller images back into the next level before the ACES transform.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

const vertexShader = 'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
function layer() {
  return new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,depthBuffer:false,stencilBuffer:false});
}
function screen(uniforms,fragmentShader) {
  return new THREE.ShaderMaterial({uniforms,vertexShader,fragmentShader,toneMapped:false,depthTest:false,depthWrite:false});
}
export class Glow extends Pass {
  constructor() {
    super();
    this.needsSwap=false;
    this.factor=2;
    this.down=Array.from({length:5},layer);
    this.up=Array.from({length:4},layer);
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
        // Keep the colour in an overexposed flame. Roll the response off
        // gradually instead of letting a single glint flood a whole mip.
        float l=dot(c,vec3(.23,.68,.09));
        float shoulder=7.8/(7.8+max(0.,l-1.72));
        c*=smoothstep(.82,1.42,l)*shoulder;
      }
      if (merge) c=mix(texture2D(base,vUv).rgb,c,.7);
      gl_FragColor=vec4(c,1.);
    }`);
    this.quad=new FullScreenQuad(this.step);
    this.output=screen({
      tDiffuse:{value:null},halation:{value:this.up[0].texture},gain:{value:.86},toneMappingExposure:{value:1},
    },`
      #include <tonemapping_pars_fragment>
      uniform sampler2D tDiffuse,halation;
      uniform float gain;
      varying vec2 vUv;
      void main(){
        vec3 c=texture2D(tDiffuse,vUv).rgb;
        if(gain>0.) c+=texture2D(halation,vUv).rgb*(gain*vec3(1.,.98,.95));
        gl_FragColor=sRGBTransferOETF(vec4(ACESFilmicToneMapping(c),1.));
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
    this.output.uniforms.gain.value=this.enabled ? .9 : 0;
    const f=name==='high'?2:3;
    if(this.factor!==f){ this.factor=f; this.setSize(this.width,this.height); }
  }
  render(r,write,read) {
    const u=this.step.uniforms;
    let src=read;
    u.merge.value=false; u.base.value=read.texture;
    for(let i=0;i<this.down.length;i++) {
      const target=this.down[i];
      u.src.value=src.texture; u.extract.value=i===0;
      // On the bright extraction level integrate contiguous source
      // footprints. Wider taps here flicker on moving subpixel sparks.
      const radius=i===0?(this.factor===2 ? .25 : .32):.48;
      u.px.value.set(radius/target.width,radius/target.height);
      r.setRenderTarget(target); this.quad.render(r); src=target;
    }
    u.merge.value=true;
    for(let i=this.up.length-1;i>=0;i--){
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
