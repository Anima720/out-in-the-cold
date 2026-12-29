// Adapted from the local R2 source by Tools/effects.py.
shader_type spatial;
render_mode unshaded, cull_front, depth_draw_never;

uniform vec3 top;
uniform vec3 bot;
uniform vec3 sunDir;
uniform vec2 uShift;
uniform float uT;
uniform float uFog;
uniform float uPolar;
uniform float uNight;
uniform sampler2D lattice : repeat_enable, filter_linear_mipmap;
varying vec3 ray;


vec3 fieldSlope(sampler2D grid,vec2 p){
  ivec2 i=(ivec2(floor(p))+ivec2(256))&ivec2(511);
  vec4 z=texelFetch(grid,i,0);
  vec2 f=fract(p),s=f*f*(3.-2.*f);
  vec2 q=mix(z.rb,z.ga,s.x);
  vec2 grad=vec2(mix(z.g-z.r,z.a-z.b,s.y),q.y-q.x);
  return vec3(mix(q.x,q.y,s.y),grad*(6.*f*(1.-f)));
}
float wl_noise(vec2 p) {
  vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return texture(lattice,(i+f+256.5)/512.).r;
}
const mat2 turn=mat2(vec2(1.62,1.22),vec2(-1.22,1.62));
// The broad bank casts its own shadow. Limit the finer layer to the
// available angular resolution, especially close to the horizon.
float detail(vec2 p,float footprint){
  float sum=0.,a=.56;
  for(int i=0;i<3;++i){
    sum+=(wl_noise(p)-.5)*a*(1.-smoothstep(.42,1.35,footprint));
    a*=.5; footprint*=2.03; p=turn*p+2.4;
  }
  return .5+sum;
}

float hash(vec2 p) {
  vec3 q = fract(p.xyx * vec3(.1031,.1030,.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

uniform sampler2D lunar : repeat_enable, filter_linear_mipmap;
uniform float uDawn;
uniform float uStormSky;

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
  float warp=wl_noise(vec2(az*4.1,t))-.5;
  float base=.332+.083*sin(az*3.+t)+warp*.045+.048*head.y;
  float aurora_distance=d.y-base;
  float ripple=az+.082*aurora_distance+.1*warp+.051*sin(az*12.+.6*t);
  float fold=wl_noise(vec2(ripple*26.,.136*t));
  float trace=wl_noise(vec2(ripple*91.,.73*t));
  float height=.09+.183*fold;
  float column=smoothstep(-.033,.021,aurora_distance)*(1.-smoothstep(.014,height,aurora_distance));
  float edge=exp(-abs(aurora_distance-.007)*54.);
  float gap=wl_noise(vec2(az*2.25,.51*t));
  float filaments=.47*fold+mix(.5,trace,1.-smoothstep(.004,.014,px))*.264;
  float distant=.41*exp(-abs(aurora_distance-.143+.057*sin(az*6.)) * 27.);
  vec3 hue=mix(vec3(.035,.432,.307),vec3(.167,.087,.272),smoothstep(.037,.226,aurora_distance));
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

void vertex(){
   ray=VERTEX;
   vec4 clip=PROJECTION_MATRIX*vec4(mat3(VIEW_MATRIX)*VERTEX,1.);
   clip.z=0.0000008*clip.w;
   POSITION=clip;
   VERTEX=normalize(ray)*33.;
 }
void fragment() {
  vec3 d=normalize(ray);
  float h=max(d.y,0.), sd=clamp(dot(d,sunDir),0.,1.);
  vec2 p=d.xz/(h+.14)*vec2(1.,1.45)+uShift;
  
  vec2 wind=vec2(.012,.004)*uT;
  vec2 footprint=fwidth(p),bank=p*1.35+wind;
  float stepPx=max(footprint.x,footprint.y);
  vec3 loft=fieldSlope(lattice,bank);
  bank=turn*bank+2.4;
  vec3 roll=fieldSlope(lattice,bank);
  float cloud=loft.x*.52+roll.x*.26+.22*detail(turn*bank+2.4,5.55*stepPx);
  float veil=detail(p*3.2-wind*.58+cloud*.7,3.2*stepPx);
  float wisps=(wl_noise(p*vec2(14.,24.)+wind*3.1+veil*1.73)-.5)*
    (1.-smoothstep(.36,1.04,stepPx*24.));
  float n=cloud*.74+veil*.35+wisps*.083;
  float optical=clamp(n+.114*uPolar+.092*uStormSky,0.,1.);
  float cover=smoothstep(.34,.716,optical);
  float core=smoothstep(.51,.898,optical);
  float through=1.-cover*(.476+.507*core);

  vec3 col=mix(bot,top,pow(min(h*2.2,1.),.8));
  float pixel=clamp(length(fwidth(d))*.525, .00006,.019);
  vec2 slope=loft.yz*.52+(roll.yz*turn)*.26;
  float face=clamp(.49-.85*dot(slope,sunDir.xz),0.,1.);
  // Sample the bank above and ahead of the illuminated edge. Grazing
  // light is screened farther into the cloud at sunrise.
  vec2 incident=sunDir.xz*vec2(1.,1.45)*(.19+.21*uDawn);
  vec2 base=p*1.35+wind;
  float upstream=.6*wl_noise(base+incident)+.4*wl_noise(turn*(base+.35*incident)+2.4);
  float silver=clamp(.45+(cloud-upstream)*1.61+.62*(face-.5),.012,1.);
  float feather=smoothstep(.32,.57,n)*(1.-smoothstep(.56,.79,n));
  if(uPolar>0.) {
    float bright=pow(sd,6.);
    float haze=exp(-abs(h-.079)*7.56);
    float altitude=smoothstep(.019,.21,h);
    vec3 warm=mix(vec3(1.,.769,.563),vec3(1.,.476,.163),uDawn);
    vec3 vapour=mix(1.14*top,bot,.17+.45*veil);
    vapour*=1.24-.823*core+.38*silver+.21*wisps;
    vapour*=mix(vec3(1.),vec3(.81,.889,1.03),core);
    vapour+=warm*(.514*bright+.192*haze)*feather*(.236+1.1*silver);
    vec3 high=mix(top,vec3(.054,.123,.232),.42*uDawn);
    vec3 air=mix(bot,high,pow(min(h*1.991,1.),.82));
    air+=vec3(.171,.17,.169)*haze+warm*bright*(.13+.108*uDawn);
    air+=warm*exp(-abs(h-.151)*8.)*uDawn*(.085+.34*bright);
    float sweep=detail((p+wind*.54)*vec2(3.14,17.2),stepPx*14.);
    air+=vec3(.124,.144,.159)*smoothstep(.41,.8,sweep)*smoothstep(.16,.46,h);
    col=mix(air,vapour,cover*altitude*.964);
    vec3 edge=warm*(.48+.53*silver)*pow(sd,14.)*feather;
    col+=edge*(.49+.57*uDawn);
    float a=length(d-sunDir);
    col+=lowSun(d,pixel,a,sd,core,through)*(1.-.51*uStormSky);
    col=mix(bot,col,smoothstep(-.021,.144,d.y));
  } else {
    // Preserve the epilogue's own palettes.
    float cut=smoothstep(.35,.75,n);
    col=mix(col,mix(vec3(.42,.46,.52),vec3(.86,.88,.9),smoothstep(.4,.9,veil)),cut*smoothstep(.02,.25,h)*.75);
    col+=vec3(1.,.86,.68)*(pow(sd,18.)*.35+pow(sd,3.)*.08)*(1.-cut*.6);
    col=mix(col,bot,(1.-smoothstep(0.,.22,h))*uFog);
  }
  // Keep the moon above the ridge until it fades. The sun emerges
  // separately, instead of the moon itself changing colour and falling.
  if(uNight>.105){
    vec3 axis=uDawn>.001?normalize(vec3(.395,.524,-.78)):sunDir;
    float a=length(d-axis);
    float phase=pow(clamp(dot(d,axis),0.,1.),10.);
    vec3 sky=mix(bot,top,smoothstep(-.009,.365,h));
    float open=clamp(1.-.89*cover-.31*uStormSky,0.,1.);
    sky+=constellations(d,pixel)*open*smoothstep(.133,.378,h);
    if(d.y>.04&&d.y<.83)
      sky+=curtain(d,pixel)*smoothstep(.044,.189,h)*(.24+.69*open)*(1.-.78*uStormSky);
    vec3 reflected=vec3(.36,.59,.87);
    vec3 halo=reflected*(.112*exp(-a*5.3)+.342*exp(-a*28.)+.018*exp(-abs(a-.382)*93.));
    vec3 ice=mix(vec3(.046,.085,.145),vec3(.071,.143,.224),face*.46+.34*veil);
    ice*=1.19-.91*core+.26*silver+.27*wisps;
    ice+=reflected*feather*(.01+.129*phase)*(.31+.86*silver);
    float cloudEnd=smoothstep(.024,.183,h);
    sky=mix(sky,ice,cover*cloudEnd*.72);
    float moonlight=1.-smoothstep(.24,.94,uDawn);
    sky+=halo*(.342+.62*through)*moonlight;
    sky+=lunarDisc(d,axis,pixel,a)*(.21+.79*through)*(1.-.71*uStormSky)*moonlight;
    sky+=vec3(.109,.044,.018)*exp(-h*11.)*pow(max(0.,-d.z),5.);
    col=mix(col,mix(bot,sky,smoothstep(.0,.136,h)),smoothstep(.105,.602,uNight));
  }
  ALBEDO=col;
  
  
}
