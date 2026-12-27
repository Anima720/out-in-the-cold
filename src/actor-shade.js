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

export function localLight(sh){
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
