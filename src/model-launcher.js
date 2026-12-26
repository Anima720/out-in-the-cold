// Shoulder-fired viewmodels. The sight axes are over the player's eye at x=0
// and the tubes remain offset to the right, as expected by the camera rig.
import { THREE } from './core.js';
import { Builder, mat4 } from './geom.js';
import { H, finish as F, plate, side, screw, turned, band, ribs, mergeInto } from './armory.js';
import { A,C,G,L, blue,darkBlue,plum,brass, box,block,tube,slot, workshop,stamp,stud,notch } from './model-kit.js';

const olive=0x687146, darkOlive=0x515936, enamel=0x8b8e57, yellow=0xd3aa4f, red=0xab4229;
const sides=[-1,1];

function insulatedGrip(b,x,y,z,h,w,d,rx,col=plum){
  box(b,x,y,z,w,h,d,col,G,rx,0,0,.0072);
  const m=mat4(x,y,z,rx);
  for(const s of sides){
    for(let j=0;j<8;j++){
      const p=mat4((w*.5+.00054)*s,(j-3.5)*h*.087,0,0,0,0);
      b.add(new THREE.BoxGeometry(.0015,.0024,d*.72),G,col,p.premultiply(m));
    }
    screw(b,x+s*w*.5,y-h*.32,z-h*.32*Math.sin(rx),.0031,s,.61,false);
  }
}

function brace(b,x,z,y,wide=.015){
  // A continuous mounting arm joins both folding sights to their collars.
  plate(b,[[-.008,y-.005],[x-.011,y-.005],[x-.011,y+.006],[.012,y+.006],[-.008,y+.002]],wide,
    mat4(0,0,z),F.receiver,A,.00069);
  box(b,0,y+.004,z,.024,.007,wide+.006,F.iron);
  b.cyl(0,y+.006,z,.0051,.0051,.029,A,blue,0,0,H,14);
  screw(b,-.0149,y+.006,z,.0039,-1,.38,false);
  screw(b,.013,y,z+wide*.5+.00078,.00275,0,.43,false);
}

function ladder(b,X,y){
  const r=-.06,f=-.46,hinge=.015;
  for(const z of [f,r])brace(b,X,z,hinge);
  // Tapered, pierced front upright and post. The two guard ears stand clear
  // of the top of the post so the tip remains visible in the rear notch.
  plate(b,[[-.009,.019],[.009,.019],[.006,.052],[-.006,.052]],.0072,mat4(0,0,f),
    blue,A,.00072,[[[-.004,.026],[.004,.026],[.0025,.047],[-.0025,.047]]]);
  box(b,0,.052,f,.021,.004,.012,F.graphite);
  box(b,0,y-.007,f,.0028,.014,.004,blue);
  box(b,0,y-.0014,f+.00213,.0019,.0026,.00026,0xe4ad64,G);
  for(const s of sides){
    plate(b,[[s*.007,.052],[s*.0104,.052],[s*.0109,.063],[s*.013,.068],
      [s*.0106,.071],[s*.007,.064]],.0075,mat4(0,0,f),F.iron,A,.00045);
  }
  // Range leaf with a genuine through-slot and a knurled moving-scale knob.
  plate(b,[[-.0105,.018],[.0105,.018],[.009,.062],[-.009,.062]],.005,mat4(0,0,r),
    F.iron,A,.00074,[slot(0,.04,.0087,.033,.0018)]);
  for(const s of sides){
    for(let j=0;j<8;j++)box(b,s*.00691,.027+j*.00386,r+.00338,j%2?.0022:.00371,.00068,.00029,
      j===6?yellow:0xc6bda6,G);
    box(b,s*.008,.051,r,.006,.007,.009,F.receiver);
    screw(b,.01128*s,.051,r,.00276,s,.16,false);
  }
  box(b,0,.05,r,.022,.005,.0069,blue);
  b.cyl(-.012,.05,r,.005,.005,.005,A,F.receiver,0,0,H,14);
  for(let j=0;j<10;j++){
    const a=Math.PI*j/5;
    box(b,-.012,.05+.005*Math.cos(a),r+.005*Math.sin(a),.0044,.0009,.0011,F.parker,A,a);
  }
  notch(b,r,y,.012,.0033,.0067,.0064);
}

function heatShield(b,x){
  // Map the laminate along the tube instead of around its circumference.
  const walnut=0xb67443,m=mat4(x,0,-.01);
  const wood=new THREE.CylinderGeometry(.0329,.0329,.265,30,1,true).rotateX(H);
  const uv=wood.attributes.uv;
  for(let i=0;i<uv.count;i++){
    const u=uv.getX(i),v=uv.getY(i);uv.setXY(i,1.32*v,u);
  }
  b.add(wood,L,walnut,m,0);
  for(let i=0;i<8;i++){
    const a=Math.PI*(i+.5)/4;
    box(b,x+.03281*Math.sin(a),.03281*Math.cos(a),-.01,.00126,.0007,.257,0x522f1f,G,0,0,-a);
  }
  for(const z of [-.139,-.032,.118]){
    const r=mat4(x,0,0);
    band(b,z,.0133,.0206,.0355,F.iron,A,r,32);
    band(b,z-.0049,.0014,.0353,.03577,F.parker,C,r,28);
    band(b,z+.0049,.0014,.0353,.03577,F.graphite,A,r,28);
    box(b,x-.035,0,z,.007,.017,.014,F.receiver);
    screw(b,x-.0386,0,z,.0042,-1,.65,false);
  }
  // Small arsenal plate recessed into the left stave.
  box(b,x-.0305,.0136,-.091,.002,.013,.067,darkBlue,A,0,0,-.4);
  for(const z of [-.119,-.063])stud(b,x-.0327,.0138,z,.0022,-1);
  stamp(b,25,x-.0325,.0139,-.091,.044,.008);
}

export function grenadeTube(VM,g,x,sy,mz){
  const R=workshop(VM),b=new Builder(),m=mat4(x,0,0);
  // Moving tail bands have a radius of 20.3 mm. Keep the inside liner
  // clear of the bands throughout the visible feed, including its last frame.
  turned(b,[[mz,.0207],[mz,.0235,F.parker],[mz+.001,.0244],[mz+.016,.0244],[mz+.018,.0212],
    [-.307,.0212],[-.297,.0224],[-.284,.0224],[-.28,.021],[-.144,.021],[-.14,.022],
    [.131,.022],[.133,.021],[.248,.021],[.257,.022],[.275,.023],[.31,.026],[.345,.033],
    [.4,.048],[.421,.052],[.429,.052],[.433,.049,F.parker],[.433,.045,F.iron],
    [.401,.042,F.dark],[.338,.025,F.shadow],[.307,.0207,F.black],[mz,.0207,F.black]],blue,A,m,30);
  band(b,mz+.003,.0022,.0242,.02472,F.iron,A,m,32);
  band(b,mz+.012,.0016,.0243,.02462,F.graphite,A,m,32);
  for(const z of [-.457,-.272,-.2,.179,.273])band(b,z,.012,.0208,.0245,F.iron,A,m,22);
  band(b,-.472,.0036,.0206,.0237,F.grey,C,m,20);
  band(b,.416,.009,.049,.0534,F.iron,A,m,28);
  heatShield(b,x);
  // Retainer and sight rail on the left side of the tube.
  side(b,[[-.267,-.01],[-.256,.01],[-.168,.01],[-.153,-.005],[-.156,-.012]],.006,x-.022,
    F.graphite,A,.00069);
  box(b,x-.026,.007,-.212,.005,.004,.085,F.parker);
  for(const z of [-.243,-.177])stud(b,x-.026,-.002,z,.0033);
  box(b,x,-.035,.016,.025,.03,.082,F.graphite,A,0,0,0,.004);
  box(b,x,-.039,.003,.029,.014,.037,F.iron);
  side(b,[[-.03,-.036],[-.038,-.052],[-.031,-.064],[.012,-.064],[.018,-.057],
    [-.026,-.057],[-.03,-.052],[-.022,-.039]],.009,x,blue,A,.0007);
  side(b,[[.006,-.042],[.013,-.042],[.011,-.053],[.004,-.056],[-.001,-.055],[.005,-.051]],
    .005,x,F.grey,C,.00057);
  box(b,x,-.029,-.2,.023,.024,.048,F.iron);
  for(const z of [-.2,.038])screw(b,x-.014,-.034,z,.00365,-1,.49,false);
  insulatedGrip(b,x,-.082,.035,.1,.03,.044,-.25);
  insulatedGrip(b,x,-.08,-.195,.09,.03,.04,-.12);
  ladder(b,x,sy);
  mergeInto(b,R,g);
  return [tube(x,0,-.01,.034,.26),tube(x,0,-.332,.021,.38),
    block(x,-.035,.016,.025,.03,.082),block(x,-.082,.035,.03,.1,.044,-.25),
    block(x,-.061,-.009,.009,.006,.04),block(x,-.08,-.195,.03,.09,.04,-.12),
    block(x,-.029,-.2,.023,.024,.048)];
}

export function rocketBody(b,x,mz,full){
  const m=mat4(x,0,mz);
  // Rounded painted shell and separately tinted metal cap on a common pivot.
  turned(b,[[-.38,0,F.grey],[-.38,.0057,F.parker],[-.376,.0075],[-.368,.0084],
    [-.367,.01],[-.345,.0129],[-.341,.0131],[-.339,.0148]],F.lip,C,m,20);
  turned(b,[[-.34,.0144],[-.329,.018],[-.303,.0264],[-.268,.0357],[-.236,.0414],
    [-.221,.0426],[-.075,.0426],[-.064,.0421],[-.053,.04],[-.012,.024],
    [-.008,.0216],[-.001,.0216],[.001,.0183],[.001,0]],olive,A,m,30);
  for(const [z,w,r,c] of [[-.337,.004,.0159,brass],[-.224,.006,.0432,darkOlive],
    [-.214,.004,.04291,yellow],[-.201,.002,.04286,yellow],[-.079,.007,.043,darkOlive],
    [-.07,.003,.04293,F.parker],[-.01,.006,.0231,F.iron]]){
    band(b,z,w,r-.0017,r,c,A,m,24);
  }
  for(const s of sides){
    stamp(b,26,x+s*.04282,.004,mz-.143,.083,.014,s*H,0,0,0xe5c87a,[.0426,.0426,.004]);
    stamp(b,28,x+s*.04281,-.012,mz-.143,.079,.0094,s*H,0,0,0xe5c87a,[.0426,.0426,-.012]);
  }
  stamp(b,31,x,.04292,mz-.12,.033,.012,0,-H,0,0xd7bf81,[.0426,.0426]);
  if(!full)return;
  turned(b,[[0,.0187],[.006,.0198],[.052,.0198],[.06,.0185],[.123,.0185],[.128,.0176],
    [.246,.0176],[.248,.0185]],F.iron,A,m,18);
  for(const z of [.014,.053,.115,.211,.242])band(b,z,.006,.0173,.0203,F.parker,C,m,16);
  ribs(b,mat4(x,0,mz+.181),.018,.004,.107,6,blue,A,.0022);
  b.cyl(x,0,mz+.321,.019,.019,.158,G,0xab8960,H,0,0,18);
  for(let i=0;i<5;i++)band(b,.25+.035*i,.0027,.0187,.0194,0x826746,G,m,16);
  b.prims=[tube(x,0,mz-.145,.0425,.168),tube(x,0,mz-.043,.034,.046),tube(x,0,mz+.195,.02,.393)];
}

function sightFrame(b,x,y){
  const rz=-.02,fz=-.32;
  brace(b,x,rz,.007,.014);
  brace(b,x,fz,.007,.012);
  const frame=slot(0,y,.0612,.059,.0095),opening=slot(0,y,.054,.052,.008);
  plate(b,frame,.0039,mat4(0,0,rz),blue,A,.0005,[opening]);
  // Glare shield with a broken inner edge and etched alignment ticks.
  plate(b,opening,.0015,mat4(0,0,rz-.001),F.dark,G,.00023,[slot(0,y,.0526,.0506,.0075)]);
  for(const s of sides){
    for(let j=-2;j<=2;j++){
      const length=j===0?.0052:.00255;
      box(b,s*(.0265-length*.5),y+.007*j,rz-.0008,length,.00069,.0014,F.receiver);
      box(b,s*(.027-length*.5),y+.007*j,rz+.00014,length,.00048,.0005,j?0xc8ceb0:yellow,G);
    }
    box(b,s*.011,y+.0276,rz+.00256,.006,.001,.0002,0xb5b398,G);
    box(b,s*.012,y-.028,rz,.005,.009,.009,F.iron);
    screw(b,s*.012,y-.028,rz+.0046,.0018,0,.35,false);
  }
  box(b,.029,y-.019,rz,.007,.017,.009,F.receiver);
  screw(b,.029,y-.019,rz+.0046,.00234,0,.16);
  box(b,0,y+.027,rz,.001,.006,.002,F.parker);
  box(b,0,y+.026,rz+.0013,.00054,.004,.0006,yellow,G);
  plate(b,[[-.009,.014],[-.006,.025],[-.003,.029],[.003,.029],[.006,.025],[.009,.014]],
    .0057,mat4(0,0,fz),F.receiver,A,.0007,[slot(0,.02,.007,.006,.0018)]);
  box(b,0,y-.0065,fz,.0028,.013,.0034,F.iron);
  box(b,0,y-.00172,fz+.00198,.002,.0031,.00053,0xfac25d,G);
  for(const s of sides)box(b,s*.009,.022,fz,.002,.015,.006,F.receiver,A,0,0,-.31*s);
}

function receiverPack(b,x){
  const port=x-.0585;
  // Stepped control pod on stand-offs. The upper dial overhangs the base.
  box(b,x-.041,-.007,-.116,.032,.038,.126,F.graphite);
  side(b,[[-.203,.008],[-.182,.026],[-.109,.026],[-.101,.02],[-.063,.019],
    [-.05,.007],[-.05,-.018],[-.064,-.027],[-.171,-.027],[-.199,-.012]],.021,port,olive,A,.0017);
  box(b,port-.0116,0,-.128,.004,.034,.089,darkOlive);
  box(b,port-.014,.004,-.119,.0013,.019,.064,F.dark);
  stamp(b,24,port-.0149,.008,-.119,.048,.008);
  stamp(b,28,port-.0149,-.001,-.119,.039,.0054);
  for(const z of [-.153,-.099])screw(b,port-.0136,-.011,z,.0021,-1,.32);
  b.cyl(port,-.005,-.052,.011,.011,.017,A,F.receiver,H,0,0,20);
  band(b,-.043,.006,.0081,.013,F.iron,A,mat4(port,-.005,0),20);
  b.cyl(port,-.005,-.0398,.0081,.0081,.00187,G,F.shadow,H,0,0,20);
  box(b,port,-.005,-.0387,.009,.0011,.0006,red,G,0,0,.4);
  const axis=mat4(port,.021,-.164,-H);
  turned(b,[[0,.012],[.007,.012],[.008,.01],[.014,.01],[.015,.008],[.015,0]],F.receiver,A,axis,20);
  ribs(b,axis.clone().multiply(mat4(0,0,.011)),.0101,.0012,.0058,16,F.parker);
  box(b,port,.0363,-.164,.01,.00063,.0018,F.dark,A,0,.5);
  for(let j=0;j<5;j++)box(b,port,.02,-.098+j*.007,.015,.0023,.0034,F.graphite);
  // Short signal conduit, following the side rather than intersecting the tube.
  const cable=new THREE.CatmullRomCurve3([
    [port,.013,-.198],[port+.002,.017,-.221],[x-.05,.023,-.236],
    [x-.049,.023,-.28],[x-.038,.022,-.305]
  ].map(p=>new THREE.Vector3(...p)));
  b.add(new THREE.TubeGeometry(cable,14,.00245,7,false),G,F.graphite);
}

export function airDefenceTube(VM,g,x,y){
  const R=workshop(VM),b=new Builder(),m=mat4(x,0,0);
  turned(b,[[-1.077,.044],[-1.072,.047],[-.954,.047],[-.951,.0469],[-.361,.0469],
    [-.357,.0473],[-.068,.0473],[-.063,.0468],[.423,.0468],[.43,.045]],
    olive,G,m,36);
  turned(b,[[-1.156,.0005],[-1.15,.018],[-1.126,.033],[-1.103,.039],[-1.075,.0445]],
    0x455a65,C,m,24);
  turned(b,[[-1.09,.043],[-1.09,.052],[-1.083,.055],[-1.055,.055],[-1.051,.052],
    [-1.037,.052],[-1.034,.046]],F.receiver,A,m,24);
  turned(b,[[.398,.046],[.402,.051],[.434,.051],[.441,.058],[.463,.058],
    [.47,.052],[.471,.039],[.443,.036],[.403,.036]],F.graphite,A,m,24);
  ribs(b,mat4(x,0,.452),.058,.0041,.018,24,F.iron,A,.0016);
  for(const [z,len,c] of [[-1.02,.017,enamel],[-.951,.006,yellow],[-.938,.0031,yellow],[-.61,.011,red],
    [-.593,.006,red],[-.239,.012,yellow],[-.222,.0038,yellow],[.085,.03,darkOlive],[.346,.009,enamel]])
    band(b,z,len,.0467,.0479,c,G,m,22);
  for(const z of [-.828,-.49,-.319,-.152,-.018,.215,.368]){
    band(b,z,.018,.0466,.0513,darkBlue,A,m,28);
    band(b,z+.005,.0034,.0511,.0521,F.parker,C,m,28);
    box(b,x-.051,.001,z,.011,.019,.019,F.iron);
    screw(b,x-.0567,.001,z,.0049,-1,.54,false);
    box(b,x,.051,z,.024,.007,.018,F.receiver);
    b.cyl(x,.055,z,.004,.004,.0023,C,F.parker,0,0,0,12);
  }
  box(b,x-.036,.035,-.567,.005,.008,.844,darkOlive,G,0,0,.77);
  // Stack of grey-green stencils and a red warning stripe around the case.
  stamp(b,24,x-.04728,0,-.736,.129,.022,-H,0,0,0xe5d9a1,[.0469,.0469,0]);
  stamp(b,28,x-.04728,-.012,-.735,.112,.012,-H,0,0,0xd3cca7,[.0469,.0469,-.012]);
  stamp(b,27,x,.048,-.546,.047,.014,0,-H,0,0xf7db80,[.047,.047]);
  stamp(b,31,x,.048,-.079,.053,.016,0,-H,0,0xf2dfa3,[.047,.047]);
  box(b,x,-.05,-.017,.037,.033,.149,olive,A,0,0,0,.005);
  insulatedGrip(b,x,-.084,.06,.112,.035,.064,-.2,0x494f42);
  box(b,x,-.061,-.006,.019,.018,.03,F.graphite);
  side(b,[[-.044,-.047],[-.045,-.08],[-.035,-.088],[.039,-.088],[.037,-.081],
    [-.032,-.081],[-.036,-.076],[-.035,-.046]],.011,x,F.iron,A,.00089);
  box(b,x,-.071,.009,.006,.022,.008,F.grey,C,-.3);
  // Battery pod and clamping collar below the forward gripstock.
  const t=mat4(x,-.082,-.2,H);
  turned(b,[[-.037,.021],[-.03,.028],[.01,.028],[.017,.026],[.067,.026],[.07,.029],
    [.08,.029],[.084,.023],[.084,0]],olive,A,t,22);
  ribs(b,t.clone().multiply(mat4(0,0,.041)),.0261,.0037,.041,14,darkOlive,G,.001);
  band(b,-.016,.015,.026,.029,F.graphite,A,t,18);
  receiverPack(b,x);sightFrame(b,x,y);
  mergeInto(b,R,g);
  return [tube(x,0,-.32,.047,1.5),block(x,-.084,.06,.035,.112,.064,-.2),
    block(x,-.05,-.017,.037,.033,.149),block(x,-.085,-.003,.011,.007,.074),
    block(x,-.105,-.2,.054,.116,.054)];
}
