// The weapon lives in its own camera at a different field of view and
// near plane. Use its actual depth after clearDepth, never the world depth.
// No extra geometry pass: the viewmodel's existing depth attachment is sampled
// in the final HDR resolve. This also keeps the outer sight aperture clear.
import { THREE } from './core.js';

export function gearUniforms(){
  return {gearDepth:{value:null},gear:{value:new THREE.Vector4()}};
}

export function setGear(u,depth,cam,h,strength){
  u.gearDepth.value=cam?depth:null;
  if(!cam||strength<=0){u.gear.value.w=0;return;}
  const p=cam.projectionMatrixInverse.elements;
  u.gear.value.set(p[11]*2,p[15]-p[11],p[5]*2/h,strength);
}

export const gearContact=`
  uniform highp sampler2D gearDepth;
  uniform vec4 gear;
  float nearZ(ivec2 p){return 1./(gear.x*texelFetch(gearDepth,p,0).r+gear.y);}
  vec3 gearOffset(ivec2 p,ivec2 k,ivec2 edge,vec3 ray,float mid){
    ivec2 q=clamp(p+k,ivec2(0),edge);
    float z=nearZ(q);
    return ray*(z-mid)+vec3(vec2(q-p)*(gear.z*z),0.);
  }
  float gearShade(ivec2 p,float z){
    ivec2 edge=textureSize(gearDepth,0)-1;
    vec3 ray=vec3((vec2(p)-.5*vec2(edge))*gear.z,-1.);
    vec3 l=gearOffset(p,ivec2(-1,0),edge,ray,z),r=gearOffset(p,ivec2(1,0),edge,ray,z);
    vec3 b=gearOffset(p,ivec2(0,-1),edge,ray,z),t=gearOffset(p,ivec2(0,1),edge,ray,z);
    vec3 x=abs(l.z)<abs(r.z)?-l:r,y=abs(b.z)<abs(t.z)?-b:t;
    float pitch=gear.z*z, jump=max(abs(x.z),abs(y.z))/pitch;
    if(jump>11.)return 0.;
    vec3 n=cross(x,y);
    n*=inversesqrt(max(dot(n,n),1.e-22));
    float small=clamp(.0023/pitch,1.8,5.2),large=clamp(.012/pitch,4.2,23.);
    float shade=0.;
    // Six fixed azimuths, probing both sides of ridges on rails, grooves,
    // magazine lips, finger joints and the recesses of the eyepiece.
    vec2 d=vec2(.9659258,.258819);
    for(int i=0;i<6;i++){
      vec3 a=gearOffset(p,ivec2(round(d*small)),edge,ray,z);
      vec3 b2=gearOffset(p,ivec2(round(d*large)),edge,ray,z);
      vec2 dd=vec2(dot(a,a),dot(b2,b2));
      vec2 h=vec2(dot(a,n),dot(b2,n))*inversesqrt(dd+vec2(.00000006));
      h=max(vec2(0.),h-.065)*max(vec2(0.),1.-dd*vec2(3200.,426.));
      shade+=max(h.x,h.y)+.31*min(h.x,h.y);
      d=mat2(.5,.8660254,-.8660254,.5)*d;
    }
    return min(.62,shade*.204)*(1.-smoothstep(4.,11.,jump));
  }
  vec3 nearSurface(vec3 c){
    if(gear.w<=0.)return c;
    ivec2 p=ivec2(gl_FragCoord.xy);
    float z=nearZ(p);
    if(z>=2.)return c;
    float ao=gearShade(p,z)*gear.w;
    float emitted=smoothstep(.35,1.28,max(c.r,max(c.g,c.b)));
    return c*(1.-ao*(1.-emitted)*vec3(1.,.977,.93));
  }
`;
