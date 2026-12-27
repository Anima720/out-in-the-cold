// Two axle centre lines in route space. The texture wraps every 512 m,
// beyond the most distant visible tyre mark. Packing high and low bytes in
// separate channels lets hardware interpolate curves without steps.
import { THREE as T,clamp } from './core.js';
const n=4096,scale=8;
export function treadHistory(){
  const bytes=new Uint8Array(n*4),tex=new T.DataTexture(bytes,n,1);
  tex.wrapS=T.RepeatWrapping;tex.minFilter=tex.magFilter=T.LinearFilter;
  tex.name='Winter road / wheel paths';tex.needsUpdate=true;
  const state=new T.Vector4(-1,-1,0,0),last=[NaN,NaN],centre=[0,0];
  const uniforms={wheelPath:{value:tex},wheelSpan:{value:state}};
  function pass(i,d,x){
    const start=last[i];
    if(start===d)return false;
    let old=start,X=centre[i];
    if(!Number.isFinite(start)||d<start||d-start>9){
      old=d-32;X=x;
      if(!i)state.z=d-30;
    }
    let changed=false;
    for(let j=Math.floor(old*scale)+1;j<=Math.floor(d*scale);j++){
      const k=(j&(n-1))*4+i*2;
      const f=(j/scale-old)/(d-old);
      const v=clamp(Math.round((32+X+(x-X)*f)*1024),0,65535);
      bytes[k]=v>>>8;bytes[k+1]=v&255;changed=true;
    }
    last[i]=d;centre[i]=x;
    return changed;
  }
  function track(x,d,yaw){
    const s=Math.sin(yaw),c=Math.cos(yaw);
    // Axle centres are -3, .7 and 2.3 on the six-wheel lorry. The last
    // axle compresses the middle set's tracks into a broader rut.
    const a=pass(0,d+3*c,x-3*s);
    const b=pass(1,d-2.3*c,x+2.3*s);
    if(a||b)tex.needsUpdate=true;
    state.x=last[0];state.y=last[1];state.z=Math.max(state.z,d-432);state.w=d;
  }
  return {uniforms,track,dispose:()=>tex.dispose()};
}

export const traceGLSL=`
  vec4 packedTrack=texture2D(wheelPath,vec2((p.y*8.+.5)/4096.,.5));
  vec2 coeff=vec2(63.75,.2490234375);
  vec2 axle=vec2(dot(packedTrack.rg,coeff),dot(packedTrack.ba,coeff))-32.;
  vec2 wheel=p.x-axle;
  vec2 distanceTyre=abs(wheel)-1.087;
  float nearTrace=smoothstep(wheelSpan.z,wheelSpan.z+5.,p.y)*(1.-smoothstep(.13,.69,aa));
  vec2 inTrack=smoothstep(vec2(.108),vec2(.291),wheelSpan.xy-p.y)*nearTrace;
  vec2 metre=abs(distanceTyre);
  float wFront=strip(metre.x,.168,aa+.014)*inTrack.x;
  float wRear=strip(metre.y,.197,aa+.023)*inTrack.y;
  float fresh=max(.79*wFront,wRear);
  float rut=dot(strip(metre.x-.228,.039,aa)*vec2(inTrack.x,0.)+
    strip(metre.y-.259,.042,aa)*vec2(0.,inTrack.y),vec2(.46,.76));
  float chevron=cos(38.4*p.y+min(metre.x,metre.y)*20.6);
  float treadBlock=fresh*(.74+.247*chevron*(1.-smoothstep(.028,.146,fwidth(p.y))));
  float tireEdge=(distanceTyre.x*sign(wheel.x)*wFront+distanceTyre.y*sign(wheel.y)*wRear);
  traffic=max(traffic,treadBlock);
`;
