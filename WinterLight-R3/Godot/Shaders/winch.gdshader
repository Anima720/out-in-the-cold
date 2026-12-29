// Retrieval chopper, lamp haze locked to the moving winch assembly.
shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never,cull_disabled;
uniform float power=1.;
uniform float time;
uniform float softness=1.;
varying vec3 local;
void vertex(){local=VERTEX;}
void fragment(){
 if(local.z<-.001||local.z>1.001)discard;
 float z=local.z;
 float edge=clamp(abs(dot(normalize(NORMAL),normalize(VERTEX))),0.,1.);
 float falloff=smoothstep(.004,.021,z)*(1.-smoothstep(.76,1.,z));
 float ribbon=sin(local.x*48.+z*27.+time*2.)*sin(local.y*99.+z*10.+time*1.2);
 float cone=pow(edge,.94*softness)*(.074+.118*exp(-z*8.))*(.97+.083*ribbon);
 ALBEDO=vec3(.585,.769,.955);ALPHA=power*cone*falloff;
}
