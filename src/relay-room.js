// Final wall and floor treatments for the operations block. Work in
// metres in the original concrete batch. The exterior slab and the
// roof already have independent coverage, slush and weathering masks.
export const blockFinish=`
  vec2 jointNormal=vec2(0.);
  float hallFloor=baseSlab*hall;
  float hallCeil=hall*max(0.,-vBlock.w);
  float conduitShadow=1.;
  float floorOil=0.;
  if(hall>.5){
    vec3 p=vBlock.xyz;
    vec2 toEdge=vec2(7.7,4.7)-abs(p.xz);
    float corner=min(toEdge.x,toEdge.y);
    float luma=dot(diffuseColor.rgb,vec3(.21,.71,.08));
    float aggregate=texture2D(roughnessMap,vRoughnessMapUv*3.659).g;
    float mineral=.594+.512*aggregate+.171*luma;
    float finish=(1.-min(.52,grime*.61))*(1.-.51*pitted)*min(1.24,mineral);
    if(hallFloor>.61){
      // Galvanised raised floor. Dark recessed seams are anti-aliased
      // independently of the grid to avoid a moiré ring at the door.
      vec2 panels=(p.xz+vec2(.325,.11))/.638;
      vec2 d=(fract(panels)-.5)*.638;
      vec2 lip=.319-abs(d);
      float aa=clamp(length(fwidth(p.xz))*.475,.0008,.023);
      float seam=min(lip.x,lip.y);
      float joint=1.-smoothstep(.001,.006+aa,seam);
      vec2 slope=(1.-smoothstep(vec2(.001),vec2(.013+aa),lip))*sign(d);
      vec2 cornerUV=lip-.034;
      float socket=(1.-smoothstep(.007,.011+aa,length(cornerUV)))*nearBlock;
      vec2 tile=floor(panels);
      float shade=fract(52.982*fract(dot(tile,vec2(.06711056,.00583715))));
      floorOil=smoothstep(.059,.518,grain.b+.67*age.b+site.a*.57);
      vec3 zinc=mix(vec3(.202,.227,.231),vec3(.257,.277,.276),shade);
      // Repainted route between the doors and the transmit station.
      vec2 bend=(p.xz+vec2(1.43,.19))*vec2(1.,-1.);
      float turn=min(bend.x,bend.y)>0.?length(bend):max(bend.x,bend.y);
      float border=abs(abs(turn-1.43)-.812);
      float lane=(1.-smoothstep(.018,.024+aa,border));
      lane*=smoothstep(-6.13,-5.96,p.x)*smoothstep(.14,.505,aggregate)
        *(1.-smoothstep(.091,.347,grain.r+age.r+site.a*.31));
      zinc=mix(zinc,vec3(.611,.352,.081),lane*.856);
      float falls=1.-smoothstep(.811,1.,abs(p.x));
      corner=max(corner,min(toEdge.x,3.)*smoothstep(3.9,4.43,p.z)*falls);
      float ao=.51+.49*smoothstep(-.1,.684,corner);
      diffuseColor.rgb=zinc*finish*ao*(1.-.681*joint)*(1.-.87*socket)
          *(1.-.165*floorOil-.24*site.a)*(1.-grime*.356);
      jointNormal=slope*(.112-.083*joint)*nearBlock;
    }else if(hallCeil>.67){
      float beamPitch=abs(mod(p.x,4.35)-2.175);
      float shadow=1.-smoothstep(.051,.411,beamPitch);
      diffuseColor.rgb=vec3(.276,.29,.271)*finish*(1.-.32*shadow)
         *(.546+.454*smoothstep(-.045,.692,corner));
    }else if(wall>.69){
      float rust=clamp(.67*age.g+.28*grain.g,0.,1.);
      float chipY=p.y+.034*(grain.r-age.r);
      float edge=1.-smoothstep(.003,.011,abs(chipY-1.318));
      float lower=1.-smoothstep(1.246,1.258,chipY);
      vec3 lime=mix(vec3(.334,.369,.33),vec3(.068,.139,.139),lower);
      lime=mix(lime,vec3(.402,.233,.078),edge+.884*band);
      float seat=1.-smoothstep(.22,.246,chipY);
      lime=mix(lime,vec3(.066,.077,.078),seat);
      vec3 surface=mix(lime,vec3(.242,.185,.144),smoothstep(.066,.337,age.r+.18*grain.r));
      float baffles=1.-smoothstep(.026,.152,abs(p.y-3.371));
      float crossbar=1.-smoothstep(.056,.389,abs(mod(p.x,4.35)-2.175));
      float crevice=1.-smoothstep(.045,.498,max(toEdge.x,toEdge.y));
      conduitShadow=1.-.28*baffles-.196*crossbar-.312*crevice;
      float falloff=.57+.43*smoothstep(.078,.77,min(p.y,4.-p.y));
      diffuseColor.rgb=surface*finish*falloff*conduitShadow*(1.-.246*grain.b);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.94,.339,.1),rust);
    }
  }
`;

export const blockGloss=`
  if(hallFloor>.61){
    roughnessFactor=clamp(.689+age.r*.179-.29*site.a-.21*floorOil,.315,.819);
    normal=normalize(mix(normal,nonPerturbedNormal,.485)+mat3(viewMatrix)*vec3(jointNormal.x,0.,jointNormal.y));
  }
`;

// Approximate the wide fluorescent reflectors. Intersect a perturbed
// reflection ray with the actual height of the three strip housings.
// Hide the reflection under furniture and on a power cut.
export const blockLighting=`
  if(hall>.5){
    vec2 toWall=vec2(7.7,4.7)-abs(vBlock.xz);
    vec2 tube=vec2(vBlock.x-clamp(floor(vBlock.x*.25+.5),-1.,1.)*4.,vBlock.z);
    float span2=dot(tube,tube);
    vec3 amber=vec3(1.,.787,.511)*relayPower;
    float upper=smoothstep(.14,3.4,vBlock.y);
    float ceilingCone=.495/(1.+span2*1.41);
    float wash=upper*(.16+.91*hallCeil)*ceilingCone*conduitShadow;
    float rim=1.-smoothstep(.0,1.54,min(toWall.x,toWall.y));
    float comms=site.b*exp(-.37*abs(vBlock.y-1.38));
    vec3 glow=amber*(wash+.069*rim)+vec3(.045,.182,.167)*comms*relayPower;
    reflectedLight.indirectDiffuse+=glow*diffuseColor.rgb;
    if(hallFloor>.61&&relayPower>.02){
      vec3 wo=normalize(vViewPosition)*mat3(viewMatrix);
      vec3 n=normal*mat3(viewMatrix);
      vec3 ray=reflect(-wo,n);
      vec2 p=vBlock.xz+ray.xz*(3.741/max(.14,ray.y));
      p.x-=clamp(floor(p.x*.25+.5),-1.,1.)*4.;
      vec2 e=max(vec2(0.),abs(p)-vec2(.414,.083));
      float smoothness=1.-roughnessFactor;
      float gloss=.021+.057*site.a+.046*floorOil;
      float shape=exp(-dot(e,e)*(.811+6.2*smoothness));
      float clear=smoothstep(.21,.53,ray.y)*(1.-site.r);
      reflectedLight.indirectSpecular+=amber*gloss*shape*clear;
    }
  }
`;
