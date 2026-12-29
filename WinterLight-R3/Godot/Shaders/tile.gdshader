// R2 battery feed. The original camera, muzzle timing and projected shock
// ring live in the artillery script. Godot applies this after HDR and focus.
shader_type canvas_item;
render_mode unshaded;
uniform vec4 pulse;
uniform float flash;
uniform vec2 pixels;
void fragment(){
 vec2 st=vec2(UV.x,1.-UV.y);
 vec2 p=st-.5;
 vec2 look=st;
 if(pulse.z>.0001){
  vec2 d=(st-pulse.xy)*vec2(1.77778,1.);
  float radius=length(d);
  float edge=radius/pulse.z-.31-pulse.w*15.7;
  float band=exp(-edge*edge*5.6);
  look+=d*vec2(.5625,1.)*(.025*band*exp(-9.*pulse.w)/max(radius,.12));
 }
 look.y=1.-look.y;
 vec3 c=texture(TEXTURE,look).rgb;
 if(flash>.002){
  vec2 dir=vec2(.963,.269);
  vec3 halo=vec3(0.);
  for(int i=0;i<9;i++){
   vec3 light=texture(TEXTURE,look+dir*TEXTURE_PIXEL_SIZE*(2.6+1.62*float(i))).rgb;
   halo+=max(vec3(0.),light-vec3(.78));
   dir=mat2(vec2(-.737369,.67549),vec2(-.67549,-.737369))*dir;
  }
  c+=halo*.069*flash;
 }
 c*=1.054-.56*dot(p,p);
 c=max(c-.0035,vec3(0.))*vec3(.974,1.,1.035);
 c+=(fract(52.982*fract(dot(FRAGCOORD.xy,vec2(.06711,.00584))))-.5)*.013;
 vec2 edge=min(st,1.-st)*pixels;
 float rim=min(edge.x,edge.y);
 float wash=.49*smoothstep(.832,1.,st.y)+.235*(1.-smoothstep(0.,.144,st.y));
 c=mix(c,vec3(.014,.068,.106),wash+.17*exp(-rim*.094));
 float corner=1.-smoothstep(12.,15.,max(edge.x,edge.y));
 c=mix(c,vec3(.745,.866,.886),(1.-smoothstep(.41+corner,.99+corner,rim))*(.46+corner*.51));
 COLOR=vec4(c,COLOR.a);
}

