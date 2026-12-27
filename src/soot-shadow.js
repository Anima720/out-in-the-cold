// Short-range extinction in the direction of the key light. The receiving
// point is reconstructed from the same depth as the horizon pass, so smoke
// crosses a crate, a vehicle and the snow without a separate decal.
import { THREE as T,clamp,smooth } from './core.js';
import { billowField } from './billow-field.js';
const lights=3;
export function sootBindings(){
  return {sootField:{value:billowField()},sootDir:{value:new T.Vector3()},sootCount:{value:0},
    sootSphere:{value:Array.from({length:lights},()=>new T.Vector4())},
    sootState:{value:Array.from({length:lights},()=>new T.Vector4())}};
}

export function smokeShadows(u,clouds,camera,level){
  u.sootCount.value=0;
  if(!level||!clouds.pending.length)return;
  u.sootDir.value.copy(clouds.u.keyDir.value);
  const spheres=u.sootSphere.value,params=u.sootState.value;
  for(const item of clouds.pending){
    const strength=item.alpha*smooth((item.age-.09)/.376)*level;
    if(strength<.006)continue;
    const p=item.position,d=p.distanceToSquared(camera.position);
    const weight=strength*item.r*item.r/(19+d);
    let slot=u.sootCount.value;
    if(slot===lights){
      slot=0;
      for(let j=1;j<lights;j++)if(params[j].w<params[slot].w)slot=j;
      if(weight<=params[slot].w)continue;
    }else u.sootCount.value++;
    spheres[slot].set(p.x,p.y,p.z,item.r);
    params[slot].set(item.seed,item.age,clamp(strength,0,1),weight);
  }
}

export const sootGLSL=`
  uniform highp sampler3D sootField;
  uniform int sootCount;
  uniform vec3 sootDir;
  uniform vec4 sootSphere[3],sootState[3];
  float extinction(vec3 point){
    float opacity=0.;
    for(int j=0;j<3;j++){
      if(j>=sootCount)break;
      vec4 bound=sootSphere[j];
      vec3 toward=bound.xyz-point;
      float distanceToCentre=dot(toward,sootDir);
      if(distanceToCentre<=-bound.w||distanceToCentre>73.)continue;
      float blur=clamp(distanceToCentre*.017/bound.w,0.,1.);
      vec3 local=(sootDir*max(0.,distanceToCentre)-toward)/(bound.w*(1.+.24*blur));
      float r2=dot(local,local);
      if(r2>=1.)continue;
      vec4 state=sootState[j];
      float seed=state.x,age=state.y;
      vec3 offset=vec3(seed+.042*age,seed*.785-age*.145,seed*1.61);
      vec4 swirl=textureLod(sootField,local*.89+offset,0.);
      float n=(.687*(swirl.r-.5)+.39*(swirl.a-.5))*(1.-blur);
      float rho=1.-smoothstep(.046,.877,r2+n);
      float heightFade=smoothstep(-.43,.69,distanceToCentre/bound.w);
      opacity+=state.z*rho*(1.-.55*blur)*heightFade*(1.-smoothstep(42.,73.,distanceToCentre));
    }
    return 1.-min(.53,.396*opacity);
  }`;
