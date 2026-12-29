// Original depth-tested point clouds: industrial dust, leaking pipes,
// plumes, helicopter downwash, navigation lights, flares and flurries.
shader_type spatial;
render_mode unshaded, depth_draw_never, cull_disabled, blend_mix;
uniform int source_id=0;
uniform vec4 shade=vec4(1.);
uniform float extent=1.;
uniform bool coloured=false;
uniform bool masked=false;
uniform sampler2D decal : source_color,filter_linear_mipmap,repeat_disable,hint_default_white;
uniform float t;
uniform float clock;
uniform float time;
uniform vec3 beam;
uniform vec3 centre;
uniform float power;
uniform float mist=.00065;
varying vec4 tone;
varying float flag;
void vertex(){
 vec3 p=VERTEX;
 vec4 eye=MODELVIEW_MATRIX*vec4(p,1.);
 float pixels=VIEWPORT_SIZE.y;
 float d=max(.07,-eye.z);
 tone=shade;
 flag=0.;
 if(source_id==1){
  p.x+=.22*sin(t*.91+p.z*3.);p.y=mod(p.y-t*.047+.07*sin(t+p.x),4.25);
  p.z+=.29*cos(.54*t+p.y*3.);
  eye=MODELVIEW_MATRIX*vec4(p,1.);
  d=max(.05,-eye.z);
  POINT_SIZE=clamp(pixels*.01/d,1.,4.);
  float glow=1.-smoothstep(.25,2.,length(vec2(p.x-1.5,mod(p.z+11.,10.)-5.)));
  tone=vec4(1.,.81,.52,smoothstep(.25,1.,d)*(1.-smoothstep(6.,14.,d))*(.13+.4*glow));
 }else if(source_id==2||source_id==3){
  float s=.019;
  if(source_id==2){
   float age=fract(clock*.57+UV.x+p.z*.19)*1.75;
   p.y-=min(.92,4.9*age*age);
   float splash=max(0.,age-.433);
   p.x+=splash*(.8+UV.y);p.z+=splash*UV.y*1.9;
   p.y+=max(0.,splash*(1.37-4.9*splash));
   tone=vec4(.62,.8,.91,.82*(1.-smoothstep(.56,.71,age)));
  }else{
   float age=fract(clock*.227+UV.x+p.z*.29);
   p.x-=7.6*age*age+age*(.52+UV.y*.5);
   p.y+=3.36*age+age*(UV.y+.19*sin(clock+VERTEX.z));
   p.z+=age*(UV.y*2.7+.48*sin(clock*.83+VERTEX.x));
   s=.21+2.64*age;
   tone=vec4(.43,.5,.54,.23*(1.-smoothstep(.16,1.,age)));
   if(UV.x<0.){
    p=VERTEX;flag=1.;s=.56;
    tone=vec4(3.1,1.05,.098,.64+.3*cos(clock*4.2+UV.y*1.57));
   }
  }
  eye=MODELVIEW_MATRIX*vec4(p,1.);d=max(.07,-eye.z);
  POINT_SIZE=clamp(s*pixels/d,1.,source_id==2?4.:64.);
  tone.a*=1.-(source_id==2?smoothstep(4.,15.,d):smoothstep(30.,64.,d));
 }else if(source_id==4){
  float k=fract(p.x+time*(.58+.41*p.z));
  float a=p.y*6.283185+time*.73-k*.57;
  float r=.18+k*(4.4+2.01*p.z);
  vec2 xz=centre.xz+vec2(cos(a),sin(a))*r;
  float cloud=step(.81,p.z);
  float h=(.2+p.z*p.z)*sin(3.14159*k)*(.44+.22*r);
  float roof=1.-smoothstep(4.3,5.04,abs(xz.y));
  vec3 w=vec3(xz.x-.49*k,4.345+h,xz.y);
  float flash=1.-smoothstep(.71,3.9,length(w.xz-beam.xz));
  eye=VIEW_MATRIX*vec4(w,1.);
  float alpha=power*roof*smoothstep(.0,.33,k)*(1.-smoothstep(.54,1.,k));
  tone=vec4(mix(vec3(.22,.36,.54),vec3(1.09,1.34,1.64),flash),alpha*mix(.42,.056,cloud));
  POINT_SIZE=clamp(mix(12.,360.,cloud)/max(1.,-eye.z),1.,103.);
 }else if(source_id==5){
  float dist=max(1.,-eye.z);
  float span=pixels*abs(PROJECTION_MATRIX[1][1])*UV.x/dist;
  tone=vec4(1.82,.74,.19,smoothstep(.13,1.31,span)*exp(-dist*dist*mist*mist));
  POINT_SIZE=clamp(span*1.36+1.9,2.4,8.);
 }else{
  POINT_SIZE=clamp(extent*pixels*.5/d,1.,112.);
  if(coloured)tone.rgb*=COLOR.rgb;
 }
 POSITION=PROJECTION_MATRIX*eye;
}
void fragment(){
 vec2 q=POINT_COORD-.5;
 float r=dot(q,q);
 vec4 c=tone;
 if(source_id==1)c.a*=1.-smoothstep(.05,.5,sqrt(r));
 else if(source_id==2||source_id==3){
  c.a*=1.-smoothstep(.002,.25,r);
  if(flag>.5)c.a*=.148+.852*(1.-smoothstep(.007,.039,r));
 }else if(source_id==4)c.a*=pow(1.-smoothstep(.05,.5,sqrt(r)),2.);
 else if(source_id==5)c.a*=exp(-22.8*r)+.071*max(0.,1.-4.*r);
 else if(masked)c*=texture(decal,POINT_COORD);
 else c.a*=1.-smoothstep(.11,.25,r);
 ALBEDO=c.rgb; ALPHA=clamp(c.a,0.,1.);
}
