// Adapted from the local R2 source by Tools/effects.py.
shader_type spatial;
render_mode unshaded, cull_back, fog_disabled;
#define GUNLINE
#include "res://Shaders/liquid.gdshaderinc"

uniform sampler2D grains : repeat_enable, filter_linear_mipmap;
uniform vec3 moon;
uniform float seconds;
float n(vec2 p){return texture(grains,(p+.5)/128.).r;}
float fractal(vec2 p){
  mat2 m=mat2(vec2(1.81,-.86),vec2(.86,1.81));
  float v=.51*n(p);p=m*p;v+=.255*n(p);p=m*p;v+=.134*n(p);
  p=m*p;v+=.071*n(p);p=m*p;return v+.03*n(p);
}
vec3 horizon(float s){
  return vec3(.042,.083,.142)+vec3(.092,.152,.211)*pow(s,6.);
}

varying vec3 wp;
varying vec3 slope;
#ifdef GUNLINE
  uniform vec4 pressure[3];
  uniform int mirrorMode;
  uniform sampler2D mirrorImage : repeat_disable, filter_linear;
  uniform mat4 mirrorVP;
#endif
float trail(vec2 p,float size,float wl_noise){
  p/=size;
  float off=abs(p.x)-3.-max(p.y+47.,0.)*.102;
  float track=1.-smoothstep(.6,4.,abs(off+wl_noise*2.6));
  track+=smoothstep(35.,51.,p.y)*(1.-smoothstep(2.,14.,abs(p.x+wl_noise*3.)));
  return track*smoothstep(-57.,-28.,p.y)*(1.-smoothstep(61.,304.,p.y));
}
void vertex(){
  wp=VERTEX;
  vec4 kx=vec4(.074,.23,.32,.75),kz=vec4(-.105,.11,-.48,.48);
  vec4 a=kx*wp.x+kz*wp.z+vec4(.93,-1.36,2.21,-3.48)*seconds;
  vec4 amp=vec4(.371,.279,.151,.081);
  wp.y+=dot(sin(a),amp);
  vec4 wave=amp*cos(a);
  slope=vec3(-dot(kx,wave),1.,-dot(kz,wave));
  VERTEX=wp;}
void fragment(){
  vec3 view=normalize(CAMERA_POSITION_WORLD-wp);
  float dist=length(CAMERA_POSITION_WORLD-wp);
  vec2 p=wp.xz;
  vec2 wind=vec2(seconds*.63,seconds*3.22);
  vec2 w=texture(grains,(p*vec2(.56,1.27)-wind)/128.).rg-.5;
  vec2 r=texture(grains,(p*vec2(1.36,4.23)+wind)/128.).gb-.5;
  vec2 wr=(w*.227+r*.138)*(1.-.85*smoothstep(72.,860.,dist));
  vec3 norm=normalize(slope+vec3(wr.x,0.,wr.y));
  vec3 refl=reflect(-view,norm);
  float spec=max(0.,dot(refl,moon)),a=max(0.,dot(-view,moon));
  float fresnel=pow(clamp(1.-dot(view,norm),0.,1.),3.18);
  vec3 fog=horizon(a);
  vec3 c=mix(vec3(.003,.014,.028),vec3(.008,.043,.061),clamp(wp.y+16.38,0.,1.));
  c=mix(c,fog*.63,.062+.679*fresnel);
  c+=vec3(.41,.744,.99)*(.067*pow(spec,16.)+.344*pow(spec,138.)+2.72*pow(spec,1171.));
  // Orange and cool work lights broken up by near-field chop.
  vec2 rays=p+refl.xz*12./max(.09,refl.y);
  float hit=1.-smoothstep(2.,17.,abs(abs(rays.x)-21.));
  float pools=pow(max(0.,cos(.257*rays.y)),5.);
  c+=hit*smoothstep(.043,.154,refl.y)*(1.-smoothstep(100.,153.,abs(rays.y)))*
     mix(vec3(.013,.081,.131),vec3(.284,.126,.037),pools)*(.47+w.y);
  #ifdef GUNLINE
    if(mirrorMode==1){
      vec4 image=mirrorVP*vec4(wp.x,-16.,wp.z,1.);
      vec2 loc=image.xy/max(.001,image.w)*.5+.5;
      vec2 bend=(mat3(VIEW_MATRIX)*vec3(norm.x,0.,norm.z)).xy;
      // Fragment the waterline horizontally. Long vertical glints follow
      // the swell; the broad lobe remains stable on distant wave crests.
      loc+=bend*vec2(.105,.474)+vec2(wr.x*.036,wr.y*.192);
      vec2 border=min(loc,1.-loc);
      float bounds=smoothstep(.005,.063,min(border.x,border.y));
      vec3 reflected=reflected_light(mirrorImage,vec2(loc.x,1.-loc.y),1.17+length(wr)*4.65).rgb;
      c=mix(c,reflected*vec3(.81,.894,.962),(.217+.511*fresnel)*bounds);
    }
    // Use the ignition positions, not the recoiling barrels. The flash
    // travels with the reflection vector. Pressure reaches the surface
    // later and kicks a thin, broken scarf of spray off the swells.
    float wash=0.;
    for(int i=0;i<3;i++){
      float age=pressure[i].w;
      if(age<0.||age>.68)continue;
      vec3 delta=pressure[i].xyz-wp;
      float range=max(1.,length(delta));
      float cover=smoothstep(9.,18.,wp.x);
      float glint=max(0.,dot(refl,delta/range));
      float profile=pow(glint,29.)*.51+pow(glint,194.)*2.5+pow(glint,540.)*5.3;
      float lit=exp(-age*7.4)*cover*min(1.,644./(range*range));
      c+=vec3(1.,.349,.076)*lit*(.18+profile);
      float front=abs(range-age*123.+w.x*.68);
      wash+=cover*(1.-smoothstep(.46,4.8,front))*(1.-smoothstep(.155,.57,age));
    }
  #endif
  float bow=max(0.,p.y+99.);
  float curl=abs(p.x)-min(13.5,.7+bow*.44)-bow*.082;
  float churn=(1.-smoothstep(1.,8.+.025*bow,abs(curl+w.x*3.7)))*smoothstep(-104.,-82.,p.y);
  churn*=1.-smoothstep(42.,269.,p.y);
  churn+=smoothstep(127.,146.,p.y)*(1.-smoothstep(7.,32.+bow*.038,abs(p.x)+r.y*5.))*(1.-smoothstep(199.,583.,p.y));
  churn+=trail(p-vec2(-137.0,-245.0),0.968,w.x);
churn+=trail(p-vec2(196.0,-484.0),1.249,w.x);
churn+=trail(p-vec2(-232.0,155.0),0.861,w.x);
churn+=trail(p-vec2(226.0,-6.0),1.039,w.x);
  float foam=smoothstep(.201,.81,fractal(p*vec2(.39,.17)-wind*.51)+r.x*.172);
  float crest=smoothstep(.57,.89,wp.y+16.+w.x*.371);
  #ifdef GUNLINE
    c=mix(c,vec3(.364,.47,.55),min(.91,wash*(.15+.79*foam+.21*crest)));
  #endif
  c=mix(c,vec3(.217,.372,.491),clamp((churn*1.39+.43*crest)*foam,0.,1.));
  c=mix(c,fog,smoothstep(246.,1640.,dist));

  ALBEDO=c;
  
  
}

