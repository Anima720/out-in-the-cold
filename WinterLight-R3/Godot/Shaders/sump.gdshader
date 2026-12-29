// Local R2 source. Regenerate with Tools/underground.py.
shader_type spatial;
render_mode unshaded, fog_disabled, cull_back, blend_mix, depth_draw_never;
uniform sampler3D field : filter_linear,repeat_disable;
  uniform sampler3D ray : filter_linear,repeat_disable;
  uniform float clock;
uniform float pulse;
uniform float waterY;
uniform float fogK;
uniform float clipY;
  uniform vec3 fogTint;
  vec3 coord(vec3 p) {
    return ((p+vec3(13.,.4,38.))*2.5+.5)/vec3(112.,24.,124.);
  }
  vec3 lamp(vec4 probe){
    return probe.rgb*probe.rgb*6.13*(1.-probe.a*.78*(1.-pulse));
  }
  vec3 haze(vec3 c,float dist){
    return mix(fogTint,c,exp(-dist*dist*fogK*fogK));
  }

uniform sampler2D mirrorImage : repeat_disable,filter_linear;
uniform sampler2D waves : repeat_enable,filter_linear_mipmap;
uniform mat4 mirrorVP;
uniform int mirrorMode=0;
uniform vec3 ripple[4];
varying vec4 mirror;
varying vec3 pos;
void vertex(){
 vec4 p=MODEL_MATRIX*vec4(VERTEX,1.);
 pos=p.xyz;mirror=mirrorVP*p;
}
void fragment(){
    vec3 eye=INV_VIEW_MATRIX[3].xyz-pos;
    float dist=length(eye);
    eye/=max(.001,dist);
    vec2 p=pos.xz;
    vec2 a=texture(waves,p*.124+clock*vec2(.013,-.016)).xy;
    vec2 b=texture(waves,p.yx*.28+clock*vec2(.03,.021)).xy;
    float tide=smoothstep(.012,.134,waterY);
    float puddle=texture(waves,p*.102).z;
    vec2 slope=(a-.5+(b-.5)*.47)*(.31+.69*tide);
    vec2 spot=p/3.;
    vec2 q=floor(spot);
    float seed=fract(dot(q,vec2(.3521,.2397)));
    vec2 f=fract(spot)-.5+vec2(seed-.5,fract(seed*11.)-.5)*.51;
    float dt=fract(clock*.67+seed);
    float ring=(length(f)-dt*.22)*132.;
    slope+=f*6.*cos(ring)*max(0.,1.-abs(ring)*.11)*tide*(1.-dt);
    for(int j=0;j<4;j++){
      vec2 delta=p-ripple[j].xy;
      float age=clock-ripple[j].z;
      if(age>=0.&&age<1.4){
        float r=length(delta);
        float s=r-age*1.24;
        float w=max(0.,1.-abs(s)*2.5);
        slope+=delta/max(.12,r)*sin(s*34.)*w*w*tide*(1.-age*.7)*1.8;
      }
    }
    float fresnel=pow(1.-clamp(eye.y+.048*slope.x,.0,1.),3.);
    vec2 st=mirror.xy/max(.01,mirror.w)*.5+.5;
    st+=vec2(.011,.031)*slope*(.47+.53*(1.-fresnel));
    
    st.y=1.-st.y;
    vec2 d=min(st,1.-st);
    float safe=smoothstep(0.,.041,min(d.x,d.y))*step(.01,mirror.w);
    vec3 reflection=fogTint*.69+lamp(texture(field,coord(pos+vec3(0.,.37,0.))))*.14;
    if(mirrorMode>0){
      vec2 stepUV=vec2(1.6,1.)/vec2(textureSize(mirrorImage,0));
      vec2 mid=clamp(st,.001,.999);
      vec3 radiance=texture(mirrorImage,mid).rgb*.56;
      radiance+=(texture(mirrorImage,mid+stepUV).rgb+texture(mirrorImage,mid-stepUV).rgb)*.22;
      reflection=mix(reflection,radiance,safe);
    }
    vec3 tint=lamp(texture(field,coord(pos)))*vec3(.021,.052,.059)+vec3(.004,.016,.021);
    float gain=.4+fresnel*.49+waterY*.18;
    vec3 col=mix(haze(tint,dist),reflection,gain);
    float coverage=mix(.63*smoothstep(.49,.69,puddle),1.,tide);
    ALBEDO=col;ALPHA=clamp(coverage*(.62+.32*fresnel+.17*waterY),0.,1.);
  }
