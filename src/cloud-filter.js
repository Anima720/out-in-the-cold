// A second, much wider footprint in the coordinates of the sun's shadow
// camera. Project every point along the light, not vertically onto the ground.
// A roof, a wall and the snow at the end of the same ray agree on irradiance.
import { THREE as T,G } from './core.js';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { pattern,thickness } from './sky-pattern.js';

const span=188,altitude=258;
const white=new T.DataTexture(new Uint8Array([255]),1,1,T.RedFormat);
white.needsUpdate=true;
// A shallow, shared binding for every material clone. Hardware which does
// not cast a sun shadow never samples the collection.
export const cloudLight={map:white,size:.277,weight:0};
export const transmission=`
#ifndef SKY_TRANSFER
#define SKY_TRANSFER
struct AtmosphereSheet { highp sampler2D map; float size; float weight; };
uniform AtmosphereSheet cloudLight;
float overhead(vec2 uv){
  if(cloudLight.weight<=.0)return 1.;
  vec2 p=(uv-.5)*cloudLight.size;
  float w=(1.-smoothstep(.382,.496,max(abs(p.x),abs(p.y))))*cloudLight.weight;
  float t=texture2D(cloudLight.map,p+.5).r;
  // Preserve a diffuse floor in dense cloud. An opening between banks
  // briefly receives more direct energy than the mean overcast light.
  return 1.+w*(t*.649-.438);
}
#endif
`;

const gate=`
  varying vec2 coord;
  uniform vec2 centre,across,up;
  uniform float uT,uPolar,uStormSky;
  uniform highp sampler2D lattice;
  ${pattern}
  void main(){
    vec2 p=centre+across*coord.x+up*coord.y;
    ${thickness}
    gl_FragColor=vec4(through,0.,0.,1.);
  }
`;
const xAxis=new T.Vector3(),yAxis=new T.Vector3();
const initial=new T.Vector2();

export class SkyCover {
  constructor(){
    const rt=this.rt=new T.WebGLRenderTarget(192,192,{
      format:T.RedFormat,type:T.UnsignedByteType,depthBuffer:false,stencilBuffer:false,
      minFilter:T.LinearFilter,magFilter:T.LinearFilter,
    });
    rt.texture.name='Sun / atmospheric transmission';
    this.uniforms={centre:{value:new T.Vector2()},across:{value:new T.Vector2()},up:{value:new T.Vector2()},
      uT:{value:0},uStormSky:{value:0},uPolar:{value:0},lattice:{value:null}};
    this.quad=new FullScreenQuad(new T.ShaderMaterial({
      name:'Light through the polar cloud bank',uniforms:this.uniforms,fragmentShader:gate,
      vertexShader:'varying vec2 coord;void main(){coord=uv-.5;gl_Position=vec4(position.xy,0.,1.);}',
      depthTest:false,depthWrite:false,toneMapped:false,
    }));
    this.strength=1;this.updates=0;this.weight=0;this.valid=false;
  }
  update(r,w,cam,prime){
    const {sky,sun,sunDir:dir}=w,skyU=sky.material.uniforms;
    const {uShift,uT,uPolar,uStormSky,uNight}=skyU;
    this.weight=cloudLight.weight=0;
    if(!uShift||!skyU.lattice)return;
    const h=Math.max(.046,dir.y),distance=G.lvl===2||G.lvl===40?G.s:0;
    const groundX=dir.x/h,groundZ=dir.z/h;
    const world=G.state!=='cine'&&G.state!=='end';
    const project=(v,p,k,z)=>v.set((p.x-p.y*groundX)*k/altitude,
      1.45*(p.z-z-p.y*groundZ)*k/altitude);
    if(world)project(uShift.value,cam.position,1,distance);
    else uShift.value.set(0,0);
    if(!world||!sun.castShadow||!r.shadowMap.enabled||!sun.visible||
      (!prime&&(!sky.visible||sun.intensity<.012)))return;
    const target=sun.target.position,o=sun.shadow.camera;
    const u=this.uniforms;
    project(initial,target,1,distance);
    initial.x+=dir.x/(h+.14);initial.y+=1.45*dir.z/(h+.14);
    cloudLight.size=(o.right-o.left)/span;
    // The light-space origin is snapped in placeSun. With the shutter
    // open, identical optical samples can reuse this single-channel map.
    if(!this.valid||u.uT.value!==uT.value||u.uPolar.value!==uPolar.value||
       u.uStormSky.value!==uStormSky.value||!initial.equals(u.centre.value)||
       u.lattice.value!==skyU.lattice.value||prime){
      xAxis.set(dir.z,0,-dir.x).normalize();yAxis.crossVectors(dir,xAxis);
      project(u.across.value,xAxis,span,0);
      project(u.up.value,yAxis,span,0);
      u.centre.value.copy(initial);
      u.uT.value=uT.value;u.uPolar.value=uPolar.value;
      u.uStormSky.value=uStormSky.value;u.lattice.value=skyU.lattice.value;
      const prev=r.getRenderTarget();
      try{
        r.setRenderTarget(this.rt);this.quad.render(r);
      }finally{r.setRenderTarget(prev);}
      this.updates++;this.valid=true;
    }
    cloudLight.map=this.rt.texture;
    this.weight=cloudLight.weight=this.strength*(1-.58*uNight.value);
  }
  dispose(){
    if(cloudLight.map===this.rt.texture){cloudLight.map=white;cloudLight.weight=0;}
    this.rt.dispose();this.quad.material.dispose();this.quad.dispose();
  }
}
