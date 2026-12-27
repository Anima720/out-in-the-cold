// The gun lives under a different camera. Supply real world up in that
// camera's coordinates, and anchor snow grains to the receiver/cloth UVs.
import { G,V3,damp,clamp } from './core.js';
import { crust } from './winter-crust.js';

export const dusting={value:0};
const up={value:V3(0,1,0)},stuck={value:0};
let lastLevel=-1;

export function settle(dt,outside){
  // A cold jacket retains flecks of ice briefly after the wearer takes cover.
  const exposure=outside?.21+(G.storm||0)*.79:0;
  if(lastLevel!==G.lvl||!outside){
    dusting.value=exposure;stuck.value=0;lastLevel=G.lvl;
  }
  dusting.value=damp(dusting.value,exposure,.57,dt);
}
export function onSleeves(dt,view,interior,heat=0){
  up.value.set(0,1,0).applyQuaternion(view);
  const target=dusting.value*clamp(1-interior-heat*.85,0,1);
  stuck.value=damp(stuck.value,target,target<stuck.value?.66:.29,dt);
}
export function coatEquipment(mats){
  const patch={value:crust()};
  for(const key of ['anodized','chrome','grip','gloveV','glove','sleeve']){
    const m=mats[key];
    const uvScale={value:key==='gloveV'?3.9:key==='sleeve'?2.03:key==='glove'?1.57:.74};
    m.onBeforeCompile=sh=>{
      Object.assign(sh.uniforms,{uRime:patch,uCold:stuck,uUp:up,uPitch:uvScale});
      sh.fragmentShader='uniform sampler2D uRime; uniform float uCold,uPitch; uniform vec3 uUp;\n'+sh.fragmentShader
      .replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        float upper = smoothstep(.26,.84,dot(nonPerturbedNormal,uUp));
        vec4 ice=texture2D(uRime,vMapUv*uPitch);
        // Sparse larger grains gather on horizontal rails and knuckles.
        // Continuous values and mip filtering avoid sparkling under ADS.
        float powder = uCold*upper*(.59*smoothstep(.53,.87,ice.b)+.35*smoothstep(.5,.91,ice.a));
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.63,.72,.84),powder);
        roughnessFactor=mix(roughnessFactor,.92,powder);
        metalnessFactor*=1.-powder;
        normal=normalize(normal+vec3(ice.rg-.5,0.)*powder*.29);
      `);
    };
    m.customProgramCacheKey=()=> 'winter-kit-v1';
  }
}
