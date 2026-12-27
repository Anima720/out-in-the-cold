// Artillery insert, in metres. X looks down the bore, Y is up. The carriage,
// the cradle and the recoiling mass have separate transforms. The director
// takes the shell origin directly from the moving muzzle in every shot.
import { THREE as T, mulberry32, smooth } from './core.js';
import { Skin, mount, TAU, LR, X, Y, Z, ink, seal, nickel } from './airframe-kit.js';
import { W } from './world.js';
import { TREE } from './trees.js';
import { TX } from './mats.js';
import { lunarAtlas } from './polar-light.js';
import { cloudLattice, polarSky } from './atmosphere.js';
import { alpineBackdrop } from './alpine.js';

const {sin,cos,exp,max}=Math;
const paint=0x59614c, lip=0x838970, recess=0x2c342e, steel=0x4c5557;
const ice=0xdce3e5, rubber=0x171b20, yellow=0xe8a338;
const sites=[[0,0,.448],[2.5,-6.6,.487],[4.7,-13.2,.531]];
const muzzle=4.96;

function wheel(b,s){
  const center=[0,.578,s*1.04], axis=[0,0,s];
  b.lathe(center,axis,[[-.14,.31],[-.185,.41],[-.16,.531],[-.12,.565],[.12,.565],
    [.16,.531],[.185,.41],[.14,.31],[-.14,.31]],rubber,'rubber',36,0,TAU,true);
  for(let i=0;i<34;i++)for(const side of LR){
    const angle=TAU*(i+.13*side)/34;
    const x=.562*sin(angle),y=.578+.562*cos(angle);
    b.box([x,y,center[2]+side*.078],[.063,.051,.17],i%5===0&&y>1.08?0x839099:0x22272b,
      'rubber',[0,.31*side,-angle,'ZXY']);
  }
  b.lathe(center,axis,[[-.13,0],[-.13,.312],[.174,.346],[.191,.353],[.196,.318],
    [.142,.296],[.113,.203],[.148,.148],[.182,.115],[.191,0]],
    [recess,recess,paint,lip,paint,recess,paint,lip,recess],'coat',28);
  for(const r of [.36,.434,.48])b.ring([0,.578,s*(r>.46?1.205:1.22)],axis,r,.007,0x33393d,'rubber',32);
  for(let i=0;i<8;i++){
    const angle=TAU*i/8;
    b.tube([.235*sin(angle),.578+.235*cos(angle),s*1.16],
      [.235*sin(angle),.578+.235*cos(angle),s*1.178],.046,ink,'metal',9);
    b.tube([.14*sin(angle),.578+.14*cos(angle),s*1.184],
      [.14*sin(angle),.578+.14*cos(angle),s*1.224],.021,nickel,'metal',6);
  }
  b.tube([0,.578,s*1.225],[0,.578,s*1.28],.091,steel,'metal',15,.078);
}

function splitTrail(b,s){
  const leg=(u,y=0,z=0)=>[-.38-u*3.47,.60-u*.432+y,s*(.44+u*1.36+z)];
  // Tapered box section with a flanged top, handles and a buried spade.
  const section=(u,h,w)=>[leg(u,h,w),leg(u,h,-w),leg(u,-h,-w),leg(u,-h,w)];
  const start=section(0,.178,.17),end=section(1,.091,.129);
  for(let i=0;i<4;i++){
    const j=(i+1)%4;
    b.quad(start[i],end[i],end[j],start[j],i===0?lip:paint,'coat',[[0,1,0],[0,0,-s],[0,-1,0],[0,0,s]][i]);
  }
  for(const k of LR)b.tube(leg(0,.17,k*.17),leg(1,.085,k*.13),.023,lip);
  for(const u of [.25,.74]){
    b.pipe([leg(u,.06,.16),leg(u,.06,.25),leg(u+.088,.06,.25),leg(u+.088,.06,.16)],.019,steel,'metal');
    b.tube(leg(u,-.08,.14),leg(u,.145,.14),.022,recess);
  }
  b.tube(leg(.15,.19),leg(.54,.17),.043,ice,'snow',7,.024);
  b.tube(leg(.02,-.29),leg(.45,.02),.056,steel,'metal');
  b.box(leg(1,-.078),[.137,.51,.64],steel,'coat',[0,s*.37,-.19]);
  b.box(leg(1,.168),[.15,.045,.66],lip,'metal',[0,s*.37,0]);
  b.ball(leg(1,-.155),[.49,.14,.53],ice,'snow',8,4);
  b.tube(leg(.012,-.262),leg(.012,.24),.147,paint,'coat',12);
  b.tube(leg(.012,.236),leg(.012,.27),.084,steel,'metal',8);
}

function shield(b,s){
  // Folded shield halves leave a cut-out for the elevated cradle. The outer
  // wings sweep aft above the wheels, with a hinged sight flap and rivets.
  const corners=[[.36,.89],[.37,1.88],[.53,2.076],[1.02,2.02],[1.27,1.78],[1.22,1.25],[.81,.93]];
  const p=(z,y,front=0)=>[.83-(y-1)*.22-(z-.35)*.51+front,y,z*s];
  const panel=(i,d)=>p(...corners[i%corners.length],d);
  for(let i=0;i<corners.length;i++){
    for(const f of LR)b.patch([p(.78,1.46,.026*f),panel(i,.026*f),panel(i+1,.026*f)],f>0?paint:recess,'coat',[f,0,0]);
    b.quad(panel(i,-.026),panel(i,.026),panel(i+1,.026),panel(i+1,-.026),lip,'coat',
      [0,corners[i][1]-1.44,s*(corners[i][0]-.78)]);
    b.tube(panel(i,0),panel(i+1,0),.018,i===2?ice:lip,'coat',6);
  }
  for(const z of [.51,1.035])for(let j=0;j<5;j++)
    b.ball(p(z,1.32+.14*j,.031),.019,0x9fa295,'metal',5,3);
  b.tube(p(.82,1.88,-.03),[-.26,1.07,s*.52],.042,recess);
  b.tube(p(.91,1.79,.032),p(.56,1.79,.032),.026,steel,'metal');
  b.quad(p(.55,1.77,.035),p(.94,1.77,.035),p(.94,1.53,.035),p(.55,1.53,.035),recess,'coat',X);
  b.quad(p(.56,1.75,.041),p(.92,1.75,.041),p(.92,1.56,.041),p(.56,1.56,.041),lip,'coat',X);
  b.quad(p(.51,1.31,.04),p(.98,1.31,.04),p(.98,1.36,.04),p(.51,1.36,.04),ice,'coat',X);
}

function carriage(){
  const b=new Skin();
  b.tube([0,.57,-1.06],[0,.57,1.06],.153,recess,'metal',14);
  b.pad([0,.64,0],[1.43,.44,1.37],.14,recess);
  b.lathe([0,.68,0],Y,[[0,.69],[.166,.69],[.18,.59],[.247,.59],[.26,0]],paint,'coat',24);
  b.tube([.32,.59,0],[.32,.04,0],.139,steel,'metal');
  b.tube([.32,.01,0],[.32,.105,0],.44,recess);
  for(const s of LR){
    splitTrail(b,s);wheel(b,s);shield(b,s);
    b.pad([-.03,1.126,s*.36],[.67,.66,.153],.136,paint);
    b.tube([0,1.373,s*.39],[0,1.373,s*.521],.194,recess,'coat',14);
    b.tube([0,1.373,s*.5],[0,1.373,s*.55],.135,lip,'metal',12);
    b.tube([-.68,.83,s*.488],[-.88,1.22,s*.55],.057,paint);
    b.tube([-.88,1.22,s*.51],[-.88,1.22,s*.805],.041,steel,'metal');
    const hub=[-.88,1.22,s*.8];
    b.ring(hub,Z,.188,.02,ink,'metal',20,5);
    for(let j=0;j<3;j++){
      const v=j*TAU/3;
      b.tube(hub,[-.88+.18*cos(v),1.22+.18*sin(v),s*.8],.014,lip,'metal');
    }
    b.tube([-.7,1.22,s*.8],[-.7,1.22,s*.904],.022,steel,'metal');
    b.pipe([[-.04,1.35,s*.49],[-.37,1.12,s*.58],[-.55,.88,s*.43],[-.72,1.14,s*.52]],.023,ink,'rubber');
  }
  // Panoramic sight head, rubber eyepiece and adjustment drum.
  b.tube([-.41,.94,.48],[-.4,1.85,.503],.049,steel,'metal');
  b.pad([-.4,1.81,.5],[.19,.23,.16],.026,paint);
  b.tube([-.48,1.84,.50],[-.69,1.84,.50],.058,ink,'rubber');
  b.tube([-.4,1.92,.5],[-.4,2.07,.5],.067,paint);
  b.tube([-.47,2.051,.5],[-.292,2.051,.5],.071,seal,'metal');
  return b;
}

function cradle(){
  const b=new Skin();
  b.pad([.43,-.227,0],[2.16,.204,.69],.049,paint);
  for(const s of LR){
    b.tube([-.605,-.164,s*.233],[1.68,-.164,s*.233],.092,recess,'metal',12);
    b.tube([-.829,-.164,s*.233],[.63,-.164,s*.233],.074,nickel,'metal',12);
    for(const x of [-.49,.36,1.383])b.pad([x,-.126,s*.252],[.154,.313,.139],.03,lip);
    b.tube([.19,.231,s*.109],[1.39,.231,s*.109],.089,paint,'coat',12);
    b.tube([1.381,.231,s*.109],[1.47,.231,s*.109],.085,steel,'metal',9,.071);
    b.tube([.28,.309,s*.101],[1.23,.309,s*.101],.028,ice,'snow',6,.017);
  }
  for(const x of [.23,.84,1.31])b.ring([x,0,0],X,.241,.026,lip,'metal',16);
  return b;
}

function breech(){
  const b=new Skin();
  // The breech locking block, over-centre handle and polished slide travel
  // as one piece with the tapered tube, through the fixed pair of guides.
  b.pad([-.839,0,0],[.636,.507,.583],.068,steel,'metal');
  b.pad([-1.161,0,0],[.093,.422,.446],.057,recess);
  b.tube([-1.178,0,0],[-1.231,0,0],.142,ink,'metal',16);
  b.tube([-1.22,0,0],[-1.244,0,0],.098,lip,'metal',16);
  b.pipe([[-.98,0,.263],[-.98,.04,.35],[-1.23,.22,.35],[-1.33,.22,.35]],.029,nickel,'metal');
  b.tube([-1.26,.22,.35],[-1.402,.22,.35],.044,ink,'rubber');
  b.lathe([0,0,0],X,[[-.61,.219],[.51,.214],[.62,.197],[1.59,.184],[1.79,.141],
    [3.31,.128],[3.443,.117],[4.28,.109],[4.339,.133],[4.41,.133],[4.41,.083],[3.73,.083]],
    [0x7f898b,steel,steel,paint,paint,lip,steel,steel,ink,seal,ink],'metal',26);
  for(const x of [1.506,1.573,2.15,3.19,4.265])
    b.tube([x,0,0],[x+.04,0,0],x<1.6?.19:x<3.3?.142:.125,recess,'metal',20);
  // Segmented double-baffle brake. Light passes through real side ports.
  for(const x of [4.367,4.603,4.857])
    b.lathe([x,0,0],X,[[0,.079],[0,.176],[.073,.176],[.103,.151],[.103,.079],[0,.079]],seal,'metal',22);
  for(const s of LR)b.box([4.65,.129*s,0],[.52,.078,.168],steel,'metal');
  return b;
}

function finishes(kit){
  // Reuse decoded material maps, but keep all finish changes local to this
  // inset. Shared textures, probe and tree buffers belong to the game world.
  const make=(map,key,props)=>kit.own(new T.MeshStandardMaterial({
    map:TX[map]?.map||kit.spray,normalMap:TX[map]?.normalMap||null,
    roughnessMap:TX[map]?.orm||null,roughness:.87,vertexColors:true,
    ...props,name:key
  }));
  const mats={...kit.mats,
    coat:make('steel','chipped enamel',{color:new T.Color(2.99,3.12,3.18),metalness:.23}),
    snow:make('snow','rime',{envMapIntensity:.43}),
    sand:make('burlap','burlap',{}),
    crate:make('crate','planks',{}),
    smock:make('camoRU','winter smock',{}),
  };
  return (skin,group)=>{
    const first=group.children.length;
    skin.build(group,mats,false);
    for(let j=first;j<group.children.length;j++)kit.own(group.children[j].geometry);
  };
}

function skyLight(kit,scene){
  const sunDir=new T.Vector3(.53,.34,-.85).normalize();
  const fogColor=new T.Color(0x8495ab);
  scene.fog=new T.FogExp2(fogColor,.022);
  scene.background=fogColor;
  scene.environmentIntensity=.53;
  const sun=new T.DirectionalLight(0xffd3a5,3.36);
  sun.name='Battery key';sun.position.copy(sunDir);
  const fill=new T.DirectionalLight(0xbddfff,.87);
  fill.position.set(-.38,.64,.5);
  scene.add(sun,fill,new T.HemisphereLight(0xc1dfff,0x768698,1.17));
  const uniforms={
    top:{value:new T.Color(0x293e65)},bot:{value:fogColor},sunDir:{value:sunDir},
    lattice:W.sky?.material.uniforms.lattice||{value:kit.own(cloudLattice())},
    lunar:{value:lunarAtlas()},uDawn:{value:0},uStormSky:{value:0},
    uT:{value:0},uFog:{value:.35},uPolar:{value:.65},uNight:{value:.22}
  };
  const sky=new T.Mesh(kit.own(new T.SphereGeometry(2010,24,12)),kit.own(new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms,fragmentShader:polarSky,
    vertexShader:'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }'
  })));
  sky.renderOrder=90;
  const mountains=alpineBackdrop({sky,fogColor,sunDir});
  kit.own(mountains.geometry);kit.own(mountains.material);
  mountains.material.uniforms.vis.value=.83;
  mountains.material.uniforms.night.value=.28;
  mountains.scale.y=1.31;
  scene.add(sky,mountains);
  const rnd=mulberry32(58),flakes=kit.own(new T.BufferGeometry()),points=[];
  for(let i=0;i<1910;i++)points.push(38*rnd()-18,13*rnd()-.2,48*rnd()-32);
  flakes.setAttribute('position',new T.Float32BufferAttribute(points,3));
  const flurry=new T.Points(flakes,kit.own(new T.PointsMaterial({
    size:.062,map:kit.mist,opacity:.83,depthWrite:false,transparent:true
  })));
  scene.add(flurry);
  return (t,camera)=>{
    sky.position.copy(camera.position);uniforms.uT.value=9+t;
    flurry.position.set(t*1.54,-t*1.26,t*.38);
  };
}

function relief(x,z){
  const r=Math.hypot(x,z+6);
  return smooth((r-9)/17)*(.8+1.8*sin(.22*x+.071*z)*sin(.107*x-.21*z)+.36*cos(.79*x+.6*z))
    +smooth((r-19)/83)*(8+6*sin(.16*x)*cos(.18*z));
}

function snowfield(kit,scene){
  const g=kit.own(new T.PlaneGeometry(2,2,134,134).rotateX(-Math.PI/2));
  const {position:p,uv}=g.attributes,tones=[];
  const curve=v=>v*(18+162*v**4);
  for(let i=0;i<p.count;i++){
    const x=curve(p.getX(i)),z=curve(p.getZ(i))-6;
    p.setXYZ(i,x,relief(x,z),z);uv.setXY(i,x/4,z/4);
    let shade=.86+.065*sin(x*.81+.37*z)*cos(z*.64)+.047*sin(4*z+cos(x*2));
    for(const [px,pz] of sites){
      const a=x-px,b=z-pz;
      shade*=1-.41*exp(-.28*a*a-.19*b*b);
      shade*=1-.38*exp(-.16*(a+1.34)**2-.91*(b-1.36)**2);
      for(const s of LR){
        const dz=b-s*(.38-.36*a);
        if(a<0&&a>-4.22)shade*=1-.38*exp(-8*dz*dz);
        shade*=1-.81*exp(-5*a*a-7*(b-s*1.04)**2);
        if(a<0&&a>-9)shade*=1-.16*exp(-14*(b-s*1.04)**2);
      }
    }
    tones.push(shade*.84,shade*.94,shade);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(tones,3));g.computeVertexNormals();
  const mat=kit.own(new T.MeshStandardMaterial({
    vertexColors:true,roughness:.86,envMapIntensity:.48,
    map:TX.snow?.map||kit.spray,normalMap:TX.snow?.normalMap||null,normalScale:new T.Vector2(.82,.82)
  }));
  const floor=new T.Mesh(g,mat);floor.name='Boreal snowfield';scene.add(floor);
}

function treeline(kit,scene){
  const rnd=mulberry32(145);
  // Close spruces retain every branch. The range trees share the campaign's
  // distant snow-covered crown meshes and its bark textures.
  for(let k=0;k<TREE.geo.length;k++)for(const near of [false,true]){
    const model=near?TREE.geo[k]:TREE.distant[k];
    const count=near?6:68;
    const layers=model.mat?[[model.crown,model.mat]]:[[model.crown,TREE.mat],[model.trunk,TREE.bark]];
    const meshes=layers.map(([geo,mat])=>{
      const m=kit.own(new T.InstancedMesh(geo,mat,count));
      scene.add(m);return m;
    });
    for(let i=0;i<count;i++){
      const a=(rnd()-.5)*3.71,r=near?19+9*rnd():29+53*rnd();
      const x=r*sin(a),z=-6-r*cos(a);
      const scale=(near ? .47 : .71)+rnd()*.66;
      const m=new T.Matrix4().makeRotationY(rnd()*TAU);
      m.scale(new T.Vector3(scale,scale,scale));m.setPosition(x,relief(x,z)-.25,z);
      for(const mesh of meshes)mesh.setMatrixAt(i,m);
    }
  }
}

// Bake the stationary carriage and emplacement shadows once in terrain UV
// space. The remote feed does not replace or regenerate the main shadow map.
function groundShadow(kit,model){
  const n=192,data=new Uint8Array(n*n*4);
  function stroke(ax,az,bx,bz,r,fall,opacity){
    const x0=max(0,Math.floor((6+Math.min(ax,bx)-r-fall)*n/12));
    const x1=Math.min(n,Math.ceil((6+max(ax,bx)+r+fall)*n/12));
    const z0=max(0,Math.floor((4+Math.min(az,bz)-r-fall)*n/12));
    const z1=Math.min(n,Math.ceil((4+max(az,bz)+r+fall)*n/12));
    const dx=bx-ax,dz=bz-az,inv=1/max(1e-6,dx*dx+dz*dz);
    for(let i=x0;i<x1;i++)for(let j=z0;j<z1;j++){
      const x=(i+.5)*12/n-6-ax,z=(j+.5)*12/n-4-az;
      const t=Math.min(1,max(0,(x*dx+z*dz)*inv));
      const d=Math.hypot(x-dx*t,z-dz*t);
      const id=4*((n-j-1)*n+i);
      data[id]=data[id+1]=data[id+2]=255;
      data[id+3]=max(data[id+3],opacity*(1-smooth((d-r)/fall)));
    }
  }
  stroke(-.31,.04,.28,.04,.72,.57,162);
  stroke(.42,.44,-.86,1.74,.78,.24,95);
  stroke(-.99,2.12,-1.1,4.32,.53,.19,101);
  stroke(-.72,2.89,1.06,6.31,.12,.25,61);
  for(const s of LR){
    stroke(-.28,s*1.04,.27,s*1.04,.17,.18,215);
    stroke(-.82,s*1.04+1.85,-.08,s*1.04+.28,.49,.19,112);
    stroke(-.34,s*.5,-3.85,s*1.8,.127,.144,139);
    stroke(-.7,s*.48+.89,-3.91,s*1.8+.29,.169,.135,107);
  }
  stroke(2.65,-1.89,2.65,1.81,.21,.36,162);
  stroke(-3.61,-2.42,1.92,-2.42,.19,.29,164);
  stroke(-3.36,2.41,-2.15,2.41,.27,.32,163);
  stroke(-1.36,1.69,-1.87,1.68,.16,.32,127);
  const map=kit.own(new T.DataTexture(data,n,n));
  map.minFilter=map.magFilter=T.LinearFilter;map.needsUpdate=true;
  const m=kit.own(new T.MeshBasicMaterial({map,color:0x102236,depthWrite:false,transparent:true}));
  const plane=new T.Mesh(kit.own(new T.PlaneGeometry(12,12).rotateX(-Math.PI/2)),m);
  plane.position.set(0,.006,2);plane.renderOrder=-2;model.add(plane);
}

function emplacement(){
  const b=new Skin(),rnd=mulberry32(277);
  const wall=(x,z,ax,az,n,layers)=>{
    for(let i=0;i<n;i++)for(let j=0;j<layers;j++){
      const u=.775*i+(j%2 ? .27 : 0),y=.104+.17*j;
      const p=[x+u*ax+.07*rnd(),y,z+u*az+.06*rnd()];
      const dir=[ax,0,az];
      b.lathe(p,dir,[[-.422,0],[-.406,.042,.026],[-.365,.162,.086],[-.238,.194,.11],
        [.144,.202,.124],[.351,.166,.089],[.413,.04,.032],[.414,0]],rnd()>.51?0xc5c6b7:0xa4aaa1,'sand',9,0,TAU,true);
      if(j===layers-1&&rnd()>.18)
        b.ball([p[0],y+.085,p[2]],[.176+.21*ax,.043+rnd()*.027,.168+.21*az],ice,'snow',8,4);
    }
  };
  wall(2.64,-1.79,0,1,5,3);wall(-3.39,-2.46,1,0,8,3);
  // Broken powder along the foot of each parapet, and disturbed snow at the tires.
  for(let i=0;i<29;i++){
    const side=i%2===0;
    b.ball([side?2.84+.3*rnd():rnd()*5.9-3.59,0,side?rnd()*3.36-1.56:-2.5-rnd()*.35],
      [.23+rnd()*.47,.12+rnd()*.2,.25+rnd()*.35],ice,'snow',7,3);
  }
  for(let i=0;i<14;i++){
    const z=(i%2?1:-1)*(.93+.38*rnd());
    b.ball([rnd()*1.17-.62,.019,z],[.09+.23*rnd(),.074*rnd(),.067+.1*rnd()],ice,'snow',7,3);
  }
  // Boxed stores and a hooded amber emplacement lamp.
  for(const [x,y,z] of [[-2.73,.145,2.36],[-2.81,.433,2.39],[-2.83,.146,-1.76]]){
    b.box([x,y,z],[1.16,.269,.40],0x8a9b8a,'crate');
    b.box([x,y+.13,z],[1.2,.043,.428],paint,'crate');
    for(const s of LR)b.box([x+s*.383,y,z],[.06,.31,.443],seal,'metal');
    b.box([x,y+.04,z+.21],[.24,.068,.009],0xb4b595);
  }
  b.tube([-3.68,0,-2.44],[-3.68,1.32,-2.44],.042,seal);
  b.tube([-3.68,1.21,-2.44],[-3.68,1.38,-2.44],.066,yellow,'lit');
  b.tube([-3.68,1.38,-2.44],[-3.68,1.457,-2.44],.135,steel,'metal',9,.035);
  return b;
}

// Kneeling number two. His boots and planted knee stay anchored while his
// shoulders hunch and his gloves seal the ear defenders at each report.
function crew(model,finish){
  const base=mount(model,'gunner',[-1.68,0,1.54]);
  base.rotation.y=.44;
  const legs=new Skin(),jacket=new Skin(),cloth=0xe6ecef;
  for(const s of LR){
    const knee=s<0?[.232,.154,-.17]:[.382,.467,.17];
    const boot=s<0?[-.165,.126,-.17]:[.365,.115,.17];
    legs.tube([0,.552,s*.118],knee,.138,cloth,'smock',10,.108);
    legs.tube(knee,boot,.102,0xb5c4ce,'smock',9,.087);
    legs.ball(knee,[.125,.121,.109],seal);
    legs.pad([boot[0]+.037,.096,boot[2]],[.3,.166,.164],.043,ink,'rubber');
    legs.box([boot[0]+.042,.027,boot[2]],[.315,.041,.176],rubber,'rubber');
  }
  finish(legs,base);
  const upper=mount(base,'brace',[0,.566,0]);
  jacket.lathe([0,0,0],Y,[[-.089,.19,.217],[.056,.174,.209],[.345,.178,.234],
    [.422,.181,.246],[.49,.138,.178],[.51,.109,.112]],[cloth,paint,paint,cloth,seal],'smock',12);
  jacket.pad([-.16,.261,0],[.116,.337,.35],.055,paint);
  jacket.ball([.038,.602,0],[.129,.16,.129],seal);
  jacket.ball([.045,.661,0],[.165,.14,.16],cloth,'smock',14,8);
  jacket.ball([.161,.6,0],[.068,.057,.129],0x17242d,'metal');
  jacket.box([.163,.666,0],[.093,.032,.256],recess);
  jacket.box([.197,.698,0],[.034,.091,.058],ink);
  jacket.tube([-.197,.297,-.114],[-.266,.705,-.114],.006,ink);
  for(const s of LR){
    jacket.pad([.118,.179,s*.189],[.143,.164,.106],.022,recess);
    jacket.box([.118,.228,s*.246],[.151,.047,.021],paint);
    const elbow=[.183,.214,s*.315],hand=[.034,.584,s*.174];
    jacket.ball([.02,.392,s*.228],.099,cloth,'smock');
    jacket.tube([.02,.394,s*.228],elbow,.101,cloth,'smock',10,.082);
    jacket.tube([.063,.346,s*.251],[.094,.312,s*.268],.099,0xc97a2b,'coat',10,.096);
    jacket.ball(elbow,.084,recess);
    jacket.tube(elbow,hand,.084,cloth,'smock',10,.054);
    jacket.tube([.035,.597,s*.119],[.035,.597,s*.172],.088,recess);
    jacket.ball(hand,[.071,.088,.048],ink,'rubber');
    jacket.tube([.087,.536,s*.18],[.091,.601,s*.18],.023,seal,'rubber');
  }
  finish(jacket,upper);
}

function frame(camera,t,shock){
  const p=camera.position,aim=new T.Vector3();
  let fov;
  if(t<.56){
    const u=t/.56;
    p.set(16.7-2.01*u,5.57-.63*u,11.5-.75*u);
    aim.set(2.06,1.48,-5.14);
    fov=32.4-1.21*u;
  }else if(t<1.12){
    const u=(t-.56)/.56;
    p.set(3.56-.72*u,1.55-.31*u,8.63-.55*u);
    aim.set(2.03,2.42,.03);fov=41.5+.37*u;
  }else if(t<2.102){
    const u=(t-1.12)/.982;
    p.set(8.75+2.15*u,2.9-.78*u,.99-1.15*u);
    aim.set(4.91+1.85*u,2.54,-7.81-2.15*u);fov=43.7-4.9*u;
  }else{
    const u=(t-2.102)/1.618;
    p.set(9.62+2.4*u,1.035+2.75*u,9.83-.34*u);
    aim.set(2.77+1.65*u,2.22,-4.41-1.23*u);fov=30.5+3*u;
  }
  p.y+=.083*shock*sin(89*t);p.x+=.05*shock*cos(67*t);
  camera.lookAt(aim);camera.rotateZ(.009*shock*sin(79*t));
  camera.aspect=16/9;camera.near=.08;camera.far=2320;camera.fov=fov;
  camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
}

export function howitzers(kit,scene,camera){
  const finish=finishes(kit),sky=skyLight(kit,scene);
  snowfield(kit,scene);treeline(kit,scene);
  const model=new T.Group();
  finish(carriage(),model);finish(emplacement(),model);
  crew(model,finish);groundShadow(kit,model);
  kit.halo(model,[-3.68,1.292,-2.44],0xff9d44,.92,.52);
  const saddle=mount(model,'elevation',[0,1.373,0]);
  finish(cradle(),saddle);
  const slide=mount(saddle,'recoil');
  finish(breech(),slide);
  const guns=sites.map(([x,z],i)=>{
    const gun=model.clone();
    gun.name='Field howitzer '+(i+1);
    gun.position.set(x,0,z);scene.add(gun);
    const operator=gun.getObjectByName('gunner');
    operator.rotation.y=.44-.14*i;
    operator.position.x-=.09*i;
    // Painted recognition bands go with their barrel through recoil.
    const bands=new Skin();
    for(let j=0;j<=i;j++){
      const u=3.52+j*.094;
      bands.tube([u,0,0],[u+.05,0,0],.118,0xdedac1,'coat',20,.118,false);
    }
    finish(bands,gun.getObjectByName('recoil'));
    return {saddle:gun.getObjectByName('elevation'),slide:gun.getObjectByName('recoil'),
      brace:gun.getObjectByName('brace')};
  });
  const origins=sites.map(()=>({pos:new T.Vector3(),dir:new T.Vector3()}));
  function pose(t){
    let shock=0;
    guns.forEach(({saddle,slide,brace},i)=>{
      const offset=t-(.75+i*.52);
      const age=max(0,offset%1.56);
      const recoil=smooth(age/.061)*(1-smooth((age-.064)/.53));
      const vibration=sin(age*61)*exp(-12*age);
      shock=max(shock,smooth(age/.023)*exp(-9*age));
      const lead=offset>1.12?offset-1.56:offset;
      brace.rotation.z=-.24-.34*smooth((lead+.31)/.29)*(1-smooth((lead-.09)/.54))-.025*sin(4*t+i);
      saddle.rotation.z=sites[i][2]+.013*vibration;
      saddle.position.y=1.373-.024*recoil;
      slide.position.x=-.66*recoil;
      slide.updateWorldMatrix(true,false);
      origins[i].pos.set(muzzle,0,0).applyMatrix4(slide.matrixWorld);
      origins[i].dir.set(1,0,0).transformDirection(slide.matrixWorld);
    });
    frame(camera,t,shock);sky(t,camera);return origins;
  }
  return {pose};
}
