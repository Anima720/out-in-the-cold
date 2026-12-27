// The campaign and watch share the packed colour, normal and mask atlas at all
// distances. Keep the boot, cuff and carrier shading on the body itself
// so the silhouette still reads when the extra equipment fades out.
import { THREE } from './core.js';
import { dusting } from './winter-kit.js';
import { coatedLens } from './coated-lens.js';
import { fabricMaps } from './fabric.js';

export function uniformSurface(sh,model,faction,field) {
  sh.uniforms.uRime = dusting;
  sh.uniforms.uFieldCloth = { value: fabricMaps().map };
  sh.uniforms.uFieldThreads={value:fabricMaps().normalMap};
  sh.uniforms.uFieldKit = { value: new THREE.Vector4(
    faction === 'us'||faction==='gr'?1:0, faction === 'jg' ? 1 : 0,
    ['mm01','mm03','mm04','jugg'].indexOf(model),field?1:0
  ) };
  // Select the optical shells from their atlas islands. The glasses, lifted
  // goggles and monocular all occupy different parts of the atlas.
  const common = 'varying vec4 vField; varying float vBandFade; uniform vec4 uFieldKit;\n';
  sh.vertexShader = common + sh.vertexShader.replace('#include <begin_vertex>', `
    #include <begin_vertex>
    vec2 px = vec2(uv.x,1.-uv.y)*2048.;
    bool lens = false;
    if (uFieldKit.z>-.5 && position.z > .09 && position.y > 1.65) {
      if (uFieldKit.z < .5) lens = position.y > 1.737 && px.x > 1239. && px.x < 1582. && px.y > 760. && px.y < 862.;
      else if (uFieldKit.z < 1.5) lens = px.y > 976. && px.y < 1018. && ((px.x>1499. && px.x<1563.) || (px.x>1596. && px.x<1659.));
      else if (uFieldKit.z < 2.5) lens = position.z > .239 && px.x>594. && px.x<652.;
    }
    bool eyes=position.z>.091 && position.y>1.651 && position.y<1.71 &&
      (uFieldKit.z>2.5 ? px.x>1476. && px.x<1597. && px.y<121. :
       px.x>1232. && px.x<1354. && px.y>891. && px.y<1017.);
    vField = vec4(position, lens ? 1. : eyes ? -1. : 0.);
  `).replace('#include <project_vertex>', `
    #include <project_vertex>
    vBandFade = smoothstep(17.,29.,length(mvPosition.xyz)*1.37638192/projectionMatrix[1][1]);
  `);
  sh.fragmentShader = common + 'uniform float uRime; uniform sampler2D uFieldCloth,uFieldThreads;\n' + sh.fragmentShader
    .replace('#include <roughnessmap_fragment>', `
      #include <roughnessmap_fragment>
      float ally=uFieldKit.x,heavy=uFieldKit.y,fieldRole=uFieldKit.w;
      vec3 p = vField.xyz;
      float h = p.y, ax = abs(p.x), lens = smoothstep(.6,.99,vField.w);
      vec3 masks=texture2D(roughnessMap,vRoughnessMapUv).rgb;
      float textile=smoothstep(.64,.86,masks.r);
      float eyes=smoothstep(.38,.87,-vField.w);
      float portrait = step(.5,vMapUv.x)*step(.5,vMapUv.y)*smoothstep(1.55,1.62,h);
      float skin=smoothstep(.36,.71,masks.b)*(1.-lens)*(1.-eyes)*(1.-uBal.a);
      float boot = 1.-smoothstep(.155,.226,h);
      float cuff = smoothstep(.50,.568,ax)*(1.-smoothstep(1.04,1.117,h));
      float chest = smoothstep(.885,1.,h)*(1.-smoothstep(1.33,1.479,h))*(1.-smoothstep(.17,.235,ax));
      float leather = max(boot,cuff);
      float grain = texture2D(uFieldCloth,vMapUv*17.).r;
      float wear = texture2D(uFieldCloth,vMapUv*2.7).r;
      float cloth = (1.-leather)*max(textile,heavy*.87)*(1.-portrait);
      // Darker load-bearing fabric under the pouches. Let the original
      // camouflage, baked folds and seams show through, even at a distance.
      diffuseColor.rgb *= 1. + cloth*((grain-.84)*.56+(wear-.84)*.95);
      diffuseColor.rgb *= 1. - (1.-heavy)*textile*(chest*(.31+.27*fieldRole)+.072+.058*fieldRole);
      vec3 hide = mix(vec3(.133,.136,.127),vec3(.276,.228,.17),ally);
      diffuseColor.rgb *= mix(vec3(1.),hide,leather*(1.-heavy)*(.4+.6*textile)*(.45+.55*fieldRole));
      diffuseColor.rgb += heavy * vec3(.026,.031,.032) * (1.-portrait) * (.48+.6*wear);
      // Echo the band on the field jacket underneath the detachable sleeve.
      // Both upper arms in bind space run from (±.210,1.428) to (±.416,1.23).
      vec2 local = vec2(ax-.210,h-1.428);
      float band = 1.-smoothstep(.012,.019,abs(dot(local,vec2(.721,-.693))-.116));
      band *= 1.-smoothstep(.074,.093,abs(dot(local,vec2(.693,.721))));
      band *= 1.-smoothstep(.094,.111,abs(p.z+.022));
      vec3 marking = vec3(.269,.058,.029)*(.6+.48*wear);
      diffuseColor.rgb = mix(diffuseColor.rgb,marking,band*vBandFade*(1.-ally)*fieldRole);
      // Shelter the face under the helmet brim. Leave the lower cheeks
      // warmer and retain the baked diffuse detail across the eye opening.
      diffuseColor.rgb *= mix(vec3(1.),vec3(1.074,1.029,1.017)*(1.-.152*smoothstep(1.653,1.708,h)),portrait);
      diffuseColor.rgb *= 1.-.28*smoothstep(1.43,1.53,h)*(1.-smoothstep(1.55,1.60,h));
      roughnessFactor = mix(roughnessFactor,clamp(.86+.46*(grain-.84),.69,.96),cloth*.67);
      roughnessFactor = mix(roughnessFactor,.51+.4*(wear-.84),leather);
      float exposedFace=skin*smoothstep(1.52,1.579,h);
      float lowerFace=exposedFace*(1.-smoothstep(1.607,1.646,h));
      float tired=exp(-abs(h-1.662)*112.)*exposedFace;
      float pores=(grain-.812)*.561+(wear-.811)*.572;
      diffuseColor.rgb*=1.+skin*pores*.57+lowerFace*pores*.71;
      diffuseColor.rgb*=mix(vec3(1.),vec3(.845,.642,.577),tired*.53);
      roughnessFactor=mix(roughnessFactor,clamp(.668+.33*pores,.476,.827),skin);
      // Eye socket shadow behind heavy textile covers. Preserve only the
      // specular reflection of the wet cornea in the darkest surroundings.
      diffuseColor.rgb*=1.-eyes*(.216+.32*heavy);
      roughnessFactor=mix(roughnessFactor,.172,eyes);
      roughnessFactor=mix(roughnessFactor,.116,lens);
      diffuseColor.rgb = mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.26,.44,.53)+vec3(.007,.015,.021),lens);
    `).replace('#include <metalnessmap_fragment>', `
      #include <metalnessmap_fragment>
      metalnessFactor = .51*lens;
    `).replace('#include <normal_fragment_maps>', `
      #include <normal_fragment_maps>
      // Retain the broad curvature of optics under the atlas normal map.
      normal = normalize(mix(normal,nonPerturbedNormal,lens*.967+eyes*.61));
      #ifdef USE_NORMALMAP_TANGENTSPACE
        vec2 thread=texture2D(uFieldThreads,vMapUv*17.).rg-.5;
        float localRange=1.-smoothstep(1.1,5.6,length(vViewPosition));
        normal=normalize(normal+tbn*vec3(thread,0.)*(.34*cloth+.112*skin+.104*leather)*localRange);
      #endif
      // Irregular frost collects on upper faces of cloth and boot toes.
      // The pattern stays in the original UVs when the actor bends.
      float sky = (nonPerturbedNormal*mat3(viewMatrix)).y;
      float dust = smoothstep(.41,.86,sky)*smoothstep(.735,.99,mix(wear,grain,.78));
      float helmet = smoothstep(1.685,1.782,h)*(1.-portrait*.51)*step(-.5,uFieldKit.z);
      float drift = uRime*(.285*cloth+.34*helmet+.14*leather);
      float frost = dust*(drift+.042*cloth+.054*boot)*(1.-lens)*(1.-eyes);
      diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.63,.71,.76),frost);
      roughnessFactor = mix(roughnessFactor,.86,frost);
      float grazing = 1.-saturate(dot(normal,normalize(vViewPosition)));
      totalEmissiveRadiance+=lens*vec3(.018,.043,.046)*grazing*grazing;
    `).replace('#include <aomap_fragment>',`
      #include <aomap_fragment>
      // Diffuse wrap in exposed skin and short fibres on cloth draw on
      // the existing illumination, including local pilots and work lamps.
      vec3 bounce=reflectedLight.indirectDiffuse;
      vec3 flux=reflectedLight.directDiffuse+bounce;
      float veil=pow(grazing,3.);
      vec3 veilLight=(flux*.46+bounce*.38)*veil*cloth;
      reflectedLight.indirectDiffuse+=veilLight;
      float transmission=exposedFace*(.024+.32*grazing);
      reflectedLight.indirectDiffuse+=vec3(1.,.517,.361)*transmission*(flux+bounce*.58);
      reflectedLight.indirectSpecular*=1.-.24*exposedFace;
      reflectedLight.indirectDiffuse+=eyes*bounce*.27;
    `);
  coatedLens(sh,'lens');
}
