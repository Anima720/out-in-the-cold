// Linear-HDR thin-lens gather shared by gameplay, the intro and interludes.
// Focus is in metres. CoC uses the difference of reciprocal depths so two
// points at the same depth stay equally sharp across the frame.
import { G, THREE, clamp, smooth } from './core.js';
import { prefs } from './preferences.js';

export const focusUniforms=()=>({aperture:{value:new THREE.Vector4(0,0,0,0)}});

function iris(u,height,distance,blur,limit,guard=0){
  const medium=G.quality==='medium';
  const enabled=G.quality!=='low' && prefs.focus>0 && blur>0;
  const scale=enabled?Math.min(1.65,height/1080)*prefs.focus/100:0;
  // x inverse subject distance, y radius at infinity times subject distance,
  // z maximum gather radius in display pixels, w centre protection for aiming.
  u.aperture.value.set(1/Math.max(.2,distance),distance*blur*scale,
    scale*Math.min(limit,medium?5:11),guard);
}

export function worldFocus(u,cam,weapon,thermal) {
  const h=u.scenePixels.value.y;
  if(thermal||G.sortie||G.quality==='low'||!prefs.focus){
    u.aperture.value.set(0,0,0,0);return;
  }
  if(G.state==='cine'){
    const subject=cam.focus;
    iris(u,h,subject,subject>40?1.2:subject<1.8?3.3:4.6,8);
    return;
  }
  const watch=G.survival;
  if(watch?.sunrise&&watch.debrief>1.72){
    const t=watch.debrief,flight=watch.wing?.formation;
    // Focus between the three fuselages in reciprocal eye distance,
    // then carry the focal plane out to the ridge as the engines recede.
    const entry=smooth((t-2.12)/2.86),pass=smooth((t-5.74)/.82),ridge=smooth((t-7.52)/1.41);
    let inv=(1-entry)/14+entry/84;
    if(flight&&pass>0){
      const m=cam.matrixWorldInverse;
      let sum=0;
      for(const f of flight)sum+=1/Math.max(19,-v.copy(f.aircraft.root.position).applyMatrix4(m).z);
      inv+=pass*(sum/flight.length-inv);
    }
    inv+=ridge*(1/222-inv);
    iris(u,h,1/inv,1.88*(1-entry)+.86*entry+pass*(1-ridge)*1.29,4.3);
    return;
  }
  if(G.coldRoad?.phase==='rollout'||G.coldRoad?.phase==='ridge'){
    iris(u,h,cam.focus,2.5,6.7);return;
  }
  if(G.north?.shot){
    const s=G.north.shot;
    iris(u,h,s.eye.distanceTo(s.target),3.6,7);return;
  }
  if(!weapon||G.state!=='play'){u.aperture.value.set(0,0,0,0);return;}
  const inspect=weapon.checkMix||0, ads=weapon.adsT||0, wake=G.player?.wake;
  if(inspect>.035 && ads<.08 && weapon.cool<=0){
    // This subject is subsequently drawn by the viewmodel camera.
    iris(u,h,.52,8*inspect,8*inspect);
  }else if(ads>.05){
    // A sharp reticle and target. Only close cover or peripheral objects
    // substantially in front of the sight picture can go out of focus.
    iris(u,h,14,1.45*ads,3.85*ads,1);
  }else if(wake?.follow){
    const t=wake.t;
    iris(u,h,2.1+9*smooth((t-2.8)/2),4.5*(1-smooth((t-1.36)/2.1)),5.5);
  }else u.aperture.value.set(0,0,0,0);
}

const target=new THREE.Vector3(), v=new THREE.Vector3();
export function openingFocus(u,cam,t,h,bird){
  const z=point=>-v.copy(point).applyMatrix4(cam.matrixWorldInverse).z;
  if(t<6.6){
    // Follow the transport's actual fuselage, not the look-at point. Pull
    // back to the headframe as the aircraft leaves the gate.
    const near=Math.max(7,z(bird.position)),far=Math.max(16,z(target.set(-3.55,26,1.85)));
    const mix=smooth((t-.75)/1.41)*(1-smooth((t-4.51)/.67));
    const focus=1/((1-mix)/far+mix/near);
    iris(u,h,focus,1.27+mix*3.45,7.75);
  }else if(t<9.24){
    const axle=z(target.set(-3.55,28.55,1.85));
    iris(u,h,clamp(axle,4,18),5.65,9.25);
  }else if(t<10.5){
    iris(u,h,11,1.8,4.2);
  }else{
    const d=z(target.set(.28,2.3,-10.35));
    iris(u,h,Math.max(2.35,d),2.7,6.5);
  }
}

// A gun camera can cut much faster than the player's camera. Do not
// interpolate across an edit. Within a shot, rack over actual moving
// muzzle depths and leave the currently discharging barrel sharp.
export function batteryFocus(u,cam,h,naval,t,barrels){
  const m=cam.matrixWorldInverse;
  const muzzle=i=>Math.max(1.8,-v.copy(barrels[i].pos).applyMatrix4(m).z);
  const blend=(a,b,q)=>1/((1-q)/muzzle(a)+q/muzzle(b));
  if(naval){
    if(t<.78||t>=2.08){
      const mid=-v.set(0,1,-4).applyMatrix4(m).z;
      iris(u,h,mid,1.62,3.8);
    }else{
      const a=t<1.35?0:1;
      const mix=smooth((t-(a?1.35:1.028))/.194);
      const turret=-v.set(0,-3,-65).applyMatrix4(m).z;
      iris(u,h,blend(a,a+1,mix)*.79+turret*.21,5.72,7.25);
    }
  }else if(t<.56){
    iris(u,h,blend(0,1,.74),2.38,4.6);
  }else if(t<1.12){
    iris(u,h,muzzle(0),6.72,7.6);
  }else if(t<2.102){
    iris(u,h,blend(1,2,smooth((t-1.428)/.318)),5.27,6.15);
  }else{
    const a=t<2.864?0:1;
    iris(u,h,blend(a,a+1,smooth((t-(a?2.864:2.416))/.273)),3.76,5.14);
  }
}

export const lensGLSL=`
  uniform vec4 aperture;
  // Arguments are expressed in active viewport pixels. With adaptive
  // rendering the MSAA attachment can be larger than this viewport.
  vec3 focalColour(highp sampler2D colorTex, highp sampler2D depthTex, vec2 px,
                   vec2 viewport, vec2 ab, vec3 original){
    if(aperture.z<.48||aperture.y<.001)return original;
    float mid=dot(vec2(texelFetch(depthTex,ivec2(px),0).r,1.),ab);
    float coc=(mid-aperture.x)*aperture.y;
    float radius=min(aperture.z,abs(coc));
    if(aperture.w>.5){
      // Median of three central depth taps rejects tiny vertical silhouettes.
      ivec2 c=ivec2(viewport*.5);
      int k=min(max(0,int(viewport.x*.5)-1),int(max(1.,round(.0023*viewport.y))));
      float a=texelFetch(depthTex,c,0).r,b=texelFetch(depthTex,c+ivec2(k,0),0).r;
      float d=texelFetch(depthTex,c-ivec2(k,0),0).r;
      float f=clamp(ab.x*max(min(a,b),min(max(a,b),d))+ab.y,1./60.,1./2.5);
      float edge=length((px-viewport*.5)/viewport.y);
      // Keep centre-screen information legible even if a teammate crosses
      // the reticle at point-blank range. No readback or focus hunting.
      float blur=abs(mid-f)*aperture.y;
      radius=min(aperture.z,mid<f?min(1.36,blur):blur)*smoothstep(.115,.46,edge);
    }
    if(radius<.48)return original;
    vec2 texel=1./vec2(textureSize(colorTex,0));
    vec3 sum=original;
    float weight=1.;
    // Spiral disc with a fixed phase. Thin occluders and bright emitters
    // must not bleed over a sharp edge on the other side of the focal plane.
    int count=radius<2.6?8:radius<5.6?14:22;
    vec2 dir=vec2(.9701425,.2425356);
    float tolerance=max(.031*mid,.0025);
    for(int i=0;i<22;i++){
      if(i>=count)break;
      float ring=sqrt((float(i)+.7)/float(count));
      vec2 tap=clamp(px+dir*(radius*ring),vec2(.5),viewport-.5);
      float q=dot(vec2(texelFetch(depthTex,ivec2(tap),0).r,1.),ab);
      float border=max(0.,abs(q-mid)-tolerance)*aperture.y;
      float w=1.-smoothstep(.25*radius,.94*radius+1.,border);
      vec3 col=textureLod(colorTex,tap*texel,0.).rgb;
      // Hold the energy of small light sources without growing hot pixels.
      float peak=max(col.r,max(col.g,col.b));
      w*=1.+.46*smoothstep(.52,3.,peak);
      sum+=min(col,vec3(16.))*w; weight+=w;
      dir=mat2(-.7373689,.6754903,-.6754903,-.7373689)*dir;
    }
    return mix(original,sum/weight,smoothstep(.48,1.48,radius));
  }
`;
