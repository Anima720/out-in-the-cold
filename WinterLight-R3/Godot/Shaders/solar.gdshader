// Generated from R2 by Tools/ground.py.
shader_type canvas_item;
render_mode unshaded,blend_disabled;
uniform vec2 origin;
uniform vec2 across;
uniform vec2 up;
uniform float uT;
uniform float uPolar;
uniform float uStormSky;
uniform sampler2D lattice:repeat_enable,filter_linear_mipmap;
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
void fragment(){
 vec2 p=origin+across*(UV.x-.5)+up*(UV.y-.5);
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
 COLOR=vec4(through,0.,0.,1.);
}
