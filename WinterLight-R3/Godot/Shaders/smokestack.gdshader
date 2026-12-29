shader_type spatial;
render_mode unshaded, cull_disabled, depth_draw_never, blend_mix;
// The two iron chimneys have separate winds. Every burst uses the mission
// clock, including the internal shutter subframes of field photography.
global uniform vec4 wl_field;
global uniform sampler2D wl_grain : filter_linear_mipmap, repeat_enable;
global uniform sampler2D wl_crust : filter_linear_mipmap, repeat_enable;
uniform float direction=1.;
varying vec4 swirl;
varying vec3 tint;
void vertex(){
 float t=wl_field.y;
 float life=fract(float(INSTANCE_ID)/23.+t*.183);
 float spin=float(INSTANCE_ID)*2.39996;
 float roll=life*2.39+.6*sin(1.19*t+spin);
 float puff=life*life;
 vec3 toe=MODEL_MATRIX[3].xyz;
 float blast=sin(t*.695+.31*toe.x+.67*life);
 vec3 path=vec3(direction*(life*.672+puff*(6.103+1.26*blast)),life*(6.67-2.04*life)+.329*sin(spin+t)*life,.46*life*sin(.85*t+6.2*life));
 path.x+=life*(.38*sin(8.48*life-1.72*t)+.324*cos(spin-.36*t));
 path.z+=life*.774*cos(spin+t);
 float width=.53+(.21*sin(spin)+1.68+2.94*life)*life;
 vec3 p=toe+path;
 mat2 turn=mat2(vec2(cos(roll),sin(roll)),vec2(-sin(roll),cos(roll)));
 vec2 delta=turn*(VERTEX.xy*width);
 p+=INV_VIEW_MATRIX[0].xyz*delta.x+INV_VIEW_MATRIX[1].xyz*delta.y;
 float distance_eye=distance(p,CAMERA_POSITION_WORLD);
 float alpha=(.34+.094*blast)*smoothstep(.0,.093,life)*(1.-smoothstep(.26,1.,life));
 alpha*=smoothstep(.54,2.68,distance_eye)*(1.-smoothstep(44.,96.,distance_eye));
 swirl=vec4(life,spin,alpha,t*.028);
 tint=mix(vec3(.26,.237,.229),vec3(.326,.409,.488),smoothstep(.0,.74,life));
 POSITION=PROJECTION_MATRIX*VIEW_MATRIX*vec4(p,1.);
}
void fragment(){
 vec2 q=UV-.5;
 vec2 s=vec2(swirl.y*.187,swirl.w)+UV*.267;
 vec4 wind=texture(wl_crust,s+vec2(swirl.w,-swirl.w*.67));
 vec4 curls=texture(wl_grain,UV*.703+wind.rg*.151+s);
 vec2 side=q+vec2(wind.a-.5,wind.b-.5)*.095;
 float f=dot(side,side);
 float falloff=1.-smoothstep(.006,.237,f);
 float vapor=clamp(.57+1.11*(wind.a-.5)+.747*(curls.b-.5)-f,.0,1.);
 ALBEDO=tint*(.63+wind.b*.467+curls.a*.236);
 ALPHA=swirl.z*falloff*vapor;
}
