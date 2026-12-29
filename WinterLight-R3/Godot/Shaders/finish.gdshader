// Generated from R2's original optics, post chain and film by Tools/finish.py.
shader_type canvas_item;
render_mode unshaded, blend_disabled;
uniform sampler2D tDiffuse : hint_screen_texture, repeat_disable, filter_linear;
uniform vec2 uPixel;
uniform float uLow;
uniform float uSlow;
uniform vec2 veil;
uniform float uSharp;
uniform float amount;
uniform bool scope;
uniform bool heat;
uniform bool camera;
uniform bool interior;
uniform int stock_id;
uniform float shade;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}

  
  uniform vec4 ocular;
uniform vec4 glints;
  // A pair of offset stops model a soft crescent as the eye settles.
  // Eye displacement never moves the centre of the image.
  float apertureStop(vec2 p){
    float raw=1.-ocular.x;
    vec2 offset=vec2(-.316,.107)*raw+vec2(.029,-.116)*ocular.y;
    return max(length(p),length(p+offset)+raw*.29);
  }
  vec3 eyecup(vec2 p,float cut){
    float r=length(p);
    vec2 d=p/max(.001,r);
    vec2 l=normalize(vec2(-.31,.78)+glints.xy*.62);
    float rimLight=clamp(.5+.5*dot(d,l),.0,1.);
    float t=atan(d.y,d.x);
    float scratch=h(floor(vec2(t*483.,r*187.)));
    float grain=h(p*640.);
    float slope=.5+.5*cos(188.*t);
    float grooves=smoothstep(.23,.94,slope);
    float knurl=smoothstep(1.091,1.102,r)*(1.-smoothstep(1.194,1.208,r));
    float sheen=pow(rimLight,3.)*(.81+.43*scratch);
    float lip=1.-smoothstep(.0015,.007,abs(r-1.016));
    float cutRing=1.-smoothstep(.0018,.005,abs(r-1.083));
    float lip2=1.-smoothstep(.002,.01,abs(r-1.237));
    float foot=smoothstep(1.024,1.038,r)*(1.-smoothstep(1.062,1.088,r));
    float outer=1.-smoothstep(1.219,1.39,r);
    vec3 hard=vec3(.78,.86,.91);
    vec3 light=vec3(.012,.013,.016)+hard*(.015+.034*sheen)*outer;
    light+=hard*knurl*(.024+.041*grooves)*(.18+.82*sheen);
    light+=vec3(.149,.154,.153)*lip*(.17+.95*sheen);
    light+=hard*(.089*cutRing+.045*lip2)*(.4+.8*sheen);
    light+=vec3(.157,.151,.136)*foot*(.24+sheen)*(.66+.13*cos(r*756.));
    light+=vec3(.307,.214,.135)*cutRing*(1.-smoothstep(.001,.018,abs(t-1.57)));
    light+=vec3(.018,.021,.023)*smoothstep(1.273,1.38,r)*(1.-smoothstep(1.44,1.7,r))*sheen;
    light*=.318+.682*smoothstep(.999,1.024,r);
    light+=vec3(.009,.013,.016)*(1.-smoothstep(.996,1.016,r));
    light+=(grain-.5)*(.013+.024*outer);
    return max(vec3(.002),light);
  }
  vec3 throughGlass(vec3 c,vec2 p,float cut,vec2 sampleUv,vec3 tube){
    float r=length(p),edge=smoothstep(.52,1.,r);
    vec2 stepUV=p*vec2(1.,-1.)*uPixel*edge*1.61;
    // Coating reflections and chromatic dispersion at the rim. A broad
    // clear centre keeps the original contrast and sampling footprint.
    vec2 fringe=vec2(texture(tDiffuse,sampleUv+stepUV).r,texture(tDiffuse,sampleUv-stepUV).b);
    c.rb=mix(c.rb,fringe,.41*edge);
    float y=dot(c,vec3(.2126,.7152,.0722));
    c=mix(c,vec3(y),.079*edge)*vec3(1.-.081*edge,1.-.036*edge,1.+.052*edge);
    c*=1.-.23*edge-.48*smoothstep(.82,1.011,cut);
    vec2 flare=p-vec2(.236,-.21)*glints.xy;
    float ghost=exp(-13.*dot(flare+.25,flare+.25));
    c+=vec3(.18,.232,.304)*ghost*pow(glints.z,12.)*.45;
    vec2 d=p/max(.001,r);
    float top=smoothstep(.01,1.,dot(d,normalize(vec2(-.47,.691)+glints.xy*.52)));
    c+=mix(vec3(.071,.041,.019),vec3(.059,.148,.206),top)*edge*(.38+.59*edge);
    c+=vec3(.187,.266,.281)*smoothstep(.92,1.,cut)*top;
    float seed=h(floor(p*43.));
    float speck=1.-smoothstep(.03,.197,length(fract(p*43.)-.3-.41*seed));
    c+=vec3(.277,.367,.446)*glints.w*speck*smoothstep(.69,.9,r)*smoothstep(.64,.97,seed);
    return mix(c,tube,smoothstep(.981,1.007,cut));
  }
  
float grain(vec2 p){
    vec3 v=fract(p.xyx*vec3(.1031,.103,.0973));v+=dot(v,v.yxz+33.33);
    return fract((v.x+v.y)*v.z);
  }
  vec3 print_film(vec3 c,vec2 tex,int stock){
    
    float y=dot(c,vec3(.2126,.7152,.0722));
    if(stock==1){
      // Cold reversal stock. Protect skin and the warm core of a flare.
      vec3 dark=vec3(.71,.942,1.104),light=vec3(1.102,1.004,.887);
      c=mix(vec3(y),c,.881)*mix(dark,light,smoothstep(.11,.92,y));
      c+=vec3(.008,.014,.024)*(1.-y);
      c=mix(c,smoothstep(-.032,1.02,c),.25);
    }else if(stock==2){
      // Colour negative on old paper. Chromatic dye loss and light dust
      // are stable across samples and use the final print's coordinates.
      vec2 p=tex*vec2(1760.,1120.);
      vec2 pos=tex-.5;
      float paper=grain(floor(p))-.5;
      float salt=step(.9996,grain(floor(p*.76)));
      float x=p.x+.17*sin(p.y*.018);
      float score=pow(grain(vec2(floor(x),2.)),240.)*(1.-smoothstep(.08,.45,abs(fract(x)-.5)));
      c=mix(vec3(y),c,.785)*vec3(.959,.907,.791)+vec3(.079,.061,.06);
      c=pow(max(vec3(.0),c),vec3(.979,1.01,1.048))*(1.-dot(pos,pos)*.268);
      c+=paper*.051+.09*salt+.105*score*smoothstep(.18,.45,grain(vec2(floor(x),8.)));
    }else if(stock==3){
      vec3 hot=mix(vec3(.84,.911,.955),vec3(1.141,.991,.802),smoothstep(.15,.79,y));
      c=mix(vec3(y),c,1.057)*hot;
      c=mix(c,c*c*(3.-2.*c),.224);
      c+=vec3(.022,.011,.009)*(1.-y);
    }
    return clamp(c,vec3(0.),vec3(1.));
  }
float lum(vec3 rgb) { return dot(rgb,vec3(.23,.67,.10)); }
    // Resolve the weapon too: its separate camera is drawn after scene MSAA.
    // Reuse the sharpening taps to steer a short filter along high-contrast edges.
    vec3 resolveEdge(vec3 mid,vec2 imageUv) {
      vec2 dx=vec2(uPixel.x,0.),dy=vec2(0.,uPixel.y);
      vec3 n=texture(tDiffuse,imageUv+dy).rgb,s=texture(tDiffuse,imageUv-dy).rgb;
      vec3 e=texture(tDiffuse,imageUv+dx).rgb,w=texture(tDiffuse,imageUv-dx).rgb;
      vec3 avg=(n+s+e+w)*.25;
      float N=lum(n),S=lum(s),east_luma=lum(e),W=lum(w),M=lum(mid);
      float hi=max(M,max(max(N,S),max(east_luma,W))),lo=min(M,min(min(N,S),min(east_luma,W)));
      float contrast=hi-lo, threshold=.038+.12*hi;
      float edge=smoothstep(threshold,threshold*1.95,contrast);
      vec3 detail=clamp((mid-avg)*uSharp,vec3(-.014),vec3(.014));
      if(uSharp<.1) return mix(mid+detail,avg,edge*.34); // five taps on low
      if(edge<.002) return mid+detail;
      vec2 dir=vec2(S-N,east_luma-W);
      float extent=max(abs(dir.x),abs(dir.y));
      vec2 offset=dir*uPixel*(1.16/max(extent,.002));
      vec3 side=.5*(texture(tDiffuse,imageUv+offset).rgb+texture(tDiffuse,imageUv-offset).rgb);
      // Subpixel specular glints have no stable tangent. Retain their energy locally.
      float thin=1.-smoothstep(.04,.62,extent/contrast);
      float sub=smoothstep(.09,.72,abs(lum(avg)-M)/contrast);
      // At a corner the apparent tangent can cross an unrelated edge.
      // Limit that sample's influence while keeping subpixel coverage.
      float across=smoothstep(.19,.67,abs(lum(side)-M)/contrast);
      vec3 aa=mix(mid,side,.42-.29*across);
      aa=mix(aa,avg,.073+sub*.18+thin*.11);
      return mix(mid+detail,aa,edge);
    }

void fragment(){
 vec2 c=SCREEN_UV-.5;
 float r2=dot(c,c);
 vec2 image_uv=SCREEN_UV;
 vec3 tube=vec3(0.);
 float cut=0.;
 vec2 p=vec2(0.);
 if(scope){
   p=c*vec2(uPixel.y/uPixel.x,-1.)/.37;
   p=mat2(vec2(ocular.z,ocular.w),vec2(-ocular.w,ocular.z))*p;
   cut=apertureStop(p);
   tube=eyecup(p,cut);
   image_uv-=c*.017*smoothstep(.49,1.,dot(p,p));
 }
 vec3 col=texture(tDiffuse,image_uv).rgb;
 if(uSharp>0.)col=resolveEdge(col,image_uv);
 float l=dot(col,vec3(.2126,.7152,.0722));
 float graininess=h(FRAGCOORD.xy)-.5;
 if(heat){
   float v=mix(.075+.564*l,.997,smoothstep(.788,.93,l));
   v*=1.-.3*smoothstep(.093,.64,r2);
   v+=graininess*.027;
   col=vec3(v);
 }else{
   if(uSlow>0.){
    vec2 w=c*r2*.0017*uSlow;
    col.rb=mix(col.rb,vec2(texture(tDiffuse,image_uv+w).r,texture(tDiffuse,image_uv-w).b),.45);
   }
   col=mix(col,col*vec3(.931,.991,1.063),(1.-l)*.53);
   col=mix(col,col*vec3(1.022,1.0,.974),l*.32);
   col=mix(vec3(l),col,.927-uLow*.5-uSlow*.35);
   col=mix(col,col*col*(3.-2.*col),.09);
   col+=vec3(.009,.014,.021)*pow(1.-clamp(l,0.,1.),2.);
   col*=1.-smoothstep(.118,.621,r2)*(.31+uSlow*.17);
   col+=graininess*amount*(1.-l*.6);
   if(scope)col=cut>1.008?tube:throughGlass(col,p,cut,image_uv,tube);
   if(camera)col=print_film(col,SCREEN_UV,stock_id);
 }
 if(veil.y<.999||veil.x>.05){
  if(veil.x>.05){
   vec2 step_px=vec2(uPixel*veil.x);
   vec2 a=step_px*vec2(.866,.5),b=step_px*vec2(-.5,.866);
   vec3 first=texture(tDiffuse,image_uv+a).rgb+texture(tDiffuse,image_uv-a).rgb+
              texture(tDiffuse,image_uv+b).rgb+texture(tDiffuse,image_uv-b).rgb;
   vec3 second=texture(tDiffuse,image_uv+a+b).rgb+texture(tDiffuse,image_uv-a-b).rgb+
               texture(tDiffuse,image_uv+b-a).rgb+texture(tDiffuse,image_uv+a-b).rgb;
   vec3 soft=(first*2.+second+4.*col)/16.;
   col=mix(col,soft,smoothstep(.05,.9,veil.x));
  }
  col=mix(vec3(dot(col,vec3(.213,.715,.072))),col,veil.y);
 }
 COLOR=vec4(clamp(col,vec3(0.),vec3(1.))*shade,1.);
}
