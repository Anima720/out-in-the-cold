shader_type spatial;
render_mode unshaded, cull_disabled, depth_draw_never, blend_add;
global uniform vec4 wl_field;
uniform bool warning=false;
varying vec3 energy;
void vertex(){
 vec3 at=MODEL_MATRIX[3].xyz;
 float d=distance(at,CAMERA_POSITION_WORLD);
 float lens=sin(wl_field.y*3.33+floor(at.y*.125)*.21);
 float warm=1.-smoothstep(17.,43.,d);
 float size=1.61;
 float push=.18;
 if(warning){
  size=clamp(1.+d*.023,1.42,4.42);
  push=.292;
  energy=vec3(1.,.117,.035)*(.029+.775*smoothstep(.53,.96,lens));
 }else{
  energy=vec3(1.,.493,.127)*wl_field.w*warm*.311;
 }
 energy*=smoothstep(.41,2.26,d);
 vec4 e=VIEW_MATRIX*vec4(at,1.);
 e.xy+=VERTEX.xy*size;
 e.z+=push;
 POSITION=PROJECTION_MATRIX*e;
}
void fragment(){
 vec2 p=abs(UV-.5);
 float r2=dot(p,p);
 float lens=.46*exp(-14.*r2)+.93*exp(-117.*r2)+.21*exp(-p.y*58.-p.x*3.);
 ALBEDO=energy*lens;
 ALPHA=1.-smoothstep(.148,.25,r2);
}
