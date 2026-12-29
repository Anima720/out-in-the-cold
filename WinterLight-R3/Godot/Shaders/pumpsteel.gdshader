// Local R2 source. Regenerate with Tools/underground.py.
shader_type spatial;
render_mode unshaded, fog_disabled, cull_back;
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

varying vec3 pos;
varying vec3 fac;
varying vec3 tone;
varying vec2 st;
void vertex(){
 pos=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
 fac=MODEL_NORMAL_MATRIX*NORMAL;
 tone=CUSTOM1.xyz;
 st=UV;
}

uniform sampler2D paint : source_color,filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D bump : filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D wear : filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D grit : filter_linear_mipmap_anisotropic,repeat_enable;
uniform vec4 flare[3];
uniform vec3 tint;
uniform float finish;
vec3 mapped(vec3 n,vec3 t){
    vec3 l=cross(dFdy(pos),n),r=cross(n,dFdx(pos));
    vec2 a=dFdx(st),b=dFdy(st);
    vec3 u=l*a.x+r*b.x,v=l*a.y+r*b.y;
    float scale=inversesqrt(max(1e-12,max(dot(u,u),dot(v,v))));
    return normalize(n*t.z+(t.x*u+t.y*v)*scale);
  }
  vec3 light_plant(vec3 observer,vec3 coneDir){
    
    vec3 view=observer-pos;
    float dist=length(view);
    if(finish>2.5){
      float flicker=finish>3.5?.13+.87*pulse:1.;
      return haze(tone*tint*flicker,dist);
    }
    vec3 face=normalize(fac),eye=view/max(.01,dist);
    vec3 sampleP=coord(pos+face*.23);
    vec4 q=texture(ray,sampleP);
    vec3 l=normalize(q.rgb-.5+vec3(0.,.0001,0.));
    vec3 radiance=lamp(texture(field,sampleP));
    vec3 base=texture(paint,vec2(st.x,1.-st.y)).rgb*tone;
    if(finish>1.5){
      // Semi-matte enamel. Ink remains legible next to a hot work light.
      vec3 ink=base*(vec3(.52,.57,.62)+.25/(1.+dist*dist*.19)
                     +.87*radiance/(1.+radiance*.67));
      return haze(ink,dist);
    }
    float edge=smoothstep(.1,.9,1.-abs(dot(eye,face)));
    float steel=step(.5,finish);
    vec3 t=texture(bump,vec2(st.x,1.-st.y)).xyz*2.-1.;
    t.xy*=mix(1.3,.82,steel);
    vec3 n=mapped(face,t);
    float grain=texture(wear,vec2(st.x,1.-st.y)).g;
    float contact=.253+.747*q.a;
    float soaked=1.-smoothstep(.06,.98,pos.y-waterY+(grain-.55)*.78);
    float rim=1.-smoothstep(.0,.08,abs(pos.y-waterY));
    if(steel<.5) {
      vec2 tile=st*vec2(1.,.41+.59*abs(face.y));
      float dust=texture(grit,vec2(tile.x,-tile.y)*.79).g;
      float lime=smoothstep(.57,.86,dust)*smoothstep(.24,.64,pos.y);
      base*=mix(.47,1.63,dust);
      base+=lime*vec3(.032,.022,.014);
      if(face.y>.96&&pos.y<.01) {
        // Integral slab cuts avoid coplanar line geometry on the flooded floor.
        vec2 m=pos.xz*.4+vec2(.2,0.);
        vec2 line=abs(fract(m+.5)-.5);
        vec2 aa=max(vec2(.00001),fwidth(m));
        vec2 cuts=1.-smoothstep(vec2(.002),aa+.002,line);
        cuts*=.009/(aa+.009);
        base*=1.-.68*max(cuts.x,cuts.y);
        base*=.8+.2*fract(dot(floor(m),vec2(.932,.433)));
      }
    } else {
      base=mix(base,tone,.081);
    }
    base*=mix(1.14,1.75,steel)*(1.-.39*soaked+.13*rim);
    float nl=max(0.,dot(n,l));
    float rough=mix(.94,.48,steel)*(grain+.35)*(1.-.38*soaked);
    vec3 h=normalize(l+eye);
    float shine=pow(max(0.,dot(h,n)),mix(116.,8.,min(rough,1.)));
    vec3 amb=vec3(.107,.163,.216)*(.94+.35*n.y);
    vec3 color=base*(amb+radiance*(.11+.86*nl));
    color+=radiance*shine*(.044+.21*steel+.16*soaked+edge*.08)*nl;
    color+=vec3(.041,.07,.084)*edge*(.17+.36*steel+.46*soaked);
    color*=contact;
    // Head torch and the transient flashes from this frame only.
    
    float beam=smoothstep(.79,.975,-dot(eye,coneDir));
    color+=base*vec3(.85,.94,1.)*(.82+beam*1.41)*max(.11,dot(n,eye))/(1.+.51*dist*dist);
    for(int i=0;i<3;i++)if(flare[i].w>.0){
      vec3 delta=flare[i].xyz-pos;
      float gain=flare[i].w*max(.04,dot(normalize(delta),n))/(1.+dot(delta,delta));
      color+=gain*vec3(1.,.4,.114)*(base+.04);
    }
    return haze(color,dist);
  }
void fragment(){
 if(pos.y<clipY||(CAMERA_VISIBLE_LAYERS==32768u&&pos.y<waterY))discard;
 ALBEDO=light_plant(INV_VIEW_MATRIX[3].xyz,-INV_VIEW_MATRIX[2].xyz);
}
