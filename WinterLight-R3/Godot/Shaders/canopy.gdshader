// The instanced seed and sway phase come from the stationary planting frame.
// Scrolling railway terrain must never restart the lighting or wind cycles.
shader_type spatial;
render_mode unshaded, cull_disabled;
#include "res://Shaders/taiga.gdshaderinc"
uniform sampler2D needles:repeat_disable,filter_linear_mipmap_anisotropic;
uniform vec3 treeSun;
uniform vec3 treeSky;
uniform vec3 treeKey;
uniform float uTime;
uniform float uSnowT;
varying vec3 forest;
varying vec3 exposure;
void vertex(){
 vec3 np=normalize(MODEL_NORMAL_MATRIX*NORMAL);
 vec3 ip=MODEL_MATRIX[3].xyz;
 float phase=INSTANCE_CUSTOM.x;
 float seed=INSTANCE_CUSTOM.y;
 float habit=INSTANCE_CUSTOM.z;
 float h=VERTEX.y;
 float hh=max(0.,h-.78);
 float gust=(sin(uTime*1.122+phase)*.57+sin(uTime*2.48+phase*1.7)*.204)*.00232*hh*hh;
 float reach=clamp((fract(UV.x*2.)*512.-.5)/511.,0.,1.);
 VERTEX.xz*=1.+habit*(.181-.119*clamp(h*.119,0.,1.));
 VERTEX.xz+=vec2(1.,.6)*gust;
 VERTEX.y+=sin(uTime*3.4+h*3.719+phase)*reach*reach*.021;
 vec3 ray=normalize(ip-CAMERA_POSITION_WORLD);
 float edge=pow(max(0.,dot(ray,treeSun)),5.);
 float age=clamp(h*.123,0.,1.);
 forest=taigaLight(np,treeSun,treeSky,treeKey,edge,age,seed);
 exposure=vec3(np.y,seed,age);
}
void fragment(){
 vec4 spray=texture(needles,UV);
 ALBEDO=taigaBough(spray,forest,exposure,COLOR.rgb,uSnowT);
 ALPHA=taigaCoverage(spray.a,dFdx(UV),dFdy(UV));
 ALPHA_SCISSOR_THRESHOLD=.42;
}
