// Original naval air group. Metres, +X starboard, +Y up, -Z flight.
import { THREE as T, clamp, smooth } from './core.js';
import { belly,finishHull,gunshipTrim } from './flight-plates.js';
import { shaft } from './light-shaft.js';
import { launchPilot, launchGear, dorsalPanels } from './wing-flightline.js';
import { Skin, mount, TAU, LR, X, Y, Z, add, mid, times, ink, seal, rim, nickel } from './airframe-kit.js';
import { shell, foil, fin, stencil27 } from './wing-kit.js';

const paint=0x98acb7, silver=0xc6d2d6, blue=0x194759, stripe=0xf3b444, tyre=0x171d22;
const white=0xe4f1ed;

function pilot(b,x,y,z,scale=1){
  const p=(dx,dy,dz)=>[x+scale*dx,y+scale*dy,z+scale*dz];
  const dims=(a,b,c)=>[a*scale,b*scale,c*scale];
  b.pad(p(0,-.2,.22),dims(.55,1.02,.19),.06,ink);
  b.pad(p(0,.22,.17),dims(.42,.25,.26),.07,seal);
  b.ball(p(0,-.33,0),dims(.32,.33,.22),0x434d43);
  b.ball(p(0,.02,0),dims(.174,.196,.187),silver,'coat',14,9);
  b.ball(p(0,.046,-.083),dims(.165,.117,.153),0x0e232d,'metal',14,7);
  b.ball(p(0,-.069,-.17),dims(.08,.071,.081),rim);
  b.pipe([p(0,-.09,-.215),p(.046,-.207,-.319),p(.21,-.305,-.27)],.019*scale,seal);
  for(const d of LR){
    b.ball(p(.162*d,.005,0),dims(.041,.095,.072),seal);
    b.tube(p(.2*d,-.21,.02),p(.235*d,-.45,-.27),.092*scale,0x556059,'coat',8,.068*scale);
    b.tube(p(.167*d,-.19,-.108),p(.075*d,-.48,-.217),.028*scale,0xb49f73);
  }
}

function fighterCockpit(b,detail){
  const rings=[[-6.81,.54,.121,.02],[-6.24,.69,.451,.305],[-5.86,.75,.536,.511],
    [-5.38,.8,.586,.716],[-4.74,.85,.609,.765],[-4.05,.88,.591,.61],[-3.34,.9,.517,.36],[-2.89,.93,.381,.086]];
  const n=detail?30:16;
  const roof=rings.map(([z,y,w,h])=>Array.from({length:n+1},(_,i)=>{
    const a=Math.PI*i/n;
    return [w*Math.cos(a),y+h*Math.sin(a),z];
  }));
  // Smooth the launch close-up along the frame stations as well as
  // around the canopy. Original stations locate the metal surrounds.
  let sections=roof;
  if(detail){
    sections=Array.from({length:(roof.length-1)*4+1},()=>[]);
    for(let i=0;i<=n;i++){
      const line=new T.CatmullRomCurve3(roof.map(row=>new T.Vector3(...row[i])));
      line.getPoints(sections.length-1).forEach((v,j)=>sections[j].push(v.toArray()));
    }
  }
  for(let j=1;j<sections.length;j++)for(let i=0;i<n;i++){
    const a=sections[j-1],d=sections[j];
    const norm=k=>{
      const x=Math.cos(Math.PI*k/n),y=Math.sin(Math.PI*k/n);
      const slope=detail?((a[k][0]-d[k][0])*x+(a[k][1]-d[k][1])*y)/(d[k][2]-a[k][2]):0;
      const size=Math.hypot(1,slope);
      return [x/size,y/size,slope/size];
    };
    b.quad(a[i],d[i],d[i+1],a[i+1],0x5a8898,'pane',[norm(i),norm(i),norm(i+1),norm(i+1)]);
  }
  for(const j of [1,2,6,7])b.pipe(roof[j],j===2?.04:.029,j===2?ink:rim);
  for(const i of [0,n])b.pipe(roof.map(row=>row[i]),.055,seal);
  b.pad([0,.711,-5.02],[1.02,.18,2.23],.052,seal);
  if(!detail)pilot(b,0,1.152,-4.99,1.08);
  b.pad([0,.896,-5.65],[.68,.254,.342],.064,ink);
  b.box([0,1.11,-5.88],[.269,.16,.02],0x44d4ae,'pane',[-.47,0,0]);
  for(const s of LR){
    b.box([s*.524,.932,-4.976],[.042,.096,.23],rim);
    b.tube([s*.442,.853,-4.168],[s*.36,1.008,-4.201],.016,stripe);
    // Coaming and fairing below the clear bubble, including the instrument
    // tray at its base. The cockpit sits above the rounded centre section.
    for(let j=1;j<rings.length;j++){
      const top=k=>[s*rings[k][2],rings[k][1],rings[k][0]];
      const foot=k=>add(top(k),[.036*s,-.276,0]);
      b.quad(top(j-1),top(j),foot(j),foot(j-1),0x5e727b,'coat',[s,0,0]);
    }
    for(let j=0;j<8;j++){
      const u=j/7;
      b.ball([s*(.587+.023*u),.684+.049*u,-5.366+.624*u],.012,nickel,'metal',5,3);
    }
  }
}

function panelWork(b,s){
  // Registration, service panels, ventilation slots and ejection warning.
  // Align the stencil baseline with the taper rather than the world axis.
  const side=[s,0,0],point=(y,z)=>[s*(.818+.097*(z+4.69)),y,z];
  stencil27(b,point(.199,-4.867),[-.097,0,-s],Y,.359,blue);
  b.patch([point(.409,-5.37),point(.422,-5.658),point(.178,-5.507)],0xc04626,'coat',side);
  b.patch([add(point(.383,-5.423),X,.006*s),add(point(.388,-5.605),X,.006*s),add(point(.233,-5.51),X,.006*s)],yellowMark,'coat',side);
  b.tube(point(.129,-5.729),point(.129,-5.34),.011,ink,'coat',4);
  for(let i=0;i<4;i++){
    const z=-4.292+i*.065;
    b.tube(point(.361,z),point(.168,z-.06),.018,rim,'coat',5);
  }
  for(const [z,y,w,h] of [[-7.61,.07,.491,.441],[-6.838,.119,.621,.572],
    [-4.74,.137,.801,.672],[-3.652,.126,.945,.785]]){
    const curve=[];
    for(let i=0;i<=15;i++){
      const a=Math.PI*i/15;
      curve.push([s*w*Math.sin(a),y+h*Math.cos(a),z]);
    }
    b.pipe(curve,.009,0x556977,'coat',4);
  }
  // Access hatches on the nacelle and folded wing mechanism.
  for(const z of [-.746,1.496,3.667]){
    const w=z<2?.701:.677;
    const line=[];
    for(let i=0;i<=10;i++){
      const a=Math.PI*i/10;
      line.push([s*(1.232+w*Math.sin(a)),(z<2?.798:.738)*Math.cos(a)-.017,z]);
    }
    b.pipe(line,.012,0x657884,'coat',4);
  }
  for(let j=0;j<7;j++){
    const z=3.589+.112*j;
    b.tube([s*1.773,.481,z],[s*1.889,.184,z],.024,0x394d55,'metal',4);
  }
  b.pipe([[s*1.76,.499,2.02],[s*1.841,.321,2.077],[s*1.883,.235,2.903],
    [s*1.821,.362,3.201],[s*1.75,.495,3.156],[s*1.76,.499,2.02]],.012,rim,'coat',4);
  for(const z of [2.12,2.84])b.tube([s*1.803,.439,z],[s*1.874,.274,z],.023,nickel,'metal',5);
}
const yellowMark=0xfbb737;

function fighterWings(b,s){
  foil(b,s,[[.64,.071,-5.46,3.56,.27],[1.96,.072,-1.83,3.44,.217],
    [4.63,.078,.632,3.713,.129],[6.88,.127,2.32,3.93,.078]],paint,silver,0x617889);
  foil(b,s,[[1.653,.072,4.594,6.23,.134],[2.074,-.021,4.924,7.014,.1],
    [4.476,-.35,6.46,7.749,.063]],0x8499a5,paint,rim);
  // Wing folds, outboard control linkage, flap seams and tip rails.
  for(const y of [.137,-.045]){
    b.tube([s*2.13,y,2.745],[s*6.72,y+.032,3.559],.022,0x51606b);
    b.tube([s*4.635,y,.647],[s*4.635,y,3.704],.017,seal);
  }
  for(const z of [1.21,2.76,3.403])b.box([s*4.63,.181,z],[.157,.072,.208],rim);
  for(const dx of [0,.365]){
    const o=dx?blue:stripe;
    b.quad([s*(5.73+dx),.209,1.982+dx*.71],[s*(5.97+dx),.209,2.149+dx*.71],
      [s*(5.97+dx),.189,3.756],[s*(5.73+dx),.184,3.724],o,'coat',Y);
  }
  b.box([s*6.863,.122,3.145],[.129,.179,2.031],rim);
  b.tube([s*6.95,.127,1.196],[s*6.95,.127,4.043],.062,silver);
  b.tube([s*6.95,.127,1.196],[s*6.95,.127,.768],.061,seal,'metal',8,.017);
  for(const z of [1.913,3.924])b.box([s*6.95,.127,z],[.246,.304,.187],silver);
  // Canted fins with a sea-blue squadron band and two swept flashes.
  const a=[s*1.234,.32,2.6],z=[s*1.234,.32,6.834],q=[s*2.27,3.475,7.152],p=[s*2.27,3.475,5.981];
  fin(b,s,a,z,q,p,.082,0x7b929e,blue);
  const at=(v,u,side)=>add(mid(mid(a,p,v),mid(z,q,v),u),X,side*.092);
  for(const side of LR){
    const panel=(v,x,v2,x2,c)=>b.quad(at(v,x,side),at(v,x2,side),at(v2,x2,side),at(v2,x,side),c,'coat',[side,0,0]);
    panel(.71,0,1,1,blue);panel(.61,0,.693,1,stripe);
    panel(.12,.77,.596,.791,seal);
    for(const u of [.156,.36]){
      b.quad(at(.268,u,side),at(.268,u+.095,side),at(.558,u+.211,side),at(.558,u+.116,side),white,'coat',[side,0,0]);
    }
  }
  b.tube([s*2.27,3.475,6.041],[s*2.27,3.477,7.39],.057,ink);
  // Shoulder intake with recessed mouth, splitter and boundary-layer slots.
  const x=s*1.23;
  shell(b,[[-2.945,-.18,.514,.554],[-2.745,-.164,.61,.628],[-1.37,-.089,.668,.787],
    [1.241,-.014,.704,.803],[4.66,.017,.655,.687],[6.23,.027,.546,.579]],paint,silver,12,x);
  b.tube([x,-.18,-2.947],[x,-.18,-2.978],.503,0x0d191d,'rubber',12);
  b.tube([x,-.18,-2.976],[x,-.18,-2.982],.377,0x172a32,'rubber',12);
  b.box([s*.826,-.114,-2.846],[.058,1.08,.571],rim);
  for(let i=0;i<5;i++)b.box([s*1.777,.123,-2.788+i*.095],[.063,.29,.029],seal,'coat',[.28,0,0]);
  for(const dx of [2.72,4.14]){
    b.box([s*dx,-.26,1.538],[.126,.39,1.379],0x8b9aa0);
    b.box([s*dx,-.449,1.411],[.175,.101,1.63],rim);
  }
}

function nozzle(b,s){
  const origin=[s*1.23,.027,0];
  b.lathe(origin,Z,[[5.75,.566],[5.92,.616],[6.08,.618],[6.275,.567],[6.321,.572],
    [6.965,.474],[7.018,.482],[7.064,.442],[6.687,.39],[6.646,0]],
    [seal,0x5b6267,nickel,ink,0x414851,rim,0x786b5f,0x6d4530,ink],'metal',24);
  for(let i=0;i<16;i++){
    const a=TAU*i/16,d=[Math.sin(a),Math.cos(a),0];
    b.tube(add(add(origin,Z,6.31),d,.573),add(add(origin,Z,7.013),d,.48),.016,rim,'metal',4);
  }
  b.ring(add(origin,Z,6.877),Z,.355,.028,0xff8147,'lit',16);
  b.tube(add(origin,Z,6.733),add(origin,Z,6.744),.39,0xfb7031,'lit',20);
}

function landingGear(kit,root){
  const legs=[];
  for(const side of [0,-1,1]){
    const front=side===0,x=1.392*side,z=front?-4.609:1.665,y=front?-.58:-.496;
    const parent=mount(root,front?'tow link':'carrier strut',[x,y,z]);
    const b=new Skin(),wheel=[side*.41,-2.09-y+(front?.291:.408),0];
    b.tube([0,0,0],wheel,.072,nickel,'metal',10);
    b.tube([0,.09,0],mid([0,0,0],wheel,.565),.104,silver,'coat');
    b.tube([side*.24,-.09,.671],mid([0,0,0],wheel,.739),.044,rim);
    b.tube(add(wheel,Y,.186),add(wheel,Y,.351),.091,seal);
    const r=front ? .291 : .408;
    const axle=mount(parent,front?'twin nose wheels':'main wheel',wheel),wheels=new Skin();
    let link=null;
    for(const v of front?[-.12,.12]:[side*.118]){
      const o=[v,0,0];
      wheels.ring(o,X,r*.71,r*.29,tyre,'rubber',24,9);
      wheels.tube(add(o,X,-r*.292),add(o,X,r*.292),r*.534,rim,'metal',16);
      wheels.tube(add(o,X,-r*.308),add(o,X,r*.308),r*.32,nickel,'metal',14);
      if(!front)for(let j=0;j<8;j++){
        const a=TAU*j/8;
        wheels.ball(add(o,[side*.124,.172*Math.sin(a),.172*Math.cos(a)]),.032,seal,'metal',6,4);
      }
    }
    if(front){
      link=mount(parent,'launch bar',add(wheel,Y,.079));
      const bar=new Skin();launchGear(b,wheels,bar);kit.finish(bar,link,true);
      b.box([.169,-.354,0],[.061,.833,.502],silver);
      b.ball([-.121,-.53,-.12],.059,0xfff5dc,'lit');
    } else b.box([side*.551,-.42,.029],[.07,.798,.592],silver,'coat',[0,0,side*.27]);
    kit.finish(wheels,axle,true);kit.finish(b,parent,true);legs.push({parent,side,axle,r,link});
  }
  return (amount,rolling)=>{
    for(const {parent,side,axle,r,link} of legs){
      axle.rotation.x=-rolling/r;
      if(link)link.rotation.x=1.289*smooth((rolling-96.73)/14.771);
      parent.visible=amount<.986;
      parent.rotation.z=side*1.423*amount;
      parent.rotation.x=side?-.48*amount:-1.494*amount;
      parent.position.y=(side?-.496:-.58)+.23*amount;
    }
  };
}

function jetPlume(kit,root,film){
  const g=kit.own(new T.CylinderGeometry(.455,film ? .097 : .026,1,16,film?39:10,true).translate(0,-.5,0).rotateX(-Math.PI/2));
  const mat=kit.own(new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{tick:{value:0},burn:{value:0}},
    vertexShader:[
      'varying vec2 tex;varying float edge;',
      'uniform float tick,burn;',
      'void main(){tex=uv;vec3 a=position;',
      film?'a.xy*=1.+.18*sin(33.*a.z-tick*1.35)*smoothstep(.003,.162,a.z);a.x+=.047*sin(18.*a.z-tick*9.3)*a.z;':'',
      'vec4 v=modelViewMatrix*vec4(a,1.);',
      ' edge=abs(dot(normalize(-v.xyz),normalize(normalMatrix*normal)));',
      ' gl_Position=projectionMatrix*v;}'
    ].join('\n'),
    fragmentShader:[
      'varying vec2 tex;varying float edge;uniform float tick,burn;',
      'void main(){',
      'float z=1.-tex.y, cell=pow(.5+.5*cos(29.*z+1.4*sin(z*13.-tick*8.)),3.);',
      'float flicker=.86+.14*sin(50.26548*tex.x+z*27.-tick*31.);',
      'vec3 c=mix(vec3(1.,.324,.076),vec3(.167,.249,.913),smoothstep(.07,.48,z));',
      'float strength=(.151+.629*cell)*(.28+.72*smoothstep(.008,.57,edge));',
      film?'c=mix(vec3(1.,.327,.071),vec3(.13,.247,1.),smoothstep(.11,.431,z));c+=vec3(.77,.59,.67)*cell;':'',
      film?'strength=(.272+.914*cell)*(.17+.83*smoothstep(.002,.396,edge));':'',
      'gl_FragColor=vec4(c,burn*flicker*strength*pow(max(0.,1.-z),.91));',
      '#include <tonemapping_fragment>','#include <colorspace_fragment>','}'
    ].join('\n')
  }));
  const jets=[],halos=[];
  for(const s of LR){
    const p=[s*1.23,.027,7.03],m=new T.Mesh(g,mat);
    m.position.fromArray(p);m.name='afterburner';root.add(m);jets.push(m);
    halos.push(kit.halo(root,add(p,Z,.32),0xff7c37,2.95));
  }
  return (time,power)=>{
    mat.uniforms.tick.value=time;mat.uniforms.burn.value=power;
    for(let i=0;i<2;i++){
      jets[i].scale.z=.23+power*((film?5.27:4.11)+.24*Math.sin(time*46+i));
      halos[i].material.opacity=.063+.679*power;
    }
  };
}

export function buildJet(kit,{gear=false,staticModel=false}={}){
  const root=new T.Group(),b=new Skin();
  root.name='27 • deck strike aircraft';
  shell(b,[[-9.384,-.011,.014,.015],[-8.59,.017,.266,.262],[-7.638,.07,.486,.436],
    [-6.89,.114,.609,.564],[-5.79,.121,.696,.628],[-4.74,.137,.792,.667],
    [-3.64,.129,.941,.781],[-2.836,.084,1.114,.862],[-1.44,.014,1.322,.964],
    [1.57,-.032,1.552,.98],[3.562,-.012,1.45,.756],[5.538,.041,1.312,.48],
    [6.666,.129,.756,.294],[7.261,.117,.071,.076]],
    [rim,rim,0x7b8d97,paint,paint,paint,paint,paint,paint,paint,paint,paint,paint],
    [rim,rim,0x788891,silver,silver,silver,silver,silver,silver,silver,silver,silver,silver],20);
  fighterCockpit(b,true);
  const look=launchPilot(kit,root,b);
  dorsalPanels(b);
  b.tube([0,-.011,-9.365],[0,-.011,-9.772],.023,nickel,'metal',6,.006);
  b.tube([0,-.61,3.743],[0,-.294,6.788],.056,ink);
  b.tube([-.157,-.264,6.811],[.157,-.264,6.811],.067,seal);
  b.box([0,-.911,.312],[.163,.184,2.03],rim);
  for(const s of LR){
    fighterWings(b,s);nozzle(b,s);
    panelWork(b,s);belly(b,s,gear);
    b.ball([s*6.944,.19,2.508],.064,s<0?0xff2520:0x37ffa3,'lit');
    if(!gear){
      kit.halo(root,[s*6.995,-.074,2.508],s<0?0xff2516:0x47ffad,1.631);
      b.tube([s*4.744,-.089,3.467],[s*6.114,-.046,3.699],.034,0x79eafa,'lit',5);
    }
    b.tube([s*.655,.048,-6.131],[s*.828,-.148,-4.429],.041,blue);
    b.tube([s*.715,-.037,-5.214],[s*.747,-.086,-5.042],.042,stripe);
    b.tube([s*.594,.452,-6.161],[s*.842,.489,-6.459],.027,rim);
  }
  finishHull(b,root,kit,gear?'launch':'strike');
  // Rigid parts and their buffers can fly again in the closing formation.
  // Keep the exhaust, rotating beacon and weapons off this attachment list.
  const skin=gear?null:root.children.slice();
  const tuck=gear?landingGear(kit,root):null;
  const flares=staticModel?null:jetPlume(kit,root,gear);
  if(gear&&!staticModel)for(const s of LR){
    kit.halo(root,[s*6.953,.202,2.514],s<0?0xff2516:0x47ffad,1.367,.797);
  }
  const beacon=staticModel?null:kit.halo(root,[0,.944,.51],0xff3718,1.54);
  const stores=[];
  const bomb=new Skin();
  bomb.lathe([0,0,0],Z,[[-1.47,.006],[-1.32,.119],[-1.051,.188],[-.976,.191],
    [.847,.191],[1.366,.119],[1.43,.12],[1.431,.001]],[rim,0x525b50,stripe,0x525b50,0x40483c,rim,seal],'coat',10);
  for(const rot of [0,Math.PI/2])bomb.box([0,0,1.15],[.064,.607,.436],rim,'coat',[0,0,rot]);
  const store=kit.finish(bomb,new T.Group());
  for(const x of [-4.14,4.14,-2.72,2.72,0]){
    const load=store.clone();
    load.name='live store';
    load.position.set(x,x===0?-1.135:-.658,x===0?.01:1.308);
    root.add(load);stores.push(load);
  }
  function animate(t,power=1,retract=0,rolling=0){
    look?.(t);
    tuck?.(smooth(retract),rolling);
    flares?.(t,clamp(power,0,1));
    if(beacon)beacon.visible=(t%1.04)<.113;
  }
  return {root,stores,animate,skin};
}

export function buildWingman(kit,leader,number){
  const root=new T.Group();root.name=number+' • ridge wingman';
  for(const part of leader.skin)root.add(part.clone(true));
  const plume=jetPlume(kit,root,false),beacon=kit.halo(root,[0,.944,.51],0xff3718,1.54);
  return {root,animate(t,power){
    plume(t,power);
    beacon.visible=t%1.04<.113;
  }};
}

function rotor(kit,parent,tail=false){
  const group=mount(parent,tail?'tail rotor':'main rotor',tail?[-.237,1.034,7.935]:[0,2.019,.38]);
  const b=new Skin(),axis=tail?X:Y,r=tail?1.366:7.602;
  b.tube(times(axis,-.128),times(axis,.144),tail?.157:.329,seal,'metal',10);
  for(let i=0;i<4;i++){
    const a=TAU*i/4;
    const pt=(s,w=0,f=0)=>{
      const x=r*s*Math.cos(a+f)-w*Math.sin(a+f);
      const z=r*s*Math.sin(a+f)+w*Math.cos(a+f);
      return tail?[0,x,z]:[x,s*s*.226,z];
    };
    const width=tail?.087:.194;
    b.tube(pt(.014),pt(.151),tail?.049:.087,rim,'metal',6);
    if(!tail)b.tube(pt(.065,-.184),pt(.161,-.136),.053,nickel,'metal',6);
    for(const [u,v,c] of [[.13,.916,ink],[.916,.95,silver],[.95,1,stripe]]){
      b.quad(pt(u,width),pt(v,width),pt(v,-width),pt(u,-width),c,'rotor');
      for(let j=-2;j<2;j++){
        const f=tail?.144:.104;
        b.quad(pt(u,0,f*j),pt(v,0,f*j),pt(v,0,f*(j+1)),pt(u,0,f*(j+1)),c,'smear');
      }
    }
  }
  return kit.finish(b,group);
}

function gunshipCockpit(b){
  for(const [z,y] of [[-3.289,.156],[-1.728,.649]]){
    const glass=[
      [-.896,.031,.37],[-.327,.893,.524],[.361,.942,.537],[.77,.838,.584]
    ].map(([dz,dy,x])=>[x,dy+y,z+dz]);
    const base=[.682,y-.163,z+.751],a=[.582,y-.158,z-.844];
    for(const s of LR){
      const side=p=>[s*p[0],p[1],p[2]],line=glass.map(side),low=side(a),end=side(base);
      const fill=[low,side([.672,y-.124,z-.327]),side([.682,y-.127,z+.361]),end];
      b.pipe([...line,end,low,line[0]],.049,rim);
      for(let j=1;j<line.length;j++){
        b.quad(fill[j-1],line[j-1],line[j],fill[j],0x345b68,'pane',[s,0,0]);
        if(s>0){
          const p=line[j-1],q=line[j];
          b.quad([-p[0],p[1],p[2]],p,q,[-q[0],q[1],q[2]],j===1?0x4e7583:blue,j===1?'pane':'coat',[0,1,-1]);
        }
      }
    }
    for(const [x,h,p] of glass)b.tube([-x,h,p],[x,h,p],.039,seal);
    pilot(b,0,y+.541,z+.042,1.038);
  }
}

export function buildGunship(kit){
  const root=new T.Group(),b=new Skin();
  root.name='27 • naval gunship';
  const fuselage=0x526f78,bottom=0x85969b;
  shell(b,[[-4.949,-.55,.09,.116],[-4.42,-.472,.51,.429],[-3.952,-.431,.663,.565],
    [-2.88,-.411,.706,.614],[-2.345,-.248,.762,.681],[-1.084,-.071,.92,.757],
    [-.481,.201,1.069,1.103],[.871,.146,1.053,1.081],[1.936,.216,.802,.783],
    [2.89,.261,.498,.517],[6.974,.443,.213,.262],[8.365,.566,.126,.174]],fuselage,bottom,12);
  gunshipCockpit(b);
  // Raised exhaust modules, rotor gearbox, stub wings and outboard pods.
  b.pad([0,1.176,.572],[1.145,.488,1.785],.181,blue);
  b.tube([0,1.213,.38],[0,2.067,.38],.149,nickel,'metal');
  b.tube([0,1.492,.38],[0,1.626,.38],.361,seal,'metal');
  b.tube([0,2.036,.38],[0,2.409,.38],.098,seal,'metal');
  b.ball([0,2.448,.38],[.518,.265,.511],blue);
  for(const s of LR){
    gunshipTrim(b,s);
    const x=1.013*s;
    b.lathe([x,.658,0],Z,[[-.761,.005],[-.76,.341],[-.482,.449],[1.353,.493],
      [1.468,.399],[1.985,.319],[2.015,.268],[1.874,.006]],[ink,rim,fuselage,rim,seal,nickel,ink],'coat',10);
    b.tube([x,.657,-.791],[x,.657,-.834],.309,ink);
    b.ring([x,.657,-.802],Z,.335,.035,rim,'metal');
    foil(b,s,[[.737,.165,-.908,.788,.126],[3.098,-.236,-.385,.636,.071]],blue,bottom);
    for(const dx of [1.649,2.687]){
      const t=dx*s;
      b.box([t,-.274,.093],[.124,.592,.707],rim);
      b.tube([t,-.494,-1.22],[t,-.494,.817],.247,0x4b5a54,'coat',10);
      b.tube([t,-.494,-1.282],[t,-.494,-1.217],.248,seal,'metal',10);
      for(let i=0;i<=6;i++){
        const q=i?TAU*i/6:0,offset=i?.143:0;
        b.tube([t+offset*Math.cos(q),-.494+offset*Math.sin(q),-1.286],
          [t+offset*Math.cos(q),-.494+offset*Math.sin(q),-1.298],.048,ink,'rubber',5);
      }
    }
    b.tube([s*.675,-.412,-1.36],[s*1.242,-1.347,-1.662],.076,rim);
    b.tube([s*.612,-.694,-.778],[s*1.242,-1.347,-1.662],.046,seal);
    b.ring([s*1.269,-1.35,-1.666],X,.253,.101,tyre,'rubber');
    b.tube([s*1.101,-1.35,-1.666],[s*1.38,-1.35,-1.666],.162,rim,'metal');
    b.ball([s*3.089,-.213,.211],.066,s<0?0xff281e:0x48ffad,'lit');
    foil(b,s,[[.054,.519,5.981,6.83,.07],[1.87,.54,6.481,7.128,.041]],paint,blue);
  }
  b.tube([0,.083,5.579],[0,-.801,6.07],.071,rim);
  b.ring([0,-.784,6.086],X,.162,.068,tyre,'rubber');
  fin(b,1,[0,.262,6.912],[0,.131,8.389],[0,2.147,8.525],[0,2.147,7.641],.093,blue,stripe);
  for(const s of LR)b.quad([s*.098,1.556,7.458],[s*.098,1.556,8.485],[s*.098,1.782,8.501],[s*.098,1.782,7.536],stripe,'coat',[s,0,0]);
  b.tube([0,1.035,7.942],[-.263,1.035,7.942],.086,rim);
  b.ball([0,-.48,-4.709],[.39,.382,.479],seal);
  b.ball([0,-.411,-5.084],[.188,.202,.134],0x1d4d60,'metal');
  b.ball([0,-.945,-3.925],.313,ink);
  finishHull(b,root,kit,'escort');
  const turret=mount(root,'tracking cannon',[0,-1.113,-3.93]),gun=new Skin();
  gun.box([0,0,-.276],[.393,.262,.647],rim);
  gun.tube([0,0,-.38],[0,0,-1.289],.068,seal,'metal');
  gun.tube([0,0,-1.177],[0,0,-1.367],.093,ink,'metal');
  kit.finish(gun,turret);
  const flash=kit.halo(turret,[0,0,-1.412],0xffb347,2.5);
  flash.visible=false;
  const main=rotor(kit,root),tail=rotor(kit,root,true);
  const beacon=kit.halo(root,[0,2.185,8.051],0xff3112,2.682);
  const tag=kit.halo(root,[0,-1.071,.288],0x53ddff,1.742);
  // A soft beam on the gun gimbal picks out the active target after dark.
  // This is local geometry, so no additional scene lights or shadow maps.
  const beam=shaft(.055,2.47);
  kit.own(beam.geometry);kit.own(beam.material);
  beam.name='gunship searchlight';beam.position.set(.221,-.028,-.492);
  beam.rotation.y=Math.PI;turret.add(beam);
  const aperture=kit.halo(turret,[.212,-.032,-.516],0xb7edff,1.734);
  const pool=kit.halo(turret,[.216,0,0],0xb5eeff,2.57,.092);
  const temp=new T.Vector3();
  function animate(t,aim,firing=false,tracking=false,rotorTime=t,powered=true){
    main.rotation.y=30.7*rotorTime;tail.rotation.x=-106.3*rotorTime;
    beacon.visible=powered&&t%1.19<.147;tag.visible=powered&&t%1.19<.56;
    flash.visible=firing;
    // The cannon can slew independently while the fuselage banks.
    root.worldToLocal(temp.copy(aim)).sub(turret.position);
    turret.rotation.set(Math.atan2(temp.y,Math.hypot(temp.x,temp.z)),Math.atan2(-temp.x,-temp.z),0,'YXZ');
    beam.visible=aperture.visible=pool.visible=tracking;
    if(tracking){
      const reach=temp.length();
      beam.scale.setScalar(Math.max(.1,reach*1.083-.48));
      beam.material.uniforms.time.value=t;
      beam.material.uniforms.power.value=.685*clamp(91/Math.max(1,reach),.41,1);
      pool.position.z=-reach;
    }
  }
  return {root,animate,turret,muzzle:out=>turret.localToWorld(out.set(0,0,-1.407))};
}
