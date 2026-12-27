// Single scattering near the camera. March in sun-shadow space so an
// occluder outside the visible frame can still split a shaft. Distances
// use eye metres, including in vehicles and on the moving railway.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

import { IN } from './indoor.js';
import { cloudLight,transmission } from './cloud-filter.js';
const march=`
  ${transmission}
  varying vec2 vUv;
  uniform highp sampler2D zBuf;
  uniform highp sampler2DShadow umbra;
  uniform vec2 scenePixels;
  uniform mat4 eyeToLight,projectionInv;
  uniform vec3 toward;
  uniform int steps,roomCount;
  uniform mat4 eyeToWorld;
  uniform vec3 roomMin[4],roomMax[4];
  // The outdoor snow fog stops at the opening, even when looking into
  // the workshop from outside. Intersect each ray once, not each step.
  void indoorSpans(vec3 ray,out vec4 enter,out vec4 leave){
    vec3 p=eyeToWorld[3].xyz,d=mat3(eyeToWorld)*ray;
    vec3 inv=mix(vec3(-1.),vec3(1.),step(vec3(0.),d))/max(abs(d),vec3(.000001));
    enter=vec4(1.e4);leave=-enter;
    for(int i=0;i<4;i++){
      if(i>=roomCount)break;
      vec3 a=(roomMin[i]-p)*inv,b=(roomMax[i]-p)*inv;
      vec3 lo=min(a,b),hi=max(a,b);
      enter[i]=max(max(lo.x,lo.y),lo.z);
      leave[i]=min(min(hi.x,hi.y),hi.z);
    }
  }
  void main(){
    ivec2 pixel=ivec2(clamp(floor(vUv*scenePixels),vec2(0.),scenePixels-1.));
    float z=texelFetch(zBuf,pixel,0).x;
    vec4 h=projectionInv*vec4((vec2(pixel)+.5)/scenePixels*2.-1.,z*2.-1.,1.);
    vec3 ray=normalize(h.xyz);
    float reach=min(33.,max(.0,length(h.xyz)/max(1.e-7,h.w)-.035));
    vec3 eye=eyeToLight[3].xyz;
    vec3 slope=mat3(eyeToLight)*ray;
    float facing=max(0.,dot(toward,ray));
    // Forward lobe in ice fog and a broader contribution from snow.
    float phase=.031+.076*pow(facing,7.)+.187*pow(facing,33.);
    float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    float spacing=reach/float(steps);
    float lit=0.,blocked=0.,beam=1.;
    vec4 enter=vec4(0.),leave=vec4(0.);
    if(roomCount>0)indoorSpans(ray,enter,leave);
    // Integrate only as far as the first solid. No screen-space spreading
    // across tree silhouettes and no samples from beyond the light frustum.
    for(int i=0;i<steps;i++){
      float t=(float(i)+jitter)*spacing;
      vec3 p=eye+slope*t;
      vec2 room=.5-abs(p.xy-.5);
      float border=min(room.x,room.y);
      if(border<.0)break;
      float visibility=texture(umbra,p-vec3(0.,0.,.000057));
      float w=smoothstep(0.,.094,border)*(1.-smoothstep(.0,4.,t)*.219)
             /(1.+.00162*t*t);
      if(roomCount>0){
        // Fraction of this interval in sheltered air. Use the largest
        // overlap so two adjoining rooms never subtract the same fog twice.
        float lo=float(i)*spacing;
        vec4 cut=min(leave,vec4(lo+spacing))-max(enter,vec4(lo));
        float inside=max(max(cut.x,cut.y),max(cut.z,cut.w));
        w*=1.-.729*clamp(inside/max(.00001,spacing),0.,1.);
      }
      if((i&3)==0)beam=overhead(p.xy+1.5*slope.xy*spacing);
      lit+=w*visibility*beam;
      blocked+=w*(1.-visibility);
    }
    gl_FragColor=vec4(phase*lit*spacing*.052,reach,blocked*spacing*.052,1.);
  }`;

// Viewport sizes may be odd and the depth target larger than the viewport.
// Bilateral reconstruction preserves the edge of a wall or car hood. Reject
// any ray that travels much farther than this full-resolution pixel.
export const volumeResolve=`
  uniform sampler2D inScatter;
  uniform vec4 scattering;
  vec3 sunlightInAir(vec3 base,vec2 uv,float depth,vec2 rayScale){
    if(scattering.w<=.0001)return base;
    float limit=min(33.,depth*length(vec3((uv*2.-1.)*rayScale,1.)));
    ivec2 size=textureSize(inScatter,0);
    vec2 pixel=uv*vec2(size)-.5,f=fract(pixel);
    ivec2 origin=ivec2(floor(pixel));
    vec3 sum=vec3(0.,0.,.026);
    float k=1./(.29+.076*limit);
    for(int y=0;y<2;y++)for(int x=0;x<2;x++){
      ivec2 d=ivec2(x,y),p=clamp(origin+d,ivec2(0),size-1);
      vec3 q=texelFetch(inScatter,p,0).rgb;
      vec2 axis=mix(1.-f,f,vec2(d));
      float dz=(q.y-limit)*k;
      sum+=vec3(q.x,q.z,1.)*axis.x*axis.y/(1.+dz*dz);
    }
    vec2 amount=sum.xy/sum.z*scattering.w;
    float bright=dot(base,vec3(.21,.71,.08));
    float veil=1.-.86*smoothstep(.19,1.25,bright);
    vec3 shaded=base*(1.-.103*amount.y);
    return shaded+scattering.rgb*(amount.x*veil);
  }`;

export function volumeBindings(){
  return {inScatter:{value:null},scattering:{value:new THREE.Vector4(0,0,0,0)}};
}

export class SunVolume {
  constructor(air){
    this.air=air;
    this.rt=new THREE.WebGLRenderTarget(1,1,{
      type:THREE.HalfFloatType,format:THREE.RGBAFormat,depthBuffer:false,
      magFilter:THREE.NearestFilter,minFilter:THREE.NearestFilter,
    });
    this.rt.texture.name='Local sunlight in snow';
    this.march=new THREE.ShaderMaterial({
      name:'Snow in the light frustum',
      uniforms:{cloudLight:{value:cloudLight},zBuf:air.zBuf,projectionInv:air.projectionInv,scenePixels:air.scenePixels,
        roomCount:IN.u.uInN,roomMin:IN.u.uInMin,roomMax:IN.u.uInMax,eyeToWorld:{value:new THREE.Matrix4()},
        eyeToLight:{value:new THREE.Matrix4()},umbra:{value:null},
        toward:{value:new THREE.Vector3()},steps:{value:36}},
      toneMapped:false,depthWrite:false,depthTest:false,
      vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:march,
    });
    this.quad=new FullScreenQuad(this.march);
    this.factor=4;this.enabled=false;this.gain=1;
  }
  setSize(w,h){
    this.width=w;this.height=h;
    this.rt.setSize(Math.ceil(w/this.factor),Math.ceil(h/this.factor));
  }
  quality(name){
    this.enabled=name!=='low';this.factor=name==='high'?4:6;
    this.march.uniforms.steps.value=name==='high'?36:22;
    if(this.width)this.setSize(this.width,this.height);
  }
  render(renderer,world,camera,thermal,prime=false){
    const {sun,sky}=world,shadow=sun.shadow,depth=shadow.map?.depthTexture;
    const u=this.march.uniforms,combined=this.air.scattering.value;
    combined.w=0;
    // The initial ride has a valid shadow map but no daylight. A single
    // zero-gain draw during staging primes the actual depth + PCF path.
    const lit=sky.visible&&sun.intensity>=.012;
    if(!this.enabled||!this.gain||thermal||(!prime&&!lit)||!sun.castShadow||
       !sun.visible||!depth?.compareFunction||!renderer.shadowMap.enabled)return;
    const night=sky.material.uniforms.uNight.value;
    const glow=.47*sun.intensity*(1-.38*night)*Math.min(1.24,.44+world.fogDensity*43.);
    combined.set(sun.color.r,sun.color.g,sun.color.b,lit?glow*this.gain:0);
    u.umbra.value=depth;
    u.toward.value.copy(world.sunDir).transformDirection(camera.matrixWorldInverse);
    u.eyeToLight.value.multiplyMatrices(shadow.matrix,camera.matrixWorld);
    u.eyeToWorld.value.copy(camera.matrixWorld);
    this.air.inScatter.value=this.rt.texture;
    renderer.setRenderTarget(this.rt);
    this.quad.render(renderer);
  }
  dispose(){
    this.rt.dispose();this.quad.dispose();this.march.dispose();
  }
}
