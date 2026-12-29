"""R2 cockpit optics and flight over the outer valley, on native Vulkan."""
from ground import piece,bt,dst,read
import math,re
def write(name,src,inc=False):
 (dst/(name+('.gdshaderinc' if inc else '.gdshader'))).write_text('// Translated by Tools/valley.py from R2.\n'+src.strip()+'\n','utf8',newline='\n')
glass=piece('sortie-cockpit-shell',"'void main(){',","' gl_FragColor")
glass='\n'.join(re.findall(r"'(.*?)'",glass)).replace('texture2D','texture')
write('windshield','''shader_type spatial;
render_mode unshaded,cull_disabled,depth_draw_never,fog_disabled;
uniform sampler2D glassMap:repeat_enable,filter_linear_mipmap;
uniform float bearing;
uniform float roll;
uniform float pitch;
varying vec2 pane;
void vertex(){pane=VERTEX.xy;}
void fragment(){
'''+glass+'''
 ALBEDO=c;
 ALPHA=a;
}''')
optics=piece('sortie-cockpit-displays','vec2 uv0=vMapUv','diffuseColor.a=alpha;',True)
optics=optics.replace('vMapUv','p').replace('texture2D(map,','texture(symbols,').replace('diffuseColor','col')
write('combiner','''shader_type spatial;
render_mode unshaded,cull_disabled,depth_draw_never,fog_disabled;
uniform sampler2D symbols:source_color,repeat_disable,filter_linear;
void fragment(){
 vec2 p=vec2(UV.x,1.-UV.y);
 vec4 col=texture(symbols,p);
 vec2 px=1.32/vec2(textureSize(symbols,0));
'''+optics+'''
 ALBEDO=col.rgb;
 ALPHA=alpha;
}''')
road=piece('sortie-horizon','float edgeN=abs(mark.x','#include <opaque_fragment>',True).replace('texture2D','texture').replace('diffuseColor.a','alpha')
write('approach','''shader_type spatial;
render_mode unshaded,depth_draw_never;
uniform sampler2D canopyShade:repeat_disable,filter_linear_mipmap;
varying vec2 mark;
void vertex(){
 mark=VERTEX.xz;
 vec4 clip=PROJECTION_MATRIX*MODELVIEW_MATRIX*vec4(VERTEX,1.);
 clip.z+=.00000024*clip.w;
 POSITION=clip;
}
void fragment(){
 float alpha;
'''+road+'''
 ALBEDO=vec3(.00605,.01521,.02416);
 ALPHA=alpha;
}''')
squall=piece('sortie-horizon','vec2 q=land.xz','gl_FragColor=',True).replace('cameraPosition','CAMERA_POSITION_WORLD').replace('texture2D','texture')
write('lee','''shader_type spatial;
render_mode unshaded,cull_disabled,depth_draw_never,fog_disabled;
uniform sampler2D field:repeat_enable,filter_linear;
uniform float elapsed;
uniform vec3 tint;
varying vec3 land;
void vertex(){land=VERTEX;}
void fragment(){
 vec2 st=UV;
'''+squall+'''
 ALBEDO=tint*vec3(1.12,1.055,1.02);
 ALPHA=.36*veil;
}''')
z=-825
x=762+153*math.sin(.0031*z)+68*math.sin(.0084*z+.51)+29*math.cos(.014*z-1.32)
basin=piece('sortie-horizon','vec2 mapP=vLand.xz;',bt,True)
basin=basin.replace('vLand','localP').replace('diffuseColor','col').replace('texture2D','texture').replace(chr(36)+'{passX.toFixed(3)}',f'{x:.3f}')
write('valley_mix',basin+'''
 rough=mix(rough,.51,bankF);
 painted_n=normalize(mix(painted_n,flat_n,.72*bankF));
''',True)
