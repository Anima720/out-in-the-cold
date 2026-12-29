// R2's 146 wind-driven strips. CUSTOM0 holds the independent XZ seed
// and the speed of each strip. They move in world space, behind hard
// surfaces, completely outside heated rooms. The camera owns no particle.
shader_type spatial;
render_mode unshaded, cull_disabled, blend_mix, depth_draw_never;
uniform sampler2D flocks : repeat_disable,filter_linear_mipmap;
uniform sampler2D terrain_depth : hint_depth_texture,repeat_disable,filter_nearest;
uniform vec4 gust_tint;
uniform vec3 gust;
uniform int roomCount;
uniform vec3 roomLow[4];
uniform vec3 roomHigh[4];
varying float wake;
varying vec3 passage;
void vertex(){
 vec2 span=vec2(88.,104.);
 vec2 eye=CAMERA_POSITION_WORLD.xz;
 vec2 centre=mod(CUSTOM0.xy+gust.xy*vec2(CUSTOM0.z,1.)-eye+span*.5,span)-span*.5;
 VERTEX.xz+=centre+eye;
 VERTEX.y*=1.+gust.z*(.7+CUSTOM0.z);
 wake=(1.-smoothstep(30.,42.,length(centre)))*smoothstep(1.5,7.,distance(VERTEX.xz,eye));
 passage=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
}
void fragment(){
 for(int i=0;i<4;i++){
  if(i>=roomCount)break;
  vec3 q=min(passage-roomLow[i],roomHigh[i]-passage);
  if(min(q.x,min(q.y,q.z))>-.036)discard;
 }
 vec2 tuft=abs(UV-.5)*2.;
 float fade=wake*(1.-smoothstep(.46,.98,max(tuft.x,tuft.y)))*.64;
 float z=textureLod(terrain_depth,SCREEN_UV,0.).r;
 vec4 hit=INV_PROJECTION_MATRIX*vec4(SCREEN_UV*2.-1.,z,1.);
 float margin=VERTEX.z-hit.z/max(.000001,hit.w);
 float soften=smoothstep(.0,.176,margin);
 ALBEDO=gust_tint.rgb;
 ALPHA=gust_tint.a*texture(flocks,vec2(UV.x,1.-UV.y)).a*fade*soften;
}
