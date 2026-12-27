// Local visibility is baked once in bind space. Samples move with the
// original vertices, including all LODs, jaw weights and worker expressions.
// No separate textures or second skinned draw.
import { THREE as T } from './core.js';
import { actorVisibility } from './actor-shade-data.js';

export function shapeKey(name,g){
  const {position:p}=g.attributes;
  // A replacement mesh with the same vertex count must never inherit the old
  // creases. Quantise positions to tenths of a millimetre for portability.
  let tag=19;
  const a=p.array;
  for(let i=0;i<a.length;i+=3){
    const n=Math.round(a[i]*1e4)+Math.round(a[i+1]*1e4)*31+Math.round(a[i+2]*1e4)*997;
    tag=(Math.imul(tag,31)+n)|0;
  }
  return name+'.'+p.count+'.'+g.index.count+'.'+(tag>>>0).toString(36);
}
export function fitVisibility(name,g){
  const key=shapeKey(name,g),data=actorVisibility[key],n=g.attributes.position.count;
  const bytes=new Uint8Array(n);
  if(data){
    const s=atob(data);
    if(s.length!==n)throw Error('Incorrect vertex visibility: '+key);
    for(let i=0;i<n;i++)bytes[i]=s.charCodeAt(i);
  }else bytes.fill(255);
  g.setAttribute('localLight',new T.BufferAttribute(bytes,1,true));
  return g;
}

// The eight station beams are static in world space. Sample the cone
// at each *skinned* vertex, then shade the interpolated light with the
// same normal map and roughness as the rest of the physical material.
const count={value:0},source={value:new Float32Array(32)},cone={value:new Float32Array(32)};
export function relayOnCloth(grid){
  count.value=0;
  if(!grid?.power.value)return;
  for(let i=0;i<grid.heads.length&&count.value<8;i++){
    if(!grid.pools.value[i].w)continue;
    const [head,to,axis,radius]=grid.heads[i];
    const n=4*count.value++,distance=head.distanceTo(to);
    head.toArray(source.value,n);
    source.value[n+3]=distance*distance/(radius*radius);
    axis.toArray(cone.value,n);
    cone.value[n+3]=distance*distance;
  }
}
function flood(sh){
  sh.uniforms.relayCount=count;
  sh.uniforms.relayOrigins=source;
  sh.uniforms.relayCones=cone;
  sh.vertexShader=`
    uniform int relayCount;
    uniform vec4 relayOrigins[8],relayCones[8];
    varying vec4 vFloodRay;
  `+sh.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    vFloodRay=vec4(0.);
    if(relayCount>0){
      vec3 surfaceAt=(modelMatrix*vec4(transformed,1.)).xyz;
      for(int i=0;i<8;i++){
        if(i>=relayCount)break;
        vec3 fromBulb=surfaceAt-relayOrigins[i].xyz;
        float d2=dot(fromBulb,fromBulb);
        float t=dot(fromBulb,relayCones[i].xyz);
        if(t<=.14||d2>relayCones[i].w*3.)continue;
        float rho2=max(0.,d2-t*t)*relayOrigins[i].w/(t*t);
        float gain=(1.-smoothstep(.19,1.38,rho2))*5.63/(1.2+.04*d2);
        if(gain>vFloodRay.w)
          vFloodRay=vec4(mat3(viewMatrix)*(-fromBulb*inversesqrt(d2)),gain);
      }
    }`);
  sh.fragmentShader='varying vec4 vFloodRay;\n'+sh.fragmentShader.replace('#include <lights_fragment_end>',`
    #include <lights_fragment_end>
    #if defined(RE_Direct)
      if(vFloodRay.w>.002){
        IncidentLight relayKey;
        relayKey.color=vec3(1.,.638,.308)*vFloodRay.w;
        relayKey.direction=normalize(vFloodRay.xyz);
        relayKey.visible=true;
        RE_Direct(relayKey,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
        // Shallow snow bounce preserves the face under a backlit helmet.
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.114,.078,.046)*vFloodRay.w;
      }
    #endif
  `);
}

export function localLight(sh){
  flood(sh);
  sh.vertexShader='attribute float localLight; varying float vSkyAccess;\n'+sh.vertexShader
    .replace('#include <begin_vertex>','#include <begin_vertex>\nvSkyAccess=localLight;');
  sh.fragmentShader='varying float vSkyAccess;\n'+sh.fragmentShader.replace('#include <aomap_fragment>',`
    #include <aomap_fragment>
    // Long cast shadows stay dynamic. Most of the short-range term belongs
    // on diffuse bounce. Only very narrow seams cut into the direct light.
    float narrow=1.-vSkyAccess;
    float crease=narrow*narrow;
    reflectedLight.indirectDiffuse*=vSkyAccess;
    reflectedLight.indirectSpecular*=1.-.87*narrow;
    reflectedLight.directDiffuse*=1.-.37*crease;
    reflectedLight.directSpecular*=1.-.74*narrow;
    totalEmissiveRadiance*=1.-.72*narrow;
  `);
}
