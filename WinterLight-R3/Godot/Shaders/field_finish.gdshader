shader_type spatial;
render_mode cull_back, diffuse_burley, specular_schlick_ggx;
#include "res://Shaders/overhead.gdshaderinc"
global uniform vec4 wl_field;
global uniform vec4 snow_irradiance;
global uniform sampler2D wl_grain : filter_linear_mipmap_anisotropic, repeat_enable;
global uniform sampler2D wl_crust : filter_linear_mipmap_anisotropic, repeat_enable;
varying vec3 here;
varying vec3 normal_world;
varying vec3 dye;
void vertex(){
 here=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
 normal_world=MODEL_NORMAL_MATRIX*NORMAL;
 dye=pow(max(COLOR.rgb,vec3(.0)),vec3(2.2));
 // Slight wind loading only on thin straw, anchored at ground level.
 if(abs(UV.x-10.)<.2){
  float wave=sin(dot(here.xz,vec2(1.1,.509))+wl_field.y*2.78);
  VERTEX.x+=(.014+.016*wl_field.z)*wave*smoothstep(.06,.94,VERTEX.y);
 }
}
void fragment(){
 int kind=int(UV.x+.5);
 float seed=UV.y;
 vec3 p=here;
 if(wl_field.x==2.)p.z-=wl_field.w;
 vec3 axis=abs(normal_world);
 vec2 planar=axis.y>max(axis.x,axis.z)?p.xz:(axis.x>axis.z?p.zy:p.xy);
 vec3 u=axis.y>max(axis.x,axis.z)||axis.z>axis.x?vec3(1.,0.,0.):vec3(0.,0.,1.);
 vec3 v=axis.y>max(axis.x,axis.z)?vec3(0.,0.,1.):vec3(0.,1.,0.);
 vec4 pat=texture(wl_grain,planar*.82);
 vec4 patch=texture(wl_grain,planar*.148+seed);
 vec2 dent=pat.rg-.5;
 vec3 pigment=dye*(.84+.27*seed);
 float occlusion=1.;
 float fresh=0.;
 float rough=.68;
 float metal=.0;
 float slope=.18;
 vec3 glow=vec3(.0);
 float d=length(VERTEX);
 float rim=1.-max(.0,dot(NORMAL,VIEW));
 if(kind<=2||kind==11||kind==14){
   float speck=smoothstep(.60,.925,.64*patch.b+.36*pat.b);
   float runoff=smoothstep(.1,.87,patch.a)*(.58+.86*pat.b);
   float exposed=kind==1?smoothstep(.803,.965,.49*pat.b+.51*patch.b):.79;
   float oxide=speck*exposed;
   pigment*=.806+.187*pat.b+.15*runoff;
   rough=.39+.204*pat.b+.26*oxide;
   metal=.113+.75*exposed*(1.-oxide);
   pigment=mix(pigment,vec3(.14,.055,.024)*(.55+.66*runoff),oxide*.87);
   if(kind==2){
     metal=0.;rough=.795;slope=.29;
     pigment=dye*(.68+.487*pat.a+.21*patch.b);
   }
   if(kind==11){rough=.32+.15*pat.b;metal=.73;}
   if(kind==14){
     float polish=smoothstep(.39,.97,normal_world.y);
     rough=mix(rough,.255+.14*pat.a,polish);metal=.83;
     pigment=mix(pigment,vec3(.28,.287,.302)*(.79+.22*pat.a),polish);
     slope=.041;
   }
 } else if(kind==3 || kind==17){
   vec4 wind=texture(wl_crust,p.xz*.22);
   vec4 grains=texture(wl_crust,p.xz*.63);
   pigment=mix(vec3(.53,.62,.73),vec3(.764,.806,.849),wind.a);
   pigment*=.97+.065*grains.b;
   occlusion=.77+.21*smoothstep(-.25,.69,normal_world.y);
   dent=wind.rg+grains.rg*.43-.715;slope=.266;
   rough=.766+.12*wind.a;
   if(kind==17){
     float head=smoothstep(.06,.715,seed);
     float patchy=.38*pat.a+.27*wind.a+.35*grains.b;
     pigment*=mix(vec3(.46,.511,.592),vec3(.864,.901,.971),head*.67+.33*patchy);
     pigment*=.719+.346*grains.b+.21*pat.a;
     slope=.392;
     occlusion*=.826+.153*head;
     rough+=.024*grains.b;
   }
 } else if(kind==4||kind==9){
   float frosted=kind==4?1.:.0;
   pigment=mix(pigment,vec3(.276,.448,.546),frosted*.6);
   rough=.171+.26*pat.a*frosted;metal=.25;
   glow=vec3(.022,.05,.079)*rim*rim;
   slope=.084*frosted;
 } else if(kind==5||kind==6||kind==15){
   pigment*=.627+.443*pat.b+.196*patch.b;
   rough=.86;slope=.41;
   occlusion=.702+.295*normal_world.y;
   if(wl_field.x==1.&&kind==5){
     float dry=smoothstep(.014,.126,p.y+.026*(pat.a-.5));
     float silt=smoothstep(.387,.892,.594*pat.b+.46*patch.a);
     vec4 grit=texture(wl_crust,vec2((p.z+p.x)*1.98,p.y*2.23)+.063*pat.rg);
     pigment*=mix(vec3(.24,.25,.278),vec3(.715,.735,.768),dry);
     pigment*=.455+.433*silt+.516*grit.b;
     dent=.362*dent+(grit.rg-.5)*1.42;
     occlusion*=.41+.58*dry;
     rough=mix(.321,.72,dry)*(.813+.32*pat.b);
     slope=.94-.37*dry;
   }
   if(wl_field.x>1.&&kind==5)
     fresh=smoothstep(.28,.91,normal_world.y)*smoothstep(.313,.79,patch.b+.26*pat.a);
 } else if(kind==18){
   float tea=length(p.xz-vec2(7.38,-62.06));
   float light=1.-smoothstep(.006,.04,length((p.xz-vec2(7.362,-62.084))*vec2(.79,1.51)));
   float ring=1.-smoothstep(.0002,.0041,abs(tea-.0626));
   pigment*=.31+.546*pat.b;
   rough=.115;slope=.023;
   glow=vec3(.105,.077,.047)*light+vec3(.129,.078,.044)*ring;
 } else if(kind==7){
   float pulse=sin(wl_field.y*3.33+floor(here.y/8.)*.21);
   glow=pigment*(.42+4.15*smoothstep(.53,.96,pulse));slope=0.;
 } else if(kind==8){
   float switched=wl_field.x==4.?wl_field.w:1.;
   glow=pigment*(1.27+1.2*pat.b)*switched;slope=.024;
   if(wl_field.x==4.){
     pigment*=.154+.846*switched;
     glow*=2.467;
   }
 } else if(kind==10){
   pigment*=.72+.69*seed;rough=.81;slope=.027;
 } else {
   rough=kind==12?.681:.58;slope=.087;
 }
 if(wl_field.x>1. && kind!=3 && kind!=8 && kind!=7){
   if(kind<=1||kind==6)fresh=max(fresh,smoothstep(.6,.94,normal_world.y)*smoothstep(.755,.99,.61*patch.b+.44*pat.a));
   pigment=mix(pigment,vec3(.599,.675,.729),fresh);
   rough=mix(rough,.8,fresh);metal*=1.-fresh;
 }
 if(sky_light.w>0.)pigment*=1.+wl_overhead(here)*clamp(.44+.52*dot(normal_world,sky_light.xyz),.15,1.);
 if(snow_irradiance.w>0.){
   float bounce=snow_irradiance.w*max(.0,.48-.443*normal_world.y);
   glow+=pigment*occlusion*(1.-.74*metal)*snow_irradiance.rgb*bounce*.52;
 }
 NORMAL=normalize(NORMAL+(mat3(VIEW_MATRIX)*(u*dent.x+v*dent.y))*slope*(1.-smoothstep(13.,41.,d)));
 ALBEDO=pigment;
 METALLIC=metal;
 ROUGHNESS=rough;
 SPECULAR=.39;
 AO=clamp(occlusion,.24,1.);
 EMISSION=glow;
}
