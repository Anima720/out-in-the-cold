// A single tile in material space, shared by moving armour and aircraft.
// R carries salt and oxide coverage, G carries fine pitting and scores,
// BA the two surface derivatives. Mipmaps keep the fine relief still.
import { G,THREE as T, mulberry32,clamp } from './core.js';
import { IN } from './indoor.js';
const roadWinter={get value(){return G.coldRoad?.riding?.612:IN.u.uSnowCov.value;}};
let grain;
export function paintWear(){
  if(grain)return grain;
  const n=512,mask=n-1,rnd=mulberry32(963503);
  const pix=new Uint8Array(n*n*4),h=new Float32Array(n*n),cloud=new Float32Array(n*n);
  const at=(x,y)=>(x&mask)+n*(y&mask);
  function layer(nx,ny,power){
    const a=Float32Array.from({length:nx*ny},()=>rnd()-.5);
    for(let y=0;y<n;y++){
      const v=y*ny/n,t=v%1,s=t*t*(3-2*t),lo=Math.floor(v)*nx,hi=(lo+nx)%a.length;
      for(let x=0;x<n;x++){
        const u=x*nx/n,f=u%1,k=f*f*(3-2*f),i=Math.floor(u),j=(i+1)%nx;
        cloud[y*n+x]+=((a[lo+i]*(1-k)+a[lo+j]*k)*(1-s)+(a[hi+i]*(1-k)+a[hi+j]*k)*s)*power;
      }
    }
  }
  layer(4,4,.61);layer(11,9,.435);layer(31,27,.354);layer(64,79,.27);
  layer(163,132,.169);layer(201,7,.134);
  const byte=x=>clamp(Math.round(255*x),0,255);
  for(let i=0;i<h.length;i++){
    const pit=rnd()-.5;
    const pulse=Math.max(0,.5+cloud[i]*.92+.47*pit);
    pix[i*4]=byte(.49+cloud[i]+.126*pit);
    pix[i*4+1]=byte(pulse*.748);
    h[i]=.169*pit+cloud[i]*.64;
  }
  for(let i=0;i<265;i++){
    const x=rnd()*n,y=rnd()*n,l=1+Math.floor(1+rnd()**4*54);
    const angle=(rnd()-.5)*2+(i%3?0:Math.PI*.5);
    for(let j=0;j<l;j++){
      const k=at(Math.round(x+j*Math.cos(angle)),Math.round(y+j*Math.sin(angle)));
      h[k]-=.292;
      pix[4*k+1]=byte(.837+.16*rnd());
    }
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=4*at(x,y);
    pix[i+2]=byte(.5+h[at(x-1,y)]-h[at(x+1,y)]);
    pix[i+3]=byte(.5+h[at(x,y-1)]-h[at(x,y+1)]);
  }
  grain=new T.DataTexture(pix,n,n);
  grain.name='Metal enamel and salt';
  grain.wrapS=grain.wrapT=T.RepeatWrapping;
  grain.magFilter=T.LinearFilter;grain.minFilter=T.LinearMipmapLinearFilter;
  grain.generateMipmaps=true;grain.anisotropy=4;grain.needsUpdate=true;
  return grain;
}

const vary=`
  varying vec3 fleetP,fleetN;
  varying vec2 fleetFinish;
  varying float tyreNumber;
`;
const finish=`
  {
    // Tri-planar object projections also follow doors, turrets, tyres
    // and service hatches. Blend the slopes, not normal-map colours.
    vec3 a=abs(fleetN),w=a*a;
    w=w*w*w;w/=max(.0001,dot(w,vec3(1.)));
    vec3 p=fleetP*.834;
    p+=tyreNumber*vec3(.396,.573,.719);
    vec4 x=texture2D(maintenance,p.zy+vec2(.147,.834));
    vec4 y=texture2D(maintenance,p.xz+vec2(.552,.363));
    vec4 z=texture2D(maintenance,p.xy+vec2(.051,.682));
    vec2 m=x.rg*w.x+y.rg*w.y+z.rg*w.z;
    vec3 grad=w.x*vec3(0.,x.a-.5,x.b-.5)+w.y*vec3(y.b-.5,0.,y.a-.5)+w.z*vec3(z.b-.5,z.a-.5,0.);
    vec3 s=dFdx(-vViewPosition),t=dFdy(-vViewPosition);
    vec3 u=cross(t,normal),v=cross(normal,s);
    float det=dot(s,u);
    vec3 relief=u*dot(dFdx(fleetP),grad)+v*dot(dFdy(fleetP),grad);
    float nearby=1.-smoothstep(13.,41.,length(vViewPosition));
    normal=normalize(normal+nearby*relief*(.731*sign(det)/max(1.e-9,abs(det))));
    float exposed=fleetFinish.x;
    float shelter=fleetFinish.y;
    float clean=smoothstep(.13,.65,diffuse.g);
    float scratch=nearby*smoothstep(.666,.952,m.y)*clean;
    float lift=smoothstep(.19,.83,m.x);
    diffuseColor.rgb*=vec3(.919,.935,.958)+vec3(.212,.203,.171)*lift;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.313,.256),scratch*.365);
    roughnessFactor=clamp(roughnessFactor+.206*(m.x-.51)-scratch*.328,.21,.993);
    metalnessFactor=mix(metalnessFactor,.72,scratch*.71);
    #ifdef FLEET_ROAD
      float crust=0.,grime=0.;
      if(tyreNumber>.5){
        // The tread is free to roll. The snow trapped in a groove
        // stays on that particular block, independent of world yaw.
        float rim=smoothstep(.205,.359,length(fleetP.yz));
        grime=.85*rim*smoothstep(.385,.898,m.x);
        crust=rim*smoothstep(.66,.956,m.x+.23*(m.y-.5))*(.12+.56*(1.-a.x));
      }else{
        float up=smoothstep(.59,.93,fleetN.y*faceDirection);
        float cover=exposed*up;
        float deposits=smoothstep(.39,.72,m.x+.22*(m.y-.5));
        crust=cover*(.036+.82*deposits);
        float dirt=1.-smoothstep(.39,1.7,fleetP.y+.658*(.6-m.x));
        grime=(.167+.61*dirt)*smoothstep(.442,.793,m.x)*shelter;
      }
      float melt=clean*roadSnow;
      float salt=melt*min(.84,crust);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.17,.146,.119),grime*melt*.46);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.624,.717,.808)*(.954+.176*(m.y-.5)),salt);
      roughnessFactor=mix(roughnessFactor,.918,salt);
      metalnessFactor*=1.-salt;
    #endif
  }
`;
export function fleetFinish(m,road=false){
  const prior=m.onBeforeCompile,signature=m.customProgramCacheKey();
  m.onBeforeCompile=function(sh,r){
    prior.call(this,sh,r);
    sh.uniforms.maintenance={value:paintWear()};
    sh.uniforms.roadSnow=roadWinter;
    sh.vertexShader=vary+'attribute vec2 panelMask;\n'+sh.vertexShader.replace('#include <begin_vertex>',
      `#include <begin_vertex>
        fleetP=position; fleetN=normal; fleetFinish=panelMask;
        #ifdef USE_INSTANCING
          tyreNumber=float(gl_InstanceID)+1.;
        #else
          tyreNumber=0.;
        #endif`);
    sh.fragmentShader=vary+'uniform sampler2D maintenance; uniform float roadSnow;\n'+
      (road?'#define FLEET_ROAD\n':'')+
      sh.fragmentShader.replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+finish);
  };
  m.customProgramCacheKey=()=>signature+'|enamel'+Number(road);
}
