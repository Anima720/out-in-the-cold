"""Port R2 optical, mast, snow and flooded plant surfaces into real Godot spatial
shaders. Extract the exact artistic curves and constants from the bundled baseline.
"""
from pathlib import Path
import re
root=Path(__file__).resolve().parents[1]
src=root/'Origin/src'
dst=root/'Godot/Shaders'
def read(name):return (src/(name+'.js')).read_text('utf8')
def cut(s,a,b):
 i=s.index(a)+len(a)
 return s[i:s.index(b,i)]
q=chr(96)
def literal(s,a):
 return cut(s,a+q,q)
def write(name,code,mode):
 code=code.replace('texture2D(','texture(')
 assert not any(t in code for t in ['gl_','main()','cameraPosition','viewMatrix','texture2D','return;']),name
 (dst/(name+'.gdshader')).write_text('// Local R2 source. Regenerate with Tools/underground.py.\nshader_type spatial;\nrender_mode unshaded, fog_disabled, '+mode+';\n'+code.strip()+'\n','utf8',newline='\n')
s=read('pump-light')
probe=literal(s,'const probes=').replace('uniform highp sampler3D field,ray;',"""uniform sampler3D field : filter_linear,repeat_disable;
  uniform sampler3D ray : filter_linear,repeat_disable;""")
probe=probe.replace('uniform float clock, pulse, waterY, fogK, clipY;','\n'.join('uniform float '+k+';' for k in ['clock','pulse','waterY','fogK','clipY']))
vtx="""
varying vec3 pos;
varying vec3 fac;
varying vec3 tone;
varying vec2 st;
void vertex(){
 pos=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
 fac=MODEL_NORMAL_MATRIX*NORMAL;
 tone=CUSTOM1.xyz;
 st=UV;
}
"""
frag=literal(s,'const fragment=probes+')
head="""
uniform sampler2D paint : source_color,filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D bump : filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D wear : filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D grit : filter_linear_mipmap_anisotropic,repeat_enable;
uniform vec4 flare[3];
uniform vec3 tint;
uniform float finish;
"""
lit=frag[frag.index('vec3 mapped'):]
lit=lit.replace('void main(){','vec3 light_plant(vec3 observer,vec3 coneDir){').replace('if(pos.y<clipY)discard;','')
lit=lit.replace('cameraPosition','observer')
lit=lit.replace('gl_FragColor=vec4(haze(tone*tint*flicker,dist),1.);','return haze(tone*tint*flicker,dist);')
lit=lit.replace('gl_FragColor=vec4(haze(ink,dist),1.);','return haze(ink,dist);')
lit=lit.replace('gl_FragColor=vec4(haze(color,dist),1.);','return haze(color,dist);')
lit=re.sub(r'\s+return;','',lit)
lit=re.sub(r'vec3 coneDir=-vec3.*?;','',lit)
for k in ('paint','bump','wear'):lit=lit.replace('texture2D('+k+',st)','texture('+k+',vec2(st.x,1.-st.y))')
lit=lit.replace('texture2D(grit,tile*.79)','texture(grit,vec2(tile.x,-tile.y)*.79)')
lit+="""
void fragment(){
 if(pos.y<clipY||(CAMERA_VISIBLE_LAYERS==32768u&&pos.y<waterY))discard;
 ALBEDO=light_plant(INV_VIEW_MATRIX[3].xyz,-INV_VIEW_MATRIX[2].xyz);
}
"""
write('pumpsteel',probe+vtx+head+lit,'cull_back')
water=literal(s,'const waterFragment=probes+')
water=water[water.index('void main(){'):].replace('void main(){','void fragment(){').replace('cameraPosition','INV_VIEW_MATRIX[3].xyz')
water=water.replace('vec3 reflection=texture2D(image,clamp(st,.001,.999)).rgb;',"""
    st.y=1.-st.y;
    vec2 d=min(st,1.-st);
    float safe=smoothstep(0.,.041,min(d.x,d.y))*step(.01,mirror.w);
    vec3 reflection=fogTint*.69+lamp(texture(field,coord(pos+vec3(0.,.37,0.))))*.14;
    if(mirrorMode>0){
      vec2 stepUV=vec2(1.6,1.)/vec2(textureSize(mirrorImage,0));
      vec2 mid=clamp(st,.001,.999);
      vec3 radiance=texture(mirrorImage,mid).rgb*.56;
      radiance+=(texture(mirrorImage,mid+stepUV).rgb+texture(mirrorImage,mid-stepUV).rgb)*.22;
      reflection=mix(reflection,radiance,safe);
    }""")
water=water.replace('gl_FragColor=vec4(col,coverage*(.62+.32*fresnel+.17*waterY));','ALBEDO=col;ALPHA=clamp(coverage*(.62+.32*fresnel+.17*waterY),0.,1.);')
write('sump',probe+"""
uniform sampler2D mirrorImage : repeat_disable,filter_linear;
uniform sampler2D waves : repeat_enable,filter_linear_mipmap;
uniform mat4 mirrorVP;
uniform int mirrorMode=0;
uniform vec3 ripple[4];
varying vec4 mirror;
varying vec3 pos;
void vertex(){
 vec4 p=MODEL_MATRIX*vec4(VERTEX,1.);
 pos=p.xyz;mirror=mirrorVP*p;
}
"""+water,'cull_back, blend_mix, depth_draw_never')
g=s[s.index('export function glare'):]
code=literal(g,'vertexShader:').replace('uniform float pulse,fogK;','uniform float pulse;uniform float fogK;').replace('attribute vec3 params,axis;','')
code=code.replace('void main(){','void vertex(){vec3 params=CUSTOM0.xyz;vec3 axis=CUSTOM1.xyz;').replace('st=uv;','st=UV;')
code=code.replace('viewMatrix','VIEW_MATRIX').replace('vec4(position,1.)','vec4(VERTEX,1.)').replace('gain=color*','gain=COLOR.rgb*').replace('gl_Position=projectionMatrix*p;','POSITION=PROJECTION_MATRIX*p;')
glow=literal(g,'fragmentShader:')
glow=glow[glow.index('void main()'):].replace('void main(){','vec3 shell(){')
glow=glow.replace('gl_FragColor=vec4(gain*bands*fall*(1.-smoothstep(.14,1.,abs(st.x))),1.);','return gain*bands*fall*(1.-smoothstep(.14,1.,abs(st.x)));').replace('return;','')
glow=glow.replace('gl_FragColor=vec4(gain*(soft+line),1.);','return gain*(soft+line);')
write('sodium',code+glow+'\nvoid fragment(){ALBEDO=shell();ALPHA=1.;}','cull_disabled,blend_add,depth_draw_never')
s=read('north-ridge')
flags=s[s.index('function streamers()'):]
body=literal(flags,'vertexShader:').replace('void main(){','void vertex(){').replace('vec3 p=position;st=uv;','vec3 p=VERTEX;st=UV;')
body=body.replace('uv.x','UV.x').replace('tint=color*','tint=COLOR.rgb*').replace('gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);','VERTEX=p;')
flag=literal(flags,'fragmentShader:')
flag=flag[flag.index('void main()'):].replace('void main()','void fragment()').replace('gl_FragCoord.z/gl_FragCoord.w','max(0.,-VERTEX.z)').replace('gl_FragColor=vec4(mix(fog,c,exp(-.000035*d*d)),1.);','ALBEDO=mix(fog,c,exp(-.000035*d*d));')
write('pennants','uniform vec3 fog;\n'+body+flag,'cull_disabled')
h=s[s.index('uniforms:{clock:S.time,field:{value:field}'):]
vapor=literal(h,'fragmentShader:')
vapor=vapor[vapor.index('void main()'):].replace('void main()','void fragment()')
vapor=vapor.replace('gl_FragColor=vec4(mix(fog*1.18,vec3(.68,.763,.87),nearField),alpha);','ALBEDO=mix(fog*1.18,vec3(.68,.763,.87),nearField);ALPHA=alpha;')
write('ridgemist',"""
uniform float clock;
uniform vec3 fog;
uniform sampler2D field : repeat_enable,filter_linear_mipmap;
varying vec2 coord;
varying vec3 band;
varying float depth;
void vertex(){
 depth=-(MODELVIEW_MATRIX*vec4(VERTEX,1.)).z;coord=UV;band=CUSTOM1.xyz;
}
"""+vapor,'cull_disabled,blend_mix,depth_draw_never')
optic=literal(read('eye-relief'),'fragmentShader:')
optic=optic[:optic.index('#include')].replace('uniform float settle, frost;','uniform float settle;uniform float frost;')
optic=optic.replace('void main()','void fragment()').replace('        gl_FragColor=vec4(col,alpha*rim);','#include "res://Shaders/armory_prism.gdshaderinc"')
write('prism',optic+'}\nvoid vertex(){lens=(UV-.5)*2.*1.15;}','cull_back,blend_mix,depth_draw_never,depth_test_disabled')
write('column',"""
uniform bool shaft;
uniform float strength;
varying vec2 vCoord;
varying float reach;
void vertex(){
 vec4 centre=MODELVIEW_MATRIX[3];
 vCoord=UV*2.-1.;
 float d=max(1.,-centre.z);
 reach=strength*(1.-smoothstep(96.,212.,d));
 vec4 p=centre+vec4(VERTEX.xy*vec2(6.6,5.82),0.,0.);
 if(shaft)p=MODELVIEW_MATRIX*vec4(VERTEX.x*(.41+2.87*UV.y),-.78*UV.y,UV.y*8.9,1.);
 POSITION=PROJECTION_MATRIX*p;
}
void fragment(){
 float light=.17*(1.-smoothstep(0.,1.,abs(vCoord.x)))*(1.-smoothstep(-1.,.96,vCoord.y));
 if(!shaft){
  float a=length(vCoord);
  light=3.6*(1.-smoothstep(.04,.112,a))+.92*exp(-7.1*a)+.23*exp(-10.*abs(vCoord.y)-2.3*abs(vCoord.x));
  light*=1.-smoothstep(.6,1.,a);
 }
 ALBEDO=vec3(1.,.74,.37)*light*reach;
 ALPHA=1.;
}
""",'cull_disabled,blend_add,depth_draw_never')
