// Generated from R2 by Tools/ground.py.
shader_type spatial;
render_mode cull_back,diffuse_burley,specular_schlick_ggx;
#include "res://Shaders/liquid.gdshaderinc"
uniform sampler2D spray:filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D mirrorImage:filter_linear,repeat_disable;
uniform mat4 mirrorVP;
uniform int mirrorMode=0;
varying vec2 deckXZ;
void vertex(){deckXZ=VERTEX.xz;}
void fragment(){
 vec4 col=COLOR*texture(spray,UV);
 vec3 glow=vec3(0.);
vec2 plate=abs(fract(deckXZ/vec2(4.223,7.547)+.5)-.5);
  vec2 weld=1.-smoothstep(vec2(.001),max(fwidth(plate)*1.25,vec2(.006)),plate);
  float rubber=abs(abs(deckXZ.x)-1.86);
  float track=(1.-smoothstep(.061,.47,rubber))*(1.-smoothstep(-35.,-7.,deckXZ.y));
  float stain=texture(spray,deckXZ*vec2(.009,.003)).r;
  float siteGrain=texture(spray,deckXZ*vec2(.179,.06)).r;
  float wetness=smoothstep(.56,.941,.67*stain+.33*siteGrain);
  col.rgb*=.74+1.11*(stain-.79)+1.57*(siteGrain-.779)-.149*max(weld.x,weld.y)-.39*track;
vec2 siteDrift=deckXZ+vec2(.11,.637)*(siteGrain-.72);
  vec2 lane=vec2(abs(siteDrift.x)-.829,mod(siteDrift.y+7.9+1.975,3.95)-1.975);
  float led=exp(-5.62*abs(lane.x)-1.9*abs(lane.y))*step(siteDrift.y,-6.);
  vec2 delta=(siteDrift-vec2(11.,19.))*vec2(.141,.19);
  float pool=exp(-dot(delta,delta));
  vec2 train=vec2(abs(siteDrift.x)-10.,mod(siteDrift.y+5.,10.)-5.);
  float side=exp(-.62*abs(train.x)-.43*abs(train.y));
  glow+=wetness*(vec3(.043,.29,.347)*led+
     vec3(.119,.061,.022)*pool+vec3(.044,.022,.01)*side);
 // Darkened wet nonskid coating broken by welds, tread and drains.
 float gloss=clamp(.77*wetness+.28*pool+.27*led-.16*track-.39*max(weld.x,weld.y),0.,1.);
 float grainTilt=(siteGrain-stain)*.039;
 float rough=clamp(.583-.306*wetness+.048*track,.17,.85);
 float filament=texture(spray,deckXZ*vec2(.036,.274)).g-.901;
 vec2 slope=vec2(grainTilt+.045*filament,grainTilt-.036*filament);
 vec3 n=normalize(NORMAL+mat3(VIEW_MATRIX)*vec3(slope.x,0.,slope.y));
 if(mirrorMode==2){
  vec3 pos=(INV_VIEW_MATRIX*vec4(VERTEX,1.)).xyz;
  vec4 p=mirrorVP*vec4(pos,1.);
  vec2 q=.5+.5*p.xy/max(.001,p.w);
  q.y=1.-q.y;
  q+=slope*vec2(1.3,2.34);
  vec2 gap=min(q,vec2(1.)-q);
  float safe=smoothstep(.0,.038,min(gap.x,gap.y));
  float tail=pow(1.-clamp(dot(n,VIEW),.0,1.),3.);
  float k=safe*(.105+.474*gloss)*(.196+.67*tail);
  vec3 line=reflected_light(mirrorImage,q,1.9+2.12*rough);
  vec3 halo=reflected_light(mirrorImage,q+vec2(.0,slope.y*.41),3.6);
  glow+=k*mix(line,halo,.37);
  col.rgb*=1.-k*.51;
 }
 NORMAL=n;ALBEDO=max(vec3(.001),col.rgb);EMISSION=glow;
 METALLIC=.248;ROUGHNESS=rough;SPECULAR=.387;
}
