shader_type spatial;
render_mode cull_back, diffuse_burley, specular_schlick_ggx;

#include "res://Shaders/outfit.gdshaderinc"
#ifdef SITE
#include "res://Shaders/ground.gdshaderinc"
#ifdef BASIN
uniform sampler2D shale:source_color,repeat_enable,filter_linear_mipmap_anisotropic;
uniform sampler2D glacier:source_color,repeat_enable,filter_linear_mipmap_anisotropic;
uniform sampler2D canopyShade:repeat_disable,filter_linear_mipmap_anisotropic;
varying vec3 vLane;
varying vec3 vRelief;
#endif
#endif
#ifdef WORKS
#include "res://Shaders/industry.gdshaderinc"
#endif
#include "res://Shaders/overhead.gdshaderinc"
global uniform vec4 snow_irradiance;
global uniform vec4 wl_field;
global uniform sampler2D wl_crust:filter_linear_mipmap_anisotropic,repeat_enable;
global uniform sampler2D wl_grain:filter_linear_mipmap_anisotropic,repeat_enable;
global uniform sampler2D wl_bed:filter_linear_mipmap,repeat_disable;
global uniform sampler2D wl_shift:filter_linear_mipmap,repeat_disable;
uniform vec4 clipDeck;
uniform vec4 coat = vec4(1.0);
uniform vec3 radiance = vec3(0.0);
uniform float patina = 0.72;
uniform float steel = 0.0;
uniform float threshold = 0.0;
uniform float normal_power = 1.0;
uniform float bias = 0.0;
uniform int maps = 0;
uniform int flips = 0;
uniform int clamped = 0;
uniform bool vertex_colour = false;
uniform bool plain = false;
uniform bool decal=false;
uniform bool pine = false;
uniform bool camouflage = false;
uniform bool glass = false;
uniform sampler2D paint : source_color,filter_linear_mipmap_anisotropic,repeat_enable,hint_default_white;
uniform sampler2D grain : filter_linear_mipmap_anisotropic,repeat_enable,hint_normal;
uniform sampler2D wear : filter_linear_mipmap_anisotropic,repeat_enable,hint_default_white;
uniform sampler2D metal : filter_linear_mipmap,repeat_enable,hint_default_white;
uniform sampler2D shade : filter_linear_mipmap,repeat_enable,hint_default_white;
uniform sampler2D lamp : source_color,filter_linear_mipmap,repeat_enable,hint_default_white;
uniform sampler2D stencil : filter_linear_mipmap,repeat_enable,hint_default_white;
uniform vec4 u0=vec4(1.,1.,0.,0.);
uniform vec4 u1=vec4(1.,1.,0.,0.);
uniform vec4 u2=vec4(1.,1.,0.,0.);
uniform vec4 u3=vec4(1.,1.,0.,0.);
uniform vec4 u4=vec4(1.,1.,0.,0.);
uniform vec4 u5=vec4(1.,1.,0.,0.);
uniform vec4 u6=vec4(1.,1.,0.,0.);
uniform vec3 uC0;
uniform vec3 uC1;
uniform vec3 uC2;
uniform vec2 uLoHi;
uniform float uLeather;
uniform vec4 uBal;
uniform vec4 uTint;

vec2 mapped(vec2 uv,vec4 so,int flag){
 vec2 a=uv*so.xy+so.zw;
 if((flips&flag)!=0)a.y=1.-a.y;
 if((clamped&flag)!=0)a=clamp(a,vec2(.001),vec2(.999));
 return a;
}
vec3 fatigues(vec3 c,vec2 coord,vec3 mk){
 float l=dot(c,vec3(.2126,.7152,.0722));
 float t=clamp((l-uLoHi.x)/(uLoHi.y-uLoHi.x),0.,1.);
 vec2 eye=vec2(abs(coord.x-.75),1.-coord.y)*2048.;
 float open_eye=smoothstep(245.,269.,eye.y)*(1.-smoothstep(310.,326.,eye.y))*(1.-smoothstep(107.,134.,eye.x));
 if(coord.x>.6 && coord.x<.661 && coord.y>.502 && coord.y<.565) open_eye=1.;
 float skin=smoothstep(.35,.7,mk.b);
 vec3 mask=mix(c,uBal.rgb*clamp(.55+l*2.2,.55,1.5),skin*uBal.a*(1.-open_eye));
 vec3 cloth=t<.5?mix(uC0,uC1,t*2.):mix(uC1,uC2,t*2.-1.);
 float cloth_k=smoothstep(.6,.85,mk.r), leather_k=smoothstep(.25,.4,mk.r)*(1.-cloth_k);
 return mix(mask,cloth,cloth_k*uTint.a)*mix(1.,uLeather,leather_k)*mix(uTint.rgb,vec3(1.),skin);
}
// The source meshes are indexed without tangents. Reconstruct the signed frame
// from view position and the original (pre image-row flip) texture coordinates.
vec3 perturb(vec3 pos,vec3 n,vec2 uv,vec3 tex){
 vec3 x=dFdx(pos), y=dFdy(pos);
 vec2 s=dFdx(uv), t=dFdy(uv);
 vec3 yp=cross(y,n),xp=cross(n,x);
 vec3 a=yp*s.x+xp*t.x,b=yp*s.y+xp*t.y;
 float d=inversesqrt(max(max(dot(a,a),dot(b,b)),1e-16));
 vec3 v=tex*2.-1.;
 return normalize(n*max(.015,v.z)+(v.x*a+v.y*b)*d*normal_power);
}
#include "res://Shaders/actors.gdshaderinc"
void vertex(){
#ifdef SITE
 localP=VERTEX;
 scarField=CUSTOM1;
#ifdef BASIN
 vLane=CUSTOM0.xyz;
 vRelief=vec3(UV2,NORMAL.y);
#endif
#endif
#ifdef WORKS
 placeInBatch=VERTEX;
 faceInBatch=NORMAL;
 openingBounds=CUSTOM1;
 tyreNumber=INSTANCE_CUSTOM.x;
#endif
 snowBounce=(local_light&&relayCount>0)?underLamps((MODEL_MATRIX*vec4(VERTEX,1.)).xyz):0.;
 rest=local_light?CUSTOM1:vec4(0.,0.,0.,1.);
 optic=style==1?optic_region(rest.xyz,UV):0.;
 if(decal)UV=(UV+vec2(mod(INSTANCE_CUSTOM.x,4.),floor(INSTANCE_CUSTOM.x*.25)))*vec2(.25,.5);
 vec4 pt=PROJECTION_MATRIX*MODELVIEW_MATRIX*vec4(VERTEX,1.);
 pt.z-=0.000003*bias;
 POSITION=pt;
}
void fragment(){
 // Clip only the secondary eye. Keep the parts below the waterline
 // from poking through the mirrored hull or riverbank.
 if(CAMERA_VISIBLE_LAYERS==262145u||CAMERA_VISIBLE_LAYERS==524297u||CAMERA_VISIBLE_LAYERS==131073u){
  vec4 wplane=INV_VIEW_MATRIX*vec4(VERTEX,1.);
  float h=CAMERA_VISIBLE_LAYERS==131073u?dot(clipDeck,wplane):wplane.y+(CAMERA_VISIBLE_LAYERS==524297u?16.:0.);
  if(h<-.024)discard;
 }
 vec2 tex_uv=mapped(UV,u0,1);
 vec4 col=coat;
 if(vertex_colour)col*=COLOR;
 if((maps&1)!=0){
  vec4 paint0=texture(paint,tex_uv);
  if(raw_paint)paint0.rgb=encoded(paint0.rgb);
  col*=paint0;
 }
 if((maps&64)!=0)col.a*=texture(stencil,mapped(UV,u6,64)).g;
 if(col.a<threshold)discard;
 vec3 mk=vec3(1.);
 if((maps&4)!=0)mk=texture(wear,mapped(UV,u2,4)).rgb;
 if(camouflage)col.rgb=fatigues(col.rgb,UV,mk);
 float met=steel;
 if((maps&8)!=0)met*=texture(metal,mapped(UV,u3,8)).b;
 vec3 glow=radiance;
 if((maps&32)!=0)glow*=texture(lamp,mapped(UV,u5,32)).rgb;
 // Keep the material response in scene linear light before the ACES pass.
 float rough=clamp(patina*mk.g,.075,1.);
 vec3 flat_n=normalize(NORMAL);
 vec3 painted_n=flat_n;
 if((maps&2)!=0)painted_n=perturb(VERTEX,flat_n,UV*u1.xy,texture(grain,mapped(UV,u1,2)).xyz);
 vec3 wpos=(INV_VIEW_MATRIX*vec4(VERTEX,1.)).xyz;
 vec3 wn=mat3(INV_VIEW_MATRIX)*flat_n;
 bool clothing=style==1||style==2||style==4||style==5||style==17;
 float shelterK=interior||snow_cap||local_light||clothing?shelter(wpos):0.;
 float rim=1.-clamp(dot(VIEW,flat_n),.0,1.);
 float dist=length(VERTEX);
 float range_m=dist*1.37638192/max(.15,abs(PROJECTION_MATRIX[1][1]));
 float access=1.;
 if((maps&16)!=0)access=texture(shade,mapped(UV,u4,16)).r;
 if(local_light){
  float narrow=1.-clamp(rest.w,.0,1.);
  access*=1.-narrow;
  col.rgb*=1.-.37*narrow*narrow;
  glow*=1.-.72*narrow;
 }
 if(shelterK>0.){
  float coverage=shelterK*(1.-spill(wpos));
  access*=mix(1.,season.w,coverage);
 }
 if(style==1){
  float h=rest.y,x=abs(rest.x);
  float model_lens=smoothstep(.6,.99,optic),eyes=smoothstep(.38,.87,-optic);
  float portrait=step(.5,UV.x)*step(.5,UV.y)*smoothstep(1.55,1.62,h);
  float ally=uFieldKit.x,heavy=uFieldKit.y,role=uFieldKit.w;
  float skin=smoothstep(.36,.71,mk.b)*(1.-model_lens)*(1.-eyes)*(1.-uBal.a);
  float leather=max(1.-smoothstep(.155,.226,h),smoothstep(.5,.568,x)*(1.-smoothstep(1.04,1.117,h)));
  float textile=smoothstep(.64,.86,mk.r);
  float cloth=(1.-leather)*max(textile,heavy*.87)*(1.-portrait);
  float chest=smoothstep(.885,1.,h)*(1.-smoothstep(1.33,1.479,h))*(1.-smoothstep(.17,.235,x));
  float twist=texture(weave,UV*17.).r;
  float haze=texture(weave,UV*2.7).r;
  col.rgb*=1.+cloth*((twist-.84)*.56+(haze-.84)*.95);
  col.rgb*=1.-(1.-heavy)*textile*(chest*(.31+.27*role)+.072+.058*role);
  col.rgb*=mix(vec3(1.),mix(vec3(.133,.136,.127),vec3(.276,.228,.17),ally),leather*(1.-heavy)*(.4+.6*textile)*(.45+.55*role));
  col.rgb+=heavy*vec3(.026,.031,.032)*(1.-portrait)*(.48+.6*haze);
  vec2 rel=vec2(x-.210,h-1.428);
  float band=1.-smoothstep(.012,.019,abs(dot(rel,vec2(.721,-.693))-.116));
  band*=(1.-smoothstep(.074,.093,abs(dot(rel,vec2(.693,.721)))))*(1.-smoothstep(.094,.111,abs(rest.z+.022)));
  col.rgb=mix(col.rgb,vec3(.269,.058,.029)*(.6+.48*haze),band*smoothstep(17.,29.,range_m)*(1.-ally)*role);
  col.rgb*=1.-.28*smoothstep(1.43,1.53,h)*(1.-smoothstep(1.55,1.60,h));
  col.rgb*=1.-eyes*(.216+.32*heavy);
  rough=mix(rough,clamp(.86+.46*(twist-.84),.69,.96),cloth*.67);
  rough=mix(rough,.51+.4*(haze-.84),leather);
  float facial=skin*smoothstep(1.52,1.579,h);
  float tired=exp(-abs(h-1.662)*112.)*facial;
  float pores=(twist-.812)*.561+(haze-.811)*.572;
  col.rgb*=mix(vec3(1.),vec3(.845,.642,.577),tired*.53)*(1.+skin*pores*.57);
  col.rgb*=1.+vec3(.096,.051,.036)*facial*(.35+rim);
  rough=mix(rough,clamp(.668+.33*pores,.476,.827),skin);
  rough=mix(mix(rough,.172,eyes),.116,model_lens);
  col.rgb=mix(col.rgb,col.rgb*vec3(.26,.44,.53)+vec3(.007,.015,.021),model_lens);
  met=.51*model_lens;
  vec3 detail=perturb(VERTEX,flat_n,UV,texture(threadMap,UV*17.).rgb);
  painted_n=normalize(mix(painted_n,flat_n,model_lens*.967+eyes*.61)+(detail-flat_n)*(.22*cloth+.06*skin+.09*leather)*(1.-smoothstep(1.1,5.6,dist)));
  float dust=smoothstep(.41,.86,wn.y)*smoothstep(.735,.99,mix(haze,twist,.78));
  float helmet=smoothstep(1.685,1.782,h)*(1.-portrait*.51)*step(-.5,uFieldKit.z);
  float frost=dust*(uRime*(.285*cloth+.34*helmet+.14*leather)+.042*cloth)*(1.-model_lens)*(1.-eyes);
  col.rgb=mix(col.rgb,vec3(.63,.71,.76),frost);
  rough=mix(rough,.86,frost);
  col.rgb*=1.+.32*rim*rim*rim*cloth;
  glow+=model_lens*vec3(.018,.043,.046)*rim*rim;
 } else if(style==2){
  float finish=UV2.x;
  float drop=smoothstep(17.,29.,badgeParams.y>.5?range_m:dist);
  if(badgeParams.x>.5&&drop>0.&&fract(52.982*fract(dot(FRAGCOORD.xy,vec2(.06711056,.00583715))))<drop)discard;
  vec3 fabric=encoded(texture(paint,tex_uv).rgb);
  float fleck=encoded(texture(paint,tex_uv*.15).rgb).r;
  col.rgb=coat.rgb*COLOR.rgb*mix(vec3(1.),fabric,finish<.5?.83:.22)*(.56+.51*fleck);
  if(finish>5.5&&finish<6.5)col.rgb*=texture(insignia,vec2(UV.x,1.-UV.y)).rgb;
  if(finish>.5&&finish<1.5)rough=.59;
  if(finish>3.5&&finish<4.5){rough=.4;met=.39;}
  if(finish>4.5&&finish<5.5)rough=.61;
  if(finish>.5)painted_n=normalize(mix(flat_n,painted_n,.14));
  if(finish>6.5){rough=.137;met=.39;col.rgb*=.21;painted_n=flat_n;}
  float frost=smoothstep(.51,.88,wn.y)*smoothstep(.71,1.,mix(fleck,fabric.r,.74))*badgeParams.y;
  col.rgb=mix(col.rgb,vec3(.61,.69,.74),frost*(finish<.5?.088:.022));
  glow+=col.rgb*(finish>1.5&&finish<2.5?.23:finish>2.5&&finish<3.5?.51:.039);
 } else if(style==3){
  float role=UV2.x;
  if(role<1.5){
   float l=dot(col.rgb,vec3(.25,.65,.10));
   col.rgb=role<.5?vec3(.038,.056,.069)*clamp(.54+1.55*l,.53,1.17):vec3(.073,.061,.049)*clamp(.34+4.*l,.39,1.8);
   rough=mix(.49,.82,operatorTint);
  }else if(role<2.5){
   vec2 st=vec2((UV.x-.75)*4.+.5,(1.-UV.y)*4.-.1953125);
   vec4 complexion=texture(insignia,clamp(st,vec2(.0),vec2(1.)));
   float area=1.-smoothstep(.454,.499,max(abs(st.x-.5),abs(st.y-.5)));
   col.rgb*=mix(vec3(1.1,.95,.94),vec3(1.3,1.4,1.54),operatorTint);
   col.rgb=mix(col.rgb,complexion.rgb,complexion.a*area);
   rough=mix(.47,.68,operatorTint);
  }else if(role<3.5){
   col.rgb*=mix(vec3(.84,.81,.83),vec3(.61,.95,1.1),operatorTint);
   rough=.49;
  }else{
   float ivory=smoothstep(.12,.39,min(col.g,col.b));
   col.rgb*=mix(vec3(.31,.22,.19),vec3(.78,.72,.67),ivory);
   rough=.86;
  }
  glow+=col.rgb*(role<1.5?.046:role<2.5?.14:role<3.5?.135:.04);
 } else if(style==4){
  float finish=gearParams.x;
  float metal_k=1.-step(1.5,finish);
  float fabric=step(3.5,finish);
  float leather=step(2.5,finish)-fabric;
  float pile=fabric;
  if((maps&4)!=0){
   float cut=mk.r;
   float polish=smoothstep(.078,.243,dot(COLOR.rgb,vec3(.261,.653,.086)));
   float exposed=max(cut*.834,polish*.68);
   float bare=metal_k*(.116+.884*exposed);
   rough=mix(rough,clamp(patina*.778+.785*(mk.g-.852)-.236*exposed,.217,.786),metal_k);
   met=clamp(met+bare*.326,0.,.94);
   col.rgb=mix(col.rgb,vec3(.46,.44,.407),cut*metal_k*.194);
   col.rgb*=mix(vec3(1.),vec3(.925,.976,1.029),metal_k*(1.-exposed));
  }
  if(finish>2.5){
   float falloff=1.-smoothstep(.334,1.23,dist);
   vec3 fibre=perturb(VERTEX,flat_n,UV,texture(threadMap,UV*u0.xy*(leather>.5?4.71:6.27)).rgb);
   float suede=smoothstep(.052,.186,col.r);
   pile=fabric+.38*leather*suede;
   rough=mix(rough,.573+.241*suede,leather);
   painted_n=normalize(painted_n+(fibre-flat_n)*(.14+(fabric+leather*suede)*.428)*falloff);
  }
  float upper=smoothstep(.26,.84,dot(flat_n,eyeUp));
  vec4 ice=texture(crust,UV*u0.xy*gearParams.y);
  float powder=glaze.x*upper*(.59*smoothstep(.53,.87,ice.b)+.35*smoothstep(.5,.91,ice.a));
  col.rgb=mix(col.rgb,vec3(.63,.72,.84),powder);
  rough=mix(rough,.92,powder);
  met*=1.-powder;
  float fringe=pow(rim,3.12);
  col.rgb*=1.+(.22*metal_k+.072*pile)*glaze.y+.36*pile*(.092+fringe);
  glow+=vec3(.015,.023,.035)*powder*fringe;
#include "res://Shaders/armory_hand.gdshaderinc"
 } else if(style==5){
  float scratches=texture(wear,UV*u2.xy*3.7).g;
  float edge=clamp(length(fwidth(flat_n))*2.4-.18,0.,1.)*(1.-smoothstep(.7,1.6,dist))*rubbed*smoothstep(.30,.62,scratches);
  col.rgb=mix(col.rgb,rubbed>.5?vec3(.36,.37,.38):vec3(.16),edge);
  met=mix(met,step(.5,rubbed),edge);
  rough=mix(rough,rubbed>.5?.48:.60,edge);
 } else if(style==17){
  float part=UV2.x;
  // The arm atlas carries grain and abrasion channels, never diffuse RGB.
  vec3 surface=encoded(texture(paint,tex_uv).rgb);
  vec3 pigment=COLOR.rgb*coat.rgb*(part>1.5&&part<2.5?surface.g:surface.r);
  col.rgb=pigment*pigment;
  if(part>5.5&&part<7.5){
   float mask=part<6.5?texture(inkMap,tex_uv).a:texture(stampMap,tex_uv).a;
   if(mask<.32)discard;
  }
  glow*=.08+.95*rim*rim*rim;
  if(part<.5){col.rgb+=vec3(.006+.084*surface.b);rough=.55-.16*surface.b;}
  else if(part<2.5){met=.035;rough=part>1.5?.5:.8;}
  else if(part<3.5){met=.69;rough=.36-.14*surface.b;}
  else if(part<4.5){met=.57;rough=.135;col.rgb+=mix(vec3(.018,.045,.069),vec3(.32,.093,.027),rim*rim);}
  else if(part<5.5)glow+=vec3(.99,.22,.03);
  else{met=.06;rough=.76;}
#include "res://Shaders/armory_field.gdshaderinc"
 } else if(style==6||style==7){
  // Fine wind ripples and broad patches of crust. Anchor both at the
  // terrain surface so they hold still on a moving train or a slow pan.
  vec4 drifts=texture(crust,wpos.xz*.149+vec2(.65,.32));
  vec4 crystal=texture(crust,wpos.xz*.832);
  float snow=style==6?1.:.28;
  float pit=clamp(.64*drifts.b+.36*crystal.b,.0,1.);
  float hard=smoothstep(.56,.97,drifts.a+crystal.a*.16);
  vec3 delta=mat3(VIEW_MATRIX)*vec3(crystal.r-.5,0.,crystal.g-.5);
  painted_n=normalize(mix(painted_n,flat_n,.21*snow)+delta*.29);
  float blur=1.-smoothstep(6.,64.,dist);
  col.rgb*=mix(vec3(.93,.982,1.065),vec3(1.07,1.065,1.047),pit);
  col.rgb*=mix(1.,.92+pit*.16,blur);
  rough=mix(rough,clamp(.795+.165*(pit-.4)-.18*hard,.55,.94),snow*.79);
  met*=1.-snow;
  if(style==6)col.rgb*=vec3(.94,.98,1.027);
 }else if(style==8||style==9||style==10||style==11){
  float near_lens=(1.-smoothstep(1.2,13.,dist));
  if(near_lens>.0&&(maps&2)!=0){
   vec3 detail=perturb(VERTEX,flat_n,UV,texture(grain,mapped(UV*5.73,u1,2)).rgb);
   painted_n=normalize(painted_n+(detail-flat_n)*.15*near_lens);
   float spots=texture(wear,UV*4.82).g-.5;
   rough=clamp(rough+.19*spots*near_lens,.17,.99);
  }
 }
 // Retain the mine bed's authored roughness channel. The troughs hold a
 // thin film while the exposed aggregate keeps a larger specular lobe.
 if(style==8&&wn.y>.56){
  float film=(1.-smoothstep(.456,.84,mk.g))*smoothstep(.57,.94,wn.y);
  float puddle=film*film;
  rough=mix(rough,.163+.14*(1.-film),film*.94);
  painted_n=normalize(mix(painted_n,flat_n,.68*puddle));
  col.rgb*=1.08-.18*puddle;
 }
#ifdef WORKS
#include "res://Shaders/industry_mix.gdshaderinc"
#endif
#ifdef AIRCREW
#include "res://Shaders/aircrew.gdshaderinc"
#endif
 if(style==1||style==2||style==3||style==18)winter_character(UV,tex_uv,UV2.x,COLOR.rgb,flat_n,VIEW,wn,range_m,rim,col.rgb,glow,painted_n,rough,met);
 if(snow_cap&&season.x>0.){
  float nz=.65*drift(wpos*2.1)+.35*drift(wpos*6.7);
  float cmp=1.-smoothstep(season.z-2.,season.z+4.,max(abs(wpos.x),abs(wpos.z)));
  float h=wpos.y-season.y;
  float side=1.-smoothstep(.45,.7,abs(wn.y));
  float top=smoothstep(.5,.8,wn.y+(nz-.5)*.55);
  float foot=(1.-smoothstep(.02,.07+.25*nz,h))*side*cmp;
  float patch=season.x*(1.-shelterK)*max(top,foot);
  float stain=season.x*(1.-smoothstep(.15,.75+.5*nz,h))*side*cmp*(.45+.55*nz)*step(-.2,h);
  col.rgb*=1.-.38*stain;
  col.rgb=mix(col.rgb,vec3(.56,.585,.62)*(.945+.11*nz),patch);
  rough=mix(rough,.78,patch);
  met=mix(met,.0,patch);
  painted_n=normalize(mix(painted_n,flat_n,patch*.85));
 }
#ifdef SITE
#include "res://Shaders/ground_mix.gdshaderinc"
#ifdef BASIN
#include "res://Shaders/valley_mix.gdshaderinc"
#endif
#endif
#include "res://Shaders/wind_scour.gdshaderinc"
 if(!plain&&sky_light.w>0.){
  bool gun=CAMERA_VISIBLE_LAYERS==65551u;
  float amount=wl_overhead(gun?sky_eye:wpos);
  float direct=clamp(.36+.55*dot(wn,sky_light.xyz),.13,1.);
  col.rgb*=1.+amount*(gun?.76:direct)*(1.-.82*shelterK);
 }
 // Upward irradiance from a snow-covered half-space. Its projected
 // solid angle vanishes on horizontal, upward-facing roofs. A second,
 // narrower lobe is the reflection of the field in wet steel and glass.
 if(!plain && snow_irradiance.w>0. && !glass && !pine && style!=6 && style!=7){
  vec3 n=mat3(INV_VIEW_MATRIX)*painted_n;
  vec3 r=mat3(INV_VIEW_MATRIX)*reflect(-VIEW,painted_n);
  float halfspace=clamp(.5-.5*n.y,.0,1.);
  float hemi=mix(.5,halfspace,.89);
  float cover=1.-.94*shelterK;
  float detail=clothing?.96:.54;
  float where=cover*access*detail*snow_irradiance.w;
  vec3 upward=snow_irradiance.rgb*where;
  float metal_rough=rough*rough;
  float horizon=1.-smoothstep(-.12-.68*metal_rough,.12+.68*metal_rough,r.y);
  vec3 f0=mix(vec3(.029),col.rgb,met);
  vec3 spec=f0+(1.-f0)*pow(rim,5.)*(1.-.83*metal_rough);
  float cloth_glint=(style==1||style==2||style==4)?(.27*pow(rim,3.5)):.0;
  glow+=upward*(col.rgb*hemi*((1.-.84*met)+cloth_glint)+horizon*spec*(.821-.52*metal_rough));
 }
 // Return soft light from the snow beneath a working relay head.
 // Direct light, shadow and specular come from the actual spotlight.
 if(local_light)glow+=col.rgb*vec3(.114,.078,.046)*snowBounce*access;
 AO=access;
 AO_LIGHT_AFFECT=local_light?.17:0.;
 NORMAL=painted_n;
 METALLIC=met;
 ROUGHNESS=rough;
 SPECULAR=style==6?.31:style==8?.566:.38;
 if(glass){
   vec2 c=(UV-.5)*2.;
   float edge=pow(max(abs(c.x),abs(c.y)),4.);
   col=vec4(.025,.12,.135,.16+.20*edge);
   glow=vec3(.04,.13,.16)*(.7+edge);
 }
 if(pine)col.rgb*=vec3(.64,.71,.83)/max(.48,col.a);
 if(plain){ALBEDO=vec3(0.);SPECULAR=0.;EMISSION=glow+col.rgb;}
 else{ALBEDO=col.rgb;EMISSION=glow;}
 // ALPHAPASS
}

