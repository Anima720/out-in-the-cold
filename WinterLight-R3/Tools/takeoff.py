"""Catapult deck reflections and wingtip condensation, using the R2 positions."""
from ground import gl,save,piece,get,bt
mist="""
shader_type spatial;
render_mode unshaded,cull_disabled,blend_mix,depth_draw_never;
uniform sampler3D wakeField:filter_linear,repeat_enable;
uniform vec4 shade;
uniform float wakeTime;
varying vec3 vWakePoint;
varying vec3 vWakeUV;
void vertex(){
 vec3 lateral=cross(CUSTOM0.xyz,normalize(CAMERA_POSITION_WORLD-VERTEX));
 if(dot(lateral,lateral)<.00004)lateral=INV_VIEW_MATRIX[0].xyz;
 VERTEX+=normalize(lateral)*CUSTOM1.x*(.115+1.54*CUSTOM1.y);
 vWakePoint=VERTEX;
 vWakeUV=CUSTOM1.xyz;
}
void fragment(){
 vec4 col=shade;
"""+gl(get('wing-wake','float age=vWakeUV.y;'))+"""
 ALBEDO=col.rgb;
 ALPHA=clamp(col.a,0.,1.);
}
"""
save('vortex.gdshader',mist)
wet=gl(piece('wing-apron','const wet='+bt,bt)).replace('texture(map,','texture(spray,')
reflection=gl(piece('wing-apron','const reflection='+bt,bt))
deck="""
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
"""+wet+'\n'+reflection+"""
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
"""
save('apron.gdshader',deck)

