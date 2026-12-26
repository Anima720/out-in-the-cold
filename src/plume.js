import { THREE, mulberry32, clamp, smooth } from './core.js';

// One local texture supplies both tileable turbulence (RG) and a shaded
// smoke billow (BA). Bake it once; no fractal noise loops in the shaders.
let texture;
export function plumeMap() {
  if (texture) return texture;
  const n=256, texels=new Uint8Array(n*n*4);
  const rand=mulberry32(719188);
  const table=Float32Array.from({length:n*n},rand);
  function noise(u,v,f) {
    const x=f*u,y=f*v,i=Math.floor(x),j=Math.floor(y),sx=smooth(x-i),sy=smooth(y-j);
    const x0=i&(f-1),x1=(i+1)&(f-1),y0=(j&(f-1))*n,y1=((j+1)&(f-1))*n;
    return (table[x0+y0]*(1-sx)+table[x1+y0]*sx)*(1-sy)+(table[x0+y1]*(1-sx)+table[x1+y1]*sx)*sy;
  }
  const byte=x=>Math.round(255*clamp(x,0,1));
  let k=0;
  for(let y=0;y<n;y++) for(let x=0;x<n;x++){
    const u=x/n,v=y/n;
    const a=noise(u,v,4),b=noise(v+.2,u,8);
    const s=u+.16*(a-.5)+.06*(noise(u,v,16)-.5),t=v+.15*(b-.5)+.06*(noise(v,u,16)-.5);
    const d=noise(s,t,8)*.44+noise(s,t,16)*.27+noise(s,t,32)*.16+noise(s,t,64)*.09+noise(s,t,128)*.04;
    const r=4*((u-.5)**2+(v-.5)**2);
    const body=(1-r)*.84+(d-.53)*1.65+(a-.5)*.39;
    texels[k++]=byte(d);
    texels[k++]=byte(.43*a+.27*b+.21*noise(t,s,32)+.09*noise(t,s,64));
    texels[k++]=byte(.78+(d-.5)*.82+(b-.5)*.22);
    texels[k++]=byte((.28*(1-r)+.72*smooth(body*1.52))*(1-smooth((r-.49)*2)));
  }
  texture=new THREE.DataTexture(texels,n,n);
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.generateMipmaps=true;
  texture.minFilter=THREE.LinearMipmapLinearFilter;
  texture.magFilter=THREE.LinearFilter;
  texture.needsUpdate=true;
  return texture;
}
