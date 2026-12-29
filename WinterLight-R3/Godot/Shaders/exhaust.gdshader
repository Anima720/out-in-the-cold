shader_type spatial;
render_mode cull_back, blend_add, depth_draw_never, unshaded, fog_disabled;
uniform float tick;
uniform float burn;
varying float edge;
void vertex(){
 VERTEX.xy*=1.+.18*sin(33.*VERTEX.z-tick*1.35)*smoothstep(.003,.162,VERTEX.z);
 VERTEX.x+=.047*sin(18.*VERTEX.z-tick*9.3)*VERTEX.z;
 vec4 v=MODELVIEW_MATRIX*vec4(VERTEX,1.);
 edge=abs(dot(normalize(-v.xyz),normalize(MODELVIEW_NORMAL_MATRIX*NORMAL)));
}
void fragment(){
 float z=1.-UV.y;
 float cell=pow(.5+.5*cos(29.*z+1.4*sin(z*13.-tick*8.)),3.);
 float flicker=.86+.14*sin(50.26548*UV.x+z*27.-tick*31.);
 vec3 c=mix(vec3(1.,.327,.071),vec3(.13,.247,1.),smoothstep(.11,.431,z));
 c+=vec3(.77,.59,.67)*cell;
 float strength=(.272+.914*cell)*(.17+.83*smoothstep(.002,.396,edge));
 ALBEDO=c*1.72;
 ALPHA=burn*flicker*strength*pow(max(0.,1.-z),.91);
}

