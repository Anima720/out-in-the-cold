// Adapted from R2 naval-finish.js by Tools/ocean.py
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

#include "res://Shaders/liquid.gdshaderinc"
uniform int mirrorMode;
uniform sampler2D mirrorImage : repeat_disable, filter_linear;
uniform mat4 mirrorVP;

void fragment(){
 vec2 vMapUv=UV*tiles.xy+tiles.zw;
 vMapUv.y=1.-vMapUv.y;
 vec4 diffuseColor=vec4(base.xyz,1.);
 if(base.w>.5)diffuseColor.rgb*=texture(plain,vMapUv).rgb;
 if(tintVertex)diffuseColor*=COLOR;
 vec3 normal=NORMAL;
 float roughnessFactor=.72;
vec4 patina=texture(salt,teakP.xz*vec2(.53,.117));
        vec4 pool=texture(salt,teakP.xz*vec2(.113,.076)+vec2(.3,.43));
        float wet=smoothstep(.346,.684,pool.r+.316*(patina.r-.5));
        float dry=1.-wet;
        float seam=1.-smoothstep(.54,.83,texture(plain,vMapUv).r);
        wet*=1.-.72*seam;
        vec2 ripple=(.5-patina.ba)*vec2(.193,.106)+(.5-pool.ba)*.045;
        diffuseColor.rgb*=mix(vec3(1.089,1.05,.958),vec3(.569,.563,.528),wet);
        diffuseColor.rgb*=.866+patina.r*.238-seam*.247;
        normal=normalize(normal+mat3(VIEW_MATRIX)*vec3(ripple.x,0.,ripple.y)*(.38+dry));
        roughnessFactor=mix(.749,.286,wet);
        
 NORMAL=normal; ALBEDO=diffuseColor.rgb; ROUGHNESS=roughnessFactor;
 EMISSION=vec3(0.);
 if(mirrorMode==2){
          vec4 p=mirrorVP*vec4(teakW,1.);
          vec2 pos=.5+.5*p.xy/max(p.w,.001)+ripple*.175;
          float gloss=1.-clamp(dot(normal,normalize((-VERTEX))),0.,1.);
          float fr=.054+.81*pow(gloss,4.);
          vec2 limit=min(pos,1.-pos);
          float safety=smoothstep(.001,.039,min(limit.x,limit.y));
          vec3 shine=reflected_light(mirrorImage,vec2(pos.x,1.-pos.y),.91+dry*2.1).rgb;
          // Forecastle rises above the main deck. Fade to the broad probe
          // lobe by the high part of the stem so it cannot double an anchor.
          float coplanar=1.-smoothstep(.46,1.98,abs(teakP.y-7.94));
          float hold=wet*fr*safety*coplanar*.866;ALBEDO*=1.-hold; EMISSION+=shine*hold;
          }
}
