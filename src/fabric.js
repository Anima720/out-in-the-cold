// Original tileable swatches. One woven/canvas height field drives both the colour
// and normal, including thread crossings, pilling, grease and uneven dye.
import { THREE, mulberry32 } from './core.js';

const cache={};
export function fabricMaps() {
  if(!cache.canvas) cache.canvas=weave();
  return cache.canvas;
}
function weave(){
  const n=384, rand=mulberry32(13345),height=new Float32Array(n*n),tone=new Float32Array(n*n);
  const i=(x,y)=>((x+n)%n)+((y+n)%n)*n;
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const ux=Math.sin((x+.5)*Math.PI/2),vy=Math.sin((y+.5)*Math.PI/2);
    const t=((x>>2)+(y>>2))%2;
    const w=(t?ux:vy)*.7+(t?vy:ux)*.26;
    const seams=(x%48<2||y%48<2)?.56:0;
    height[i(x,y)]=.41*w+seams*.4+rand()*.29;
    tone[i(x,y)]=.74+.14*w+seams*.12+rand()*.21;
  }
  // Soft stains under the warp/weft. Stamp across seams.
  for(let j=0;j<5300;j++){
    const x=rand()*n|0,y=rand()*n|0;
    const w=1+(rand()**8)*26|0,h=1+(rand()**7)*24|0;
    const c=rand()*.32-.173;
    for(let v=-h;v<=h;v++)for(let u=-w;u<=w;u++){
      const t=1-(u*u/(w*w)+v*v/(h*h));
      if(t>0)tone[i(x+u,y+v)]+=c*t*t;
    }
  }
  const albedo=new Uint8ClampedArray(n*n*4),normal=new Uint8ClampedArray(n*n*4);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const j=i(x,y),v=tone[j]*256;
    const dx=(height[i(x+1,y)]-height[i(x-1,y)])*.85;
    const dy=(height[i(x,y+1)]-height[i(x,y-1)])*.85;
    const s=127/Math.hypot(1,dx,dy);
    albedo.set([v,v,v,255],j*4);
    normal.set([128-dx*s,128-dy*s,128+s,255],j*4);
  }
  function tex(bytes) {
    const t=new THREE.DataTexture(new Uint8Array(bytes.buffer),n,n,THREE.RGBAFormat);
    t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;
    t.wrapS=t.wrapT=THREE.RepeatWrapping;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;
    return t;
  }
  return {map:tex(albedo),normalMap:tex(normal)};
}
