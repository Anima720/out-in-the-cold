// The field camera supplies the existing zoom. This optic only affects
// light at the eyepiece. The central ray, crosshair and aim stay identical.
import { THREE as T,smooth,clamp,G } from './core.js';

export function etchedSight(){
  const cut=[];
  for(let i=1;i<=12;i++){
    const x=52+26*i,h=i%4===0?22:i%2===0?12:7;
    cut.push(`M${x} ${-h}v${h*2} M${-x} ${-h}v${h*2}`);
  }
  const steps=[64,102,137].map((y,i)=>`M-13 ${y+15-i}L0 ${y}l13 ${15-i}`).join(' ');
  const curve=[];
  for(let i=0;i<8;i++){
    const x=-331+30*i,y=197-91/(1+.28*i);
    curve.push(`M${x} ${y-6}v12M${x} 197v${i%2?6:10}`);
  }
  return `<div class="scope-ret"><svg viewBox="-500 -500 1000 1000" aria-hidden="true">
    <g fill="none" stroke="#0e1313" stroke-linejoin="round" stroke-width="2.3">
      <path d="M-492 0H-49M49 0H492 ${cut.join(' ')} M0 179V488 M0 -470v61"/>
      <path stroke-width="5" d="${steps}"/>
      <path stroke-width="2.5" d="M-338 197H-111M-331 106 Q-272 151 -121 166 ${curve.join(' ')}"/>
      <path stroke-width="3" d="M-6 209H6M-9 236H9M-6 263H6M-12 290H12"/>
    </g>
    <g fill="#0c1010">
      <path d="M-476 -6H-392L-369 0 -392 6H-476Z M476 -6H392L369 0 392 6H476Z M-7 474V351L0 315 7 351V474Z"/>
      <g font-family="Consolas,monospace" font-weight="bold" font-size="26" text-anchor="middle">
        <text x="-260" y="55">8</text><text x="260" y="55">8</text>
        <text x="-156" y="55">4</text><text x="156" y="55">4</text>
        <text x="-331" y="94">2</text><text x="-211" y="135">6</text>
        <text x="-121" y="147">9</text>
      </g>
      <circle cx="0" cy="0" r="4.3"/>
    </g>
    <path d="M-22 29L0 6 22 29 0 17Z" fill="#ef5833" stroke="#4c1a0c" stroke-width="3" stroke-linejoin="round"/>
    <circle cx="0" cy="0" r="2.68" fill="#ff582e"/>
  </svg></div>`;
}

const sun=new T.Vector3();
export function setLongGlass(u,weapon,world){
  const roll=weapon.root?.rotation.z||0;
  const settle=smooth((weapon.adsT-.846)/.141);
  const kick=clamp(weapon.kick||0,0,1);
  const angle=-roll,k=world.sky.visible?Math.min(1,world.sun.intensity*.49):0;
  u.ocular.value.set(settle,kick,Math.cos(angle),Math.sin(angle));
  sun.copy(world.sunDir).transformDirection(G.camera.matrixWorldInverse);
  u.glints.value.set(sun.x*k,sun.y*k,Math.max(0,-sun.z)*k,G.storm||0);
}

export const scopeGLSL=`
  #ifdef LONG_GLASS
  uniform vec4 ocular,glints;
  // A pair of offset stops model a soft crescent as the eye settles.
  // Eye displacement never moves the centre of the image.
  float apertureStop(vec2 p){
    float raw=1.-ocular.x;
    vec2 offset=vec2(-.316,.107)*raw+vec2(.029,-.116)*ocular.y;
    return max(length(p),length(p+offset)+raw*.29);
  }
  vec3 eyecup(vec2 p,float cut){
    float r=length(p);
    vec2 d=p/max(.001,r);
    vec2 l=normalize(vec2(-.31,.78)+glints.xy*.62);
    float rimLight=clamp(.5+.5*dot(d,l),.0,1.);
    float t=atan(d.y,d.x);
    float scratch=h(floor(vec2(t*483.,r*187.)));
    float grain=h(gl_FragCoord.xy);
    float slope=.5+.5*cos(188.*t);
    float grooves=smoothstep(.23,.94,slope);
    float knurl=smoothstep(1.091,1.102,r)*(1.-smoothstep(1.194,1.208,r));
    float sheen=pow(rimLight,3.)*(.81+.43*scratch);
    float lip=1.-smoothstep(.0015,.007,abs(r-1.016));
    float cutRing=1.-smoothstep(.0018,.005,abs(r-1.083));
    float lip2=1.-smoothstep(.002,.01,abs(r-1.237));
    float foot=smoothstep(1.024,1.038,r)*(1.-smoothstep(1.062,1.088,r));
    float outer=1.-smoothstep(1.219,1.39,r);
    vec3 hard=vec3(.78,.86,.91);
    vec3 light=vec3(.012,.013,.016)+hard*(.015+.034*sheen)*outer;
    light+=hard*knurl*(.024+.041*grooves)*(.18+.82*sheen);
    light+=vec3(.149,.154,.153)*lip*(.17+.95*sheen);
    light+=hard*(.089*cutRing+.045*lip2)*(.4+.8*sheen);
    light+=vec3(.157,.151,.136)*foot*(.24+sheen)*(.66+.13*cos(r*756.));
    light+=vec3(.307,.214,.135)*cutRing*(1.-smoothstep(.001,.018,abs(t-1.57)));
    light+=vec3(.018,.021,.023)*smoothstep(1.273,1.38,r)*(1.-smoothstep(1.44,1.7,r))*sheen;
    light*=.318+.682*smoothstep(.999,1.024,r);
    light+=vec3(.009,.013,.016)*(1.-smoothstep(.996,1.016,r));
    light+=(grain-.5)*(.013+.024*outer);
    return max(vec3(.002),light);
  }
  vec3 throughGlass(vec3 c,vec2 p,float cut,vec2 sampleUv,vec3 tube){
    float r=length(p),edge=smoothstep(.52,1.,r);
    vec2 stepUV=p*uPixel*edge*1.61;
    // Coating reflections and chromatic dispersion at the rim. A broad
    // clear centre keeps the original contrast and sampling footprint.
    vec2 fringe=vec2(texture2D(tDiffuse,sampleUv+stepUV).r,texture2D(tDiffuse,sampleUv-stepUV).b);
    c.rb=mix(c.rb,fringe,.41*edge);
    float y=dot(c,vec3(.2126,.7152,.0722));
    c=mix(c,vec3(y),.079*edge)*vec3(1.-.081*edge,1.-.036*edge,1.+.052*edge);
    c*=1.-.23*edge-.48*smoothstep(.82,1.011,cut);
    vec2 flare=p-vec2(.236,-.21)*glints.xy;
    float ghost=exp(-13.*dot(flare+.25,flare+.25));
    c+=vec3(.18,.232,.304)*ghost*pow(glints.z,12.)*.45;
    vec2 d=p/max(.001,r);
    float top=smoothstep(.01,1.,dot(d,normalize(vec2(-.47,.691)+glints.xy*.52)));
    c+=mix(vec3(.071,.041,.019),vec3(.059,.148,.206),top)*edge*(.38+.59*edge);
    c+=vec3(.187,.266,.281)*smoothstep(.92,1.,cut)*top;
    float seed=h(floor(p*43.));
    float speck=1.-smoothstep(.03,.197,length(fract(p*43.)-.3-.41*seed));
    c+=vec3(.277,.367,.446)*glints.w*speck*smoothstep(.69,.9,r)*smoothstep(.64,.97,seed);
    return mix(c,tube,smoothstep(.981,1.007,cut));
  }
  #endif
`;
