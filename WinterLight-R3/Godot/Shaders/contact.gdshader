shader_type spatial;
render_mode unshaded, depth_draw_never, cull_disabled;
void vertex(){
 vec4 pos=PROJECTION_MATRIX*MODELVIEW_MATRIX*vec4(VERTEX,1.);
 pos.z+=.000004;
 POSITION=pos;
}
void fragment(){
 vec2 st=abs(UV);
 float r=mix(dot(st,st),max(st.x,st.y),UV2.y);
 float fade=1.-smoothstep(.018+.31*UV2.y,1.,r);
 ALBEDO=vec3(.007,.013,.024);
 ALPHA=UV2.x*fade*fade;
}

