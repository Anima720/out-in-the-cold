// The gun lives under a different camera. Supply real world up in that
// camera's coordinates, and anchor snow grains to the receiver/cloth UVs.
import { G,V3,damp,clamp } from './core.js';
import { fabricMaps } from './fabric.js';
import { crust } from './winter-crust.js';

export const dusting={value:0};
const up={value:V3(0,1,0)},stuck={value:0},dark={value:0};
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
  dark.value=clamp(1.77-1.35*(G.scene?.environmentIntensity??1),0,1);
  const target=dusting.value*clamp(1-interior-heat*.85,0,1);
  stuck.value=damp(stuck.value,target,target<stuck.value?.66:.29,dt);
}
export function coatEquipment(mats){
  const patch={value:crust()};
  for(const key of ['anodized','chrome','grip','gloveV','glove','sleeve']){
    const m=mats[key];
    // One shader per set of map channels. Distinguish the material with
    // a uniform so a reload never compiles a new finish variant.
    const finish={value:['anodized','chrome','grip','gloveV','glove','sleeve'].indexOf(key)};
    const uvScale={value:key==='gloveV'?3.9:key==='sleeve'?2.03:key==='glove'?1.57:.74};
    m.onBeforeCompile=sh=>{
      Object.assign(sh.uniforms,{uRime:patch,uCold:stuck,uUp:up,uPitch:uvScale,uDusk:dark,uFinish:finish,uMicroWeave:{value:fabricMaps().normalMap}});
      sh.fragmentShader='uniform sampler2D uRime,uMicroWeave; uniform float uCold,uPitch,uFinish,uDusk; uniform vec3 uUp;\n'+sh.fragmentShader
      .replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        float metal=1.-step(1.5,uFinish);
        float fabric=step(3.5,uFinish);
        float leather=step(2.5,uFinish)-fabric;
        float angle=1.-abs(dot(nonPerturbedNormal,normalize(vViewPosition)));
        float pile=fabric;
        #ifdef USE_ROUGHNESSMAP
          // Scratches catch a narrow highlight inside the broader lobe
          // of the oxide finish. The polymer grip stays non-metallic.
          float cut=texelRoughness.r;
          float polish=smoothstep(.078,.243,dot(vColor.rgb,vec3(.261,.653,.086)));
          float rubbed=max(cut*.834,polish*.68);
          float bare=metal*(.116+.884*rubbed);
          float gloss=roughness*.778+.785*(texelRoughness.g-.852);
          roughnessFactor=mix(roughnessFactor,clamp(gloss-.236*rubbed,.217,.786),metal);
          metalnessFactor=clamp(metalnessFactor+bare*.326,0.,.94);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.46,.44,.407),cut*metal*.194);
          diffuseColor.rgb*=mix(vec3(1.),vec3(.925,.976,1.029),metal*(1.-rubbed));
        #endif
        #ifdef USE_NORMALMAP_TANGENTSPACE
          if(uFinish>2.5){
            // Keep the leather grain and the canvas warp attached to
            // the posed surface as the thumb releases its grip.
            float detail=1.-smoothstep(.334,1.23,length(vViewPosition));
            vec2 grain=texture2D(uMicroWeave,vMapUv*(leather>.5?4.71:6.27)).rg-.5;
            float suede=smoothstep(.052,.186,diffuseColor.r);
            float fibres=fabric+leather*suede;
            pile=fabric+.38*leather*suede;
            roughnessFactor=mix(roughnessFactor,.573+.241*suede,leather);
            normal=normalize(normal+tbn*vec3(grain,0.)*(.14+fibres*.428)*detail);
          }
        #endif
        float upper = smoothstep(.26,.84,dot(nonPerturbedNormal,uUp));
        vec4 ice=texture2D(uRime,vMapUv*uPitch);
        // Sparse larger grains gather on horizontal rails and knuckles.
        // Continuous values and mip filtering avoid sparkling under ADS.
        float powder = uCold*upper*(.59*smoothstep(.53,.87,ice.b)+.35*smoothstep(.5,.91,ice.a));
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.63,.72,.84),powder);
        roughnessFactor=mix(roughnessFactor,.92,powder);
        metalnessFactor*=1.-powder;
        #ifdef USE_NORMALMAP_TANGENTSPACE
          normal=normalize(normal+tbn*vec3(ice.rg-.5,0.)*powder*.36);
        #endif
      `).replace('#include <aomap_fragment>',`
        #include <aomap_fragment>
        // The fibre tips return some grazing light without making the
        // whole jacket glossy, or glowing in a dark mine.
        float fringe=pow(clamp(angle,0.,1.),3.12);
        vec3 bounce=reflectedLight.indirectDiffuse;
        vec3 incident=reflectedLight.directDiffuse+bounce;
        reflectedLight.indirectDiffuse+=bounce*(.321*metal+.072*pile)*uDusk;
        reflectedLight.indirectSpecular*=1.+.112*metal*uDusk;
        reflectedLight.indirectDiffuse+=(.41*incident+.36*bounce)*pile*(.092+fringe);
        reflectedLight.indirectSpecular+=incident*vec3(.52,.68,.89)*fringe*powder*.43;
      `);
    };
    m.customProgramCacheKey=()=> 'winter-kit-v2';
  }
}
