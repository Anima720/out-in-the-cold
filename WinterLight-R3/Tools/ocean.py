"""Translate R2's naval broadside and salt-water materials to the Godot passes."""
from pathlib import Path
root=Path(__file__).resolve().parents[1]
out=root/'Godot/Shaders'
s=(out/'swell.gdshader').read_text('utf8')
s=s.replace('render_mode unshaded, cull_back, fog_disabled;', 'render_mode unshaded, cull_back, fog_disabled;\n#define GUNLINE\n#include "res://Shaders/liquid.gdshaderinc"')
s=s.replace('mirrorImage : repeat_enable, filter_linear_mipmap;','mirrorImage : repeat_disable, filter_linear;')
s=s.replace('textureLod(mirrorImage,loc,','reflected_light(mirrorImage,vec2(loc.x,1.-loc.y),')
(out/'gunline.gdshader').write_text(s,'utf8',newline='\n')
body=(root/'Origin/src/naval-finish.js').read_text('utf8')
wood,steel=body.split('function armour(mat)')
base="""// Adapted from R2 naval-finish.js by Tools/ocean.py
shader_type spatial;
render_mode cull_disabled, diffuse_burley, specular_schlick_ggx;
uniform sampler2D plain : source_color, repeat_enable, filter_linear_mipmap_anisotropic;
uniform sampler2D salt : repeat_enable, filter_linear_mipmap_anisotropic;
uniform vec4 base;
uniform vec4 clipDeck;
uniform vec4 tiles;
uniform bool tintVertex;
varying vec3 teakP;
varying vec3 teakW;
void vertex(){
 teakP=VERTEX;
 teakW=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
}
"""
frag="""
void fragment(){
 vec2 vMapUv=UV*tiles.xy+tiles.zw;
 vMapUv.y=1.-vMapUv.y;
 vec4 diffuseColor=vec4(base.xyz,1.);
 if(base.w>.5)diffuseColor.rgb*=texture(plain,vMapUv).rgb;
 if(tintVertex)diffuseColor*=COLOR;
 vec3 normal=NORMAL;
 float roughnessFactor=.72;
"""
def block(text,key,end):return text[text.index(key):text.index(end,text.index(key))]
def adjust(text):
 return text.replace('texture2D(','texture(').replace('texture(map,','texture(plain,').replace('viewMatrix','VIEW_MATRIX').replace('vViewPosition','(-VERTEX)').replace('textureLod(mirrorImage,pos,','reflected_light(mirrorImage,vec2(pos.x,1.-pos.y),')
reflect=block(wood,'if(mirrorMode==2)','float peak=')
reflect=reflect.replace('outgoingLight=mix(outgoingLight,shine,wet*fr*safety*coplanar*.866);','float hold=wet*fr*safety*coplanar*.866;ALBEDO*=1.-hold; EMISSION+=shine*hold;')
planks=base+"""
#include "res://Shaders/liquid.gdshaderinc"
uniform int mirrorMode;
uniform sampler2D mirrorImage : repeat_disable, filter_linear;
uniform mat4 mirrorVP;
"""+frag+adjust(block(wood,'vec4 patina=','#include'))+"""
 NORMAL=normal; ALBEDO=diffuseColor.rgb; ROUGHNESS=roughnessFactor;
 EMISSION=vec3(0.);
 """+adjust(reflect)+"}\n}\n"
hull=base+frag+"""
 if(CAMERA_VISIBLE_LAYERS==524297u&&teakW.y < -16.015)discard;
 if(CAMERA_VISIBLE_LAYERS==131073u&&dot(clipDeck,vec4(teakW,1.))<-.024)discard;
 vec2 plate=teakP.zy;
 """+adjust(block(steel,'vec4 scour=','#include'))+"""
 NORMAL=normal; ALBEDO=diffuseColor.rgb; ROUGHNESS=roughnessFactor;
 METALLIC=.28;
}
"""
for name,src in [('teak',planks),('strake',hull)]:
 (out/(name+'.gdshader')).write_text(src,'utf8',newline='\n')

