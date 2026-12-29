// Warm beacon shaft by the points cabin.
shader_type spatial;
render_mode blend_add, cull_front, unshaded, depth_draw_never;
uniform float gain=.86;
void fragment(){
 float h=UV.y;
 if(h<-.001||h>1.001) discard;
 float rim=abs(dot(normalize(-VERTEX),normalize(NORMAL)));
 ALBEDO=vec3(1.,.52,.19);
 ALPHA=.108*gain*smoothstep(.04,.49,h)*(.25+.75*h*h)*smoothstep(.02,.71,rim)*smoothstep(.12,2.5,length(VERTEX));
}
