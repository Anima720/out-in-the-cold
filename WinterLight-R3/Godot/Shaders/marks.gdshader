// Original two-by-four decal atlas. The simulation owns each slot,
// surface transform, coverage and lifetime, including the moving train.
shader_type spatial;
render_mode cull_back, blend_mix, depth_draw_never, diffuse_burley, specular_schlick_ggx;
uniform sampler2D blots:repeat_disable,filter_linear_mipmap_anisotropic;
varying flat vec3 record;
void vertex(){
 record=INSTANCE_CUSTOM.xyz;
 vec4 pt=PROJECTION_MATRIX*MODELVIEW_MATRIX*vec4(VERTEX,1.);
 pt.z+=.0000027;
 POSITION=record.y<.0001?vec4(2.,2.,2.,1.):pt;
}
void fragment(){
 vec2 cell=vec2(mod(record.z,4.),floor(record.z*.25));
 vec2 coord=(cell+clamp(UV,.004,.996))*vec2(.25,.5);
 vec2 surface=texture(blots,vec2(coord.x,1.-coord.y)).rg;
 float low=1.-record.x;
 float mask=smoothstep(low,low+.035,surface.r)*record.y;
 if(mask<.002)discard;
 float centre=smoothstep(low+.03,low+.32,surface.r);
 ALBEDO=mix(vec3(.045,.002,.002),vec3(.10,.005,.004),centre)*(.88+.25*surface.g);
 ROUGHNESS=mix(.6,.24,centre);
 SPECULAR=.31;
 ALPHA=mask;
}
