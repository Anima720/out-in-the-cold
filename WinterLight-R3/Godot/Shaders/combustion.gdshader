// R2 volumetric effects adapted by Tools/fire.py
shader_type spatial;
render_mode unshaded, cull_disabled, blend_mix, depth_draw_never, depth_test_disabled, fog_disabled;
uniform sampler2D sceneDepth: hint_depth_texture, repeat_disable, filter_nearest;

uniform sampler3D smokeField : repeat_enable, filter_linear;
uniform vec3 keyDir;
uniform float day;
uniform float steps;
uniform float gasKind;
uniform vec4 gasLamp[2];
varying vec4 gas;
varying vec4 shell;
varying vec4 flashA;
varying vec4 flashB;
varying vec3 ray;
void vertex(){
    vec4 sphere=vec4(MODEL_MATRIX[3].xyz,INSTANCE_CUSTOM.x);
    vec4 phase=vec4(INSTANCE_CUSTOM.w,INSTANCE_CUSTOM.z,INSTANCE_CUSTOM.y,COLOR.a);
    vec3 centre=(VIEW_MATRIX*vec4(sphere.xyz,1.)).xyz;
    float radius=sphere.w;
    shell=vec4(centre,radius);
    gas=phase;
    flashA=vec4(gasLamp[0].xyz-sphere.xyz,gasLamp[0].w);
    flashB=vec4(gasLamp[1].xyz-sphere.xyz,gasLamp[1].w);
    float d=max(.01,-centre.z);
    vec2 focal=vec2(PROJECTION_MATRIX[0][0],PROJECTION_MATRIX[1][1]);
    vec2 middle=centre.xy/d;
    vec2 extent=(1.+abs(middle))*radius/max(d-radius,.001);
    vec2 screen=clamp((middle+VERTEX.xy*extent*2.)*focal,-1.,1.);
    if(radius>=d)screen=VERTEX.xy*2.;
    ray=vec3(screen/focal,-1.);
    POSITION=vec4(screen,1.,1.);
  }
  // Dense soot absorbs the light of the core. A ridge inside the volume
  // burns at a different rate from the oxygen-rich boundary around it.
  float scattering(vec4 emitter,vec3 pt){
    vec3 delta=emitter.xyz-pt;
    return emitter.w/(1.6+dot(delta,delta));
  }
  vec3 radiance(float temperature,vec3 dust){
    vec3 c=mix(dust,vec3(.641,.053,.0037),smoothstep(.046,.39,temperature));
    c=mix(c,vec3(3.38,.471,.022),smoothstep(.323,.693,temperature));
    c=mix(c,vec3(7.57,2.48,.282),smoothstep(.626,.977,temperature));
    return mix(c,vec3(9.2,6.33,2.03),smoothstep(.98,1.388,temperature));
  }

  void fragment(){
    vec3 rd=normalize(ray);
    float dist=dot(shell.xyz,rd);
    float r=shell.w;
    vec3 miss=shell.xyz-rd*dist;
    float det=r*r-dot(miss,miss);
    if(det<=0.)discard;
    float h=sqrt(det);
    float z=textureLod(sceneDepth,SCREEN_UV,0.).r;
    vec4 clip=INV_PROJECTION_MATRIX*vec4(SCREEN_UV*2.-1.,z,1.);
    float wall=-clip.z/max(clip.w,.000001);
    float start=max(.075,dist-h),end=min(wall/(-rd.z),dist+h);
    if(end<=start)discard;
    // Work in a unit sphere in world axes so camera motion does not turn
    // the eddies or flip the direction of the light inside the cloud.
    float age=gas.x,heat=gas.y,seed=gas.z;
    float len=(end-start)/r;
    float taps=clamp(ceil(len*steps*.5),4.,steps);
    float ds=len/taps;
    float jitter=fract(52.982*fract(dot(FRAGCOORD.xy,vec2(.06711056,.00583715))));
    vec3 dp=(rd*mat3(VIEW_MATRIX))*ds;
    vec3 p=((rd*start-shell.xyz)*mat3(VIEW_MATRIX))/r+dp*(.18+.64*jitter);
    vec3 offset=vec3(seed+.042*age,seed*.785-age*.145,seed*1.61);
    float speed=1.-exp(-3.1*age);
    float radial=.681+.159*speed;
    vec3 sum=vec3(0.);
    float pass=1.;
    for(int j=0;j<24;j++){
      if(float(j)>=taps||pass<.027)break;
      float q=dot(p,p);
      vec3 adv=p*(.794+.186*speed)+offset;
      adv.y+=.177*q*speed;
      vec4 curl=textureLod(smokeField,adv,0.);
      vec3 shift=vec3(curl.b-.5,curl.a-.5,curl.g-.54);
      vec3 w=p+shift*(.384+.141*speed);
      vec3 k=adv*1.82+shift*.29+vec3(.059*age,-.261*age,-.111*age);
      vec4 plume=textureLod(smokeField,k,0.);
      float boundary=dot(w,w)+.144*p.y*p.y;
      float d=radial-boundary+(curl.r-.5)*.916+(plume.r-.5)*.53+(plume.g-.53)*.32;
      float rho=smoothstep(.129,.66,d)*(1.-smoothstep(.618,.998,q));
      if(rho>.003){
        float nearKey=textureLod(smokeField,adv+keyDir*.137,0.).r;
        float ndl=dot(w,keyDir);
        float sky=smoothstep(-.511,.624,ndl+1.61*(curl.r-nearKey));
        float rim=smoothstep(.322,.86,boundary);
        float lit=.134+.173*(p.y+.72)+(.33+.59*day)*sky+.246*rim;
        vec3 soot=mix(vec3(.041,.035,.033),vec3(.108,.123,.15),day)*lit;
        vec3 powder=mix(soot,vec3(.31,.334,.365)*(.423+lit*.776),gasKind);
        float fuel=.816-1.089*boundary-.13*p.y+(plume.g-.547)*1.163+(plume.a-.5)*.735
                   +.827*(curl.r-.51)-.816*(curl.g-.522);
        float temp=heat*(fuel*1.39-.206)-.283*(1.-heat);
        vec3 colour=radiance(temp,powder);
        colour+=vec3(.247,.046,.003)*heat*heat*heat*(1.-sky)*rho;
        vec3 samplePos=p*r;
        float light=scattering(flashA,samplePos)+scattering(flashB,samplePos);
        float spill=min(1.67,light*.051)*(.17+.93*gasKind);
        colour+=vec3(1.,.361,.089)*spill*(1.37-.56*rho);
        float absorb=1.-exp(-ds*rho*(4.38+1.7*curl.g));
        sum+=colour*(absorb*pass);
        pass*=1.-absorb;
      }
      p+=dp;
    }
    ALBEDO=sum/max(.0001,1.-pass); ALPHA=(1.-pass)*gas.w;
  }
