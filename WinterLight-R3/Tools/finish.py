"""Port the original lens coatings, film stocks and display filters to Godot."""
from pathlib import Path
import re
base=Path(__file__).resolve().parents[1]
src=base/'Origin/src'
def read(name):return (src/(name+'.js')).read_text(encoding='utf8')
glass=read('long-glass').split('export const scopeGLSL=')[1].split(chr(96))[1]
glass=glass.replace('#ifdef LONG_GLASS','').replace('#endif','').replace('gl_FragCoord.xy','p*640.')
glass=glass.replace('uniform vec4 ocular,glints;','uniform vec4 ocular;\nuniform vec4 glints;')
glass=glass.replace('vec2 stepUV=p*uPixel','vec2 stepUV=p*vec2(1.,-1.)*uPixel')
stock=read('still-lens').split('const printFilm=')[1].split(chr(96))[1]
stock=stock[stock.index('float grain('):].replace('void main(){','vec3 print_film(vec3 c,vec2 tex,int stock){').replace('vec3 c=texture2D(image,tex).rgb;','').replace('gl_FragColor=vec4(clamp(c,0.,1.),1.);','return clamp(c,vec3(0.),vec3(1.));')
source=read('post')
edge=source[source.index('float lum(vec3 rgb)'):source.index('    void main(){',source.index('float lum(vec3 rgb)'))]
out=r"""// Generated from R2's original optics, post chain and film by Tools/finish.py.
shader_type canvas_item;
render_mode unshaded, blend_disabled;
uniform sampler2D tDiffuse : hint_screen_texture, repeat_disable, filter_linear;
uniform vec2 uPixel;
uniform float uLow;
uniform float uSlow;
uniform vec2 veil;
uniform float uSharp;
uniform float amount;
uniform bool scope;
uniform bool heat;
uniform bool camera;
uniform bool interior;
uniform int stock_id;
uniform float shade;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
"""+glass+stock+edge+r"""
void fragment(){
 vec2 c=SCREEN_UV-.5;
 float r2=dot(c,c);
 vec2 image_uv=SCREEN_UV;
 vec3 tube=vec3(0.);
 float cut=0.;
 vec2 p=vec2(0.);
 if(scope){
   p=c*vec2(uPixel.y/uPixel.x,-1.)/.37;
   p=mat2(vec2(ocular.z,ocular.w),vec2(-ocular.w,ocular.z))*p;
   cut=apertureStop(p);
   tube=eyecup(p,cut);
   image_uv-=c*.017*smoothstep(.49,1.,dot(p,p));
 }
 vec3 col=texture(tDiffuse,image_uv).rgb;
 if(uSharp>0.)col=resolveEdge(col,image_uv);
 float l=dot(col,vec3(.2126,.7152,.0722));
 float graininess=h(FRAGCOORD.xy)-.5;
 if(heat){
   float v=mix(.075+.564*l,.997,smoothstep(.788,.93,l));
   v*=1.-.3*smoothstep(.093,.64,r2);
   v+=graininess*.027;
   col=vec3(v);
 }else{
   if(uSlow>0.){
    vec2 w=c*r2*.0017*uSlow;
    col.rb=mix(col.rb,vec2(texture(tDiffuse,image_uv+w).r,texture(tDiffuse,image_uv-w).b),.45);
   }
   col=mix(col,col*vec3(.931,.991,1.063),(1.-l)*.53);
   col=mix(col,col*vec3(1.022,1.0,.974),l*.32);
   col=mix(vec3(l),col,.927-uLow*.5-uSlow*.35);
   col=mix(col,col*col*(3.-2.*col),.09);
   col+=vec3(.009,.014,.021)*pow(1.-clamp(l,0.,1.),2.);
   col*=1.-smoothstep(.118,.621,r2)*(.31+uSlow*.17);
   col+=graininess*amount*(1.-l*.6);
   if(scope)col=cut>1.008?tube:throughGlass(col,p,cut,image_uv,tube);
   if(camera)col=print_film(col,SCREEN_UV,stock_id);
 }
 if(veil.y<.999||veil.x>.05){
  if(veil.x>.05){
   vec2 step_px=vec2(uPixel*veil.x);
   vec2 a=step_px*vec2(.866,.5),b=step_px*vec2(-.5,.866);
   vec3 first=texture(tDiffuse,image_uv+a).rgb+texture(tDiffuse,image_uv-a).rgb+
              texture(tDiffuse,image_uv+b).rgb+texture(tDiffuse,image_uv-b).rgb;
   vec3 second=texture(tDiffuse,image_uv+a+b).rgb+texture(tDiffuse,image_uv-a-b).rgb+
               texture(tDiffuse,image_uv+b-a).rgb+texture(tDiffuse,image_uv+a-b).rgb;
   vec3 soft=(first*2.+second+4.*col)/16.;
   col=mix(col,soft,smoothstep(.05,.9,veil.x));
  }
  col=mix(vec3(dot(col,vec3(.213,.715,.072))),col,veil.y);
 }
 COLOR=vec4(clamp(col,vec3(0.),vec3(1.))*shade,1.);
}
"""
out=re.sub(r'\bE\b','east_luma',out.replace('texture2D(','texture('))
(base/'Godot/Shaders/finish.gdshader').write_text(out,encoding='utf8',newline='\n')

