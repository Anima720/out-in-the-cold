shader_type spatial;
render_mode blend_mul, unshaded, depth_draw_never, cull_disabled, fog_disabled;
uniform float clock;
uniform sampler2D ink : repeat_disable, filter_linear_mipmap;
varying vec2 st;
varying vec2 heading;
varying float weight;
void vertex(){
 vec4 stamp=INSTANCE_CUSTOM;
 st=vec2((stamp.w<0.?1.-UV.x:UV.x)*.475+.0125+.5*stamp.y,1.-UV.y*.97-.015);
 vec4 p=MODELVIEW_MATRIX*vec4(VERTEX,1.);
 float age=clock-stamp.x;
 weight=(1.-smoothstep(8.,44.,length(p.xyz)))*abs(stamp.w)*(1.-smoothstep(stamp.z*.39,stamp.z,age));
 heading=normalize(MODEL_MATRIX[2].xz);
 vec4 clip=PROJECTION_MATRIX*p;
 clip.z+=.000006;
 POSITION=weight>.004?clip:vec4(2.,2.,2.,1.);
}
void fragment(){
 vec4 a=texture(ink,st);
 float pit=a.r-56./255.;
 vec2 n=a.gb-vec2(128./255.);
 float shade=dot(n,vec2(.72*heading.y-.4*heading.x,.72*heading.x+.4*heading.y));
 vec3 f=vec3(1.)+(vec3(.72,.61,.49)*(-pit)*(.81+.39*a.a)+.52*shade)*weight;
 ALBEDO=max(vec3(.32),f);
 ALPHA=1.;
}

