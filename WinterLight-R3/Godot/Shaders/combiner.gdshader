// Translated by Tools/valley.py from R2.
shader_type spatial;
render_mode unshaded,cull_disabled,depth_draw_never,fog_disabled;
uniform sampler2D symbols:source_color,repeat_disable,filter_linear;
void fragment(){
 vec2 p=vec2(UV.x,1.-UV.y);
 vec4 col=texture(symbols,p);
 vec2 px=1.32/vec2(textureSize(symbols,0));
vec2 uv0=p+vec2(0.,.56*px.y);
      float shade=texture(symbols,uv0+vec2(px.x,0.)).a+
                  texture(symbols,uv0-vec2(px.x,0.)).a+
                  texture(symbols,uv0+vec2(0.,px.y)).a+
                  texture(symbols,uv0-vec2(0.,px.y)).a;
      float alpha=col.a+(1.-col.a)*min(.78,shade*.29);
      col.rgb=mix(vec3(.001,.008,.004),col.rgb,col.a/max(alpha,.0001));
 ALBEDO=col.rgb;
 ALPHA=alpha;
}
