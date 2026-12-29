"""Match solar transmittance to the exact visible cloud density function."""
from ground import read,save,bt,piece
import re
gradient=piece('sky-pattern','export const fieldGradient = '+bt,bt)
pattern=piece('sky-pattern','export const pattern='+bt,bt).replace(chr(36)+'{fieldGradient}',gradient)
depth=piece('sky-pattern','export const thickness='+bt,bt)
gate="""
shader_type canvas_item;
render_mode unshaded,blend_disabled;
uniform vec2 origin;
uniform vec2 across;
uniform vec2 up;
uniform float uT;
uniform float uPolar;
uniform float uStormSky;
uniform sampler2D lattice:repeat_enable,filter_linear_mipmap;
"""+pattern+"""
void fragment(){
 vec2 p=origin+across*(UV.x-.5)+up*(UV.y-.5);
"""+depth+"""
 COLOR=vec4(through,0.,0.,1.);
}
"""
gate=gate.replace('texture2D(','texture(').replace('mat2(1.62,1.22,-1.22,1.62)','mat2(vec2(1.62,1.22),vec2(-1.22,1.62))')
gate=re.sub(r'\bnoise\b','wl_noise',gate)
save('solar.gdshader',gate)

