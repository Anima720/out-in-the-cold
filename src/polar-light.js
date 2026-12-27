// One small, deterministic albedo/relief map. The lunar terminator and
// scattering are evaluated in view direction, independent of the screen.
import { THREE as T, mulberry32 } from './core.js';
let atlas;
const clamp=x=>Math.min(1,Math.max(0,x));
function impact(field,colour,n,x,y,r,depth,seed){
  const edge=Math.ceil(r*1.69);
  for(let j=Math.max(0,Math.floor(y-edge));j<=Math.min(n-1,y+edge);j++){
    for(let i=Math.max(0,Math.floor(x-edge));i<=Math.min(n-1,x+edge);i++){
      const index=i+j*n,dx=(i-x)/r,dy=(j-y)/r;
      const d=Math.sqrt(dx*dx+dy*dy);
      if(d>1.69)continue;
      const ring=d-1,rim=Math.exp(-45*ring*ring);
      const floor=clamp((.92-d)*2.91),peak=Math.exp(-84*d*d);
      field[index]+=depth*(rim*.5+peak*.53-floor);
      colour[index]+=(.26*rim-.05*floor+.21*peak+.085*seed*clamp(1.34-d));
    }
  }
}

export function lunarAtlas(){
  if(atlas)return atlas;
  const r=mulberry32(100771),n=256;
  const field=new Float32Array(n*n), colour=new Float32Array(n*n);
  const pixels=new Uint8Array(n*n*4);
  for(let span=64;span>=1;span>>=1){
    const stride=n/span+1,amp=Math.pow(span,.46);
    const knots=Float32Array.from({length:stride*stride},()=>r()-.5);
    for(let y=0;y<n;y++){
      const j=(y/span)|0,v=y/span-j,fy=v*v*(3-2*v);
      for(let x=0;x<n;x++){
        const i=(x/span)|0,u=x/span-i,fx=u*u*(3-2*u),k=j*stride+i;
        const lo=knots[k]*(1-fx)+knots[k+1]*fx, hi=knots[k+stride]*(1-fx)+knots[k+stride+1]*fx;
        const sample=lo+(hi-lo)*fy;
        colour[x+y*n]+=.078*sample;field[x+y*n]+=.154*amp*sample;
      }
    }
  }
  // Joined basalt plains, with irregular ejecta along the shorelines.
  const seas=[[-.34,.32,.31,.26],[-.568,.059,.197,.44],[-.194,-.234,.177,.27],
    [.221,.256,.175,.162],[.413,.071,.219,.16],[.643,-.084,.18,.167],
    [.721,.286,.123,.109],[.152,-.162,.151,.083],[-.82,.508,.193,.256]];
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const u=(x+.5)*2/n-1,v=(y+.5)*2/n-1,i=y*n+x;
    let basin=0;
    for(let k=0;k<seas.length;k++){
      const b=seas[k],dx=(u-b[0])/b[2],dy=(v-b[1])/b[3];
      basin=Math.max(basin,1-dx*dx-dy*dy+field[i]*.372);
    }
    colour[i]+=.735-.395*clamp(basin*3.1);
  }
  for(let j=0;j<643;j++){
    const radius=.86+Math.pow(r(),6)*6.24;
    impact(field,colour,n,n*r(),n*r(),radius,Math.sqrt(radius)*.284,r());
  }
  for(const [u,v,size] of [[.416,-.372,10],[-.218,.06,7.5],[-.171,-.649,8.4],[.096,.58,6]]) {
    const x=(1+u)*n*.5,y=(1+v)*n*.5;
    for(let i=0;i<19;i++){
      const t=r()*Math.PI*2,l=(1+r()*7)*size;
      for(let a=0;a<l;a+=.5){
        const ix=Math.round(x+Math.cos(t)*a+r()*1.83),iy=Math.round(y+Math.sin(t)*a+r()*1.83);
        if(ix>=0&&ix<n&&iy>=0&&iy<n)colour[iy*n+ix]+=(1-a/l)*.104;
      }
    }
    impact(field,colour,n,x,y,size,size*.121,1);
  }
  for(let i=0;i<n*n;i++){
    const j=i*4,dx=field[i+1]-field[i-1],dy=field[i+n]-field[i-n];
    pixels[j]=255*clamp(colour[i]);
    pixels[j+1]=255*clamp(.5-.41*(dx||0));
    pixels[j+2]=255*clamp(.5-.41*(dy||0));
    pixels[j+3]=255;
  }
  atlas=new T.DataTexture(pixels,n,n,T.RGBAFormat);
  atlas.name='Polar night • basalt and ejecta';
  atlas.magFilter=T.LinearFilter;atlas.minFilter=T.LinearMipmapLinearFilter;
  atlas.generateMipmaps=true;atlas.needsUpdate=true;
  return atlas;
}

// Spherical projections avoid the centre and edge discontinuities of
// a screen-space sprite. The ice halo remains tied to the light vector.
export const polarLights = `
uniform sampler2D lunar;
uniform float uDawn,uStormSky;

vec3 lunarDisc(vec3 d,vec3 axis,float px,float radius){
  vec3 east=normalize(cross(axis,vec3(0.,1.,0.)));
  vec3 north=cross(east,axis);
  const float scale=.028;
  float r=radius/scale;
  if(r>1.+px/scale)return vec3(0.);
  vec2 uv=vec2(dot(d,east),dot(d,north))/scale;
  float aa=clamp(px/scale,.009,.44);
  vec3 tex=textureLod(lunar,.5+.5*uv,max(0.,log2(108.*aa)-.52)).rgb;
  float disk=1.-smoothstep(1.-aa,1.+aa,r);
  vec3 shape=vec3(uv,sqrt(max(.0,1.-dot(uv,uv))));
  vec3 N=normalize(shape+vec3(tex.gb-.5,0.)*.826);
  vec3 light=normalize(vec3(.579,.207,.761));
  float dawn=dot(N,light);
  float key=smoothstep(-.01,.13,dawn)*(.37+.94*max(0.,dawn));
  vec3 colour=vec3(.096,.171,.26)+vec3(1.46,1.759,1.845)*tex.r*key;
  return disk*colour*(.96+.14*shape.z);
}

// A compact stereographic field. Fade unresolved stars instead of
// letting sharp subpixel glints break up when the player turns.
vec3 constellations(vec3 d,float pixel){
  vec2 cell=d.xz*(292./(1.+max(0.,d.y)));
  vec2 id=floor(cell);
  float value=hash(id);
  float footprint=clamp(298.*pixel/(1.+max(0.,d.y)),.025,1.16);
  float size=.043+.043*smoothstep(.997,1.,value);
  vec2 p=fract(cell)-.5;
  float r=length(p+.47*(vec2(hash(id+19.),hash(id-27.))-.5));
  float energy=smoothstep(.9941,1.,value)*size*size/(size*size+footprint*footprint*.3);
  float glitter=(1.-smoothstep(0.,size+.64*footprint,r))*energy;
  return mix(vec3(.54,.753,1.),vec3(1.,.873,.692),hash(id+10.))*glitter;
}

// A folded arc viewed from beneath. Vertical rays share horizontal
// phase rather than scrolling a two-dimensional sheet across the sky.
vec3 curtain(vec3 d,float px){
  float t=uT*.017;
  vec2 head=d.xz/max(.08,length(d.xz));
  float arc=dot(head,vec2(.914,.406));
  float az=arc*1.88+.21*sin(5.5*arc+t)+t*.53;
  float warp=noise(vec2(az*4.1,t))-.5;
  float base=.332+.083*sin(az*3.+t)+warp*.045+.048*head.y;
  float ray=d.y-base;
  float ripple=az+.082*ray+.1*warp+.051*sin(az*12.+.6*t);
  float fold=noise(vec2(ripple*26.,.136*t));
  float trace=noise(vec2(ripple*91.,.73*t));
  float height=.09+.183*fold;
  float column=smoothstep(-.033,.021,ray)*(1.-smoothstep(.014,height,ray));
  float edge=exp(-abs(ray-.007)*54.);
  float gap=noise(vec2(az*2.25,.51*t));
  float filaments=.47*fold+mix(.5,trace,1.-smoothstep(.004,.014,px))*.264;
  float distant=.41*exp(-abs(ray-.143+.057*sin(az*6.)) * 27.);
  vec3 hue=mix(vec3(.035,.432,.307),vec3(.167,.087,.272),smoothstep(.037,.226,ray));
  return hue*(column+edge*.46+distant)*(.31+.91*gap)*(.217+filaments)*(.67+.52*abs(arc));
}

// Direct and multiply scattered light in the leading, shaded and wispy
// sides of an advancing bank. The sun's neighbourhood is evaluated in
// angle, so it keeps its size in a zoom and across the final pan.
vec3 lowSun(vec3 d,float px,float sunRadius,float forward,float depth,float clearance){
  float halo=exp(-sunRadius*4.4);
  float flare=exp(-sunRadius*27.);
  float arc=exp(-abs(sunRadius-.381)*83.);
  float sundog=exp(-abs(d.y-sunDir.y)*55.);
  float disc=1.-smoothstep(.014-px,.016+px,sunRadius);
  vec3 straw=mix(vec3(1.,.795,.547),vec3(1.,.543,.247),uDawn);
  float light=clamp(.125+1.19*clearance-.163*depth,.09,1.);
  vec3 glint=straw*(halo*.56+flare*1.07+arc*(.024+.105*sundog))*light;
  float pillar=exp(-abs(d.x*sunDir.z-d.z*sunDir.x)*95.)*pow(forward,34.);
  glint+=vec3(1.04,.637,.367)*(.124+.19*uDawn)*pillar*light;
  glint+=vec3(6.38,5.66,4.44)*disc*(.32+.68*light);
  return glint;
}
`;
