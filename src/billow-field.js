// Seamless, three-dimensional turbulent density. All octaves and the
// gradient field are computed once at load. BA stores the two displacements
// which wind one octave through the other as hot gas rises.
import { THREE as T,mulberry32,clamp } from './core.js';

let cache;
export function billowField(){
  if(cache)return cache;
  const n=64,N=n*n*n,m=n-1,random=mulberry32(171804);
  const rgba=new Uint8Array(4*N),base=new Float32Array(N),ridge=new Float32Array(N);
  const fine=new Float32Array(N);
  const at=(x,y,z)=>(x&m)+((y&m)<<6)+((z&m)<<12);
  function octave(k,amp){
    const tab=Float32Array.from({length:k*k*k},random);
    const f=Float32Array.from({length:n},(_,i)=>{
      const t=i*k/n%1;
      return t*t*(3-2*t);
    });
    const lo=Int32Array.from({length:n},(_,i)=>i*k/n);
    const hi=Int32Array.from(lo,i=>(i+1)%k);
    for(let z=0,p=0;z<n;z++){
      const a=lo[z]*k*k,b=hi[z]*k*k;
      for(let y=0;y<n;y++){
        const c=lo[y]*k,d=hi[y]*k;
        for(let x=0;x<n;x++,p++){
          const i=lo[x],j=hi[x];
          const u=tab[a+c+i]*(1-f[x])+tab[a+c+j]*f[x];
          const v=tab[a+d+i]*(1-f[x])+tab[a+d+j]*f[x];
          const w=tab[b+c+i]*(1-f[x])+tab[b+c+j]*f[x];
          const t=tab[b+d+i]*(1-f[x])+tab[b+d+j]*f[x];
          const sample=((1-f[y])*u+f[y]*v)*(1-f[z])+((1-f[y])*w+f[y]*t)*f[z]-.5;
          base[p]+=amp*sample;
          ridge[p]+=amp*(.204-Math.abs(sample));
          if(k>=16)fine[p]+=sample*amp;
        }
      }
    }
  }
  octave(4,.524);octave(8,.33);octave(16,.224);octave(32,.143);octave(64,.084);
  const byte=v=>clamp((255*v+.5)|0,0,255);
  for(let z=0,p=0;z<n;z++)for(let y=0;y<n;y++)for(let x=0;x<n;x++,p++){
    const i=at(x+15,z+38,y+49),j=at(z-24,x-16,y+15);
    rgba[4*p]=byte(.5+base[p]*1.23);
    rgba[4*p+1]=byte(.438+ridge[p]*1.95+fine[i]*.93);
    rgba[4*p+2]=byte(.5+(base[i]-.49*fine[i])*1.45);
    rgba[4*p+3]=byte(.5+(base[j]-.49*fine[j])*1.45);
  }
  const tex=new T.Data3DTexture(rgba,n,n,n);
  tex.name='Billow density and curl';
  tex.wrapS=tex.wrapT=tex.wrapR=T.RepeatWrapping;
  tex.type=T.UnsignedByteType;
  tex.format=T.RGBAFormat;
  tex.minFilter=tex.magFilter=T.LinearFilter;
  tex.needsUpdate=true;
  return cache=tex;
}
