// Translated by Tools/passage.py from R2.
shader_type canvas_item;
uniform sampler2D grains:repeat_enable,filter_linear;
uniform sampler2D mask:repeat_disable,filter_linear;
uniform float phase;
float field(vec2 p){
    mat2 m=mat2(vec2(1.8,.89),vec2(-.89,1.8));
    float a=.546*texture(grains,p).r;
    p=m*p;a+=.27*texture(grains,p).r;
    p=m*p;a+=.141*texture(grains,p).r;
    return a+.043*texture(grains,m*p).r;
  }
  void fragment(){
    vec2 uv0=vec2(UV.x,1.-UV.y);
    vec2 q=uv0-.5;
    vec3 rgb=texture(TEXTURE,UV).rgb;
    if(phase<1.613){
      // Lateral wisps break at different distances as the wing clears
      // the low cloud bank. Hold an open patch on the flight line.
      vec2 p=q*vec2(.23,.197);
      float a=field(p*(1.31-.48*phase)+vec2(.29-.38*phase,.08+.035*phase));
      float b=field(p*(.71-.31*phase)+vec2(.239-.154*phase,.217-.021*phase));
      float edge=smoothstep(.046,.369,dot(q,q));
      float veil=.46*smoothstep(.27,.72,a+.19*edge)+.47*smoothstep(.349,.734,b+.193*edge);
      vec2 lane=(q+vec2(.071,.013))*vec2(1.,1.97);
      float clear=mix(.37,1.,smoothstep(.017,.243,dot(lane,lane)+.11*(a-.5)));
      veil*=clear*(1.-smoothstep(.27,1.49,phase));
      rgb=mix(rgb,vec3(.318,.45,.571)*(.67+.69*a),veil);
    }
    rgb*=1.096-.61*dot(q,q);
    vec4 hud=texture(mask,UV);
    COLOR=vec4(mix(rgb,hud.rgb,hud.a),COLOR.a);
}
