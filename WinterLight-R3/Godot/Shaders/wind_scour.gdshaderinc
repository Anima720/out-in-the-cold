// Wind-carved features need world coordinates. Subtract only the moving
// track offset, never the view, so strata stay put on reversal or zoom.
if(wl_field.x==2. && style==9 && wpos.y<.314 && abs(wpos.x)<2.76){
 vec2 railP=wpos.xz-vec2(0.,wl_field.w);
 vec4 frost=texture(wl_crust,railP*.148);
 vec4 chips=texture(wl_crust,railP*.777);
 float shoulder=abs(railP.x)+1.13*(frost.a-.5)+.58*(chips.b-.5);
 float load=smoothstep(1.45,2.52,shoulder);
 load=max(load,smoothstep(2.36,2.708,abs(railP.x)));
 float windward=smoothstep(.69,.879,frost.a*.6+chips.b*.4);
 load=max(load,windward*.52);
 // Snow settles in the lowest gaps first.
 col.rgb=mix(col.rgb*vec3(.664,.691,.748),vec3(.642,.69,.758)*(.88+.22*frost.a),load);
 rough=mix(rough,.798,load);
 painted_n=normalize(mix(painted_n,flat_n,load*.773)+mat3(VIEW_MATRIX)*vec3(frost.r-.5,.0,frost.g-.5)*.212);
}
#ifdef SITE
if((landLayers.x>.5 || (landLayers.y>.5 && (wl_field.x==3. || wl_field.x==4.))) && wl_field.x>1. && !plain && wn.y>.25){
 vec2 earth=wpos.xz;
 if(wl_field.x==2.)earth.y-=wl_field.w;
 mat2 windmat=mat2(vec2(.81,-.586),vec2(.586,.81));
 vec2 p=windmat*earth;
 vec4 dune=texture(wl_crust,p*.037);
 vec4 crust0=texture(wl_crust,p*.173+vec2(dune.a*.074,dune.b*.049));
 vec4 grain0=texture(wl_crust,earth*.738);
 float depthFade=1.-smoothstep(23.,93.,dist);
 float nearFade=1.-smoothstep(3.8,22.,dist);
 float loose=clamp(.54*crust0.a+.46*dune.a,.0,1.);
 vec2 curve=((dune.rg-.5)*.371+(crust0.rg-.5)*(.428+.074*nearFade))*windmat;
 curve+=(grain0.rg-.5)*.251*nearFade;
 float foot=length(fwidth(earth));
 float dust=(grain0.b-.5)*.178*nearFade;
 float fold=(crust0.b-.5)*.135;
 float laneCut=.0;
 float rut=.0;
 float grime=.0;
 float collar=.0;
 float film=.0;
 float rimBank=.0;
 vec2 edgeSlope=vec2(.0);
 // Worn junctions around the signal hut and the relay. Two compressed
 // wheel lines with a ridge outside. Filter the chevrons when subpixel.
 vec2 track=vec2(80.);
 if(wl_field.x==3.){
  float a=smoothstep(23.,55.,earth.y);
  track.x=earth.x+2.1*a+.43*sin(earth.y*.152+.2);
  track.y=earth.y;
  laneCut=smoothstep(4.98,8.42,earth.y)*(1.-smoothstep(59.,82.,earth.y));
  vec2 sep=abs(abs(earth)-vec2(30.,earth.y<.0?30.:26.));
  float post=min(sep.x,sep.y);
  float pad=smoothstep(earth.y<.0?5.38:3.51,7.6,abs(earth.x));
  collar=pad*(1.-smoothstep(.09,.43+loose*1.97,post));
  // A cleared apron, seed and minor tread wear outside the station door.
  vec2 apron=abs(earth-vec2(0.,6.1));
  film=1.-smoothstep(.68,1.61+loose*.48,max(apron.x,apron.y*.896));
 }else if(wl_field.x==4.){
  track=vec2(earth.x-14.42-.138*(earth.y-23.)+.119*sin(earth.y*1.1),earth.y-23.);
  laneCut=smoothstep(.092,1.18,track.y)*(1.-smoothstep(9.,18.,track.y));
  film=laneCut*(1.-smoothstep(.73,1.76,abs(track.x)+.61*(crust0.a-.5)));
  float skirt=abs(earth.y-23.02);
  collar=(1.-smoothstep(.03,.16+loose*1.08,skirt))*smoothstep(.97,1.63,abs(earth.x-14.4))*(1.-smoothstep(4.4,5.7,abs(earth.x-14.4)));
 }else if(wl_field.x==2.){
  collar=1.-smoothstep(2.31,3.01+crust0.a*.74,abs(earth.x));
  grime=collar*smoothstep(.536,.92,grain0.b+.277*crust0.b);
  float plow=abs(abs(earth.x)-5.84+.313*(loose-.5));
  rimBank=1.-smoothstep(.074,1.39,plow);
 }
 if(laneCut>.0001){
  float span=wl_field.x==4.?.329:.981;
  float w=wl_field.x==4.?.101:.178;
  float tx=abs(track.x)-span;
  float edge=abs(tx)+.068*(grain0.a-.5)+.107*(crust0.b-.5);
  float tyre=1.-smoothstep(w*.68,w+.066,edge);
  float a=track.y*(wl_field.x==4.?1.61:3.26)+sign(track.x)*.5;
  float bites=fract(a-abs(tx)*1.58);
  float cells=smoothstep(.11,.24,bites)*(1.-smoothstep(.46,.54,bites))*(1.-smoothstep(.03,.139,foot));
  if(wl_field.x==4.){
    // Roughly a metre per left-right pair, staggered prints.
    vec2 boot=vec2(tx,fract(track.y*.873+sign(track.x)*.25)-.5);
    boot.x+=boot.y*sign(track.x)*.18;
    float sole=length(boot*vec2(9.51,5.96));
    cells=(1.-smoothstep(.72,1.16,sole+.29*(grain0.b-.5)));
    cells*=.76+.23*smoothstep(.193,.55,fract(boot.y*26.));
    tyre=1.;
  }
  rut=tyre*laneCut*(wl_field.x==4.?.65*cells:.78-.254*cells);
  grime=max(grime,rut*smoothstep(.48,.88,.73*grain0.b+.43*crust0.a));
  if(wl_field.x!=4.)rimBank=max(rimBank,laneCut*(1.-smoothstep(.012,.145,abs(edge-w-.077))));
  edgeSlope.x+=sign(track.x)*sign(tx)*laneCut*tyre*(1.-tyre)*.94;
  edgeSlope.y+=laneCut*tyre*cells*.063;
 }
 float pressed=clamp(rut+.29*film+.22*collar,0.,1.);
 vec3 relief=mix(vec3(.719,.799,.929),vec3(1.09,1.075,1.028),smoothstep(.122,.797,loose));
 col.rgb*=mix(vec3(1.),relief,depthFade)*max(.37,1.+dust+fold*depthFade+.069*rimBank-.275*collar);
 col.rgb*=mix(vec3(1.),vec3(.424,.528,.637),pressed);
 col.rgb=mix(col.rgb,vec3(.081,.074,.068),min(.69,grime*.66));
 vec2 slope=curve*(1.-.73*pressed);
 painted_n=normalize(painted_n+mat3(VIEW_MATRIX)*vec3(slope.x+edgeSlope.x,0.,slope.y+edgeSlope.y)*depthFade);
 rough=mix(clamp(rough+(.51-loose)*.148,.404,.974),.374+.13*grain0.a,pressed);
 if(wl_field.x==4. && wl_field.w>.5){
   float z=earth.y-23.;
   vec2 pane=vec2(abs(earth.x-14.4)-2.923-.047*z,z);
   float shine=exp(-.57*dot(pane*vec2(.78,.55),pane*vec2(.78,.55)));
   shine*=smoothstep(-.3,.35,z)*(1.-smoothstep(1.,1.38+.175*z,abs(pane.x)));
   float bar=1.-smoothstep(.015,.119+.023*max(.0,z),abs(abs(pane.x)-.344));
   shine*=.9-.42*bar;
   glow+=vec3(.288,.136,.041)*shine*col.rgb;
 }
}
#endif
if(wl_field.x==1. && abs(wpos.x-8.30)<1.347 && abs(wpos.z+62.60)<.845 && abs(wpos.y-.826)<.039 && wn.y>.16){
 // In the dispatch office only. R = local occlusion, G = soft shadows
 // from the shade, B and A follow the two removable props.
 vec4 foot=texture(wl_shift,(wpos.xz-vec2(6.90,-63.45))/vec2(2.8,1.75));
 int props=int(wl_field.w+.5);
 float radio=(props&2)!=0?foot.b:0.;
 float deck=(props&1)!=0?foot.a:0.;
 float contact=max(max(radio,deck),foot.r);
 float tableLevel=1.-smoothstep(.830,.836,wpos.y);
 float beam=1.-smoothstep(.233,1.371,length(wpos.xz-vec2(8.853,-62.422)));
 float edge=1.-smoothstep(.853,.863,wpos.y);
 float cast=clamp(.268*foot.g+(.631-.218*foot.g)*contact,0.,.79)*tableLevel;
 cast=max(cast,(1.-tableLevel)*edge*foot.g*.116);
 col.rgb*=mix(vec3(1.),vec3(1.127,1.042,.913),beam*edge)*(1.-cast);
 access*=1.-.67*contact*tableLevel;
 // Keep the penumbra on upper paper sheets. Draw a small warm pool on
 // exposed wood and a very slight green reflection below the screen.
 vec3 lampTint=vec3(.089,.051,.019)*beam*(1.-foot.g)*edge;
 glow+=col.rgb*lampTint*(1.-contact);
 if((props&1)!=0 && tableLevel>.5){
   vec2 fold=(wpos.xz-vec2(8.3,-62.565))*vec2(2.946,3.04);
   glow+=col.rgb*vec3(.013,.056,.065)*exp(-dot(fold,fold));
 }
}
if(wl_field.x==1. && (style==8||style==10||style==13)){
 vec2 xy=vec2(wpos.z,style==8?wpos.x:wpos.y);
 vec4 stain=texture(wl_grain,xy*vec2(.286,.122));
 vec4 dust=texture(wl_grain,xy*.82);
 float pool=(1.-smoothstep(.11,.71,wpos.y+.071*dust.a))*smoothstep(2.31,3.16,abs(wpos.x));
 float strip=style==8?(1.-smoothstep(.077,.316,abs(abs(wpos.x)-.62))):.0;
 col.rgb*=1.-.27*strip-.215*pool;
 if(style==8 && abs(wpos.y-.020)<.004 && wn.y>.6){
    vec2 patchPos=vec2((4.+wpos.x)*.125,(2.-wpos.z)*.009765625);
    float toe=texture(wl_bed,patchPos).r;
    col.rgb*=1.-.61*toe;
    access*=1.-.734*toe;
    rough=mix(rough,.72,toe*.65);
 }
 if(style==8 && wpos.y<.048 && wn.y>.6 && wpos.x< -1.87 && dist<12.){
    // These are the three exact seeded drops at each existing pipe joint
    // in depot.js. Their height and rebound come from motes.gdshader.
    int tap=wpos.z> -20.?0:(wpos.z> -42.?1:(wpos.z> -69.?2:3));
    vec3 drops=vec3(0.);
    float sz=0.;
    if(tap==0){sz=-8.27;drops=vec3(0.02090874,0.17873671,0.32503653);}
    else if(tap==1){sz=-33.37;drops=vec3(0.01311422,0.18301214,0.32366396);}
    else if(tap==2){sz=-55.97;drops=vec3(0.01695561,0.16783511,0.32590388);}
    else if(tap==3){sz=-82.27;drops=vec3(0.00615304,0.16681924,0.34510409);}
    vec2 delta=wpos.xz-vec2(-2.93,sz);
    float radius=length(delta);
    if(radius<.905){
      float wet=(1.-smoothstep(.347,.843,radius+.184*(dust.r-.5)))*(1.-smoothstep(6.,12.,dist));
      vec3 elapsed=fract(drops+vec3(wl_field.y*.57+sz*.19))*1.75-.433;
      vec3 age=max(elapsed,vec3(.0));
      vec3 r=vec3(radius)-age*(.73-.167*age);
      vec3 alive=smoothstep(vec3(.0),vec3(.058),elapsed)*(1.-smoothstep(vec3(.11),vec3(.82),age));
      vec3 damp=exp(-r*r*326.);
      float ripple=dot(alive*damp,sin(92.*r))*(1.-smoothstep(.015,.077,.0027*dist));
      vec2 slope=delta/max(.019,radius)*ripple*wet;
      rough=mix(rough,.121+.036*dust.b,.879*wet);
      vec3 reflect_n=normalize(mix(painted_n,flat_n,.79*wet)+mat3(VIEW_MATRIX)*vec3(slope.x,.0,slope.y)*.265);
      painted_n=reflect_n;
      col.rgb*=1.-.109*wet;
      glow+=vec3(.019,.032,.047)*abs(ripple)*wet;
    }
 }
 if(style==10 && abs(wpos.x)>3.21 && abs(wpos.x)<3.89){
   float seep=smoothstep(.36,.79,.725*stain.a+.163*dust.b+.256*stain.b);
   float oxide=smoothstep(.47,.88,dust.a*.27+stain.b*.88);
   col.rgb*=mix(vec3(1.),vec3(.94,.541,.303),oxide*.79);
   col.rgb*=1.-.394*seep;
   rough=mix(rough,.243+.154*dust.a,seep);
   painted_n=normalize(painted_n+mat3(VIEW_MATRIX)*vec3(0.,dust.g-.5,stain.r-.5)*.175);
 }
}
