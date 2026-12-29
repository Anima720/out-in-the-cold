// Translated by Tools/valley.py from R2.
shader_type spatial;
render_mode unshaded,depth_draw_never;
uniform sampler2D canopyShade:repeat_disable,filter_linear_mipmap;
varying vec2 mark;
void vertex(){
 mark=VERTEX.xz;
 vec4 clip=PROJECTION_MATRIX*MODELVIEW_MATRIX*vec4(VERTEX,1.);
 clip.z+=.00000024*clip.w;
 POSITION=clip;
}
void fragment(){
 float alpha;
float edgeN=abs(mark.x-(mark.y<0.?4.:.5));
      float pix=max(.18,.64*fwidth(edgeN));
      float end=abs(mark.y)-(mark.y<0.?59.:47.);
      // A single pair of .747 m-offset ruts leaves each gate. The road
      // gradually broadens to two lanes beyond the station's apron.
      float widen=smoothstep(5.,111.,end);
      float shoulder=mix(1.39,3.93,widen);
      float road=1.-smoothstep(shoulder-.32-pix,shoulder+.32+pix,edgeN);
      float single=1.-smoothstep(.082,.241+pix,abs(edgeN-.747));
      float lanes=1.-smoothstep(.18,.41+pix,abs(abs(edgeN-2.27)-.9));
      float tracks=mix(single,lanes,widen)*(1.-smoothstep(.35,1.41,pix));
      alpha=road*(mix(.075,.32,widen)+mix(.27,.14,widen)*tracks)*smoothstep(0.,8.,end);
      float shade=texture(canopyShade,mark/560.+.5).r;
      alpha+=(1.-alpha)*shade*.59;
 ALBEDO=vec3(.00605,.01521,.02416);
 ALPHA=alpha;
}
