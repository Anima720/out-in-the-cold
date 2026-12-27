// Local surfacing for the relay station. All dimensions are in metres.
// The gate openings, windows, instrument faces and moving leaves belong to station.js.
import { blockFinish,blockGloss,blockLighting } from './relay-room.js';
import { THREE, mulberry32 } from './core.js';
import { canvasTex } from './geom.js';
import { yardDetail } from './station-yard.js';
import { block, beam } from './industry.js';
import { sackMarkings } from './relay-bags.js';
import { crust } from './winter-crust.js';
import { snowBrush, surfaceSnow } from './north-snow.js';

const sides=[-1,1], iron=0x595e5b, dark=0x2e3637, nickel=0x898e89;

// A transparent, filtered single sheet. A cutout on two sides of a thin
// box loses whole diamonds at a distance and doubles their edges up close.
export function stationFence(){
  const map=canvasTex(384,288,(c,w,h)=>{
    c.fillStyle='black';c.fillRect(0,0,w,h);
    c.strokeStyle='rgba(255,255,255,.7)'; c.lineWidth=2.45; c.beginPath();
    for(let x=-336;x<=w+336;x+=32){
      c.moveTo(x,0); c.lineTo(x+h,h);
      c.moveTo(x,0); c.lineTo(x-h,h);
    }
    c.stroke(); c.fillStyle='white';
    for(const y of [.5,1.2,1.9,2.35]) c.fillRect(0,h*(2.42-y)/2.32-1.65,w,3.3);
  },{repeat:false,srgb:false});
  map.wrapS=THREE.RepeatWrapping;
  return new THREE.MeshBasicMaterial({
    color:0x525c61,alphaMap:map,transparent:true,opacity:.87,depthWrite:false,
    side:THREE.DoubleSide,forceSinglePass:true
  });
}

function frostGlass(panes){
  // Frost sits on the pane itself. It vanishes together with a broken pane.
  const glass=panes[0].mesh.material;
  glass.map=canvasTex(384,448,(c,w,h,r)=>{
    const g=c.createRadialGradient(192,192,36,192,192,260);
    g.addColorStop(0,'rgba(220,234,239,.29)');
    g.addColorStop(.6,'rgba(220,234,239,.4)');
    g.addColorStop(1,'rgba(247,250,255,.78)');
    c.fillStyle=g;c.fillRect(0,0,w,h);
    for(let i=0;i<1160;i++){
      const x=r()*w,y=h-r()**2*32;
      c.fillStyle='rgba(225,240,248,'+(.08+.37*r())+')';
      c.fillRect(x,y,r()*2+1,1+r()**3*16);
      if(i%3===0)c.fillRect(i%2?0:w-r()*9,r()*h,1+r()*9,2+r()**4*16);
    }
    // Needle ice feathers inward from the gasket, leaving the firing
    // aperture clear. The colour and extinction share a single sampler.
    c.strokeStyle='rgba(231,245,255,.43)';c.lineWidth=.86;c.beginPath();
    for(let i=0;i<255;i++){
      const sx=i%2?1:-1,edge=i%3!==0;
      const x=edge?(sx>0?0:w):w*r(),y=edge?h*r():h;
      const a=(edge?1.36:.13)*sx+(r()-.5)*1.26,len=7+r()**3*36;
      const dx=Math.sin(a),dy=-Math.cos(a);
      c.moveTo(x,y);c.lineTo(x+dx*len,y+dy*len);
      for(let j=1;j<=5;j++){
        const t=len*j/6,u=x+t*dx,v=y+t*dy,q=(j%2?1:-1)*.78;
        c.moveTo(u,v);c.lineTo(u+Math.sin(a+q)*len*.27,v-Math.cos(a+q)*len*.27);
      }
    }
    c.stroke();
  },{repeat:false,seed:1440});
  glass.opacity=.42; glass.roughness=.13; glass.envMapIntensity=1.41;
}

function apron(s,ground,power,builder){
  const brush=snowBrush([-43,-67,86,120],768,1024);
  const {paint,contact}=brush,r=mulberry32(6084);
  for(const [a,b,c,d,e,f,mat,tag] of s.cols){
    if(tag==='fence'||b>.06||e-b<.12||c>42||a>38||d< -38)continue;
    if(mat==='rock'){
      paint(0,(a+d)/2,(c+f)/2,(d-a)*.76,(f-c)*.76,.3,.87,0,true);
      continue;
    }
    contact((a+d)/2,(c+f)/2,(d-a)/2,(f-c)/2,e-b);
  }
  // A parked vehicle casts a short underbody shadow, not a square decal.
  paint(0,-11,-15,.93,1.88,.94,.78,.5);
  paint(3,-11.62,-14,1.23,2.05,1.57,.49,.5);
  for(const a of sides){
    paint(0,-11+a*.73,-15,.19,1.39,.33,.84,.5);
    paint(3,a*4.6,-5.06,1.42,.39,1.45,.59);
    paint(1,a*4.6,-5.2,2.06,2.68,.2,.67,0,true);
  }
  paint(1,0,5.73,3.92,3.21,.15,.81,0,true);
  paint(3,0,5.39,1.99,.72,.79,.8);

  // Worn service road from the southern gate to the fuel drums. The second
  // set comes down the north gully and stops at the parked jeep.
  function road(knots){
    const curve=new THREE.CatmullRomCurve3(knots.map(([x,z])=>new THREE.Vector3(x,0,z)));
    const line=curve.getSpacedPoints(Math.ceil(curve.getLength()/.137));
    for(let i=1;i<line.length;i++){
      const {x,z}=line[i],d=line[i].clone().sub(line[i-1]).normalize();
      const angle=Math.atan2(d.x,d.z),patch=.77+.15*Math.cos(.091*i)+.08*r();
      paint(2,x,z,1.33,.1,.53,.2*patch,angle);
      for(const side of sides){
        const band=.747*side;
        const tx=x+band*d.z,tz=z-band*d.x;
        paint(2,tx,tz,.17,.12,.154,.59*patch,angle);
        paint(0,tx,tz,.094,.115,.189,.18*patch,angle);
        if(i%2===0)paint(2,tx,tz,.143,.034,.067,.78*patch,angle+side*.28);
      }
    }
  }
  road([[.5,51],[.18,32],[-.14,24],[-1.52,19],[-5.7,13.5],[-9.63,9.33],[-11.74,5.04]]);
  road([[4,-65],[2.1,-45],[-.11,-32],[-1.02,-26],[-7.38,-20.91],[-11,-15]]);
  function trail(knots){
    let sign=1;
    for(let i=1;i<knots.length;i++){
      const [x,z]=knots[i-1],a=knots[i][0]-x,b=knots[i][1]-z;
      const length=Math.hypot(a,b),theta=Math.atan2(a,b);
      paint(2,x+a*.5,z+b*.5,.31,length*.49,.6,.24,theta);
      for(let d=0;d<length;d+=.463+r()*.245){
        sign*=-1;
        const width=sign*(.095+.056*r());
        const u=x+(a*d+b*width)/length,v=z+(b*d-a*width)/length;
        const step=theta+sign*(.085+r()*.19);
        paint(2,u,v,.058,.119,.079,.48+r()*.31,step);
        paint(0,u,v,.045,.079,.076,.14+r()*.18,step);
      }
    }
  }
  trail([[.24,23],[-.78,16.57],[.21,8.63],[-.08,5.14]]);
  trail([[-.39,6.81],[-4.9,6.45],[-9.13,6.05],[-9.02,.44]]);
  trail([[.76,6.19],[4.18,6.47],[8.69,5.49],[9.08,3.5]]);
  trail([[.44,-5.68],[.11,-7.6],[-1.23,-11.17],[-9.11,-14.51]]);
  yardDetail(builder,s,brush,power);
  surfaceSnow(ground,brush.finish(),power,'Relay station / snow');
}


// A small repeating weather layer over the scanned surfaces. Red carries
// spalls and hairline fractures, green oxidation and blue meltwater. Wrap
// brush strokes at the texel edges to keep the streaks continuous.
function winterWear(){
  return canvasTex(512,512,(c,w,h,r)=>{
    c.fillStyle='black';c.fillRect(0,0,w,h);
    c.globalCompositeOperation='lighter';
    c.lineCap='round';c.lineJoin='round';
    for(let i=0;i<112;i++){
      const x=w*r(),y=h*r(),len=19+114*r()**2,span=3+21*r()**3;
      const rust=i%4===0;
      const g=c.createLinearGradient(0,0,0,len);
      g.addColorStop(0,rust?'#00ac74':'#000066');
      g.addColorStop(.48,rust?'#004e42':'#000039');
      g.addColorStop(1,'#000000');
      const runs=Array.from({length:8},()=>[(r()-.5)*span,.5+r()*2,.27+r()*.73]);
      for(const u of [x,x+(x>w/2?-w:w)])for(const v of [y,y-h]){
        c.save();c.translate(u,v);c.fillStyle=g;
        for(const [off,size,scale] of runs)c.fillRect(off,0,size,len*scale);
        c.restore();
      }
    }
    for(let i=0;i<21;i++){
      let x=61+r()*390,y=64+r()*357;
      c.lineWidth=.38+r()*.74;c.strokeStyle='#8b0000';
      c.beginPath();c.moveTo(x,y);
      const vx=(r()-.5)*7,vy=(r()-.5)*6;
      for(let j=0;j<13;j++){
        x+=vx+5*r()-2.5;y+=vy+5*r()-2.5;
        c.lineTo(x,y);
        if(j%3===0){c.fillStyle='#6e0000';c.fillRect(x-1,y,2+r(),.4+r()*1.5);}
      }
      c.stroke();
    }
    c.fillStyle='#870000';
    for(let i=0;i<3900;i++)c.fillRect(r()*w,r()*h,.4+r()**3*2,.4+r()**2);
  },{seed:2854,srgb:false});
}

// Subtle metal oxides and rubbed edges on yard hardware and the antenna.
// Clone locally so the moving train, weapon and vehicle finishes stay intact.
function hardware(s,wear){
  const mat=s.mats.steel=s.mats.steel.clone();
  delete mat.userData.indoor;
  mat.name='Relay station / weathered steel';
  mat.onBeforeCompile=sh=>{
    sh.uniforms.winterWear={value:wear};
    sh.fragmentShader='uniform sampler2D winterWear;\n'+sh.fragmentShader
      .replace('#include <metalnessmap_fragment>',`
        #include <metalnessmap_fragment>
        vec3 scaleWear=texture2D(winterWear,vMapUv*.49).rgb;
        float oxidized=smoothstep(.12,.66,scaleWear.g+.11*scaleWear.r);
        float polish=clamp(1.87*length(fwidth(vNormal))-.078,0.,1.)
          *(1.-smoothstep(1.,9.,length(vViewPosition)))*(1.-scaleWear.b);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.162,.067,.026),oxidized*.73);
        diffuseColor.rgb+=vec3(.128,.132,.138)*polish;
        roughnessFactor=clamp(roughnessFactor+.28*oxidized-.17*polish,.26,.98);
        metalnessFactor=mix(metalnessFactor,.075,oxidized);
      `);
  };
  mat.customProgramCacheKey=()=> 'relaySteel1';
}

// Foot traffic reaches the aerial from the east stair. Wind leaves the
// clear patches on the parapet side and piles snow along the cable race.
function roofSlush(){
  const brush=snowBrush([-8.25,-5.25,16.5,10.5],512,320),r=mulberry32(2931);
  const {paint}=brush;
  for(const [x,z,hx,hz] of [[-3.5,-.5,.79,.79],[-.8,1.6,.54,.32],[4.25,-2.4,.8,.64],
      [2.6,2.7,.67,.74],[-6.2,2.6,.13,.13],[5.6,3.6,.13,.13],[-2.2,-3.9,.13,.13]]){
    paint(0,x,z,hx,hz,.66,.87);
    paint(0,x-.2,z+.42,hx,hz,.64,.55);
  }
  paint(0,1,-2.3,7,.092,.13,.73);
  for(const side of [-1,1]){
    paint(0,side*8.05,0,.25,4.91,.61,.77);
    paint(0,0,side*5.02,8.16,.14,.49,.78);
  }
  const track=knots=>{
    let side=1;
    for(let i=1;i<knots.length;i++){
      const [x,z]=knots[i-1],dx=knots[i][0]-x,dz=knots[i][1]-z;
      const length=Math.hypot(dx,dz),a=Math.atan2(dx,dz);
      paint(1,x+.5*dx,z+.5*dz,.16,length*.49,.41,.42,a);
      for(let t=.1;t<length;t+=.43+.24*r()){
        const off=(side*=-1)*(.091+.08*r()),q=a+.167*side;
        const px=x+(t*dx+off*dz)/length,pz=z+(t*dz-off*dx)/length;
        paint(2,px+.056*Math.sin(q),pz+.056*Math.cos(q),.093,.128,.05,.66+.31*r(),q,true);
        paint(2,px-.089*Math.sin(q),pz-.089*Math.cos(q),.084,.073,.05,.68+.31*r(),q,true);
        paint(3,px+.103,pz,.103,.196,.06,.47,q,true);
      }
    }
  };
  track([[8.19,-3.76],[5.1,-3.83],[1.23,-3.49],[-1.21,-3.48],[-3.79,-2.13]]);
  track([[1.26,-3.49],[.26,-1.84],[-.9,-.33],[-1.92,1.54],[-1.5,2.47],[.57,2.39]]);
  return brush.finish().map;
}

function woven(mats,wear){
  const marker=mats.hazard=new THREE.MeshStandardMaterial({
    vertexColors:true,roughness:.59,metalness:.083,emissive:0x3f240a,emissiveIntensity:.18
  });
  marker.name='Relay / worn reflective tape';
  marker.onBeforeCompile=sh=>{
    sh.uniforms.winterWear={value:wear};
    sh.vertexShader='varying vec2 vTape;\n'+sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvTape=vec2(position.x+position.z,position.y);');
    sh.fragmentShader='uniform sampler2D winterWear;varying vec2 vTape;\n'+sh.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 fray=texture2D(winterWear,vTape*1.7).rgb;
        float rub=smoothstep(.018,.35,fray.b+fray.g+fray.r);
        diffuseColor.rgb*=1.-.907*rub;
        totalEmissiveRadiance*=1.-rub;
      `);
  };
  marker.customProgramCacheKey=()=> 'relay-reflectors';
  const mat=mats.sacking,stamps=sackMarkings();
  mat.onBeforeCompile=sh=>{
    sh.uniforms.wovenIce={value:crust()};
    sh.uniforms.bagPrint={value:stamps};
    sh.vertexShader='varying vec4 vBag;\n'+sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvBag=vec4(position,normal.y);');
    sh.fragmentShader='varying vec4 vBag;uniform sampler2D wovenIce,bagPrint;\n'+sh.fragmentShader
      .replace('#include <lights_physical_fragment>',`
        vec4 fleck=texture2D(wovenIce,(vBag.xz+vBag.y*.22)*.68);
        vec4 large=texture2D(wovenIce,vBag.xz*.184+vBag.y*.07);
        float ridges=texture2D(roughnessMap,vRoughnessMapUv*1.46).g;
        float nest=step(4.,vBag.y),hBag=vBag.y-nest*4.3;
        float pile=hBag+.098*(large.b-.5)+.061*(fleck.b-.5);
        float snowLine=mix(.851,.186,nest);
        float exposed=smoothstep(snowLine-.051,snowLine+.085,pile)*smoothstep(.27,.861,vBag.w);
        float frost=.281*sin(vBag.x*15.67+vBag.z*7.11)+.156*sin(vBag.z*36.89-vBag.x*9.);
        float ice=smoothstep(.23,.856,exposed*(.723+frost+.32*fleck.b)+.128*ridges);
        float grime=smoothstep(.01,.503,hBag)+.137*sin(3.17*vBag.x);
        float n=floor(vMapUv.x);
        float ink=texture2D(bagPrint,vec2((vMapUv.x-1.)*.5,vMapUv.y)).r*min(n,1.);
        vec3 stencil=mix(vec3(.199,.239,.167),vec3(.364,.164,.104),step(2.,n));
        diffuseColor.rgb*=mix(vec3(.532,.479,.396),vec3(1.23,1.271,1.213),grime);
        diffuseColor.rgb*=mix(vec3(1.),stencil,clamp(ink*(.72+.352*fleck.b),0.,1.));
        float fray=(large.b-.48)*.433+(fleck.b-.51)*.412;
        diffuseColor.rgb*=1.+fray;
        vec3 frostColor=vec3(.57,.616,.687)*(.724+.31*ridges+fray*.85);
        diffuseColor.rgb=mix(diffuseColor.rgb,frostColor,ice);
        normal=normalize(mix(normal,nonPerturbedNormal,ice*.78)
           +mat3(viewMatrix)*vec3(fleck.r-.5,0.,fleck.g-.5)*ice*.29);
        roughnessFactor=mix(roughnessFactor,.76,ice);
        #include <lights_physical_fragment>
      `);
  };
  mat.customProgramCacheKey=()=> 'relay-woven-2';
}

// One small light mask for the operations room. The original scanned concrete,
// directional shadows and indoor daylight falloff remain active. No new lights.
function operations(s,power,wear){
  const brush=snowBrush([-8.25,-5.25,16.5,10.5],512,320);
  const {paint}=brush;
  // R contact, G warm fluorescent bounce, B monitor glow, A tracked slush.
  for(const [a,b,c,d,e,f] of s.cols){
    if(b<.08||b>.2||e<.33||a< -7.7||d>7.7||c< -4.65||f>4.65)continue;
    paint(0,(a+d)/2,(c+f)/2,(d-a)/2,(f-c)/2,.41,.75);
  }
  paint(0,-5.9,2.4,.29,.29,.35,.69);
  for(const sign of sides){
    paint(0,sign*7.84,0,.19,4.73,.66,.75);
    paint(0,0,sign*4.87,7.91,.23,.56,.68);
  }
  for(const x of [-4,0,4])paint(1,x,0,3.29,4.26,.16,.82,0,true);
  for(const z of [-1,-2.3,-3.6])paint(2,-6.41,z,2.4,1.73,.08,.97,0,true);
  paint(2,-6.63,2.27,1.97,2.26,.08,.66,0,true);
  const r=mulberry32(912);
  for(let i=0;i<28;i++){
    const t=i/28,x=-5.9*t*t,z=4.89-5.82*t;
    paint(3,x,z,.37,.28,.49,.42-t*.29);
    paint(3,x+(i%2?.13:-.13),z+.07*r(),.068,.17,.074,.81-.56*t,i*.032);
  }
  const {map,rect}=brush.finish(),roof=roofSlush();
  const mat=s.mats.concrete=s.mats.concrete.clone();
  // A global material may have gone through indoorScene already. On the
  // local clone the callback needs attaching once, after this surface pass.
  delete mat.userData.indoor;
  mat.name='Relay station / cast concrete';
  mat.onBeforeCompile=sh=>{
    sh.uniforms.relayMask={value:map};
    sh.uniforms.relayRect={value:rect};
    sh.uniforms.relayPower=power;
    sh.uniforms.roofSlush={value:roof};
    sh.uniforms.roofCrystals={value:crust()};
    sh.uniforms.watchNight=s.nightActive;
    sh.uniforms.winterWear={value:wear};
    sh.vertexShader='varying vec4 vBlock;\n'+sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvBlock=vec4(position,normal.y);');
    sh.fragmentShader=`
      varying vec4 vBlock;
      uniform sampler2D relayMask,winterWear,roofSlush,roofCrystals;
      uniform vec4 relayRect;
      uniform float relayPower,watchNight;
      `+sh.fragmentShader
      .replace('#include <map_fragment>',`
        #include <map_fragment>
        vec3 qBlock=abs(vBlock.xyz);
        float hall=step(qBlock.x,7.78)*step(qBlock.z,4.77)*step(qBlock.y,4.04);
        vec4 site=texture2D(relayMask,(vBlock.xz-relayRect.xy)*relayRect.zw)*hall;
        float baseSlab=(1.-smoothstep(.2,.62,qBlock.y))*max(0.,vBlock.w);
        float wall=hall*(1.-abs(vBlock.w));
        vec3 age=texture2D(winterWear,vMapUv*.734+vec2(.17,.03)).rgb;
        vec3 grain=texture2D(winterWear,vMapUv*1.69+vec2(.58,.32)).rgb;
        float nearBlock=1.-smoothstep(7.,31.,length(vViewPosition));
        float chip=.053*(diffuseColor.r-.34)+.011*(grain.r-age.b);
        float enamel=wall*(1.-smoothstep(1.22,1.233,qBlock.y+chip))
          *(1.-smoothstep(.19,.59,age.r+.55*grain.r));
        float band=wall*(1.-smoothstep(.021,.029,abs(qBlock.y+chip-1.299)));
        float grime=site.r*(1.-smoothstep(.12,1.04,qBlock.y));
        float vertical=1.-abs(vBlock.w);
        float damp=vertical*age.b*(1.-.68*hall);
        float bleed=vertical*age.g*(1.-.75*hall);
        float pitted=clamp(.86*age.r+.51*grain.r,0.,1.)*nearBlock;
        diffuseColor.rgb*=mix(vec3(1.025,1.,.96),vec3(.39,.615,.56),enamel);
        diffuseColor.rgb*=1.-.64*band;
        diffuseColor.rgb*=1.-.79*grime-.31*baseSlab*site.a;
        diffuseColor.rgb*=1.-.49*pitted-.24*damp;
        diffuseColor.rgb*=mix(vec3(1.),vec3(.97,.54,.31),bleed);
        ${blockFinish}
      `)
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor-.14*enamel-.43*baseSlab*site.a
          -.33*damp+.16*pitted,.36,1.);
      `)
      .replace('#include <lights_physical_fragment>',`
        ${blockGloss}
        {
          if(abs(vBlock.y-4.3)<.006 && vBlock.w>.9 && qBlock.x<8.22 && qBlock.z<5.21){
            vec2 t=(vBlock.xz-relayRect.xy)*relayRect.zw;
            vec4 crystals=texture2D(roofCrystals,vBlock.xz*.371);
            vec4 drift=texture2D(roofCrystals,mat2(.057,.1,-.125,.062)*vBlock.xz);
            vec4 marks=texture2D(roofSlush,t+.0026*(drift.rg-.5));
            vec4 trace=texture2D(roofSlush,t+vec2(.002,.0029));
            float crush=clamp(marks.g*(.596+drift.b)+marks.b*.87,0.,1.);
            float raised=(trace.b-marks.b)*.385+(trace.g-marks.g)*.201;
            vec2 slope=.377*(crystals.rg-.5)+.215*(drift.rg-.5)+raised;
            float frost=clamp(.52+.77*(drift.b-.47)+.594*(crystals.b-.49),0.,1.);
            diffuseColor.rgb=mix(vec3(.326,.39,.469),vec3(.756,.78,.784),frost);
            diffuseColor.rgb*=max(.155,1.-.61*marks.r-.54*crush+.16*marks.a+raised);
            diffuseColor.rgb*=1.-.29*smoothstep(.815,.94,crystals.a)*crush;
            normal=normalize(nonPerturbedNormal+mat3(viewMatrix)*vec3(slope.x,0.,slope.y));
            roughnessFactor=mix(.791,.398,crush);
          }else if(vertical>.74 && hall<.5){
            // Cast panels have slightly recessed anchors, a capillary
            // band at the snow line and deposits below the coping.
            vec2 panel=vec2(vBlock.x+vBlock.z,vBlock.y);
            vec2 tie=(fract(panel*vec2(.714,.943)+vec2(.17,.21))-.5)*vec2(1.4,1.06);
            float edge=.025+min(.02,fwidth(panel.y));
            float pin=(1.-smoothstep(.011,edge,length(tie)))*nearBlock;
            float tide=(1.-smoothstep(.056,.58,vBlock.y+.14*age.b-.07*grain.r))*(1.-hall);
            float leach=smoothstep(.048,.37,age.g+.11*age.b);
            float aggregate=texture2D(roughnessMap,vRoughnessMapUv*4.76).g-.6;
            diffuseColor.rgb*=1.-.58*pin-.41*tide;
            diffuseColor.rgb*=1.+.51*aggregate*nearBlock;
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.142,.069,.029),leach*.48);
            roughnessFactor=mix(roughnessFactor,.438,clamp(tide+.76*leach,0.,1.));
          }
        }
        #include <lights_physical_fragment>
      `)
      .replace('#include <aomap_fragment>',`
        #include <aomap_fragment>
        vec3 relayGlow=site.g*vec3(.31,.198,.092)+site.b*vec3(.043,.219,.203);
        float reach=smoothstep(.83,3.83,-vBlock.z);
        float bandX=abs(mod(vBlock.x-.38*(vBlock.z+4.83)+2.3,4.6)-2.3);
        float windowK=(1.-smoothstep(.43,1.55,bandX))*reach*baseSlab*hall;
        relayGlow+=vec3(.039,.081,.152)*windowK*watchNight;
        reflectedLight.indirectDiffuse+=relayGlow*relayPower*diffuseColor.rgb;
        ${blockLighting}
      `);
  };
  mat.customProgramCacheKey=()=> 'relayConcrete5';
}

function portal(b){
  // Snow hood and suspended strip light. Everything clears the sign,
  // both leaves of the blast door and the existing over-door fixture.
  block(b,0,3.746,5.671,4.837,.11,1.349,'steel',iron);
  block(b,0,3.839,5.686,4.896,.112,1.363,'snow');
  block(b,0,3.69,6.331,4.87,.167,.091,'pGrey');
  block(b,0,3.655,5.908,1.795,.113,.292,'steel',dark);
  block(b,0,3.574,5.908,1.57,.062,.181,'light');
  for(const sign of sides){
    const x=sign*2.262;
    block(b,x,3.126,5.053,.126,.951,.141,'steel',iron);
    block(b,x,3.606,5.651,.129,.185,1.23,'steel',dark);
    beam(b,[x,2.692,5.142],[x,3.566,6.081],.103,.12,'steel',iron);
    block(b,x,2.728,5.205,.22,.216,.073,'pGrey');
    block(b,sign*1.087,1.241,5.015,.093,2.233,.121,'steel',dark);
    for(const y of [.321,1.104,2.22])
      block(b,sign*1.094,y,5.102,.128,.139,.097,'steel',iron);
    block(b,sign*4.678,.291,5.034,6.317,.277,.11,'pGrey');
  }
  // A steel edge at the step. Grip bars stay below the open door.
  block(b,0,.148,5.13,1.953,.027,.152,'steel',nickel);
  for(let i=0;i<3;i++)block(b,0,.166,5.08+i*.048,1.85,.016,.019,'steel',dark);
}

function windowTrim(b,x,z,side){
  const inside=z-side*.197,out=z+side*.189;
  // Projecting snow lip, steel reveal and rubber seal. Keep the full
  // centre of each opening free when a pane breaks.
  block(b,x,2.225,out,2.283,.093,.383,'steel',iron);
  block(b,x,2.31,out+side*.031,2.326,.092,.378,'snow');
  block(b,x,.919,out,2.231,.056,.34,'pGrey');
  block(b,x,1.012,out+side*.044,2.246,.074,.353,'snow');
  block(b,x,.912,inside,2.253,.106,.318,'pGreen');
  block(b,x,.971,inside-side*.031,2.26,.056,.308,'steel',iron);
  block(b,x,2.18,inside,2.172,.073,.205,'pGreen');
  for(const k of sides){
    block(b,x+k*1.031,1.573,inside,.084,1.149,.204,'pGreen');
    block(b,x+k*1.039,1.581,out,.091,1.164,.128,'steel',iron);
    block(b,x+k*.956,.843,inside,.093,.117,.229,'steel',dark);
    for(const y of [1.152,1.993]){
      block(b,x+k*1.04,y,inside-side*.111,.109,.092,.035,'steel',dark);
      b.cyl(x+k*1.041,y,inside-side*.135,.024,.024,.025,'steel',nickel,Math.PI/2,0,0,6);
    }
  }
}


function consoles(b,h){
  // Keep bezels outside the four animated CRT faces.
  for(const z of [-3.6,-2.3,-1]){
    for(const a of sides){
      block(b,-7.059,1.351,z+a*.387,.066,.542,.047,'steel',iron);
      block(b,-7.061,1.35+a*.255,z,.071,.047,.734,'steel',iron);
    }
    block(b,-7.201,1.634,z,.342,.069,.837,'pGrey');
    block(b,-6.951,1.085,z,.149,.061,.792,'steel',dark);
    for(let i=0;i<4;i++)
      block(b,-6.925,1.128,z-.301+i*.083,.064,.037,.046,i===0?'pilot':'steel',nickel);
  }
  // A short tray around the rising cable bundle, and ceiling luminaires.
  for(const z of [1.4,2.2,3]){
    block(b,-7.213,2.304,z,.22,.112,.231,'steel',iron);
    block(b,-7.483,3.282,z-.186,.194,.148,.199,'steel',dark);
    block(b,-6.816,2.288,z,.162,.095,.71,'pGrey');
  }
  for(const x of [-4,0,4]){
    for(const a of sides){
      block(b,x+a*.485,3.919,0,.063,.152,.318,'pGrey');
      block(b,x,3.903,a*.134,.893,.063,.035,'steel',iron);
    }
  }
  // The external bearing control has a drip shield just above its scope.
  const x=-.8,z=1.994;
  block(b,x,h+1.135,1.808,1.131,.081,.239,'steel',dark);
  block(b,x,h+1.199,1.81,1.146,.064,.257,'snow');
  for(const a of sides){
    block(b,x+a*.445,h+.851,z-.058,.049,.466,.143,'steel',iron);
    block(b,x+a*.393,h+.277,z-.079,.083,.238,.095,'steel',dark);
    for(const dy of [.689,1.022])
      b.cyl(x+a*.444,h+dy,z+.027,.022,.022,.038,'steel',nickel,Math.PI/2,0,0,6);
  }
  block(b,x,h+.199,z-.053,.527,.217,.079,'steel',dark);
  for(let i=0;i<3;i++)block(b,x,h+.124+i*.063,z-.004,.475,.029,.073,'steel',iron);
}

function auxiliaries(b){
  // Generator intake and protected switchgear on the existing service face.
  block(b,-10.58,.771,1.617,1.896,1.086,.079,'steel',dark);
  for(let i=0;i<8;i++)b.boxC(-10.58,.342+i*.119,1.678,1.788,.058,.111,'steel',iron,.27,0,0,0);
  block(b,-10.58,1.472,1.621,2.477,.106,.296,'pGrey');
  block(b,-10.58,1.562,1.652,2.529,.079,.327,'snow');
  for(const a of sides){
    block(b,-9.327,.995,a*.415,.129,.72,.058,'pGrey');
    block(b,-9.328,.99+a*.332,0,.128,.053,.785,'steel',iron);
    block(b,-9.302,.807,a*.199,.098,.131,.201,'steel',nickel);
    block(b,-9.243,.827,a*.198,.058,.058,.189,'pRust');
  }
  for(const y of [1.003,1.101,1.199]){
    block(b,-9.306,y,-.063,.091,.048,.463,'steel',dark);
    block(b,-9.267,y,.251,.082,.035,.079,y>1.11?'screen':'pilot');
  }
  for(const y of [1.691,2.906])b.cyl(-11.2,y,-1,.161,.159,.129,'steel',iron,0,0,0,10);
  b.cyl(-11.2,3.192,-1,.073,.258,.171,'steel',dark,0,0,0,12);
  b.cyl(-11.2,3.241,-1,.063,.204,.15,'snow',0xffffff,0,0,0,12);

  // Small, armoured observation slot at the far gate; the whole booth is
  // hard cover. Keep the full vehicle lanes between the original posts.
  block(b,6.6,1.548,-30.16,1.82,.611,.134,'steel',iron);
  block(b,6.6,1.604,-30.065,1.563,.183,.089,'dark',0x18252b);
  block(b,6.6,1.879,-30.039,1.879,.107,.386,'steel',dark);
  block(b,6.6,1.962,-30.014,1.923,.088,.39,'snow');
  block(b,6.6,.304,-30.137,2.227,.547,.172,'pGreen');
  for(const a of sides){
    block(b,6.6+a*.644,1.599,-29.983,.092,.327,.081,'steel',iron);
    block(b,5.196*a,1.19,-30.088,.154,2.434,.171,'pGrey');
    for(let i=0;i<5;i++)block(b,5.196*a,.37+i*.433,-29.988,.148,.176,.043,'pRust');
    block(b,-15.763,1.146,10.55+a*.849,.164,2.153,.112,'pGrey');
  }
  block(b,-15.627,2.49,10.55,.499,.124,2.22,'steel',dark);
  block(b,-15.602,2.574,10.55,.533,.083,2.24,'snow');
}

export function finishStation(s,b,ground,roof){
  const power=s.stationSpill={value:0};
  s.nightActive={value:0};
  apron(s,ground,power,b);
  const wear=winterWear();
  operations(s,power,wear);
  hardware(s,wear);
  woven(s.mats,wear);
  frostGlass(s.panes);
  portal(b);
  for(const side of sides)for(const x of [-4.6,0,4.6])
    if(side<0||x!==0)windowTrim(b,x,4.85*side,side);
  consoles(b,roof);
  auxiliaries(b);
}
