shader_type spatial;
render_mode blend_mix,cull_disabled,depth_draw_never;
varying vec3 p;
void vertex(){
 p=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
}
void fragment(){
 vec2 arc=p.xz-vec2(9.238,-62.182);
 arc=mat2(vec2(.99396,.10978),vec2(-.10978,.99396))*arc;
 arc.x=abs(arc.x)-.041;
 vec3 n=normalize(vec3(arc.x*4.3,1.,arc.y*6.675));
 vec3 v=normalize(CAMERA_POSITION_WORLD-p);
 vec3 r=reflect(-v,n);
 vec3 bounce=normalize(vec3(8.967,1.304,-62.421)-p);
 float warm=pow(max(.0,dot(r,bounce)),61.);
 float cold=pow(max(.0,dot(r,normalize(vec3(7.5,3.026,-62.)-p))),32.);
 float f=pow(1.-max(.0,dot(v,n)),3.);
 NORMAL=normalize(mat3(VIEW_MATRIX)*n);
 ROUGHNESS=.123;
 METALLIC=.149;
 ALBEDO=vec3(.045,.141,.175);
 EMISSION=vec3(1.18,.739,.416)*warm+vec3(.7,.817,.834)*cold;
 ALPHA=clamp(.243+.376*f+.413*warm+.233*cold,.21,.64);
}
