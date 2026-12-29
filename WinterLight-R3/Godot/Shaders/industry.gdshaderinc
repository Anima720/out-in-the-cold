// Generated from R2 by Tools/ground.py.
varying vec3 placeInBatch;
varying vec3 faceInBatch;
varying vec4 openingBounds;
varying float tyreNumber;
uniform float workType;
uniform float airframe;
uniform float openAir;
uniform float roadSnow;
uniform float watchNight;
uniform float relayPower;
uniform vec4 relayRect;
uniform vec4 layerFlip;
uniform vec4 layerColor;
uniform sampler2D layer0:filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D layer1:filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D layer2:filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D layer3:filter_linear_mipmap_anisotropic,repeat_enable;
vec4 layer(sampler2D tex,vec2 uv,float flipV,float srgb){
 if(flipV>.5)uv.y=1.-uv.y;
 vec4 c=texture(tex,uv);
 if(srgb>.5)c.rgb=mix(c.rgb/12.92,pow((c.rgb+.055)/1.055,vec3(2.4)),step(vec3(.04045),c.rgb));
 return c;
}
vec4 sub0(vec2 uv){return layer(layer0,uv,layerFlip[0],layerColor[0]);}
vec4 sub1(vec2 uv){return layer(layer1,uv,layerFlip[1],layerColor[1]);}
vec4 sub2(vec2 uv){return layer(layer2,uv,layerFlip[2],layerColor[2]);}
vec4 sub3(vec2 uv){return layer(layer3,uv,layerFlip[3],layerColor[3]);}
float officePrint(vec2 p,vec2 ext, float w){
        vec2 d=abs(p)-ext;
        return 1.-smoothstep(0.,w,length(max(d,0.)));
      }
float millHash(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1332,.117,.1134));
        q+=dot(q,q.zxy+32.57);return fract((q.x+q.y)*q.z);
      }
