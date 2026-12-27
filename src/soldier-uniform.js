// Long Watch uses the same packed colour, normal and mask atlas at all
// distances. Keep the boot, cuff and carrier shading on the body itself
// so the silhouette still reads when the extra equipment fades out.
import { THREE } from './core.js';
import { dusting } from './winter-kit.js';
import { fabricMaps } from './fabric.js';

export function watchUniform(sh, model, faction) {
  sh.uniforms.uRime = dusting;
  sh.uniforms.uFieldCloth = { value: fabricMaps().map };
  sh.uniforms.uFieldKit = { value: new THREE.Vector3(
    faction === 'us' ? 1 : 0, faction === 'jg' ? 1 : 0,
    ['mm01', 'mm03', 'mm04', 'jugg'].indexOf(model)
  ) };
  // Select the optical shells from their atlas islands. The glasses, lifted
  // goggles and monocular all occupy different parts of the atlas.
  const common = 'varying vec4 vField; varying float vBandFade; uniform vec3 uFieldKit;\n';
  sh.vertexShader = common + sh.vertexShader.replace('#include <begin_vertex>', `
    #include <begin_vertex>
    vec2 px = vec2(uv.x,1.-uv.y)*2048.;
    bool lens = false;
    if (position.z > .09 && position.y > 1.65) {
      if (uFieldKit.z < .5) lens = position.y > 1.737 && px.x > 1239. && px.x < 1582. && px.y > 760. && px.y < 862.;
      else if (uFieldKit.z < 1.5) lens = px.y > 976. && px.y < 1018. && ((px.x>1499. && px.x<1563.) || (px.x>1596. && px.x<1659.));
      else if (uFieldKit.z < 2.5) lens = position.z > .239 && px.x>594. && px.x<652.;
    }
    vField = vec4(position, lens ? 1. : 0.);
  `).replace('#include <project_vertex>', `
    #include <project_vertex>
    vBandFade = smoothstep(17.,29.,length(mvPosition.xyz)*1.37638192/projectionMatrix[1][1]);
  `);
  sh.fragmentShader = common + 'uniform float uRime; uniform sampler2D uFieldCloth;\n' + sh.fragmentShader
    .replace('#include <roughnessmap_fragment>', `
      #include <roughnessmap_fragment>
      float ally = uFieldKit.x, heavy = uFieldKit.y;
      vec3 p = vField.xyz;
      float h = p.y, ax = abs(p.x), lens = smoothstep(.6,.99,vField.w);
      float textile = smoothstep(.64,.86,texture2D(roughnessMap,vRoughnessMapUv).r);
      float portrait = step(.5,vMapUv.x)*step(.5,vMapUv.y)*smoothstep(1.55,1.62,h);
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
      diffuseColor.rgb *= 1. - (1.-heavy)*textile*(chest*.58+.13);
      vec3 hide = mix(vec3(.133,.136,.127),vec3(.276,.228,.17),ally);
      diffuseColor.rgb *= mix(vec3(1.),hide,leather*(1.-heavy)*(.4+.6*textile));
      diffuseColor.rgb += heavy * vec3(.026,.031,.032) * (1.-portrait) * (.48+.6*wear);
      // Echo the band on the field jacket underneath the detachable sleeve.
      // Both upper arms in bind space run from (±.210,1.428) to (±.416,1.23).
      vec2 local = vec2(ax-.210,h-1.428);
      float band = 1.-smoothstep(.012,.019,abs(dot(local,vec2(.721,-.693))-.116));
      band *= 1.-smoothstep(.074,.093,abs(dot(local,vec2(.693,.721))));
      band *= 1.-smoothstep(.094,.111,abs(p.z+.022));
      vec3 marking = vec3(.269,.058,.029)*(.6+.48*wear);
      diffuseColor.rgb = mix(diffuseColor.rgb,marking,band*vBandFade*(1.-ally));
      // Shelter the face under the helmet brim. Leave the lower cheeks
      // warmer and retain the baked diffuse detail across the eye opening.
      diffuseColor.rgb *= mix(vec3(1.),vec3(1.095,1.02,.98)*(1.-.39*smoothstep(1.653,1.708,h)),portrait);
      diffuseColor.rgb *= 1.-.28*smoothstep(1.43,1.53,h)*(1.-smoothstep(1.55,1.60,h));
      roughnessFactor = mix(roughnessFactor,clamp(.86+.46*(grain-.84),.69,.96),cloth*.67);
      roughnessFactor = mix(roughnessFactor,.51+.4*(wear-.84),leather);
      roughnessFactor = mix(roughnessFactor,.135,lens);
      diffuseColor.rgb = mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.26,.44,.53)+vec3(.007,.015,.021),lens);
    `).replace('#include <metalnessmap_fragment>', `
      #include <metalnessmap_fragment>
      metalnessFactor = .32*lens;
    `).replace('#include <normal_fragment_maps>', `
      #include <normal_fragment_maps>
      // Retain the broad curvature of optics under the atlas normal map.
      normal = normalize(mix(normal,nonPerturbedNormal,lens*.78));
      // Irregular frost collects on upper faces of cloth and boot toes.
      // The pattern stays in the original UVs when the actor bends.
      float sky = (nonPerturbedNormal*mat3(viewMatrix)).y;
      float dust = smoothstep(.41,.86,sky)*smoothstep(.735,.99,mix(wear,grain,.78));
      float helmet = smoothstep(1.685,1.782,h)*(1.-portrait*.51);
      float drift = uRime*(.285*cloth+.34*helmet+.14*leather);
      float frost = dust*(drift+.042*cloth+.054*boot)*(1.-lens);
      diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.63,.71,.76),frost);
      roughnessFactor = mix(roughnessFactor,.86,frost);
      float grazing = 1.-saturate(dot(normal,normalize(vViewPosition)));
      totalEmissiveRadiance += lens*vec3(.056,.12,.175)*grazing*grazing;
    `);
}
