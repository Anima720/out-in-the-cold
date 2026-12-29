shader_type spatial;
render_mode blend_add, unshaded, cull_disabled, depth_draw_never;
uniform vec3 tint;
uniform float strength;
void vertex(){
 vec4 v=MODELVIEW_MATRIX*vec4(0.,0.,0.,1.);
 v.xy+=VERTEX.xy*min(7.,1.62-.048*v.z);
 v.z+=.17;POSITION=PROJECTION_MATRIX*v;
}
void fragment(){
 vec2 xy=UV*2.-1.;
 float r=length(xy);
 float a=exp(-r*6.)+.55*exp(-r*25.)+.055*exp(-abs(xy.y)*98.-abs(xy.x)*2.8);
 ALBEDO=tint;
 ALPHA=a*strength*(1.-smoothstep(.76,1.,r));
}
