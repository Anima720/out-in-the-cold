// A metre-scale wind crust. RG encodes two slopes, B the grain and
// A a sparse, directional facet. Shared by the station and northern ridge.
// Sampling the prefiltered tile in ground coordinates keeps it still in motion.
import { THREE as T,clamp,mulberry32 } from './core.js';

let atlas;
export function crust(){
  if(atlas)return atlas;
  const size=384,rand=mulberry32(33257),data=new Uint8Array(size*size*4);
  const height=new Float32Array(size*size);
  for(let i=0;i<height.length;i++)height[i]=(rand()+rand()-1)*.37;
  // Shallow scallops, spatters of grit and little hummocks of refrozen snow.
  for(let k=0;k<13620;k++){
    const a=rand()*size,b=rand()*size,w=1.24+8.4*rand()**4,stretch=.66+rand();
    const gain=(rand()-.41)*(.6+w*.036);
    for(let j=Math.floor(b-w);j<=b+w;j++){
      const t=(j-b)/w;
      for(let i=Math.floor(a-2*w);i<=a+2*w;i++){
        const u=((i-a)/w+t*.46)/stretch;
        const h=1-u*u-t*t;
        if(h>.001)height[(j+size)%size*size+(i+size)%size]+=gain*h*h;
      }
    }
  }
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const k=j*size+i;
    const u=height[j*size+(i+1)%size]-height[j*size+(i+size-1)%size];
    const v=height[((j+1)%size)*size+i]-height[((j+size-1)%size)*size+i];
    data[4*k]=clamp(128-143*u,0,255);data[4*k+1]=clamp(128-143*v,0,255);
    data[4*k+2]=clamp(118+height[k]*113,0,255);
    data[4*k+3]=rand()>.948?255:rand()*115;
  }
  atlas=new T.DataTexture(data,size,size);
  atlas.wrapT=atlas.wrapS=T.RepeatWrapping;
  atlas.magFilter=T.LinearFilter;atlas.minFilter=T.LinearMipmapLinearFilter;
  atlas.generateMipmaps=true;atlas.anisotropy=4;atlas.needsUpdate=true;
  return atlas;
}
