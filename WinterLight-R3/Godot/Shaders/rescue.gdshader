shader_type spatial;
render_mode blend_add, cull_disabled, unshaded, depth_draw_never;
uniform float gain=0.;
varying float t;
void vertex(){ t=-VERTEX.y; }
void fragment(){
 if(t<-.001||t>1.001) discard;
 float rim=abs(dot(normalize(NORMAL),normalize(-VERTEX)));
 ALBEDO=vec3(.62,.8,1.);
 ALPHA=gain*(.055+.125*exp(-t*8.))*rim*rim*(1.-smoothstep(.88,1.,t));
}
