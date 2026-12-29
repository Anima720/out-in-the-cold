"""Convert the authored R2 weather, cinema and sea equations to Godot spatial shaders.
No runtime shader strings come from the mission process.
"""
import re,json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
source=ROOT/'Origin/src'
out=ROOT/'Godot/Shaders'
out.mkdir(exist_ok=True)
def js(name):return (source/(name+'.js')).read_text(encoding='utf8')
def literal(name,token):
 s=js(name)
 return s[s.index(token)+len(token):].split(chr(96))[1]
def emit(name,fragment,vertex='',modes='unshaded, cull_front, fog_disabled, depth_draw_never',extra=''):
 if not vertex:vertex="""void vertex(){
   ray=VERTEX;
   vec4 clip=PROJECTION_MATRIX*vec4(mat3(VIEW_MATRIX)*VERTEX,1.);
   clip.z=0.0000008*clip.w;
   POSITION=clip;
 }"""
 code=fragment.replace('void main()',vertex+'\nvoid fragment()')
 code=code.replace('texture2D(','texture(')
 code=code.replace('cameraPosition','CAMERA_POSITION_WORLD').replace('viewMatrix','VIEW_MATRIX')
 code=code.replace('gl_FragColor=vec4(col,density);','ALBEDO=col; ALPHA=density;')
 code=re.sub(r'gl_FragColor\s*=\s*vec4\((.+),\s*1\.0?\);',r'ALBEDO=\1;',code)
 code=re.sub(r'#include [^\n]+','',code)
 code=re.sub(r'uniform (\w+)\s+([a-zA-Z0-9_, ]+);',lambda m:'\n'.join('uniform '+m[1]+' '+t.strip()+(' : repeat_enable, filter_linear_mipmap' if m[1]=='sampler2D' else '')+';' for t in m[2].split(',')),code)
 code=re.sub(r'varying (\w+)\s+([a-zA-Z0-9_, ]+);',lambda m:'\n'.join('varying '+m[1]+' '+t.strip()+';' for t in m[2].split(',')),code)
 code=re.sub(r'mat2\(([-0-9.]+),([-0-9.]+),([-0-9.]+),([-0-9.]+)\)',r'mat2(vec2(\1,\2),vec2(\3,\4))',code)
 code=re.sub(r'\bnoise\b','wl_noise',code)
 code=code.replace('const mat2 turn=','const mat2 turn=')
 assert not any(t in code for t in ['${','gl_FragColor','void main()','#include']),name
 header='// Adapted from the local R2 source by Tools/effects.py.\nshader_type spatial;\nrender_mode '+modes+';\n'+extra
 (out/(name+'.gdshader')).write_text(header+code+'\n',encoding='utf8',newline='\n')
def variables(name):return literal('sky-pattern','const '+name)
polar=literal('atmosphere','const polarSky')
polar=polar.replace('${pattern}',variables('pattern')).replace('${fieldGradient}',variables('fieldGradient')).replace('${thickness}',variables('thickness')).replace('${polarLights}',literal('polar-light','const polarLights'))
# Keep the depth of the stars fixed at infinity. Evaluate the native sun
# volume along the first 33 metres only, as in the original ice haze.
emit('polar',re.sub(r'\bray\b','aurora_distance',polar).replace('vP','ray'),'''void vertex(){
   ray=VERTEX;
   vec4 clip=PROJECTION_MATRIX*vec4(mat3(VIEW_MATRIX)*VERTEX,1.);
   clip.z=0.0000008*clip.w;
   POSITION=clip;
   VERTEX=normalize(ray)*33.;
 }''','unshaded, cull_front, depth_draw_never')
ridge=literal('alpine','fragmentShader:')
# Retain original solar, dawn, lunar, haze and visibility channels. Only
# replace the slope and snowline section for the two distant cirques.
gradient=re.sub(r'\bp\b','fieldUV',variables('fieldGradient'))
relief=gradient+'\n'+(ROOT/'Native/taiga-ridge.inc').read_text('utf8')
ridge=ridge[:ridge.index('      void main(){')]+relief+ridge[ridge.index('        // Amber upper snow faces'):]
emit('ridge',ridge,'void vertex(){p=VERTEX;n=NORMAL;st=UV;}','unshaded, cull_disabled, fog_disabled, depth_draw_never')
quarry=js('opening-fx').split('function blizzard')[1].split('fragmentShader:')[1].split(chr(96))[1]
noise=literal('cinematic-sky','const noise=')
emit('quarry',quarry.replace('${noise}',noise))
for key,func in [('dusk','day'),('moon','night')]:
 frag='uniform float time;uniform vec3 sun;varying vec3 ray;\n'+noise+re.sub(r'\bray\b','sheet',literal('cinematic-sky','const '+key+'='))+'void main(){ALBEDO='+func+'(normalize(ray));}'
 emit(key,frag)
weather=literal('wing-ocean','const weather=')
finish=literal('wing-ocean','const finish=')
ocean=literal('wing-ocean','const sky=weather')
emit('pacific',weather+ocean+finish)
water=literal('wing-ocean','const water=weather')
ships=json.loads(re.search(r'escorts=(\[.*\]);',js('wing-hull'))[1].replace(',.',',0.'))
foam='\n'.join(f'churn+=trail(p-vec2({x:.1f},{z:.1f}),{k:.3f},w.x);' for x,z,k in ships)
water=re.sub(r'\$\{escorts[^\n]+',foam,water)
vertex='void vertex(){'+literal('wing-ocean','const surge=').split('void main(){')[1].split('gl_Position')[0].replace('position','VERTEX')+'VERTEX=wp;}'
emit('swell',weather+water+finish,vertex,'unshaded, cull_back, fog_disabled')
flue=literal('flue','const fragment=')
flue=flue.replace('precision highp sampler3D;','').replace('uniform sampler3D curl;','uniform sampler3D curl : repeat_enable, filter_linear;').replace('gl_FragCoord','FRAGCOORD')
flue=flue.replace('gl_FragColor=vec4(sum,1.-through);','ALBEDO=sum/max(.0001,1.-through); ALPHA=1.-through;')
emit('steam',flue,'void vertex(){head=VERTEX; ray=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz-CAMERA_POSITION_WORLD;}','unshaded, depth_draw_never, fog_disabled')
print('Authored spatial shaders',len(list(out.glob('*.gdshader'))))

