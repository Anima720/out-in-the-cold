shader_type spatial;
render_mode unshaded, blend_mix, depth_draw_never, cull_disabled, fog_disabled;
uniform sampler2D atlas: repeat_enable, filter_linear_mipmap;
uniform sampler2D depth: hint_depth_texture, repeat_disable, filter_nearest;
uniform float mist;
uniform int layer;
varying vec4 pigment;
varying vec4 state;
varying vec2 distances;
float grain(vec2 p){
 vec2 a=floor(p),b=fract(p);
 return texture(atlas,(a+b*b*(3.-2.*b)+.5)/256.).r;
}
float clouds(vec2 p){
 mat2 m=mat2(vec2(1.72,1.),vec2(-1.,1.72));
 float f=.52*grain(p);p=m*p+57.2;
 f+=.27*grain(p);p=m*p+17.9;
 f+=.14*grain(p);p=m*p-45.3;
 return f+.07*grain(p);
}
void vertex(){
 state=INSTANCE_CUSTOM;
 pigment=COLOR;
 vec3 p=MODEL_MATRIX[3].xyz;
 vec4 eye=VIEW_MATRIX*vec4(p,1.);
 float dist=-eye.z;
 distances=vec2(dist,1./max(.025,.57*state.x));
 if(layer<3){
   pigment.a*=smoothstep(.055,max(.25,.53*state.x),dist)*exp(-dist*dist*mist*mist);
 }else pigment.a*=smoothstep(.07,.6,dist);
 vec3 movement=mat3(VIEW_MATRIX)*MODEL_MATRIX[0].xyz;
 vec2 dir=movement.xy+eye.xy*movement.z/max(dist,.01);
 float size=length(dir);
 if(size>.0001 && layer<2){
  vec2 axis=dir/size;
  float trail=min(state.x*3.12,size);
  eye.xy+=axis*((VERTEX.x-.42)*trail+VERTEX.x*state.x)+vec2(-axis.y,axis.x)*VERTEX.y*state.x;
 }else{
  float angle=state.y;
  if(layer==5)angle=0.;
  float c=cos(angle),s=sin(angle);
  eye.xy+=mat2(vec2(c,s),vec2(-s,c))*VERTEX.xy*state.x;
 }
 POSITION=pigment.a<.0008||state.x<=.0001?vec4(2.,2.,2.,1.):PROJECTION_MATRIX*eye;
}
void fragment(){
 float z=textureLod(depth,SCREEN_UV,0.).r;
 vec4 point=INV_PROJECTION_MATRIX*vec4(SCREEN_UV*2.-1.,z,1.);
 float gap=-point.z/max(.000001,point.w)-distances.x;
 float alpha=pigment.a*smoothstep(.0,1.,gap*distances.y);
 vec2 st=vec2(UV.x,1.-UV.y);
 vec2 p=st*2.-1.;
 vec4 tex=texture(atlas,st);
 vec3 col=pigment.rgb;
 if(layer==0){
   col*=tex.b*1.33;
   alpha*=tex.a;
 }else if(layer==1){
   if(state.z<=0.){
     float body=max(0.,1.-dot(p,p));
     col*=3.;
     alpha*=body*body*body;
   }else{
     vec2 flow=texture(atlas,st*1.43+vec2(.17,.53)*state.w).rg;
     float fuel=.69-state.w*.86+(tex.r-.5)*1.04+(flow.x-.5)*.88+(flow.y-.5)*.51;
     float hot=smoothstep(.19,.98,fuel);
     col=mix(vec3(.86,.069,.004),col*2.27,hot)*(.38+1.46*hot)*state.z;
     alpha*=tex.a*smoothstep(-.06,.48,fuel);
   }
 }else if(layer==2){
    vec2 v=st+vec2(.08*state.y,-.115*state.w);
    vec3 shape=texture(atlas,v*1.37).rgb;
    float radius=length(p);
    float mass=1.-smoothstep(.45,1.,radius+.47*(.5-shape.y)+.52*(.53-tex.r));
    float fire=state.z*clamp(1.1-.75*radius+tex.g-.2*st.y+.53*shape.r,0.,1.46);
    col=mix(vec3(.014,.017,.023),vec3(.28,.21,.155),smoothstep(.25,.82,tex.r*shape.b));
    col+=vec3(2.9,.26,.026)*smoothstep(.12,.81,fire)+vec3(4.,2.63,.45)*smoothstep(.72,1.54,fire);
    alpha*=mass*(1.-smoothstep(.85,1.,radius));
 }else if(layer==5){
   float r=length(p);
   if(r>1.)discard;
   vec2 v=p*2.41+vec2(state.y,31.7-.71*state.w);
   float n=clouds(v+clouds(v*1.3));
   float ash=clouds(v*4.8+n+state.w*.31);
   float d=r-.50*n-.18*ash;
   alpha*= (1.-smoothstep(.13,.61,d))*(1.-smoothstep(.67,1.,r));
   float h=clamp(state.z*(1.40-.49*r-.54*n-.40*ash-.19*p.y),0.,1.);
   vec3 smoke=mix(vec3(.017,.016,.017),vec3(.145,.121,.103),n*n+.24*p.y);
   smoke=mix(smoke,vec3(.58,.64,.72),pigment.r);
   col=mix(smoke,vec3(.61,.074,.009),smoothstep(.045,.32,h));
   col=mix(col,vec3(4.7,.71,.034),smoothstep(.24,.53,h));
   col=mix(col,vec3(8.1,3.64,.85),smoothstep(.51,.85,h));
 }else if(layer==7){
   float d=length(p)*.5;
   float arm=min(abs(p.x),abs(p.y));
   float glint=exp(-d*8.)*.33+exp(-d*24.)*.72+exp(-arm*72.)*.26;
   col=vec3(1.,.58,.21)*2.2;
   alpha=pigment.a*glint*(1.-smoothstep(.19,.5,d))*(1.-smoothstep(28.,145.,distances.x));
 }else{
  alpha=pigment.a*texture(atlas,UV).a*smoothstep(0.,.43,gap*distances.y);
 }
 ALBEDO=col;
 ALPHA=alpha;
}

