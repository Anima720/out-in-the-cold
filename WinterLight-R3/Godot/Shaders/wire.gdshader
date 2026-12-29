shader_type spatial;
render_mode unshaded, depth_draw_never, cull_disabled, fog_disabled;
uniform float mist;
varying vec3 band;
varying float eye_depth;
void vertex(){
 vec4 p=MODELVIEW_MATRIX*vec4(VERTEX,1.);
 vec3 along=mat3(MODELVIEW_MATRIX)*NORMAL;
 eye_depth=-p.z;
 vec2 dir=along.xy*eye_depth+along.z*p.xy;
 vec2 sideways=vec2(-dir.y,dir.x)*inversesqrt(max(1.e-9,dot(dir,dir)));
 float pixel=.5*VIEWPORT_SIZE.y*abs(PROJECTION_MATRIX[1][1])/max(.05,eye_depth);
 float radius=min(pixel*UV.y,32.);
 float edge=(radius+.82)*UV.x;
 p.xy+=sideways*edge/pixel;
 vec4 clip=PROJECTION_MATRIX*p;
 POSITION=clip;
 band=vec3(edge,radius,1.)*clip.w;
}
void fragment(){
 vec2 b=band.xy/max(.0001,band.z);
 float d=abs(b.x);
 float coverage=clamp(.5+b.y-d,0.,1.)-clamp(.5-b.y-d,0.,1.);
 float haze=eye_depth*mist;
 ALBEDO=vec3(.017,.022,.026);
 ALPHA=.95*coverage*exp(-haze*haze);
}

