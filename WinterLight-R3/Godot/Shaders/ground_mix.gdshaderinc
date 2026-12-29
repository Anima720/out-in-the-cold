// Generated from R2 by Tools/ground.py.
if(landLayers.x>.5){
  float snowPixel=length(fwidth(localP.xz));
  vec3 snowForm=snowMacro(localP.xz,snowPixel);
  float sM=snowForm.x;
  col.rgb *= .83 + (sM-.5)*.31;
  col.rgb *= mix(vec3(.86,.935,1.025),vec3(1.02,1.01,1.),smoothstep(.21,.68,sM));
  rough=max(rough,.71-.077*sM);
  { float fade=1.-smoothstep(19.,94.,length((-VERTEX)));
    painted_n=mix(painted_n,flat_n,.18+.43*smoothstep(.035,.205,snowPixel));
    painted_n=normalize(painted_n+mat3(VIEW_MATRIX)*vec3(-snowForm.y,0.,-snowForm.z)*2.64*fade); }
  vec2 cells=localP.xz*30.;
  float siteGrain=texelFetch(snowField,ivec2(floor(cells))&ivec2(511),0).r;
  float sparkle=smoothstep(.992,1.,siteGrain)*(1.-smoothstep(.06,.47,length(fract(cells)-.5)));
  sparkle*=(1.-smoothstep(.009,.033,snowPixel))*smoothstep(.013,.14,max(.041,dot(wn,snowSun)*.13));
  vec3 look=normalize((-VERTEX))*mat3(VIEW_MATRIX);
  float flash=smoothstep(.13,.91,dot(look,snowSun*vec3(-1.,1.,-1.)));
  glow+=vec3(.94,.975,1.)*sparkle*(.07+.31*flash)*crystals;
  if(landLayers.w>.5){
    vec4 stand=texture(taiga,vec2(localP.x*taigaView.z+.5,(-localP.z-taigaView.x)*taigaView.y));
          vec2 bowl=(stand.gb-128./255.)*.795;
          float mass=stand.r*(1.054+snowForm.x*.139);
          col.rgb*=1.-mass*vec3(.865,.793,.681);
          float grit=texture(snowField,localP.xz*.079).g;
          col.rgb*=1.-stand.a*smoothstep(.64,.833,grit)*vec3(.271,.331,.385);
    painted_n=normalize(painted_n+mat3(VIEW_MATRIX)*vec3(bowl.x,0.,bowl.y));
  }
}

if(landLayers.y>.5){
  vec2 siteUV=(localP.xz-siteRect.xy)*siteRect.zw;
          vec2 siteEdge=min(siteUV,vec2(1.)-siteUV);
          vec4 worn=texture(siteMask,siteUV)*smoothstep(.005,.05,min(siteEdge.x,siteEdge.y));
          float circuit=1.;
  if(landExtra.w>.5&&shattered>0.&&worn.g>.0001){
              for(int i=0;i<8;i++){
                vec4 bulb=poolLight[i];
                float dx=distance(localP.xz,bulb.xy)/bulb.z;
                circuit*=mix(smoothstep(1.02,1.63,dx),1.,bulb.w);
              }
            }
  vec2 windUV=mat2(vec2(.856,-.517),vec2(.517,.856))*localP.xz;
          // A second scale of the same mip-filtered slope map bends the
          // repeating ridges beneath the authored tracks and footprints.
          vec4 shelf=texture(driftPattern,windUV*.013+vec2(.28,.39));
          windUV=windUV*.036+vec2(shelf.b*.062,0.);
          vec4 siteDrift=texture(driftPattern,windUV);
          float rangeN=length((-VERTEX));
          vec2 mineralUV=localP.xz+vec2(.23*siteDrift.b,-.32*shelf.g);
          vec4 siteCrust=texture(crustN,mineralUV*.328);
          vec4 dustN=texture(crustN,mat2(vec2(.051,.117),vec2(-.117,.051))*mineralUV);
          float crispN=1.-smoothstep(4.,29.,rangeN);
          float materialN=crispN*((siteCrust.b-.52)*.43+(dustN.b-.52)*.19);
          float shadeN=worn.r*.58+worn.a*.23;
          float pressN=worn.b*(.78+.41*siteDrift.b);
          float coverN=clamp(.78*siteDrift.b+.49*shelf.b-.135,0.,1.);
          col.rgb*=mix(vec3(.66,.763,.918),vec3(1.035,1.022,1.0),coverN);
          col.rgb*=mix(vec3(1.),vec3(.45,.46,.49),pressN);
          col.rgb*=vec3(1.)-shadeN*vec3(1.,.94,.83);
          col.rgb*=1.+materialN;
          float gritN=crispN*(1.-smoothstep(.09,.247,siteCrust.b))*(.28+.55*shadeN+.46*pressN);
          col.rgb=mix(col.rgb,vec3(.082,.066,.055),gritN);
  vec2 slope=(siteDrift.rg-.5)*vec2(.48,.36)+(shelf.rg-.5)*vec2(.23,.15);
          slope=mat2(vec2(.856,.517),vec2(-.517,.856))*slope;
          painted_n=mix(painted_n,flat_n,.13+.51*smoothstep(13.,43.,rangeN));
          painted_n=normalize(painted_n+mat3(VIEW_MATRIX)*vec3(slope.x,0.,slope.y)*
            (1.-smoothstep(12.,69.,rangeN))*(1.-.74*pressN));
          vec2 crystalsN=(siteCrust.rg-.5)*.29+(dustN.rg-.5)*.135;
          painted_n=normalize(painted_n+mat3(VIEW_MATRIX)*vec3(crystalsN.x,0.,crystalsN.y)*crispN);
          rough=clamp(max(rough,.73-.076*coverN)-.08*pressN+materialN*.58,.51,1.);
  float warmN=worn.g*spillPower*circuit*(1.-.74*worn.r);
          glow+=vec3(.252,.113,.031)*mix(1.,.46,landExtra.w)*warmN*col.rgb;
          float facet=dot(normalize((-VERTEX)),painted_n);
          float glints=smoothstep(.57,.96,siteCrust.a)*smoothstep(.32,.87,facet)*crispN;
          glow+=vec3(.123,.174,.22)*glints*(1.-shadeN)*(.46+warmN);
  if(landLayers.z>.5){
    vec2 routeUV=(localP.xz-trackRect.xy)*trackRect.zw;
            vec2 roadEdge=min(routeUV,1.-routeUV);
            vec4 lanes=texture(trackBed,routeUV)*smoothstep(.0,.036,min(roadEdge.x,roadEdge.y));
            float closeUp=1.-smoothstep(7.,29.,rangeN);
            vec4 snowDetail=texture(driftPattern,windUV*6.7);
            float powder=snowDetail.b-.5;
            float salt=closeUp*powder;
            float groove=clamp(lanes.r*(.47+.86*snowDetail.b),0.,1.);
            float cutRubber=lanes.g*(.67+.68*snowDetail.b);
            float slush=clamp(.39*groove+.65*cutRubber,0.,1.);
            float tire=clamp(.32*groove+.43*cutRubber,0.,1.);
            col.rgb*=vec3(.941,.977,1.)+vec3(.295*salt);
            col.rgb*=1.-.64*lanes.b;
            col.rgb=mix(col.rgb,col.rgb*vec3(.42,.43,.46),groove);
            col.rgb=mix(col.rgb,vec3(.047,.038,.031),slush*slush*.92);
    vec3 tx=dFdx(-(-VERTEX)),tz=dFdy(-(-VERTEX));
            vec3 du=cross(tz,painted_n),dv=cross(painted_n,tx);
            float sig=dot(tx,du);
            vec3 rut=du*dFdx(tire)+dv*dFdy(tire);
            painted_n=normalize(painted_n+closeUp*(mat3(VIEW_MATRIX)*vec3(snowDetail.r-.5,0.,snowDetail.g-.5)*.27
                     +rut*(.022*sign(sig)/max(.000002,abs(sig)))));
            rough=mix(rough,.266+.17*snowDetail.b,groove);
    float beamN=(worn.g*.628+lanes.a*.465)*circuit*(1.-.71*max(worn.r,lanes.b))*(.97+.27*salt);
            vec3 tungsten=vec3(.497,.233,.058);
            glow+=tungsten*beamN*spillPower*(.42*col.rgb+groove*.024);
  }
}

if(landExtra.y>.5){
  vec3 vDig=vec3(localP.xz,scarField.w);
  float pitCut=smoothstep(.001,.097,abs(vDig.z))*(1.-smoothstep(8.,22.,length((-VERTEX))));
        if(pitCut>.001){
          vec2 xy=mat2(vec2(.831,.556),vec2(-.556,.831))*vDig.xy;
          float siteGrain=digHash(floor(xy*257.));
          float fleck=digNoise(xy*65.+siteGrain*.51);
          float chunk=digNoise(xy*vec2(16.,12.)+fleck*.66);
          float rubble=smoothstep(.48,.82,siteGrain*.18+fleck*.39+chunk*.43);
          float wall=smoothstep(.02,.16,-vDig.z)*(1.-smoothstep(.32,.456,-vDig.z));
          float pressure=sin(71.*vDig.z+3.1*sin(xy.x*9.)+.5*siteGrain);
          float blade=abs(fract(xy.x*8.+.08*sin(4.2*xy.y)+.016*siteGrain)-.5);
          float scratch=(1.-smoothstep(.023,.094,blade))*(.2+.8*chunk);
          vec3 tint=vec3(.84,.87,.91)+.27*siteGrain+.17*fleck-.26*scratch;
          tint*=1.+wall*.17*pressure;
          tint=mix(tint,vec3(.28,.186,.092),rubble*(vDig.z>0. ? .78 : .39));
          col.rgb*=mix(vec3(1.),tint,pitCut);
        }
        // Quenched soil and torn ice. The two noise scales are fixed in
        // metres, even if several rounds tear into the same shell hole.
        float iceShine=0.;
        if(max(max(scarField.xyz.x,scarField.xyz.y),scarField.xyz.z)>.001){
          vec2 groundP=vDig.xy;
          float grit=digNoise(groundP*56.);
          float chip=digNoise(groundP*13.+.37*grit);
          float clod=digNoise(groundP*4.1+chip*.52);
          float debris=smoothstep(.4,.82,grit*.19+chip*.43+clod*.38);
          float soot=clamp(scarField.xyz.x*(.88+.4*chip+.21*grit),0.,1.);
          float siteEdge=clamp(scarField.xyz.y*(.57+.8*clod),0.,1.);
          float ejecta=smoothstep(.46,.82,debris)*scarField.xyz.z;
          float split=1.-smoothstep(.018,.083,abs(chip-.47));
          vec3 tundra=mix(vec3(.014,.011,.009),vec3(.129,.073,.04),debris);
          tundra*=.76+.68*grit;
          vec3 ice=mix(vec3(.153,.249,.29),vec3(.73,.79,.81),chip);
          col.rgb=mix(col.rgb,ice,siteEdge*(.87-.43*split));
          col.rgb=mix(col.rgb,tundra,max(soot,ejecta*.83));
          iceShine=(1.-soot)*siteEdge*(.51+.4*grit);
        }
  rough=mix(rough,.258,iceShine);
}

if(landExtra.x>.5){
  vec3 snowPos=wpos;
  vec2 atSlope=(snowPos.xz-horizonRange.xy)*horizonRange.zw;
          vec4 terrain=texture(horizonField,atSlope);
          float cutoff=smoothstep(.0,.059,.5-max(abs(atSlope.x-.5),abs(atSlope.y-.5)));
          float bearing=rakingLight.x/max(.001,-rakingLight.z);
          float sunSlope=rakingLight.y/max(.001,length(rakingLight.xz));
          vec3 peaks=terrain.rgb*1.35;
          // Smooth widths include the angular diameter of the key and a
          // wider penumbra in distant, progressively mipmapped snow.
          float amount=.045+.104*smoothstep(31.,163.,length((-VERTEX)));
          vec3 loss=smoothstep(vec3(sunSlope-.019),vec3(sunSlope+amount),peaks);
          float moon=mix(loss.b,loss.g,smoothstep(.293,.503,bearing));
          float backSlope=mix(moon,loss.r,smoothstep(.521,.73,bearing))*cutoff;
          float ambient=terrain.a*cutoff;
          float distanceMix=smoothstep(12.,34.,length((-VERTEX)));
          float hillShadow=backSlope*(.69+.31*distanceMix);
          col.rgb*=vec3(1.)-vec3(.536,.454,.379)*hillShadow;
          access*=1.-.659*ambient;
          col.rgb*=1.-.103*ambient;
}

if(landExtra.z>.5){
  vec4 fleck=texture(rime,localP.xz*.647);
          vec4 mass=texture(rime,localP.xz*.158);
          vec2 coord=(localP.xz+vec2(12.,18.)+.058*(fleck.rg-.5))/24.;
          vec4 rut=texture(traffic,coord);
          vec2 lip=min(coord,1.-coord);
          float fade=smoothstep(.001,.045,min(lip.x,lip.y));
          vec2 slope=(rut.ba-.502)*fade*1.37+.25*(fleck.rg-.5)+.37*(mass.rg-.5);
          painted_n=normalize(painted_n+mat3(VIEW_MATRIX)*vec3(slope.x,0.,slope.y));
          float trod=fade*rut.r;
          float soil=smoothstep(.036,.75,fade*rut.g*(.714+fleck.b));
          vec3 ice=vec3(.365,.498,.639);
          col.rgb*=mix(vec3(1.),ice,trod)*(.685+.265*mass.b+.337*fleck.b);
          col.rgb=mix(col.rgb,vec3(.085,.077,.067)*(.617+fleck.b),.71*soil);
          rough=mix(rough,.43,trod*.8);
}

if(depotLayer>.5){
  vec2 footprint=depotLayer<1.5?(localP.xz+vec2(12.,126.))/vec2(24.,128.):
                  (depotLayer<2.5?(localP.xz+vec2(8.,6.))/16.:(localP.xz+vec2(24.,150.))/vec2(48.,154.));
   vec3 depotWear=texture(depotMask,footprint).rgb;
   if(depotLayer>2.5){
  float compressed = clamp(depotWear.g + (col.r - .61) * depotWear.g * .4, 0., 1.);
        col.rgb *= depotWear.r * mix(vec3(1.), vec3(.48,.53,.62), compressed);
        col.rgb *= mix(vec3(1.), vec3(.87,.76,.67), depotWear.b);
        rough *= 1. - .35 * compressed;
   }else{
  float wet = smoothstep(.14,.93,depotWear.g + (.6 - rough) * .28);
        col.rgb *= depotWear.r * (1. - .53 * wet);
        float depotPaint = depotWear.b * smoothstep(.1,.6,rough);
        col.rgb = mix(col.rgb, vec3(.78,.41,.048) * (.61 + rough * .34), depotPaint);
        rough = mix(rough, .145, wet);
        painted_n = normalize(mix(painted_n, flat_n, wet * .91));
   }
}

 rough=clamp(rough,.075,1.);
