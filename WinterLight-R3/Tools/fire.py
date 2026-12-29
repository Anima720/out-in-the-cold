"""Keep R2's three-dimensional smoke flow, lights and heat curves in world coordinates."""
from pathlib import Path
import re
root=Path(__file__).resolve().parents[1]
dst=root/'Godot/Shaders'
def frag(file,key):
 s=(root/'Origin/src'/(file+'.js')).read_text('utf8')
 return s.split(key+'='+chr(96))[1].split(chr(96))[0]
def save(name,code):
 (dst/(name+'.gdshader')).write_text('// R2 volumetric effects adapted by Tools/fire.py\n'+code,'utf8',newline='\n')
header="""shader_type spatial;
render_mode unshaded, cull_disabled, blend_mix, depth_draw_never, depth_test_disabled, fog_disabled;
uniform sampler2D sceneDepth: hint_depth_texture, repeat_disable, filter_nearest;
"""
shadow=frag('soot-shadow','export const sootGLSL')
shadow=shadow.replace('uniform highp sampler3D sootField;', 'uniform sampler3D sootField: repeat_enable, filter_linear;')
shadow=shadow.replace('sootSphere[3],sootState[3];','sootSphere[3];\n  uniform vec4 sootState[3];')
save('soot',header+shadow+"""
void vertex(){POSITION=vec4(VERTEX.xy*2.,1.,1.);}
void fragment(){
 float depth=textureLod(sceneDepth,SCREEN_UV,0.).r;
 if(depth<=.000001)discard;
 vec4 pos=INV_PROJECTION_MATRIX*vec4(SCREEN_UV*2.-1.,depth,1.);
 vec3 point=(INV_VIEW_MATRIX*vec4(pos.xyz/pos.w,1.)).xyz;
 ALBEDO=vec3(.004,.006,.012);
 ALPHA=1.-extinction(point);
}
""")
vertex=frag('combustion','const vertex')
fs=frag('combustion','const fragment')
vertex=vertex[vertex.index('    vec3 centre='):]
vertex=vertex.replace('gl_Position=vec4(screen,0.,1.);','POSITION=vec4(screen,1.,1.);').replace('position.xy','VERTEX.xy').replace('viewMatrix','VIEW_MATRIX').replace('projectionMatrix','PROJECTION_MATRIX')
body=fs[fs.index('  // Dense soot'):]
body=body.replace('void main()', 'void fragment()').replace('gl_FragCoord','FRAGCOORD').replace('viewMatrix','VIEW_MATRIX')
body=re.sub('    float z=texelFetch.*?;\\s*float wall=.*?;','''    float z=textureLod(sceneDepth,SCREEN_UV,0.).r;
    vec4 clip=INV_PROJECTION_MATRIX*vec4(SCREEN_UV*2.-1.,z,1.);
    float wall=-clip.z/max(clip.w,.000001);''',body)
body=body.replace('gl_FragColor=vec4(sum,1.-pass)*gas.w;','ALBEDO=sum/max(.0001,1.-pass); ALPHA=(1.-pass)*gas.w;')
save('combustion',header+"""
uniform sampler3D smokeField : repeat_enable, filter_linear;
uniform vec3 keyDir;
uniform float day;
uniform float steps;
uniform float gasKind;
uniform vec4 gasLamp[2];
varying vec4 gas;
varying vec4 shell;
varying vec4 flashA;
varying vec4 flashB;
varying vec3 ray;
void vertex(){
    vec4 sphere=vec4(MODEL_MATRIX[3].xyz,INSTANCE_CUSTOM.x);
    vec4 phase=vec4(INSTANCE_CUSTOM.w,INSTANCE_CUSTOM.z,INSTANCE_CUSTOM.y,COLOR.a);
"""+vertex+'\n'+body+'\n')

