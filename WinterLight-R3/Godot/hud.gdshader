shader_type canvas_item;
render_mode unshaded,blend_premul_alpha;
void fragment(){
 COLOR=texture(TEXTURE,UV).bgra;
}

