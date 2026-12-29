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

void fragment(){
 vec2 vMapUv=UV*tiles.xy+tiles.zw;
 vMapUv.y=1.-vMapUv.y;
 vec4 diffuseColor=vec4(base.xyz,1.);
 if(base.w>.5)diffuseColor.rgb*=texture(plain,vMapUv).rgb;
 if(tintVertex)diffuseColor*=COLOR;
 vec3 normal=NORMAL;
 float roughnessFactor=.72;

 if(CAMERA_VISIBLE_LAYERS==524297u&&teakW.y < -16.015)discard;
 if(CAMERA_VISIBLE_LAYERS==131073u&&dot(clipDeck,vec4(teakW,1.))<-.024)discard;
 vec2 plate=teakP.zy;
 vec4 scour=texture(salt,plate*vec2(.119,.126));
        vec4 run=texture(salt,plate*vec2(.384,.038));
        float rolling=1.-smoothstep(-.482,2.92,plate.y+.38*scour.r);
        vec2 course=plate*vec2(.116,.514);
        course.x+=.5*floor(course.y);
        vec2 edge=abs(fract(course+.5)-.5)/max(fwidth(course),vec2(.0001));
        float weld=1.-smoothstep(.19,1.016,min(edge.x,edge.y));
        float stains=smoothstep(.586,.93,.614*run.r+.386*scour.r)*smoothstep(1.,4.,plate.y);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.57,.258,.092),stains*.51);
        diffuseColor.rgb*=(.792+.364*scour.r)*(1.-.25*rolling-.22*weld);
        float scum=(1.-smoothstep(.0,.67,abs(plate.y-.25+.19*run.r)))*smoothstep(.17,.786,scour.r);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.278,.313,.322),.29*scum);
        roughnessFactor=clamp(.597-.21*rolling+.224*(run.r-.5)+.267*stains,.191,.913);
        normal=normalize(normal+mat3(VIEW_MATRIX)*vec3(0.,run.a-.5,scour.b-.5)*.117);
        
 NORMAL=normal; ALBEDO=diffuseColor.rgb; ROUGHNESS=roughnessFactor;
 METALLIC=.28;
}
