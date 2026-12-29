// Generated from R2 by Tools/ground.py.
varying vec3 localP;
varying vec4 scarField;
uniform vec4 landLayers;
uniform vec4 landExtra;
uniform float depotLayer=0.;
uniform float crystals=1.;
uniform vec3 snowSun;
uniform sampler2D snowField:repeat_enable,filter_linear_mipmap;
uniform sampler2D taiga:repeat_disable,filter_linear;
uniform vec3 taigaView;
uniform sampler2D siteMask:repeat_disable,filter_linear_mipmap_anisotropic;
uniform sampler2D driftPattern:repeat_enable,filter_linear_mipmap_anisotropic;
uniform sampler2D crustN:repeat_enable,filter_linear_mipmap_anisotropic;
uniform sampler2D trackBed:repeat_disable,filter_linear_mipmap_anisotropic;
uniform sampler2D depotMask:repeat_disable,filter_linear_mipmap_anisotropic;
uniform sampler2D horizonField:repeat_disable,filter_linear_mipmap;
uniform sampler2D traffic:repeat_disable,filter_linear_mipmap_anisotropic;
uniform sampler2D rime:repeat_enable,filter_linear_mipmap_anisotropic;
uniform vec4 siteRect;
uniform vec4 trackRect;
uniform vec4 horizonRange;
uniform vec3 rakingLight;
uniform vec4 poolLight[8];
uniform float spillPower=0.;
uniform float shattered=0.;
vec3 fieldSlope(sampler2D grid,vec2 p){
  ivec2 i=(ivec2(floor(p))+ivec2(256))&ivec2(511);
  vec4 z=texelFetch(grid,i,0);
  vec2 f=fract(p),s=f*f*(3.-2.*f);
  vec2 q=mix(z.rb,z.ga,s.x);
  vec2 grad=vec2(mix(z.g-z.r,z.a-z.b,s.y),q.y-q.x);
  return vec3(mix(q.x,q.y,s.y),grad*(6.*f*(1.-f)));
}
vec3 snowMacro(vec2 p,float footprint){
  const mat2 breeze=mat2(vec2(.94,-.342),vec2(.342,.94));
  vec3 a=fieldSlope(snowField,p*.035), b=fieldSlope(snowField,p*.11+3.1);
  // Bend shorter ripples along the shelves of the long drifts. Account
  // for that bend in the gradient too, so that the lit side follows it.
  vec2 uv=breeze*p;
  uv.x+=2.86*a.x+1.87*b.x;
  vec3 c=fieldSlope(snowField,uv*vec2(.42,.065)+7.7);
  vec3 d=fieldSlope(snowField,uv*vec2(1.62,.21)+3.32);
  float fine=.029*(1.-smoothstep(.085,.41,footprint));
  vec2 slope=c.yz*vec2(.42,.065)*.275+d.yz*vec2(1.62,.21)*fine;
  vec2 grad=a.yz*(.445+2.86*slope.x)*.035+b.yz*(.28+1.87*slope.x)*.11;
  return vec3(.445*a.x+.28*b.x+.275*c.x+fine*(d.x-.5),grad+slope*breeze); }
float digHash(vec2 p){
        vec3 r=fract(p.xyx*vec3(.1031,.1027,.0973));
        r+=dot(r,r.yzx+19.19);
        return fract((r.x+r.y)*r.z);
      }
      float digNoise(vec2 p){
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(digHash(i),digHash(i+vec2(1.,0.)),f.x),
                   mix(digHash(i+vec2(0.,1.)),digHash(i+vec2(1.)),f.x),f.y);
      }
