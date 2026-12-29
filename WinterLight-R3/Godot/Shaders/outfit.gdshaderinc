// All classification follows the material or the R2 atlas. No screen-space
// masks: the snow, skin, patches and cloth remain attached to the vertex.
uniform int style=0;
uniform bool local_light=false;
uniform bool raw_paint=false;
uniform bool interior=false;
uniform bool snow_cap=false;
uniform float rubbed=0.;
uniform sampler2D weave : filter_linear_mipmap,repeat_enable,hint_default_white;
uniform sampler2D threadMap : filter_linear_mipmap,repeat_enable,hint_normal;
uniform sampler2D crust : filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D insignia : source_color, filter_linear_mipmap_anisotropic,repeat_disable;
uniform sampler2D inkMap : filter_linear_mipmap,repeat_enable,hint_default_white;
uniform sampler2D stampMap : filter_linear_mipmap,repeat_enable,hint_default_white;
uniform vec4 uFieldKit;
uniform vec2 badgeParams;
uniform vec2 gearParams;
uniform vec2 glaze;
uniform vec3 eyeUp;
uniform float operatorTint;
uniform float uRime;
uniform vec4 season=vec4(0.,0.,33.,.28);
uniform int roomCount=0;
uniform int portCount=0;
uniform vec3 roomLow[4];
uniform vec3 roomHigh[4];
uniform vec4 portals[12];
uniform int relayCount=0;
uniform vec4 relayOrigins[8];
uniform vec4 relayCones[8];
varying float snowBounce;
float underLamps(vec3 pt){
 float best=0.;
 for(int i=0;i<8;i++){
  if(i>=relayCount)break;
  vec3 dv=pt-relayOrigins[i].xyz;
  float d2=dot(dv,dv),t=dot(dv,relayCones[i].xyz);
  if(t<=.14||d2>relayCones[i].w*3.)continue;
  float rho2=max(0.,d2-t*t)*relayOrigins[i].w/(t*t);
  best=max(best,(1.-smoothstep(.19,1.38,rho2))*5.63/(1.2+.04*d2));
 }
 return best;
}
varying vec4 rest;
varying float optic;
float shelter(vec3 p){
 float k=0.;
 for(int i=0;i<4;i++){
  if(i>=roomCount)break;
  vec3 q=min(p-roomLow[i],roomHigh[i]-p);
  k=max(k,smoothstep(-.06,.10,min(q.x,min(q.y,q.z))));
 }
 return k;
}
float spill(vec3 p){
 float s=0.;
 for(int i=0;i<12;i++){
  if(i>=portCount)break;
  vec3 d=p-portals[i].xyz;
  s+=exp(-dot(d,d)/(portals[i].w*portals[i].w));
 }
 return min(s,.8);
}
float optic_region(vec3 p,vec2 uv){
 vec2 px=vec2(uv.x,1.-uv.y)*2048.;
 bool lens=false;
 if(uFieldKit.z>-.5&&p.z>.09&&p.y>1.65){
  if(uFieldKit.z<.5)lens=p.y>1.737&&px.x>1239.&&px.x<1582.&&px.y>760.&&px.y<862.;
  else if(uFieldKit.z<1.5)lens=px.y>976.&&px.y<1018.&&((px.x>1499.&&px.x<1563.)||(px.x>1596.&&px.x<1659.));
  else if(uFieldKit.z<2.5)lens=p.z>.239&&px.x>594.&&px.x<652.;
 }
 bool eyes=p.z>.091&&p.y>1.651&&p.y<1.71&&
   (uFieldKit.z>2.5?px.x>1476.&&px.x<1597.&&px.y<121.:px.x>1232.&&px.x<1354.&&px.y>891.&&px.y<1017.);
 return lens?1.:eyes?-1.:0.;
}
vec3 encoded(vec3 c){
 return mix(12.92*c,1.055*pow(max(vec3(.0),c),vec3(1./2.4))-.055,step(vec3(.0031308),c));
}
float worn_hash(vec3 p){
 p=fract(p*.3183099+.1);p*=17.;
 return fract(p.x*p.y*p.z*(p.x+p.y+p.z));
}
float drift(vec3 x){
 vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(worn_hash(i),worn_hash(i+vec3(1,0,0)),f.x),mix(worn_hash(i+vec3(0,1,0)),worn_hash(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(worn_hash(i+vec3(0,0,1)),worn_hash(i+vec3(1,0,1)),f.x),mix(worn_hash(i+vec3(0,1,1)),worn_hash(i+vec3(1,1,1)),f.x),f.y),f.z);
}
