shader_type spatial;
render_mode unshaded, cull_disabled, depth_draw_never, blend_add, fog_disabled;
uniform float power;
uniform vec4 pools[8];
varying vec3 direction;
varying vec3 angle;
varying float along;
void vertex(){
 vec4 p=MODELVIEW_MATRIX*vec4(VERTEX,1.);
 direction=-p.xyz;
 angle=MODELVIEW_NORMAL_MATRIX*NORMAL;
 along=UV.x;
 POSITION=pools[clamp(int(UV.y),0,7)].w>.5?PROJECTION_MATRIX*p:vec4(2.,2.,2.,1.);
}
void fragment(){
 if(along<0.||along>1.25)discard;
 float d=length(direction);
 float f=abs(dot(normalize(direction),normalize(angle)));
 float local=smoothstep(.4,3.7,d)*(1.-smoothstep(32.,96.,d));
 float halo=.038*exp(-1.86*along)+.14*exp(-13.*along);
 ALBEDO=vec3(1.,.62,.28);
 ALPHA=halo*f*f*power*local;
}

