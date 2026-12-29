"""Build native, scene-linear shaders from the licensed R2 material layers.
All paths are relative to this kit. Does not compile, edit, or execute Origin.
"""
from pathlib import Path
import re,textwrap
root=Path(__file__).resolve().parents[1]
dst=root/'Godot/Shaders'
def read(name):return (root/'Origin/src'/(name+'.js')).read_text('utf8')
def piece(name,start,end,keep=False):
 src=read(name)
 a=src.index(start)
 return src[a if keep else a+len(start):src.index(end,a+len(start))].strip()
def save(name,code):
 assert not any(v in code for v in ('uniform sampler2D map;',chr(36)+'{','texture2D','gl_FragColor','#include <','reflectedLight.')),name
 (dst/name).write_text('// Generated from R2 by Tools/ground.py.\n'+code.strip()+'\n','utf8',newline='\n')
def gl(s):
 s=re.sub(r'float ([a-zA-Z0-9_]+),([a-zA-Z0-9_]+);',r'float \1;float \2;',s)
 s=re.sub(r'mat2\(([-0-9.]+),([-0-9.]+),([-0-9.]+),([-0-9.]+)\)',r'mat2(vec2(\1,\2),vec2(\3,\4))',s)
 for a,b in [('diffuseColor','col'),('texture2D','texture'),('totalEmissiveRadiance','glow'),('vViewPosition','(-VERTEX)'),('viewMatrix','VIEW_MATRIX'),('roughnessFactor','rough'),('nonPerturbedNormal','flat_n'),('normal','painted_n'),('vLP','localP'),('vSite','localP.xz'),('terrainP','localP.xz'),('vScar','scarField.xyz'),('grain','siteGrain'),('crust','siteCrust'),('drift','siteDrift'),('wear','depotWear'),('stencil','depotPaint'),('rim','siteEdge'),('packed','trod'),('shade','sheltered'),('flat','levelled'),('wind','breeze'),('field','snowForm'),('shadow','hillShadow'),('cut','pitCut'),('tangent','sunSlope')]:
  s=re.sub(r'\b'+a+r'\b',b,s)
 return textwrap.dedent(s).strip()
bt=chr(96)
field=piece('sky-pattern','export const fieldGradient = '+bt,bt)
macro=piece('world','vec3 snowMacro(',bt,True)
excavation=piece('relief-earth','float digHash(',bt,True)
top="""
varying vec3 localP;
varying vec4 scarField;
uniform vec4 landLayers;
uniform vec4 landExtra;
uniform float depotLayer=0.;
uniform float crystals=1.;
uniform vec3 snowSun;
uniform sampler2D snowField:repeat_enable,filter_linear_mipmap;
uniform sampler2D taiga:repeat_disable,filter_linear;
uniform vec3 taigaView;
uniform sampler2D siteMask:repeat_disable,filter_linear_mipmap_anisotropic;
uniform sampler2D driftPattern:repeat_enable,filter_linear_mipmap_anisotropic;
uniform sampler2D crustN:repeat_enable,filter_linear_mipmap_anisotropic;
uniform sampler2D trackBed:repeat_disable,filter_linear_mipmap_anisotropic;
uniform sampler2D depotMask:repeat_disable,filter_linear_mipmap_anisotropic;
uniform sampler2D horizonField:repeat_disable,filter_linear_mipmap;
uniform sampler2D traffic:repeat_disable,filter_linear_mipmap_anisotropic;
uniform sampler2D rime:repeat_enable,filter_linear_mipmap_anisotropic;
uniform vec4 siteRect;
uniform vec4 trackRect;
uniform vec4 horizonRange;
uniform vec3 rakingLight;
uniform vec4 poolLight[8];
uniform float spillPower=0.;
uniform float shattered=0.;
"""
save('ground.gdshaderinc',top+gl(field+'\n'+macro+'\n'+excavation))

def get(src,start,end=bt):return piece(src,start,end,True)
snow=get('world','float snowPixel=')+'\n'+get('world','roughnessFactor=max(roughnessFactor,.71-')+'\n'+get('world','{ float fade=1.-smoothstep(19.,94.,')+'\n'+get('world','vec2 cells=vLP.xz*30.;','#include <tonemapping_fragment>')
snow=snow.replace('reflectedLight.directDiffuse.g','max(.041,dot(wn,snowSun)*.13)').replace('gl_FragColor.rgb','glow')
forest=get('track-snow','vec4 stand=texture2D(taiga','#include <roughnessmap_fragment>')+'\n'+get('track-snow','normal=normalize(normal+mat3(viewMatrix)*vec3(bowl.','#include <lights_physical_fragment>')
north=get('north-snow','vec2 siteUV=',chr(36)+'{power.pools?')+'\n'+get('north-snow','if(shattered>0.')+'\n'+get('north-snow','vec2 windUV=')+'\n'+get('north-snow','vec2 slope=(drift.rg-')+'\n'+get('north-snow','float warmN=')
north=north.replace('if(shattered>0.', 'if(landExtra.w>.5&&shattered>0.')
# Native spotlights illuminate dynamic objects. Keep a scatter term under the
# packed snow, attenuated to avoid counting their direct contribution twice.
north=north.replace('*.252','*.196').replace('vec3(.252,.113,.031)*warmN','vec3(.252,.113,.031)*mix(1.,.46,landExtra.w)*warmN')
lane=get('station-night','vec2 routeUV=','#include <color_fragment>')+'\n'+get('station-night','vec3 tx=dFdx(-vViewPosition)','#include <lights_physical_fragment>')+'\n'+get('station-night','float beamN=','reflectedLight.indirectDiffuse')+"""
        glow+=tungsten*beamN*spillPower*(.42*diffuseColor.rgb+groove*.024);
"""
dig='vec3 vDig=vec3(localP.xz,scarField.w);\n'+get('relief-earth','float cut=smoothstep(.001,.097,abs(vDig.z))')+'\n'+get('relief-earth','roughnessFactor=mix(roughnessFactor,.258,iceShine);','#include <lights_physical_fragment>')
horizon='vec3 snowPos=wpos;\n'+get('snow-horizon','vec2 atSlope=', 'reflectedLight.directDiffuse')+"""
        col.rgb*=vec3(1.)-vec3(.536,.454,.379)*shadow;
        access*=1.-.659*ambient;
        col.rgb*=1.-.103*ambient;
"""
traffic=get('emplacement-snow','vec4 fleck=texture2D(rime,','#include <lights_physical_fragment>')
depot="""
 vec2 footprint=depotLayer<1.5?(localP.xz+vec2(12.,126.))/vec2(24.,128.):
                (depotLayer<2.5?(localP.xz+vec2(8.,6.))/16.:(localP.xz+vec2(24.,150.))/vec2(48.,154.));
 vec3 wear=texture(depotMask,footprint).rgb;
 if(depotLayer>2.5){
"""+get('depot-ground','float compressed = clamp(wear.g')+"""
 }else{
"""+get('depot-ground','float wet = smoothstep(.14,.93,wear.g')+"""
 }
"""
def when(test,block):
 return '\nif('+test+'){\n'+textwrap.indent(gl(block),'  ')+'\n}\n'
surface=when('landLayers.x>.5',snow+when('landLayers.w>.5',forest))
surface+=when('landLayers.y>.5',north+when('landLayers.z>.5',lane))
surface+=when('landExtra.y>.5',dig)
surface+=when('landExtra.x>.5',horizon)
surface+=when('landExtra.z>.5',traffic)
surface+=when('depotLayer>.5',depot)
save('ground_mix.gdshaderinc',surface+'\n rough=clamp(rough,.075,1.);\n')

dial=piece('watch','const dialShader = '+bt,bt)
lens=(dst/'coating.gdshader').read_text('utf8')
glazing=lens[lens.index('uniform samplerCube siteImage'):lens.index('uniform float roundLens')]
wrist="""
shader_type spatial;
render_mode cull_back, diffuse_burley, specular_schlick_ggx;
uniform sampler2D faceInk:source_color,repeat_disable,filter_linear_mipmap_anisotropic;
"""+glazing+dial+"""
void fragment(){
 // On the turned metal parts R2 explicitly assigns negative U.
 vec3 base=COLOR.rgb;
 vec3 radiance=vec3(0.);
 float metal=.56, polish=.41;
 if(UV.x>=0.){
  vec2 dial=UV*2.-1.;
  base=readDial(dial,texture(faceInk,vec2(UV.x,1.-UV.y)).rgb);
  float edge=smoothstep(.72,1.,length(dial));
  vec3 cover=normalize(NORMAL+.055*vec3(dial,0.));
  float glancing=pow(1.-clamp(dot(VIEW,cover),0.,1.),2.);
  float border=1.-.239*edge;
  radiance=(base*.61+glazing(VERTEX,cover)*vec3(.792,.938,1.)*(.059+.135*edge+.196*glancing))*border;
  base*=.44*border;
  metal=.08;polish=.30;
 }
 ALBEDO=base;
 EMISSION=radiance;
 METALLIC=metal;
 SPECULAR=UV.x>=0.?.135:.52;
 ROUGHNESS=polish;
}
"""
save('wrist.gdshader',wrist)

