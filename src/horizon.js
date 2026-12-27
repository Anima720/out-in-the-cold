// Contact shading from the opaque world depth. Work on the active viewport
// inside the (potentially larger) MSAA target. The weapon, air and soft
// particles are drawn afterwards and never participate in the depth search.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

const vertexShader = 'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
function layer(format) {
  return new THREE.WebGLRenderTarget(1,1,{
    type:THREE.HalfFloatType,format,depthBuffer:false,
    minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,
  });
}
function screen(name,uniforms,fragmentShader) {
  return new THREE.ShaderMaterial({name,uniforms,vertexShader,fragmentShader,
    toneMapped:false,depthTest:false,depthWrite:false});
}

const search = `
  uniform highp sampler2D zBuf;
  uniform mat4 projectionInv;
  uniform vec2 scenePixels;
  uniform bool fine;
  uniform vec4 sunRay;
  varying vec2 vUv;
  // Fetch signed offsets in view space. Use exact texel centres for both
  // the visibility test and the tangent plane, including at odd resolutions.
  float metres(ivec2 pixel){
    float z=texelFetch(zBuf,pixel,0).x;
    return 1./(projectionInv[2][3]*(2.*z-1.)+projectionInv[3][3]);
  }
  vec3 offsetAt(ivec2 p,ivec2 stepPx,vec2 pitch,vec3 ray,float depth){
    ivec2 q=clamp(p+stepPx,ivec2(0),ivec2(scenePixels)-1);
    float z=metres(q);
    return ray*(z-depth)+vec3(vec2(q-p)*pitch*z,0.);
  }
  // Very short contact rays fill the gap left by the sun's depth bias.
  // Sample along the projected 3D ray. Reject a depth discontinuity that
  // would require a blocker thicker than the ray's travel.
  float sunContact(ivec2 p,vec3 n,vec3 ray,float depth,vec2 pitch,float jitter){
    float facing=dot(n,sunRay.xyz);
    if(sunRay.w<.01 || facing<.045 || depth>31.)return 0.;
    vec2 slope=(sunRay.xy+ray.xy*sunRay.z)/pitch;
    float bias=max(.006,pitch.y*depth*.83);
    float shadow=0.;
    for(int i=0;i<6;i++){
      float u=(float(i)+.61+.39*jitter)/6.;
      float dist=bias*2.+.81*u*u;
      float expected=depth-sunRay.z*dist;
      if(expected<.06)break;
      ivec2 q=p+ivec2(round(slope*(dist/expected)));
      if(any(lessThan(q,ivec2(0)))||any(greaterThanEqual(q,ivec2(scenePixels))))break;
      float gap=expected-metres(q);
      float hit=smoothstep(bias,bias*2.7,gap)*(1.-smoothstep(.066+dist*.135,.16+dist*.18,gap));
      shadow=max(shadow,hit*(1.-u*u*.74));
    }
    return shadow*smoothstep(.045,.3,facing)*(1.-smoothstep(19.,31.,depth))*sunRay.w;
  }
  void main(){
    ivec2 p=min(ivec2(vUv*scenePixels),ivec2(scenePixels)-1);
    float depth=metres(p);
    if(depth>=68. || any(lessThan(scenePixels,vec2(3.)))){
      gl_FragColor=vec4(0.,min(depth,80.),0.,0.); return;
    }
    vec2 pitch=2.*vec2(projectionInv[0][0],projectionInv[1][1])/scenePixels;
    vec3 ray=vec3((vec2(p)+.5-scenePixels*.5)*pitch,-1.);
    float pixel=pitch.y*depth;
    // Pick the nearer derivative on each side of a silhouette. Thin
    // branches with no continuous neighbours must not blacken the sky.
    vec3 l=offsetAt(p,ivec2(-1,0),pitch,ray,depth);
    vec3 r=offsetAt(p,ivec2( 1,0),pitch,ray,depth);
    vec3 b=offsetAt(p,ivec2(0,-1),pitch,ray,depth);
    vec3 t=offsetAt(p,ivec2(0, 1),pitch,ray,depth);
    vec3 x=abs(l.z)<abs(r.z)?-l:r, y=abs(b.z)<abs(t.z)?-b:t;
    float jump=max(abs(x.z),abs(y.z));
    vec3 n=cross(x,y);
    n*=inversesqrt(max(dot(n,n),1.e-20));
    // Search both the horizon of a broad overhang and the steep contacts
    // within 24 cm. A vehicle's deep shadow does not erase relief at a boot.
    // The pattern repeats in 2 x 2 cells and never changes between frames.
    vec2 cell=mod(floor(gl_FragCoord.xy),2.);
    float phi=dot(cell,vec2(.5,.25));
    float angle=(fine?.78539816:1.04719755)*phi;
    vec2 dir=vec2(cos(angle),sin(angle));
    mat2 rot=fine?mat2(.7071068,.7071068,-.7071068,.7071068):mat2(.5,.8660254,-.8660254,.5);
    float radius=min(fine?108.:71.,1.52/pixel);
    float closeRadius=min(27.,.241/pixel);
    vec2 sum=vec2(0.);
    for(int i=0;i<4;i++){
      if(!fine&&i==3)break;
      vec2 nearH=vec2(0.),farH=vec2(0.);
      for(int j=0;j<4;j++){
        if(!fine&&j==3)break;
        float offset=j==0?1.28+.78*phi:j==1?closeRadius*(.38+phi*.31):
          j==2?radius*(fine?.208+.09*phi:.404+.21*phi):radius*(.544+.26*phi);
        ivec2 d=ivec2(round(dir*max(1.,offset)));
        vec3 a=offsetAt(p,d,pitch,ray,depth);
        vec3 b2=offsetAt(p,-d,pitch,ray,depth);
        vec2 dd=vec2(dot(a,a),dot(b2,b2));
        vec2 h=vec2(dot(a,n),dot(b2,n))*inversesqrt(dd+vec2(.000002));
        nearH=max(nearH,(h-.058)*max(vec2(0.),1.-dd*17.2));
        farH=max(farH,(h-.077)*max(vec2(0.),1.-dd*.428));
      }
      sum+=vec2(nearH.x+nearH.y,farH.x+farH.y);
      dir=rot*dir;
    }
    sum*=fine?.125:.16666667;
    float trust=(1.-smoothstep(5.,14.,jump/pixel))*(1.-smoothstep(28.,68.,depth));
    float ao=dot(sum,vec2(.71,.97));
    float sun=fine?sunContact(p,n,ray,depth,pitch,phi):0.;
    gl_FragColor=vec4(min(.79,ao+sun*.38*(1.-ao))*trust,depth,n.xy);
  }`;

const filter = `
  uniform highp sampler2D rawAO;
  void main(){
    ivec2 p=ivec2(gl_FragCoord.xy), bound=textureSize(rawAO,0)-1;
    vec4 mid=texelFetch(rawAO,p,0);
    vec2 result=vec2(mid.x,1.)*1.6;
    // Bilateral weights keep feet and rail edges separate from the snow.
    float inv=1./(.009+.009*mid.y);
    for(int j=-1;j<=1;++j)for(int i=-1;i<=1;++i){
      if(i==0 && j==0)continue;
      vec4 q=texelFetch(rawAO,clamp(p+ivec2(i,j),ivec2(0),bound),0);
      vec2 dn=mid.zw-q.zw;
      float dz=(mid.y-q.y)*inv;
      result+=vec2(q.x,1.)/(1.+dz*dz+7.*dot(dn,dn));
    }
    gl_FragColor=vec4(result.x/result.y,mid.y,0.,1.);
  }`;

// Four bilateral taps at native scene resolution, folded into the existing
// world resolve. With no matching depth, leave a disoccluded pixel unshaded.
export const resolveAO = `
  uniform highp sampler2D contact;
  uniform bool shade;
  float contactAt(vec2 uv,float z){
    if(z>=68.)return 0.;
    ivec2 size=textureSize(contact,0);
    vec2 p=uv*vec2(size)-.5, f=fract(p);
    ivec2 base=ivec2(floor(p));
    float inv=1./(.008+.006*z);
    vec2 result=vec2(0.,.035);
    for(int j=0;j<2;++j)for(int i=0;i<2;++i){
      ivec2 cell=ivec2(i,j);
      vec2 q=texelFetch(contact,clamp(base+cell,ivec2(0),size-1),0).rg;
      float dz=(q.y-z)*inv;
      vec2 w=mix(1.-f,f,vec2(cell));
      result+=vec2(q.x,1.)*(w.x*w.y/(1.+dz*dz));
    }
    return result.x/result.y;
  }`;

export class HorizonAO {
  constructor(air,rg) {
    this.raw=layer(THREE.RGBAFormat);
    this.filtered=layer(rg?THREE.RGFormat:THREE.RGBAFormat);
    this.gtaoMaterial=screen('Contact horizons',{
      zBuf:air.zBuf,projectionInv:air.projectionInv,scenePixels:air.scenePixels,
      fine:{value:true},sunRay:{value:new THREE.Vector4()},
    },search);
    this.pdMaterial=screen('Contact denoise',{rawAO:{value:this.raw.texture}},filter);
    this.quad=new FullScreenQuad(this.gtaoMaterial);
    this.air=air;
    this.enabled=false;this.factor=2;this.sun=new THREE.Vector3();
  }
  setSize(w,h) {
    this.width=w;this.height=h;
    this.raw.setSize(Math.ceil(w/this.factor),Math.ceil(h/this.factor));
    this.filtered.setSize(this.raw.width,this.raw.height);
  }
  quality(name,enabled) {
    this.enabled=enabled;
    this.gtaoMaterial.uniforms.fine.value=name==='high';
    this.factor=name==='high'?2:3;
    if(this.width)this.setSize(this.width,this.height);
  }
  render(r,camera,sunDir,power,amount){
    const active=this.enabled && amount>0;
    this.air.shade.value=active;
    this.air.occlusion.value=amount;
    this.air.contact.value=active?this.filtered.texture:null;
    if(!active)return;
    this.sun.copy(sunDir).transformDirection(camera.matrixWorldInverse);
    this.gtaoMaterial.uniforms.sunRay.value.set(this.sun.x,this.sun.y,this.sun.z,power);
    this.quad.material=this.gtaoMaterial;
    r.setRenderTarget(this.raw); this.quad.render(r);
    this.quad.material=this.pdMaterial;
    r.setRenderTarget(this.filtered); this.quad.render(r);
  }
  dispose(){
    this.raw.dispose();this.filtered.dispose();
    this.gtaoMaterial.dispose();this.pdMaterial.dispose();this.quad.dispose();
  }
}
