"""Translate the R2 screen-space crossing and strike observer for Godot."""
from ground import piece,bt,dst
def write(name,src):
 (dst/(name+'.gdshader')).write_text('// Translated by Tools/passage.py from R2.\nshader_type canvas_item;\n'+src.strip()+'\n','utf8',newline='\n')
scout=piece('wing-feed','float field(vec2 p){','gl_FragColor=vec4(rgb,opacity);',True)
scout=scout.replace('mat2(1.8,.89,-.89,1.8)','mat2(vec2(1.8,.89),vec2(-.89,1.8))').replace('time','phase').replace('texture2D','texture')
scout=scout.replace('void main(){','void fragment(){\n    vec2 uv0=vec2(UV.x,1.-UV.y);').replace('texture(scout,uv0).rgb','texture(TEXTURE,UV).rgb')
write('scout','''uniform sampler2D grains:repeat_enable,filter_linear;
uniform sampler2D mask:repeat_disable,filter_linear;
uniform float phase;
'''+scout+'''
    vec4 hud=texture(mask,UV);
    COLOR=vec4(mix(rgb,hud.rgb,hud.a),COLOR.a);
}''')
volume=piece('watch-clouds','const volumeFragment='+bt,bt)
volume=volume.replace('uniform highp sampler3D field;','uniform sampler3D field:repeat_enable,filter_linear;').replace('varying vec2 screen;','')
volume=volume.replace('shutter,feather,aspect,roll','shutter;\nuniform float feather;\nuniform float aspect;\nuniform float roll')
volume=volume.replace('void main(){','void fragment(){\n  vec2 screen=vec2(UV.x,1.-UV.y)*2.-1.;')
volume=volume.replace('mat2(co,si,-si,co)','mat2(vec2(co,si),vec2(-si,co))').replace('mat2(.838,.546,-.546,.838)','mat2(vec2(.838,.546),vec2(-.546,.838))')
volume=volume.replace('gl_FragColor=vec4(c,alpha);','COLOR=vec4(pow(max(c,vec3(0.)),vec3(1./2.2)),alpha);')
write('crossing','render_mode blend_disabled;\n'+volume)
frost=piece('watch-clouds','const frostVertex='+bt,bt)
frost=frost.replace('travel,aspect,strength,roll','travel;\nuniform float aspect;\nuniform float strength;\nuniform float roll').replace('attribute vec4 seed;', 'uniform sampler2D seeds:repeat_disable,filter_nearest;\nuniform vec2 dims;')
frost=frost.replace('void main(){','''void vertex(){
  vec4 seed=texelFetch(seeds,ivec2(INSTANCE_ID,0),0);
  vec2 clip_xy;
  vec2 xy=UV*2.-1.;''').replace('position.xy','xy').replace('position.','xy.')
frost=frost.replace('    return;\n  }','  } else {').replace('gl_Position=vec4(','clip_xy=').replace(',0.,1.);',';')
assert 'return;' not in frost
write('iceflecks',frost+'''
  VERTEX=(clip_xy*vec2(.5,-.5)+.5)*dims;
}
void fragment(){
  float amount=max(0.,1.-abs(local.y))*(1.-local.x*local.x);
  COLOR=vec4(.88,.94,.997,amount*opacity);
}''')
