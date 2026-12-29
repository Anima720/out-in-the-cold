shader_type spatial;
render_mode unshaded, depth_draw_never, fog_disabled;
uniform vec4 shade;
void fragment(){ALBEDO=shade.rgb;ALPHA=shade.a;}
