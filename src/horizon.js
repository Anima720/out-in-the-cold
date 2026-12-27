// Contact shading from the opaque world depth. Work on the active viewport
// inside the (potentially larger) MSAA target. The weapon, air and soft
// particles are drawn afterwards and never participate in the depth search.
import * as THREE from 'three';
import { IncidentLights } from './incident.js';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

const vertexShader = 'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
function layer(format,bounce) {
  const rt=new THREE.WebGLRenderTarget(1,1,{
    count:bounce?2:1,
    type:THREE.HalfFloatType,format,depthBuffer:false,
    minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,
  });
  // One extra colour plane only at high quality. Square-root encoding
  // preserves low light at 8 bits without another scene draw.
  if(bounce){
    rt.textures[1].type=THREE.UnsignedByteType;
    rt.textures[1].format=THREE.RGBAFormat;
    rt.textures[1].name='Reflected diffuse';
  }
  return rt;
}
function screen(name,uniforms,fragmentShader) {
  return new THREE.ShaderMaterial({name,uniforms,vertexShader,fragmentShader,
    toneMapped:false,depthTest:false,depthWrite:false});
}

const search = `
  uniform highp sampler2D zBuf,lit;
  layout(location=1) out highp vec4 returnedLight;
  uniform mat4 projectionInv;
  uniform vec2 scenePixels;
  uniform bool fine;
  uniform vec4 sunRay,lamps[4],rangeInv;
  uniform int activeLamps;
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
  // Only the visible lip of a horizon returns light to the receiver.
  // Keep one fetch per half slice. Reading the *same* depth and colour
  // texel keeps sky and distant windows from bleeding across silhouettes.
  vec3 radiance(ivec2 p,ivec2 delta,float weight){
    if(weight<=.002)return vec3(0.);
    vec3 col=max(vec3(0.),texelFetch(lit,clamp(p+delta,ivec2(0),ivec2(scenePixels)-1),0).rgb);
    // A small emissive bulb cannot illuminate an entire hemisphere.
    float peak=max(col.r,max(col.g,col.b));
    return col*(weight/(1.+peak*1.38));
  }
  // Project a short ray toward a real emitter. Reject a silhouette that
  // would require a blocker thicker than the ray's travel. Never let a
  // surface behind a bulb shadow an object in front of it.
  float shortRay(ivec2 p,vec3 ray,float depth,vec2 pitch,float jitter,vec3 dir,float reach){
    vec2 slope=(dir.xy+ray.xy*dir.z)/pitch;
    float bias=max(.0045,pitch.y*depth*.83);
    float shadow=0.;
    for(int i=0;i<6;i++){
      float u=(float(i)+.61+.39*jitter)/6.;
      float dist=bias*2.+reach*u*u;
      if(dist>=reach)break;
      float expected=depth-dir.z*dist;
      if(expected<.06)break;
      ivec2 q=p+ivec2(round(slope*(dist/expected)));
      if(any(lessThan(q,ivec2(0)))||any(greaterThanEqual(q,ivec2(scenePixels))))break;
      float gap=expected-metres(q);
      float hit=smoothstep(bias,bias*2.7,gap)*(1.-smoothstep(.066+dist*.135,.16+dist*.18,gap));
      shadow=max(shadow,hit*(1.-u*u*.74));
    }
    return shadow;
  }
  float contactShade(ivec2 p,vec3 n,vec3 ray,float depth,vec2 pitch,float jitter){
    if(depth>31.)return 0.;
    float facing=dot(n,sunRay.xyz);
    float direct=0.;
    if(sunRay.w>=.01&&facing>.045){
      direct=shortRay(p,ray,depth,pitch,jitter,sunRay.xyz,.81)
        *smoothstep(.045,.3,facing)*(1.-smoothstep(19.,31.,depth))*sunRay.w;
    }
    if(activeLamps<1||depth>22.)return .38*direct;
    // Integrate overlapping lights rather than switching a single key
    // between adjacent work lamps. An unobstructed fill softens a shadow.
    float blocked=0.,total=0.;
    for(int i=0;i<4;i++){
      if(i>=activeLamps)break;
      vec3 off=lamps[i].xyz-depth*ray;
      float d2=dot(off,off),x=d2*rangeInv[i];
      if(x>=1.||d2<.0025)continue;
      vec3 dir=off*inversesqrt(d2);
      float energy=max(0.,dot(n,dir))*lamps[i].w/(.18+d2);
      float att=1.-x*x;
      energy*=att*att;
      if(energy<=.038)continue;
      total+=energy;
      blocked+=energy*smoothstep(.038,.19,energy)*
        shortRay(p,ray,depth,pitch,fract(jitter+.375),dir,min(.89,sqrt(d2)*.93));
    }
    float v=1.-smoothstep(14.,22.,depth);
    float key=.4+sunRay.w*1.25;
    return (.38*direct*key+.61*blocked*v)/(key+total*v);
  }
  void main(){
    returnedLight=vec4(0.);
    ivec2 p=min(ivec2(vUv*scenePixels),ivec2(scenePixels)-1);
    float depth=metres(p);
    if(depth>=68. || any(lessThan(scenePixels,vec2(3.)))){
      gl_FragColor=vec4(0.,min(depth,80.),0.,0.); return;
    }
    vec2 pitch=2.*vec2(projectionInv[0][0],projectionInv[1][1])/scenePixels;
    vec3 ray=vec3((vec2(p)+.5-scenePixels*.5)*pitch+projectionInv[3].xy,-1.);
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
    vec3 indirect=vec3(0.);
    for(int i=0;i<4;i++){
      if(!fine&&i==3)break;
      vec2 nearH=vec2(0.),farH=vec2(0.);
      ivec2 plus=ivec2(0),minus=ivec2(0);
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
        vec2 cover=(h-.077)*max(vec2(0.),1.-dd*.428);
        if(cover.x>farH.x)plus=d;
        if(cover.y>farH.y)minus=-d;
        farH=max(farH,cover);
      }
      if(fine)indirect+=radiance(p,plus,farH.x)+radiance(p,minus,farH.y);
      sum+=vec2(nearH.x+nearH.y,farH.x+farH.y);
      dir=rot*dir;
    }
    sum*=fine?.125:.16666667;
    float trust=(1.-smoothstep(5.,14.,jump/pixel))*(1.-smoothstep(28.,68.,depth));
    if(fine) returnedLight=vec4(sqrt(indirect*(.125*trust)),1.);
    float ao=dot(sum,vec2(.71,.97));
    float contact=fine?contactShade(p,n,ray,depth,pitch,phi):0.;
    gl_FragColor=vec4(min(.81,ao+contact*(1.-ao))*trust,depth,n.xy);
  }`;

const filter = `
  uniform highp sampler2D rawAO,rawLight;
  uniform bool fine;
  layout(location=1) out highp vec4 returnedLight;
  vec3 gather(ivec2 p){
    vec3 x=texelFetch(rawLight,p,0).rgb;
    return x*x;
  }
  void main(){
    ivec2 p=ivec2(gl_FragCoord.xy), bound=textureSize(rawAO,0)-1;
    vec4 mid=texelFetch(rawAO,p,0);
    vec2 result=vec2(mid.x,1.)*1.6;
    vec3 indirect=fine?gather(p)*1.6:vec3(0.);
    // Bilateral weights keep feet and rail edges separate from the snow.
    float inv=1./(.009+.009*mid.y);
    for(int j=-1;j<=1;++j)for(int i=-1;i<=1;++i){
      if(i==0 && j==0)continue;
      ivec2 xy=clamp(p+ivec2(i,j),ivec2(0),bound);
      vec4 q=texelFetch(rawAO,xy,0);
      vec2 dn=mid.zw-q.zw;
      float dz=(mid.y-q.y)*inv;
      float k=1./(1.+dz*dz+7.*dot(dn,dn));
      result+=vec2(q.x,1.)*k;
      if(fine)indirect+=gather(xy)*k;
    }
    gl_FragColor=vec4(result.x/result.y,mid.y,0.,1.);
    returnedLight=vec4(sqrt(indirect/result.y),1.);
  }`;

// Four bilateral taps at native scene resolution, folded into the existing
// world resolve. With no matching depth, leave a disoccluded pixel unshaded.
export const resolveAO = `
  uniform highp sampler2D contact,reflected;
  uniform bool shade,bounce;
  vec4 contactAt(vec2 uv,float z){
    if(z>=68.)return vec4(0.);
    ivec2 size=textureSize(contact,0);
    vec2 p=uv*vec2(size)-.5, f=fract(p);
    ivec2 base=ivec2(floor(p));
    float inv=1./(.008+.006*z);
    vec2 result=vec2(0.,.035);
    vec3 indirect=vec3(0.);
    for(int j=0;j<2;++j)for(int i=0;i<2;++i){
      ivec2 cell=ivec2(i,j);
      ivec2 xy=clamp(base+cell,ivec2(0),size-1);
      vec2 q=texelFetch(contact,xy,0).rg;
      float dz=(q.y-z)*inv;
      vec2 w=mix(1.-f,f,vec2(cell));
      float k=w.x*w.y/(1.+dz*dz);
      result+=vec2(q.x,1.)*k;
      if(bounce){
        vec3 x=texelFetch(reflected,xy,0).rgb;
        indirect+=k*x*x;
      }
    }
    return vec4(result.x,indirect)/result.y;
  }
  vec3 diffuseReturn(vec3 c,vec4 light,float amount){
    // The scene target is linear HDR. Limit returned energy by the
    // receiver's own reflectance, preserving paint colour and true black.
    vec3 albedo=min(vec3(.78),c/(.097+dot(c,vec3(.25,.65,.10))));
    return amount*albedo*light.yzw*.76;
  }`;

export class HorizonAO {
  constructor(air,rg) {
    this.format=rg?THREE.RGFormat:THREE.RGBAFormat;
    this.raw=layer(THREE.RGBAFormat,true);
    this.filtered=layer(this.format,true);
    this.incident=new IncidentLights();
    this.gtaoMaterial=screen('Contact horizons',{
      ...this.incident.uniforms,
      zBuf:air.zBuf,lit:air.t||air.source,projectionInv:air.projectionInv,scenePixels:air.scenePixels,
      fine:{value:true},sunRay:{value:new THREE.Vector4()},
    },search);
    this.pdMaterial=screen('Contact denoise',{
      rawAO:{value:this.raw.texture},rawLight:{value:this.raw.textures[1]},
      fine:this.gtaoMaterial.uniforms.fine,
    },filter);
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
    this.incident.reset();
    // A low-quality direct draw skips the AO pass entirely. Drop any
    // references to the former targets here, even on that path.
    this.air.shade.value=this.air.bounce.value=false;
    this.air.contact.value=this.air.reflected.value=null;
    const fine=name==='high',mode=this.gtaoMaterial.uniforms.fine;
    if(mode.value!==fine){
      mode.value=fine;
      this.raw.dispose();this.filtered.dispose();
      this.raw=layer(THREE.RGBAFormat,fine);
      this.filtered=layer(this.format,fine);
      this.pdMaterial.uniforms.rawAO.value=this.raw.texture;
      this.pdMaterial.uniforms.rawLight.value=this.raw.textures[1]||null;
    }
    this.factor=name==='high'?2:3;
    if(this.width)this.setSize(this.width,this.height);
  }
  render(r,camera,sunDir,power,amount,scene,section){
    const active=this.enabled && amount>0;
    this.air.shade.value=active;
    this.air.bounce.value=active&&this.gtaoMaterial.uniforms.fine.value;
    this.air.reflected.value=this.air.bounce.value?this.filtered.textures[1]:null;
    this.air.occlusion.value=amount;
    this.air.contact.value=active?this.filtered.texture:null;
    if(!active){this.incident.reset();return;}
    this.incident.sample(this.air.bounce.value?scene:null,camera,section,this.air.worldScale?.value);
    this.sun.copy(sunDir).transformDirection(camera.matrixWorldInverse);
    this.gtaoMaterial.uniforms.sunRay.value.set(this.sun.x,this.sun.y,this.sun.z,power);
    this.quad.material=this.gtaoMaterial;
    r.setRenderTarget(this.raw); this.quad.render(r);
    this.quad.material=this.pdMaterial;
    r.setRenderTarget(this.filtered); this.quad.render(r);
  }
  dispose(){
    this.incident.reset();
    this.raw.dispose();this.filtered.dispose();
    this.gtaoMaterial.dispose();this.pdMaterial.dispose();this.quad.dispose();
  }
}
