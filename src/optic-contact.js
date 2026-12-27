// The weapon lives in its own camera at a different field of view and
// near plane. Use its actual depth after clearDepth, never the world depth.
// No extra geometry pass: the viewmodel's existing depth attachment is sampled
// in the final HDR resolve. This also keeps the outer sight aperture clear.
import { THREE,G,smooth } from './core.js';
import { prefs } from './preferences.js';

export function gearUniforms(){
  return {gearDepth:{value:null},gear:{value:new THREE.Vector4()},handLens:{value:new THREE.Vector4()}};
}

export function setGear(u,depth,cam,h,strength){
  u.gearDepth.value=cam?depth:null;
  if(!cam){u.gear.value.w=0;return;}
  const p=cam.projectionMatrixInverse.elements;
  u.gear.value.set(p[11]*2,p[15]-p[11],p[5]*2/h,strength);
}

// The support hand and magazine are close enough to change focus over
// the course of a reload. Measure from the receiver in weapon-camera
// space. No per-frame allocation or readback of GPU depth is needed.
const subject=new THREE.Vector3();
export function setHandLens(u,v,h,thermal){
  const lens=u.handLens.value;
  lens.set(0,0,0,0);
  if(!v?.m?.g?.visible||v.hidden||!v.root?.visible||thermal||G.photo||G.sortie||
     G.state!=='play'||!prefs.focus||G.quality==='low')return;
  const scale=Math.min(1.65,h/1080)*prefs.focus/100*(G.quality==='high'?1:.76);
  const ads=v.adsT||0,check=v.checkMix||0;
  if(ads>.05){
    // Aiming keeps the sight picture free of any second blur. Only the
    // material at eye relief and the near forearm are allowed to soften.
    lens.set(1/14,.623*scale*ads,3.79*scale*ads,1);
    return;
  }
  const reload=v.reloadT>=0&&v.reloadDur>0?v.reloadT/v.reloadDur:0;
  const change=smooth(reload/.185)*smooth((1-reload)/.207);
  const inspect=v.cool<=0?check:0;
  if(inspect<.024&&change<.024)return;
  const m=v.m.g;
  subject.set(0,.014-.038*change,-.006-.029*change);
  subject.applyQuaternion(m.quaternion).add(m.position);
  subject.applyQuaternion(v.root.quaternion).add(v.root.position);
  const power=Math.max(inspect,change*.582)*scale;
  lens.set(1/Math.max(.184,-subject.z),5.118*power,5.44*power,inspect>=change?2:3);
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
  vec3 shadeGear(vec3 c,ivec2 p,float z){
    if(gear.w<=0.)return c;
    float ao=gearShade(p,z)*gear.w;
    float emitted=smoothstep(.35,1.28,max(c.r,max(c.g,c.b)));
    return c*(1.-ao*(1.-emitted)*vec3(1.,.977,.93));
  }
  vec3 nearSurface(vec3 c){
    if(gear.w<=0.)return c;
    ivec2 p=ivec2(gl_FragCoord.xy);
    float z=nearZ(p);
    if(z>=2.)return c;
    return shadeGear(c,p,z);
  }
`;

// Resolve on the two-dimensional colour attachment after rendering the
// weapon. Reject every background tap, including sub-pixel gaps through
// a ring sight. Sampling by integer texel avoids hidden bilinear leakage
// from the bright snow into a black rail at the edge of the silhouette.
export const closeLens=`
  uniform vec4 handLens;
  vec3 carriedImage(highp sampler2D image,vec3 c){
    if(handLens.z<.48)return nearSurface(c);
    ivec2 p=ivec2(gl_FragCoord.xy);
    float depth=nearZ(p);
    if(depth>=2.)return c;
    vec3 result=shadeGear(c,p,depth);
    ivec2 dims=textureSize(gearDepth,0);
    float diopter=1./depth;
    float error=abs(diopter-handLens.x);
    bool ads=handLens.w<1.5;
    float tolerance=ads?.021:handLens.x*.115;
    float radius=min(handLens.z,max(0.,error-tolerance)*handLens.y);
    if(ads){
      float r=length((gl_FragCoord.xy-.5*vec2(dims))/float(dims.y));
      radius*=smoothstep(.102,.282,r);
    }
    if(radius<.52)return result;
    vec2 d=vec2(.9659258,.258819);
    vec3 sum=c;
    float weight=1.;
    int count=radius>2.52?16:8;
    for(int j=0;j<16;j++){
      if(j>=count)break;
      float reach=radius*sqrt((float(j)+.62)/float(count));
      ivec2 q=clamp(p+ivec2(round(d*reach)),ivec2(0),dims-1);
      float tap=gear.x*texelFetch(gearDepth,q,0).r+gear.y;
      float gap=abs(tap-diopter);
      float w=1.-smoothstep(.083*diopter,.274*diopter,gap);
      vec3 light=texelFetch(image,q,0).rgb;
      if(w>0.&&tap>.5){
        sum+=min(light,vec3(12.))*w;weight+=w;
      }
      d=mat2(-.7373689,.6754903,-.6754903,-.7373689)*d;
    }
    vec3 soft=sum/weight;
    float gain=dot(result,vec3(.26,.66,.08))+.002;
    float before=dot(c,vec3(.26,.66,.08))+.002;
    soft*=mix(1.,gain/before,.78);
    return mix(result,soft,smoothstep(.52,1.58,radius));
  }
`;
