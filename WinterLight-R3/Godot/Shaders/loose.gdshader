// Dropped weapon contact shadows, sampled from the R2 side-projection atlas.
shader_type spatial;
render_mode unshaded, depth_draw_never, cull_disabled, fog_disabled;
uniform sampler2D masks: filter_linear, repeat_disable;
varying vec4 limits;
varying vec4 strength;
void vertex(){
 limits=CUSTOM0;strength=CUSTOM1;
 vec4 pt=PROJECTION_MATRIX*MODELVIEW_MATRIX*vec4(VERTEX,1.);
 pt.z+=.000005;
 POSITION=pt;
}
void fragment(){
 vec2 edge=min(limits.xy,limits.zw);
 float inside=smoothstep(.001,.021,min(edge.x,edge.y));
 vec2 a=texture(masks,UV).rg,b=texture(masks,UV+strength.zw).rg;
 ALBEDO=vec3(.003,.004,.005);
 ALPHA=inside*dot(mix(a,b,.39),strength.xy);
}
