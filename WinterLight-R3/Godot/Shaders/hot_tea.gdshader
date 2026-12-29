shader_type spatial;
render_mode unshaded, cull_disabled, depth_draw_never, blend_mix;
global uniform vec4 wl_field;
global uniform sampler2D wl_crust : filter_linear_mipmap, repeat_enable;
varying vec4 wake;
void vertex(){
 float t=wl_field.y;
 float j=float(INSTANCE_ID);
 float life=fract(j/15.+t*.394);
 float a=j*3.883;
 float s=life*life;
 float curl=.034*sin(2.71*t-10.06*life)+s*.087*cos(2.41*t+6.25*life);
 vec3 p=MODEL_MATRIX[3].xyz+vec3(curl+.015*cos(a),.329*life,(.014+.034*life)*sin(a+life*5.13));
 vec4 eye=VIEW_MATRIX*vec4(p,1.);
 float turn=a+life*3.8;
 mat2 spin=mat2(vec2(cos(turn),sin(turn)),vec2(-sin(turn),cos(turn)));
 float d=length(eye.xyz);
 float alpha=.059*smoothstep(.0,.11,life)*(1.-smoothstep(.14,.89,life));
 alpha*=smoothstep(.12,.47,d)*(1.-smoothstep(2.13,6.7,d));
 eye.xy+=(spin*VERTEX.xy)*vec2(.091+.148*life,.116+.192*life);
 wake=vec4(life,a,alpha,t*.071);
 POSITION=PROJECTION_MATRIX*eye;
}
void fragment(){
 vec2 uv=UV-.5;
 vec4 dust=texture(wl_crust,UV*.17+vec2(wake.y,wake.w));
 uv+=vec2(dust.b-.5,dust.a-.5)*.09;
 float cloud=1.-smoothstep(.011,.233,dot(uv,uv));
 ALBEDO=vec3(.814,.765,.647);
 ALPHA=wake.z*cloud*clamp(.25+.88*dust.b,.0,1.);
}
