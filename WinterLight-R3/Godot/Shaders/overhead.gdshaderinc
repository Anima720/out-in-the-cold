global uniform sampler2D sky_filter:repeat_disable,filter_linear;
global uniform vec4 sky_axis_u;
global uniform vec4 sky_axis_v;
global uniform vec4 sky_light;
global uniform vec3 sky_eye;

float wl_overhead(vec3 world){
 vec4 pt=vec4(world,1.);
 vec2 uv=vec2(dot(pt,sky_axis_u),dot(pt,sky_axis_v));
 vec2 d=abs(uv-.5);
 float k=(1.-smoothstep(.382,.496,max(d.x,d.y)))*sky_light.w;
 return k*(texture(sky_filter,uv).r*.649-.438);
}
