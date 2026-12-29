"""Build the three coastline materials from the R2 cinematics."""
from pathlib import Path
import re
base=Path(__file__).resolve().parents[1]
def export(file,label,out,alpha=False,facade=False):
 src=(base/'Origin/src'/file).read_text('utf8')
 scene=src.split("name:'"+label+"'",1)[1].split("fragmentShader:`",1)[1].split('`',1)[0]
 s=scene.replace('${grade}','').replace('cameraPosition','CAMERA_POSITION_WORLD').replace('texture2D(','texture(')
 s=s.replace('uniform sampler2D salt;','uniform sampler2D salt : filter_linear_mipmap, repeat_enable;').replace('uniform sampler2D grainMap;','uniform sampler2D grainMap : filter_linear_mipmap, repeat_enable;')
 s=re.sub(r'varying vec3 point,face,id;',r'varying vec3 point; varying vec3 face; varying vec3 id;',s)
 s=s.replace('gl_FragColor=vec4(c,1.);','ALBEDO=c;').replace('gl_FragColor=vec4(color,1.);','ALBEDO=color;')
 s=s.replace('gl_FragColor=vec4(c,clamp(.83-.127*waves.x+.044*waves.z,.62,.99));','ALBEDO=c;ALPHA=clamp(.83-.127*waves.x+.044*waves.z,.62,.99);')
 vertex="void vertex(){p=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;}"
 if facade:vertex="void vertex(){point=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;face=NORMAL;bay=UV;id=CUSTOM0.xyz;}"
 s=s.replace('void main(){',vertex+'\nvoid fragment(){')
 code='// Derived from '+file+' in the supplied R2 source.\nshader_type spatial;\nrender_mode cull_back, unshaded, fog_disabled'+(', depth_draw_never' if alpha else '')+';\n'+s.strip()+'\n'
 assert 'gl_' not in code
 (base/'Godot/Shaders'/(out+'.gdshader')).write_text(code,'utf8',newline='\n')
export('gulf-skyline.js','Heat haze / curtain wall','gulf',facade=True)
export('gulf-skyline.js','Breakwater','breakwater',alpha=True)
export('gulf-road.js','Causeway aggregate','causeway')

