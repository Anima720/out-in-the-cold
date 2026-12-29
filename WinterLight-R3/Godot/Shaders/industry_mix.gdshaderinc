// Generated from R2 by Tools/ground.py.
vec2 batchUV=UV*u0.xy+u0.zw;
vec2 roughUV=UV*u2.xy+u2.zw;
if((flips&4)!=0)roughUV.y=1.-roughUV.y;
if(workType==1.){
  vec4 vBlock=vec4(placeInBatch,faceInBatch.y);
  vec3 qBlock=abs(vBlock.xyz);
          float hall=step(qBlock.x,7.78)*step(qBlock.z,4.77)*step(qBlock.y,4.04);
          vec4 site=sub0((vBlock.xz-relayRect.xy)*relayRect.zw)*hall;
          float baseSlab=(1.-smoothstep(.2,.62,qBlock.y))*max(0.,vBlock.w);
          float wall=hall*(1.-abs(vBlock.w));
          vec3 age=sub1(batchUV*.734+vec2(.17,.03)).rgb;
          vec3 siteGrain=sub1(batchUV*1.69+vec2(.58,.32)).rgb;
          float nearBlock=1.-smoothstep(7.,31.,length((-VERTEX)));
          float chip=.053*(col.r-.34)+.011*(siteGrain.r-age.b);
          float enamel=wall*(1.-smoothstep(1.22,1.233,qBlock.y+chip))
            *(1.-smoothstep(.19,.59,age.r+.55*siteGrain.r));
          float band=wall*(1.-smoothstep(.021,.029,abs(qBlock.y+chip-1.299)));
          float grime=site.r*(1.-smoothstep(.12,1.04,qBlock.y));
          float vertical=1.-abs(vBlock.w);
          float damp=vertical*age.b*(1.-.68*hall);
          float bleed=vertical*age.g*(1.-.75*hall);
          float pitted=clamp(.86*age.r+.51*siteGrain.r,0.,1.)*nearBlock;
          col.rgb*=mix(vec3(1.025,1.,.96),vec3(.39,.615,.56),enamel);
          col.rgb*=1.-.64*band;
          col.rgb*=1.-.79*grime-.31*baseSlab*site.a;
          col.rgb*=1.-.49*pitted-.24*damp;
          col.rgb*=mix(vec3(1.),vec3(.97,.54,.31),bleed);
          vec2 jointNormal=vec2(0.);
    float hallFloor=baseSlab*hall;
    float hallCeil=hall*max(0.,-vBlock.w);
    float conduitShadow=1.;
    float floorOil=0.;
    if(hall>.5){
      vec3 p=vBlock.xyz;
      vec2 toEdge=vec2(7.7,4.7)-abs(p.xz);
      float corner=min(toEdge.x,toEdge.y);
      float luma=dot(col.rgb,vec3(.21,.71,.08));
      float aggregate=texture(wear,roughUV*3.659).g;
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
        float sheltered=fract(52.982*fract(dot(tile,vec2(.06711056,.00583715))));
        floorOil=smoothstep(.059,.518,siteGrain.b+.67*age.b+site.a*.57);
        vec3 zinc=mix(vec3(.202,.227,.231),vec3(.257,.277,.276),sheltered);
        // Repainted route between the doors and the transmit station.
        vec2 bend=(p.xz+vec2(1.43,.19))*vec2(1.,-1.);
        float turn=min(bend.x,bend.y)>0.?length(bend):max(bend.x,bend.y);
        float border=abs(abs(turn-1.43)-.812);
        float lane=(1.-smoothstep(.018,.024+aa,border));
        lane*=smoothstep(-6.13,-5.96,p.x)*smoothstep(.14,.505,aggregate)
          *(1.-smoothstep(.091,.347,siteGrain.r+age.r+site.a*.31));
        zinc=mix(zinc,vec3(.611,.352,.081),lane*.856);
        float falls=1.-smoothstep(.811,1.,abs(p.x));
        corner=max(corner,min(toEdge.x,3.)*smoothstep(3.9,4.43,p.z)*falls);
        float ao=.51+.49*smoothstep(-.1,.684,corner);
        col.rgb=zinc*finish*ao*(1.-.681*joint)*(1.-.87*socket)
            *(1.-.165*floorOil-.24*site.a)*(1.-grime*.356);
        jointNormal=slope*(.112-.083*joint)*nearBlock;
      }else if(hallCeil>.67){
        float beamPitch=abs(mod(p.x,4.35)-2.175);
        float hillShadow=1.-smoothstep(.051,.411,beamPitch);
        col.rgb=vec3(.276,.29,.271)*finish*(1.-.32*hillShadow)
           *(.546+.454*smoothstep(-.045,.692,corner));
      }else if(wall>.69){
        float rust=clamp(.67*age.g+.28*siteGrain.g,0.,1.);
        float chipY=p.y+.034*(siteGrain.r-age.r);
        float edge=1.-smoothstep(.003,.011,abs(chipY-1.318));
        float lower=1.-smoothstep(1.246,1.258,chipY);
        vec3 lime=mix(vec3(.334,.369,.33),vec3(.068,.139,.139),lower);
        lime=mix(lime,vec3(.402,.233,.078),edge+.884*band);
        float seat=1.-smoothstep(.22,.246,chipY);
        lime=mix(lime,vec3(.066,.077,.078),seat);
        vec3 surface=mix(lime,vec3(.242,.185,.144),smoothstep(.066,.337,age.r+.18*siteGrain.r));
        float baffles=1.-smoothstep(.026,.152,abs(p.y-3.371));
        float crossbar=1.-smoothstep(.056,.389,abs(mod(p.x,4.35)-2.175));
        float crevice=1.-smoothstep(.045,.498,max(toEdge.x,toEdge.y));
        conduitShadow=1.-.28*baffles-.196*crossbar-.312*crevice;
        float falloff=.57+.43*smoothstep(.078,.77,min(p.y,4.-p.y));
        col.rgb=surface*finish*falloff*conduitShadow*(1.-.246*siteGrain.b);
        col.rgb*=mix(vec3(1.),vec3(.94,.339,.1),rust);
      }
    }
  rough=clamp(rough-.14*enamel-.43*baseSlab*site.a
            -.33*damp+.16*pitted,.36,1.);
  if(hallFloor>.61){
      rough=clamp(.689+age.r*.179-.29*site.a-.21*floorOil,.315,.819);
      painted_n=normalize(mix(painted_n,flat_n,.485)+mat3(VIEW_MATRIX)*vec3(jointNormal.x,0.,jointNormal.y));
    }
          {
            if(abs(vBlock.y-4.3)<.006 && vBlock.w>.9 && qBlock.x<8.22 && qBlock.z<5.21){
              vec2 t=(vBlock.xz-relayRect.xy)*relayRect.zw;
              vec4 crystals=sub3(vBlock.xz*.371);
              vec4 siteDrift=sub3(mat2(vec2(.057,.1),vec2(-.125,.062))*vBlock.xz);
              vec4 marks=sub2(t+.0026*(siteDrift.rg-.5));
              vec4 trace=sub2(t+vec2(.002,.0029));
              float crush=clamp(marks.g*(.596+siteDrift.b)+marks.b*.87,0.,1.);
              float raised=(trace.b-marks.b)*.385+(trace.g-marks.g)*.201;
              vec2 slope=.377*(crystals.rg-.5)+.215*(siteDrift.rg-.5)+raised;
              float frost=clamp(.52+.77*(siteDrift.b-.47)+.594*(crystals.b-.49),0.,1.);
              col.rgb=mix(vec3(.326,.39,.469),vec3(.756,.78,.784),frost);
              col.rgb*=max(.155,1.-.61*marks.r-.54*crush+.16*marks.a+raised);
              col.rgb*=1.-.29*smoothstep(.815,.94,crystals.a)*crush;
              painted_n=normalize(flat_n+mat3(VIEW_MATRIX)*vec3(slope.x,0.,slope.y));
              rough=mix(.791,.398,crush);
            }else if(vertical>.74 && hall<.5){
              // Cast panels have slightly recessed anchors, a capillary
              // band at the snow line and deposits below the coping.
              vec2 panel=vec2(vBlock.x+vBlock.z,vBlock.y);
              vec2 tie=(fract(panel*vec2(.714,.943)+vec2(.17,.21))-.5)*vec2(1.4,1.06);
              float edge=.025+min(.02,fwidth(panel.y));
              float pin=(1.-smoothstep(.011,edge,length(tie)))*nearBlock;
              float tide=(1.-smoothstep(.056,.58,vBlock.y+.14*age.b-.07*siteGrain.r))*(1.-hall);
              float leach=smoothstep(.048,.37,age.g+.11*age.b);
              float aggregate=texture(wear,roughUV*4.76).g-.6;
              col.rgb*=1.-.58*pin-.41*tide;
              col.rgb*=1.+.51*aggregate*nearBlock;
              col.rgb=mix(col.rgb,vec3(.142,.069,.029),leach*.48);
              rough=mix(rough,.438,clamp(tide+.76*leach,0.,1.));
            }
          }
  vec3 relayGlow=site.g*vec3(.31,.198,.092)+site.b*vec3(.043,.219,.203);
          float reach=smoothstep(.83,3.83,-vBlock.z);
          float bandX=abs(mod(vBlock.x-.38*(vBlock.z+4.83)+2.3,4.6)-2.3);
          float windowK=(1.-smoothstep(.43,1.55,bandX))*reach*baseSlab*hall;
          relayGlow+=vec3(.039,.081,.152)*windowK*watchNight;
          glow+=relayGlow*relayPower*col.rgb;
          if(hall>.5){
      vec2 toWall=vec2(7.7,4.7)-abs(vBlock.xz);
      vec2 tube=vec2(vBlock.x-clamp(floor(vBlock.x*.25+.5),-1.,1.)*4.,vBlock.z);
      float span2=dot(tube,tube);
      vec3 amber=vec3(1.,.787,.511)*relayPower;
      float upper=smoothstep(.14,3.4,vBlock.y);
      float ceilingCone=.495/(1.+span2*1.41);
      float wash=upper*(.16+.91*hallCeil)*ceilingCone*conduitShadow;
      float siteEdge=1.-smoothstep(.0,1.54,min(toWall.x,toWall.y));
      float comms=site.b*exp(-.37*abs(vBlock.y-1.38));
      vec3 fixtureGlow=amber*(wash+.069*siteEdge)+vec3(.045,.182,.167)*comms*relayPower;
      glow+=fixtureGlow*col.rgb;
      if(hallFloor>.61&&relayPower>.02){
        vec3 wo=normalize((-VERTEX))*mat3(VIEW_MATRIX);
        vec3 n=painted_n*mat3(VIEW_MATRIX);
        vec3 ray=reflect(-wo,n);
        vec2 p=vBlock.xz+ray.xz*(3.741/max(.14,ray.y));
        p.x-=clamp(floor(p.x*.25+.5),-1.,1.)*4.;
        vec2 e=max(vec2(0.),abs(p)-vec2(.414,.083));
        float smoothness=1.-rough;
        float gloss=.021+.057*site.a+.046*floorOil;
        float shape=exp(-dot(e,e)*(.811+6.2*smoothness));
        float clear=smoothstep(.21,.53,ray.y)*(1.-site.r);
        glow+=amber*gloss*shape*clear;
      }
    }
}
else if(workType==2.){
  vec3 scaleWear=sub0(batchUV*.49).rgb;
          float oxidized=smoothstep(.12,.66,scaleWear.g+.11*scaleWear.r);
          float polish=clamp(1.87*length(fwidth(flat_n))-.078,0.,1.)
            *(1.-smoothstep(1.,9.,length((-VERTEX))))*(1.-scaleWear.b);
          col.rgb=mix(col.rgb,vec3(.162,.067,.026),oxidized*.73);
          col.rgb+=vec3(.128,.132,.138)*polish;
          rough=clamp(rough+.28*oxidized-.17*polish,.26,.98);
          met=mix(met,.075,oxidized);
}
else if(workType==3.){
  vec2 vTape=vec2(placeInBatch.x+placeInBatch.z,placeInBatch.y);
  vec3 fray=sub0(vTape*1.7).rgb;
          float rub=smoothstep(.018,.35,fray.b+fray.g+fray.r);
          col.rgb*=1.-.907*rub;
          glow*=1.-rub;
}
else if(workType==4.){
  vec2 reflector=placeInBatch.xy;
  float r=length(reflector);
          float angle=atan(reflector.y,reflector.x+.00001)*1.9098593;
          float strip=abs(fract(angle+.5)-.5)*r*.523599;
          float edge=min(strip,abs(r-1.203));
          float px=clamp(length(fwidth(reflector)),.001,.052);
          float seam=(1.-smoothstep(.003,.006+px,edge))*(1.-.69*smoothstep(.007,.042,px));
          float guard=smoothstep(1.847,1.879,r)*step(.5,fract((angle+.85)*.25));
          float sheet=fract(floor(angle)*.732+step(1.2,r)*.414);
          float siteEdge=1.-smoothstep(1.968,2.,r);
          float oxidation=smoothstep(.47,.651,col.r);
          col.rgb*=mix(vec3(1.11,1.174,1.189),vec3(.846,.811,.744),sheet);
          col.rgb*=1.-seam*.64;
          col.rgb=mix(col.rgb,vec3(.319,.039,.021),guard*siteEdge*(.93-.52*oxidation));
          rough=clamp(.384+oxidation*.226+seam*.149+guard*.18,.39,.863);
          met=.584-.49*guard;
}
else if(workType==5.){
  vec3 p=placeInBatch;
        vec3 n=abs(faceInBatch);
        bool top=n.y>.58;
        vec2 sheet=top?p.xz:vec2(n.x>.5?-p.z:p.x,p.y);
        vec3 scars=sub0(sheet*.323).rgb;
        vec3 dust=sub1(sheet*.0047).rgb-.5;
        vec3 siteGrain=sub1(sheet*.071).rgb-.5;
        float y=p.y+siteGrain.z*.007;
        float pigment=clamp(.31+1.56*dot(col.rgb,vec3(.29,.58,.13))+.124*dust.y+.104*siteGrain.z,.31,1.12);
        float edgeX=min(p.x-3.57,11.-p.x),edgeZ=min(-56.-p.z,p.z+68.);
        float floorGate=1.-smoothstep(1.85,2.04,abs(p.z+61.5));
        edgeX+=floorGate*2.*(1.-smoothstep(3.61,6.,p.x));
        float ao=1.;
        vec3 base;
        if(top&&p.y<1.){
          // Recessed joints in the anti-slip tiles, worn contact paths and
          // broad shadows which remain under the furniture out of view.
          vec2 uv=(sheet-vec2(3.51,-68.))/.56;
          vec2 cell=abs(fract(uv)-.5)*2.;
          float seam=smoothstep(.947,.997,max(cell.x,cell.y));
          float tint=sub1((floor(uv)+.5)/256.).b;
          base=mix(vec3(.181,.16,.13),vec3(.242,.242,.207),tint);
          base*=1.-seam*.5;
          ao=.52+.48*smoothstep(-.035,.76,min(edgeX,edgeZ));
          ao*=1.-.71*officePrint(sheet-vec2(8.3,-62.6),vec2(1.298,.806),.73);
          ao*=1.-.52*officePrint(sheet-vec2(10.68,-66.2),vec2(.35,1.33),.51);
          ao*=1.-.55*officePrint(sheet-vec2(5.52,-66.75),vec2(1.31,.905),.65);
          ao*=1.-.58*officePrint(sheet-vec2(9.9,-56.47),vec2(1.,.55),.49);
          float path=max(0.,1.-abs(p.z+61.03+sin(p.x)*.26)*1.08);
          base*=1.-(.13+dust.z*.11)*path;
        }else if(top){
          base=vec3(.235,.263,.273);
          ao=.61+.39*smoothstep(-.12,.63,min(edgeX,edgeZ));
        }else{
          vec3 lime=vec3(.58,.56,.456);
          vec3 enamel=vec3(.05,.135,.135);
          base=mix(enamel,lime,smoothstep(1.21,1.216,y));
          if(y>1.116&&y<1.168)base=vec3(.34,.225,.084);
          if(y<.158)base=vec3(.039,.049,.051);
          float chip=smoothstep(.23,.57,scars.g+siteGrain.y*.081);
          base=mix(base,vec3(.223,.18,.137),chip);
          base*=1.-scars.r*.52;
          ao=.56+.44*smoothstep(-.04,.588,min(p.y,3.2-p.y));
          ao*=.66+.34*smoothstep(-.045,.56,n.x>.5?edgeZ:edgeX);
          if(p.x>10.89)ao*=1.-.52*officePrint(sheet-vec2(61.9,1.77),vec2(1.238,.804),.17);
        }
        float kick=.79+.21*smoothstep(.12,1.,min(p.y,1.)+dust.y*.245);
        col.rgb=base*pigment*kick*ao*(.938+scars.b*.46)*(1.+.074*siteGrain.x);
  rough=clamp(rough+(top?-.08:.16)+scars.g*.27+dust.x*.089,.49,1.);
}
else if(workType==6.){
  vec4 factoryPoint=vec4(placeInBatch,UV2.x);
  vec3 n=normalize(faceInBatch),sg=abs(n);
        vec2 tile=sg.y>.708?factoryPoint.xz:vec2(sg.x>sg.z?factoryPoint.z:factoryPoint.x,factoryPoint.y);
        vec2 footprint=fwidth(tile);
        vec4 fine=sub0(tile*.82);
        vec4 washed=sub0(tile*vec2(.287,.057));
        vec4 weather=sub0(tile*.104+vec2(.347,.55));
        float loss=clamp(.22*weather.g+.73*washed.r+.21*fine.g,0.,1.);
        float variation=.15*(fine.g-.51)+.21*(washed.g-.38);
        float wet=clamp((.66-factoryPoint.y)*1.6+.88*(weather.r-.35),0.,1.);
        vec3 rgb=col.rgb;
        float salt=.73+.22*fine.r+.18*weather.g+.19*washed.g;
        vec2 bend=fine.ba-.5;
        float rust=smoothstep(.616,.86,loss)*(.36+.69*weather.r);
        if(factoryPoint.w<1.5){
          if(factoryPoint.w>.5){
            // A rolled, standing seam and a small secondary rib on every sheet.
            float ph=tile.x*4.32;
            float fade=1.-smoothstep(.024,.169,footprint.x);
            float mainRib=smoothstep(.29,.446,abs(fract(ph)-.5));
            float lobe=sin(ph*6.283185);
            rgb*=1.+fade*(.078-.25*mainRib-.035*cos(ph*18.85));
            float slope=fade*(.42*lobe*mainRib+.126*sin(ph*18.85));
            painted_n=normalize(painted_n+slope*(mat3(VIEW_MATRIX)*vec3(n.z,0.,-n.x)));
          }
          rgb=mix(rgb,vec3(.174,.061,.024),rust*.79)*salt;
          rough=clamp(.548+variation+rust*.31-wet*.116,.24,.92);
          met=.426-.224*rust;
        }else if(factoryPoint.w<2.5){
          // Running bond with worn light mortar and dark joints at the base.
          vec2 q=tile*vec2(2.12,5.16);
          q.x+=mod(floor(q.y),2.)*.5;
          vec2 seam=abs(fract(q)-.5);
          float fade=1.-smoothstep(.038,.217,footprint.x+footprint.y);
          float line=max(smoothstep(.451,.49,seam.x),smoothstep(.416,.487,seam.y));
          rgb*=.84+.28*millHash(floor(q))*fade+.141*(1.-fade);
          rgb=mix(rgb,vec3(.232,.204,.172),.764*line*fade)*salt;
          met=.013;
        }else if(factoryPoint.w<3.5){
          // Intersect the sight line with a room behind each window. The
          // back wall, ceiling fixtures and hillShadow of the service rail sit
          // at different depths. Frost is fixed to the front pane.
          vec2 paneSize=openingBounds.zw*vec2(16.,4.);
          vec2 uv=openingBounds.xy;
          vec2 xy=(uv-.5)*paneSize;
          vec2 roomID=floor(tile-xy+.371);
          float seed=millHash(roomID);
          float live=smoothstep(.24,.61,seed);
          vec3 e=normalize(factoryPoint.xyz-CAMERA_POSITION_WORLD);
          vec2 look=vec2(sg.x>sg.z?e.z:e.x,e.y);
          vec2 halfSize=paneSize*.5+vec2(.27,.38);
          float glassZ=max(.026,abs(dot(e,n)));
          vec2 wall=(halfSize-sign(look)*xy)/max(vec2(.002),abs(look));
          float rear=(1.93+1.142*seed)/glassZ;
          float entry=min(rear,min(wall.x,wall.y));
          vec2 hit=(xy+look*entry)/halfSize;
          float above=smoothstep(.57,.971,hit.y);
          float fixture=1.-smoothstep(.056,.153,abs(hit.y-.791));
          fixture*=1.-smoothstep(.27,.459,abs(fract(hit.x*paneSize.x*.298+.11)-.5));
          float conduit=abs(fract((xy.x+look.x*min(.72/glassZ,entry))*.439+seed)-.5);
          float sheltered=smoothstep(.016,.049,conduit)*.68+.32;
          sheltered*=.64+.36*smoothstep(.043,.438,1.-abs(hit.x));
          float fluorescent=.062+.113*above+.361*fixture+.086*washed.r+.041*weather.g;
          fluorescent*=mix(1.,.42,step(entry+.001,rear))*sheltered;
          vec2 edge=min(uv,1.-uv)*paneSize;
          float siteEdge=1.-smoothstep(.02,.266,min(edge.x,edge.y)+.092*(fine.r-.45));
          float crystalline=clamp(.33*weather.r+.37*washed.g+.37*fine.r+.42*siteEdge,0.,1.);
          float frost=smoothstep(.512,.932,crystalline);
          vec3 light=mix(vec3(.083,.134,.176),vec3(1.31,.539,.141),live);
          glow+=light*fluorescent*(1.-.57*frost);
          rgb=mix(rgb,vec3(.233,.291,.324),frost*.76);
          rough=.196+.497*frost;met=.59-.283*frost;
          bend*=.23+.49*frost;
        }else if(factoryPoint.w<4.5){
          rgb*=.924+.146*fine.r;
          met=.0;rough=.73;
        }else if(factoryPoint.w<5.5){
          glow+=rgb*4.27;
          rough=.228;met=.029;
        }else{
          rgb*=salt*(.72+.536*weather.r);
          rough=.84;met=.031;
        }
        if(factoryPoint.w<3.5||factoryPoint.w>5.5){
          rgb*=1.-.39*wet;
          float siteCrust=smoothstep(.794,.988,n.y+.234*(weather.g-.471)+.19*(fine.r-.4));
          rgb=mix(rgb,vec3(.78,.856,.928),.68*siteCrust);
          met*=1.-.9*siteCrust;
        }
        painted_n=normalize(painted_n+vec3(bend,0.)*.083);
        col.rgb=rgb;
}
else if(workType==7.){
  vec4 vBag=vec4(placeInBatch,faceInBatch.y);
  vec4 fleck=sub0((vBag.xz+vBag.y*.22)*.68);
          vec4 large=sub0(vBag.xz*.184+vBag.y*.07);
          float ridges=texture(wear,roughUV*1.46).g;
          float nest=step(4.,vBag.y),hBag=vBag.y-nest*4.3;
          float pile=hBag+.098*(large.b-.5)+.061*(fleck.b-.5);
          float snowLine=mix(mix(.851,.469,openAir),.186,nest);
          float exposed=smoothstep(snowLine-.051,snowLine+.085,pile)*smoothstep(.27,.861,vBag.w);
          float frost=.281*sin(vBag.x*15.67+vBag.z*7.11)+.156*sin(vBag.z*36.89-vBag.x*9.);
          float ice=smoothstep(.23,.856,exposed*(.723+frost+.32*fleck.b)+.128*ridges);
          float grime=smoothstep(.01,.503,hBag)+.137*sin(3.17*vBag.x);
          float n=floor(batchUV.x);
          float ink=sub1(vec2((batchUV.x-1.)*.5,batchUV.y)).r*min(n,1.);
          vec3 depotPaint=mix(vec3(.199,.239,.167),vec3(.364,.164,.104),step(2.,n));
          col.rgb*=mix(vec3(.532,.479,.396),vec3(1.23,1.271,1.213),grime);
          col.rgb*=mix(vec3(1.),depotPaint,clamp(ink*(.72+.352*fleck.b),0.,1.));
          float fray=(large.b-.48)*.433+(fleck.b-.51)*.412;
          col.rgb*=1.+fray;
          vec3 frostColor=vec3(.57,.616,.687)*(.724+.31*ridges+fray*.85);
          col.rgb=mix(col.rgb,frostColor,ice);
          painted_n=normalize(mix(painted_n,flat_n,ice*.78)
             +mat3(VIEW_MATRIX)*vec3(fleck.r-.5,0.,fleck.g-.5)*ice*.29);
          rough=mix(rough,.76,ice);
}
else if(workType==8.){
  {
      // Tri-planar object projections also follow doors, turrets, tyres
      // and service hatches. Blend the slopes, not painted_n-map colours.
      vec3 a=abs(faceInBatch),w=a*a;
      w=w*w*w;w/=max(.0001,dot(w,vec3(1.)));
      vec3 p=placeInBatch*.834;
      p+=tyreNumber*vec3(.396,.573,.719);
      vec4 x=sub0(p.zy+vec2(.147,.834));
      vec4 y=sub0(p.xz+vec2(.552,.363));
      vec4 z=sub0(p.xy+vec2(.051,.682));
      vec2 m=x.rg*w.x+y.rg*w.y+z.rg*w.z;
      vec3 grad=w.x*vec3(0.,x.a-.5,x.b-.5)+w.y*vec3(y.b-.5,0.,y.a-.5)+w.z*vec3(z.b-.5,z.a-.5,0.);
      vec3 s=dFdx(-(-VERTEX)),t=dFdy(-(-VERTEX));
      vec3 u=cross(t,painted_n),v=cross(painted_n,s);
      float det=dot(s,u);
      vec3 relief=u*dot(dFdx(placeInBatch),grad)+v*dot(dFdy(placeInBatch),grad);
      float nearby=1.-smoothstep(13.,41.,length((-VERTEX)));
      painted_n=normalize(painted_n+nearby*relief*(.731*sign(det)/max(1.0e-9,abs(det))));
      float exposed=UV2.x;
      float wheelShelter=UV2.y;
      float clean=smoothstep(.13,.65,coat.rgb.g);
      float scratch=nearby*smoothstep(.666,.952,m.y)*clean;
      float lift=smoothstep(.19,.83,m.x);
      col.rgb*=vec3(.919,.935,.958)+vec3(.212,.203,.171)*lift;
      col.rgb=mix(col.rgb,vec3(.34,.313,.256),scratch*.365);
      rough=clamp(rough+.206*(m.x-.51)-scratch*.328,.21,.993);
      met=mix(met,.72,scratch*.71);
      if(openAir>.5){
        float siteCrust=0.,grime=0.;
        if(tyreNumber>.5){
          // The tread is free to roll. The snow trapped in a groove
          // stays on that particular block, independent of world yaw.
          float siteEdge=smoothstep(.205,.359,length(placeInBatch.yz));
          grime=.85*siteEdge*smoothstep(.385,.898,m.x);
          siteCrust=siteEdge*smoothstep(.66,.956,m.x+.23*(m.y-.5))*(.12+.56*(1.-a.x));
        }else{
          float up=smoothstep(.59,.93,faceInBatch.y*(FRONT_FACING?1.:-1.));
          float cover=exposed*up;
          float deposits=smoothstep(.39,.72,m.x+.22*(m.y-.5));
          siteCrust=cover*(.036+.82*deposits);
          float dirt=1.-smoothstep(.39,1.7,placeInBatch.y+.658*(.6-m.x));
          grime=(.167+.61*dirt)*smoothstep(.442,.793,m.x)*wheelShelter;
        }
        float melt=clean*roadSnow;
        float salt=melt*min(.84,siteCrust);
        col.rgb=mix(col.rgb,vec3(.17,.146,.119),grime*melt*.46);
        col.rgb=mix(col.rgb,vec3(.624,.717,.808)*(.954+.176*(m.y-.5)),salt);
        rough=mix(rough,.918,salt);
        met*=1.-salt;
      }
    }
}
else if(workType==9.){
  vec2 plate=placeInBatch.xy+vec2(-.34,.62)*placeInBatch.z;
          vec4 siteGrain=sub0(plate*7.419);
          vec4 oxide=sub0(plate*2.116);
          float scrape=smoothstep(.643,.87,siteGrain.g);
          float bright=1.-smoothstep(.925,1.834,length((-VERTEX)));
          float facet=clamp(2.12*length(fwidth(painted_n))-.113,0.,1.);
          float edge=clamp(.66*scrape+.734*facet*oxide.r,0.,1.)*bright;
          vec3 finish=col.rgb*(.76+.59*siteGrain.r+.26*(oxide.r-.5));
          col.rgb=mix(finish,vec3(.233,.242,.241),edge);
          painted_n=normalize(painted_n+vec3(siteGrain.ba-.5,0.)*.117*bright);
          rough=clamp(.457+.218*(oxide.r-.394)+.19*(siteGrain.g-.33)-edge*.266,.244,.91);
}
else if(workType==10.){
  vec3 cliffNormal=normalize(faceInBatch);
          float altitude=smoothstep(1.,7.8,placeInBatch.y);
          vec2 faceUV=vec2(dot(placeInBatch.xz,vec2(.83,-.56)), placeInBatch.y+.205*placeInBatch.x-.166*placeInBatch.z);
          vec2 wash=sub0((faceUV+vec2(46.,3.))/1482.).rg-.5;
          vec2 rip=sub0((faceUV.yx+vec2(16.,-9.))/359.).rg-.5;
          vec2 bedding=(faceUV+wash*1.29+rip*.36)*vec2(.049,.081);
          vec3 basalt=sub1(bedding).rgb;
          vec3 split=sub1(vec2(bedding.x*2.78+bedding.y*.44,bedding.y*4.81)).rgb;
          vec3 bumps=sub2(bedding).xyz*2.-1.;
          float strata=sub0((faceUV+wash*2.74)*vec2(.00136,.0058)).b;
          float vein=1.-3.1*abs(strata-.49);
          float ledge=dot(split,vec3(.24,.66,.1));
          float frostLine=cliffNormal.y+.395*wash.x+.255*rip.x+.26*bumps.y+.042*vein+.41*(ledge-.18);
          float ice=smoothstep(.47,.725,frostLine);
          vec3 rock=vec3(.026,.028,.032)+(.57*basalt+.4*split)*vec3(.8,.812,.825);
          vec3 cap=mix(vec3(.56,.666,.743),vec3(.96,1.,1.),smoothstep(.52,.95,frostLine));
          vec3 shell=mix(rock,cap,ice);
          vec3 sheltered=mix(vec3(.27,.34,.42),vec3(1.),UV2.x*UV2.x);
          sheltered*=mix(vec3(.48,.61,.835),vec3(1.08,.99,.938),UV2.y);
          shell*=sheltered*(.92+.28*bumps.y+.133*vein*(1.-ice));
          col.rgb=mix(col.rgb,max(vec3(.003),shell),altitude*.915);
  vec3 strataDetail=mat3(VIEW_MATRIX)*vec3(bumps.x*.82,bumps.y,-bumps.x*.56);
          painted_n=normalize(painted_n+strataDetail*(altitude*mix(.93,.241,ice)));
  col.rgb*=mix(1.,.54+.46*UV2.y,altitude);
          // Keep a faint amber glint on sunlit crests above the cold troughs.
          float siteEdge=pow(clamp(1.-dot(painted_n,normalize((-VERTEX))),0.,1.),3.);
          glow+=vec3(.31,.189,.094)*clamp(siteEdge,0.,1.)*UV2.y*altitude*ice;
}
else if(workType==11.){
  float h=placeInBatch.y;
    float floorY=h>16.?17.51:h>12.?14.42:h>8.?9.87:6.6;
    float y=clamp((h-floorY)*.976,0.,1.);
    float x=placeInBatch.x+placeInBatch.z;
    float rib=abs(fract(.72*x+.126)-.5);
    float desk=(1.-smoothstep(.171,.211,y))*.727;
    float screen=smoothstep(.163,.263,y)*(1.-smoothstep(.341,.372,y))*smoothstep(.249,.279,rib);
    float head=length(vec2((fract(x*.317)-.5)*3.154,y-.537));
    float officer=(1.-smoothstep(.096,.116,head))+(1.-smoothstep(.076,.117,abs(fract(x*.317)-.5)))*(1.-smoothstep(.36,.449,y));
    float sheltered=(.369+.581*y)*(1.-desk)*(1.-.87*min(1.,officer))*(1.-.48*screen);
    sheltered*=.84+.16*sin(x*4.932)*sin(h*6.294);
    if(h>6.5&&h<19.36){
      col.rgb*=sheltered;
      col.rgb+=vec3(.21,.24,.26)*(1.-smoothstep(.009,.027,abs(y-.901)))*smoothstep(.076,.106,rib);
      col.rgb+=vec3(.007,.069,.066)*screen;
    }
}
else if(workType==12.){
  vec3 ab=abs(faceInBatch);
            vec2 uv=ab.y>=max(ab.x,ab.z)?placeInBatch.xz:
                    (ab.x>=ab.z?placeInBatch.yz:placeInBatch.xy);
            float airfoil=step(1.923,abs(placeInBatch.x))*smoothstep(.63,.911,ab.y);
            uv.y-=.196*airfoil*abs(uv.x);
            vec4 enamel=sub0(uv*.371);
            vec4 streak=sub0(uv*vec2(.417,.078));
            vec4 rivet=sub0(uv*.976);
            vec2 panel=uv*vec2(1.359,.853)+vec2(.19,.15);
            vec2 footprint=fwidth(panel);
            float loss=1.-smoothstep(.019,.118,max(footprint.x,footprint.y));
            vec2 seams=abs(fract(panel+.5)-.5);
            vec2 edge=1.-smoothstep(.0025+footprint*.07,.011+footprint*1.16,seams);
            float joint=max(edge.x,edge.y)*loss;
            vec2 stepper=abs(fract(panel.yx*vec2(13.,9.))-.5);
            vec2 fastener=abs(seams-.022)*vec2(54.,47.)+stepper*3.83;
            float dots=(1.-smoothstep(.48,1.124,min(fastener.x,fastener.y)))*loss;
            float index=fract(dot(floor(panel),vec2(.3049,.7385)));
            float discolour=.917+.117*streak.r+.052*enamel.g+loss*(index-.45)*.112;
            float chafe=smoothstep(.743,.964,.76*rivet.g+.26*streak.g)*loss;
            float crease=1.-.36*joint-.29*dots-.112*chafe;
            float coated=smoothstep(.071,.288,max(col.g,col.r));
            col.rgb*=discolour*mix(1.,crease,coated);
            // A thin oil wash darkens trailing metal on the nacelles.
            float cowl=1.-smoothstep(.49,.785,abs(abs(placeInBatch.x)-1.23));
            float baked=smoothstep(3.83,6.94,placeInBatch.z+.726*(streak.r-.5))*cowl;
            col.rgb*=vec3(1.)-vec3(.29,.307,.318)*baked;
            met=clamp(met+.324*chafe+.213*baked,0.,.852);
            rough=clamp(rough-.113+.136*joint+.137*(enamel.g-.5)
               +.236*(streak.r-.5)-.217*dots,.173,.917);
            vec2 relief=(rivet.ba-.5)*.086*loss;
            painted_n=normalize(painted_n+vec3(relief,0.));
}
else if(workType==13.){
  vec3 eyeDir=normalize((-VERTEX));
          vec3 ray=(mat3(INV_VIEW_MATRIX)*reflect(-eyeDir,painted_n));
          float siteEdge=pow(1.-clamp(abs(dot(painted_n,eyeDir)),0.,1.),2.);
          float glint=exp(-42.*abs(ray.y-.122+.074*ray.z));
          float fluorescent=pow(max(0.,cos(52.*ray.z+13.*ray.x)),8.)*glint;
          float wash=pow(max(0.,dot(ray,normalize(vec3(.23,.266,-.94)))),48.);
          glow+=vec3(.23,.54,.75)*(.017+.65*siteEdge+.49*wash);
          glow+=vec3(.798,.586,.327)*fluorescent*.617;
          glow+=vec3(.202,.459,.638)*glint*.217;
  col.a=min(1.,col.a+.379*siteEdge+.125*wash);
}
else if(workType==14.){
  vec3 eyeDir=normalize((-VERTEX));
          vec3 ray=(mat3(INV_VIEW_MATRIX)*reflect(-eyeDir,painted_n));
          float siteEdge=pow(1.-clamp(abs(dot(painted_n,eyeDir)),0.,1.),2.);
          float glint=exp(-42.*abs(ray.y-.122+.074*ray.z));
          float fluorescent=pow(max(0.,cos(52.*ray.z+13.*ray.x)),8.)*glint;
          float wash=pow(max(0.,dot(ray,normalize(vec3(.23,.266,-.94)))),48.);
          glow+=vec3(.23,.54,.75)*(.017+.65*siteEdge+.49*wash);
          glow+=vec3(.798,.586,.327)*fluorescent*1.282;
          glow+=vec3(.202,.459,.638)*glint*.492;
  glow+=vec3(.013,.047,.066)*smoothstep(-.4,.2,ray.y);
}
else if(workType==15.){
  float edge=pow(max(.0,1.-abs(dot(painted_n,VIEW))),3.);
  vec3 skyRay=mat3(INV_VIEW_MATRIX)*reflect(-VIEW,painted_n);
  glow+=vec3(.102,.163,.216)*(.17+edge)*smoothstep(-.22,.33,skyRay.y);
  glow+=vec3(.049,.097,.145)*(.16+.97*edge+1.18*max(0.,col.a-.22));
  col.a=min(.96,col.a+.38*edge);
}
else if(workType==16.){
  float rimLight=pow(1.-clamp(abs(dot(painted_n,VIEW)),0.,1.),2.);
  glow+=vec3(.25,.51,.65)*(.05+.74*rimLight);
  col.a=min(1.,col.a+.45*rimLight);
}

if(airframe>.5&&airframe<1.5){
 glow+=col.rgb*vec3(.048,.075,.118)*(.44+.43*abs(faceInBatch.y)+.46*max(0.,-faceInBatch.x));
}else if(airframe>1.5){
 vec3 outerN=mat3(INV_VIEW_MATRIX)*painted_n;
 float litSide=max(.0,outerN.y);
 float reflected=max(.0,-outerN.y);
 float fringe=pow(clamp(1.-dot(painted_n,VIEW),0.,1.),3.);
 glow+=col.rgb*(vec3(.21,.28,.37)*(.36+reflected*.83)+vec3(.23,.235,.25)*litSide);
 glow+=vec3(.069,.095,.12)*fringe*(.23+litSide);
}
