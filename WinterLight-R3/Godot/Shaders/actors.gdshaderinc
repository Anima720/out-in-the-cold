// R3 • resolve skin, eyes, eyewear and personal equipment in their own
// object coordinates. For avatars, CUSTOM1.xyz carries bind-space metres.
float actor_blur(float t){
 return exp(-t*t);
}
float actor_spot(vec2 t){
 return exp(-dot(t,t));
}
float actor_detail(vec3 p){
 // Softly band-limit the last octave before the pattern can alias.
 vec3 fw=fwidth(p);
 float k=1.-smoothstep(.48,1.22,max(fw.x,max(fw.y,fw.z)));
 return (drift(p)-.5)*k;
}
void winter_character(vec2 uv,vec2 paint_uv,float part,vec3 tint,vec3 flat_n,vec3 eye,vec3 wn,float range_m,float rim,inout vec3 diffuse,inout vec3 glow,inout vec3 n,inout float rough,inout float met){
 float closeup=1.-smoothstep(2.7,8.5,range_m);
 if(closeup<=.001)return;
 vec3 P=rest.xyz;
 float y=P.y;
 float x=abs(P.x);
 vec2 px=vec2(uv.x,1.-uv.y)*2048.;
 bool worker=style==3;
 bool pilot=style==18;
 bool heavy=style==1&&uFieldKit.y>.5;
 bool optics=style==1&&optic>.38;
 bool eyeball=(style==1&&optic<-.46)||(worker&&part>2.5&&part<3.5)
   ||(pilot&&px.x>1232.&&px.x<1354.&&px.y>890.&&px.y<1017.);
 bool cheeks=(style==1&&!heavy&&x<.107&&P.z>.012&&y>1.542&&y<1.812&&px.x>1025.&&px.y<618.)
    ||(worker&&part>1.5&&part<2.5);
 if(eyeball){
  // The source atlas has a printed pair of square white reflections.
  // Recover the iris beneath it, leaving the limbal ring and sclera.
  vec2 c=(px-(heavy?vec2(1536.,64.):vec2(1293.5,954.)))/17.;
  float r=length(c);
  float ring=1.-smoothstep(.88,1.10,r);
  float pupil=1.-smoothstep(.399,.482,r);
  float spoke=atan(c.y,c.x+.00001);
  spoke+=.049*sin(11.*spoke)+.018*cos(29.*spoke)-.015*cos(7.*spoke-4.*r);
  float filaments=.52+.19*sin(29.*spoke+7.*r)+.13*cos(61.*spoke-13.*r)+.08*sin(92.*spoke+7.*r);
  vec3 amber=vec3(.081,.038,.019),pine_iris=vec3(.046,.071,.065);
  vec3 iris=mix(amber,pine_iris,worker?.64:style==1&&uFieldKit.z<-.5?.92:.14);
  iris*=.45+filaments*.47+max(c.y,0.)*.571;
  iris*=1.-.76*smoothstep(.80,1.,r);
  iris=mix(iris,vec3(.003,.003,.004),pupil);
  float top_lid=smoothstep(.08,.75,-c.y);
  float glint=actor_spot((c-vec2(-.285,-.24)-flat_n.xy*.235)*vec2(7.7,11.8));
  float reflected=actor_spot((c-vec2(.414,.04)-flat_n.xy*.158)*vec2(13.,18.));
  vec3 wet=mix(diffuse*.582+vec3(.009,.006,.004),iris,ring)*(1.-.32*top_lid);
  diffuse=mix(diffuse,wet,closeup);
  glow=mix(glow,diffuse*(pilot?.46:.087)+vec3(.307,.361,.422)*(glint+.23*reflected),closeup);
  rough=mix(rough,.231,closeup);
  n=normalize(mix(n,flat_n,.91*closeup));
 }else if(optics||style==2&&part>6.5&&part<7.5){
  // View-dependent sky and snow horizon on curved, smoke-coated glass.
  vec3 reflected=reflect(-eye,flat_n);
  float horizon=smoothstep(-.14,.32,reflected.y);
  vec3 film=mix(vec3(.012,.018,.022),vec3(.067,.123,.164),horizon);
  float roll=actor_blur((reflected.y-.28-.15*reflected.x)*11.);
  float dirt=actor_detail(P*173.);
  diffuse=mix(diffuse,diffuse*.66+film*.38,closeup);
  glow+=closeup*film*(.26+roll*.27+rim*rim*.58+.048*dirt);
  rough=clamp(rough+.051+.064*dirt,.104,.33);
 }else if(cheeks){
  float uncovered=worker?1.:uBal.w>.5?smoothstep(247.,268.,px.y)*(1.-smoothstep(310.,326.,px.y))*(1.-smoothstep(104.,128.,abs(px.x-1536.))):1.;
  float gain=uncovered*closeup;
  if(gain>.001){
   vec3 base=texture(paint,paint_uv).rgb;
   vec3 average=textureLod(paint,paint_uv,2.5).rgb;
   float pores=actor_detail(P*583.);
   float mottling=actor_detail(P*112.);
   float warmth=actor_spot(vec2((x-.047)/.025,(y-1.652)/.018))
     +.64*actor_spot(vec2(x/.019,(y-1.65)/.011));
   float socket=actor_spot(vec2((x-.033)/.019,(y-1.67)/.008));
   float brow=actor_spot(vec2((x-.036)/.037,(y-1.706)/.022));
   float lip=actor_spot(vec2(x/.032,(y-1.616)/.011));
   float chin=1.-smoothstep(1.552,1.604,y);
   // Keep all skin detail tied to the face atlas, freeing the cheeks
   // from the close-up weave used on the matching jacket and scarf.
   vec3 clean=mix(base,average,.145);
   vec3 complexion=worker?diffuse:clean;
   if(worker){
    // The operator's coat reflects a warm work lamp in the doorway.
    // Protect the skin highlights without turning down any scene lights.
    vec3 natural=clamp((base+.018)/(average+.018),vec3(.69),vec3(1.31));
    complexion*=mix(vec3(1.),natural,.58);
    complexion*=mix(vec3(.815,.782,.744),vec3(.664,.604,.554),operatorTint);
    complexion*=1.-.24*operatorTint*(1.-smoothstep(1.612,1.658,y));
    complexion*=1.-.16*operatorTint*brow;
    complexion+=vec3(.010,.003,.002)*warmth;
   }else{
    complexion*=vec3(.982,.974,.97);
    if(uFieldKit.z<-.5){
     float line=actor_spot((px-vec2(1536.,414.4))/vec2(45.,4.6));
     float pale=smoothstep(.013,.115,complexion.b)*smoothstep(.425,.689,complexion.b/(complexion.r+.001));
     complexion=mix(complexion,vec3(.092,.033,.026),line*(.35+.63*pale));
    }
    complexion*=1.-.16*brow;
   }
   complexion*=mix(vec3(1.),vec3(1.029,.915,.902),warmth);
   complexion*=mix(vec3(1.),vec3(.83,.69,.67),socket);
   complexion*=1.-.32*chin;
   complexion*=1.+.142*pores+.102*mottling;
   diffuse=mix(diffuse,complexion,gain);
   rough=mix(rough,.608+.101*pores-.106*lip-.044*warmth,gain);
   n=normalize(mix(n,flat_n,.41*gain));
   glow=mix(glow,complexion*(vec3(.114,.078,.06)+vec3(.137,.063,.04)*rim*rim),gain);
  }
 }else if(style==1&&!heavy&&px.x>1024.&&px.x<1226.&&px.y>640.&&px.y<1024.&&y>1.59&&y<1.645&&x<.048&&P.z>.05){
  float enamel=smoothstep(.109,.375,min(diffuse.g,diffuse.b));
  vec3 shielded=diffuse*mix(vec3(.28,.19,.147),vec3(.66,.56,.485),enamel);
  diffuse=mix(diffuse,shielded,closeup);
  glow=mix(glow,shielded*.041,closeup);
  rough=.842;
 }else if(style==2){
  float speck=actor_detail(P*283.);
  float wash=actor_detail(P*65.);
  float fine=actor_detail(P*738.);
  float garment_wear=clamp(.45+wash+.64*speck,.0,1.);
  float nap=pow(clamp(rim,0.,1.),3.);
  if(part>7.5){
   // The newly drafted hands have their own local rest coordinates.
   bool skin=part>8.5;
   vec3 base=tint*(skin?vec3(.662,.592,.543):vec3(.731,.757,.778));
   if(skin){
    float fold=actor_blur((P.z+.032)/.0027)+actor_blur((P.z+.056)/.0028);
    float tip=smoothstep(.029,.049,-P.z);
    base*=mix(vec3(1.),vec3(1.,.78,.723),.47*tip);
    float veins=actor_blur((sin(P.y*266.+17.*wash)-.685)*7.1);
    base*=1.+.18*fine+.14*speck+.11*wash-.121*fold-.047*veins;
    float knuckles=actor_blur((P.z+.003)/.013)*smoothstep(.025,.043,abs(P.x));
    base*=mix(vec3(1.),vec3(.942,.746,.671),knuckles);
    rough=part>9.5?.415:.65+.14*speck;
   }else{
    base*=.81+.33*garment_wear+.41*speck+.17*fine;
    rough=.735+.13*speck-.18*garment_wear;
   }
   diffuse=base;
   glow=base*(.049+.083*nap);
   n=normalize(flat_n+(vec3(speck,wash,fine)-flat_n*dot(flat_n,vec3(speck,wash,fine)))*(skin?.074:.156));
   met=.0;
  }else if(part<.5){
   float lift=.112*nap+.08*max(wn.y,.0);
   float top=smoothstep(.47,.95,wn.y);
   float powder_layer=top*smoothstep(.63,.95,garment_wear)*(.085+.195*badgeParams.y);
   diffuse*=1.+(.243*wash+.158*speck+.12*fine+.51*lift)*closeup;
   diffuse=mix(diffuse,vec3(.49,.545,.557),powder_layer*closeup);
   rough=clamp(rough+.096*fine-.125*garment_wear,.596,.945);
   glow+=diffuse*(.036+.109*nap)*closeup;
  }else if(part>3.5&&part<4.5){
   float grain_strength=clamp(.94+speck*.19+.28*fine+.23*wash,.64,1.26);
   diffuse*=mix(1.,grain_strength,closeup);
   rough=clamp(rough+.133*speck+.089*wash,.235,.68);
  }else if(part>4.5&&part<5.5){
   float strand=sin(2621.*P.x+53.*P.y+713.*P.z+4.*wash);
   diffuse*=.842+.183*strand+.18*wash;
   glow+=diffuse*nap*.29;rough=.566+.084*speck;
  }else if(part>1.5&&part<2.5){
   diffuse*=.89+.18*wash+.218*fine;
   glow*=.644+.129*speck;
  }
 }else if(style==1&&y<1.55){
  float cloth_grain=actor_detail(P*270.);
  float crease=actor_detail(P*33.);
  float top=smoothstep(.47,.94,wn.y);
  float clean=smoothstep(.58,1.06,y);
  diffuse*=1.+closeup*(.114*cloth_grain+.122*crease-.118*(1.-clean));
  diffuse=mix(diffuse,vec3(.53,.61,.66),.068*uRime*top*closeup*smoothstep(-.05,.4,cloth_grain));
  glow+=diffuse*vec3(.045,.052,.064)*closeup;
 }
}
