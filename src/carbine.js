// Original first-person carbine. The action, backup aperture, magazine and hands
// have their own animation pivots. Decorative geometry is excluded from grip IK.
import { THREE } from './core.js';
import { Builder, mat4 } from './geom.js';
import { H, finish as F, plate, side, screw, mark, turned, band, ribs, assembly, mergeInto } from './armory.js';

const A='anodized',C='chrome',G='grip';
const chunk=(b,key,x,y,z,w,h,d,col=F.iron,rx=0,ry=0,rz=0,r=.0016)=>b.boxC(x,y,z,w,h,d,key,col,rx,ry,rz,r);

// Grooved dovetail rails with a relieved neck. Reuse the mesh for each lug.
export function rail(b,start,end,y,step=.0117,angle=0,wide=1) {
  const half=.0103*wide,m=mat4(0,0,0,0,0,angle);
  const count=Math.max(1,Math.floor((end-start)/step)),d=(end-start)/count;
  const plane=[[-half*.73,y-.006],[-half,y-.0025],[-half,y-.0017],[-half*.81,y],[half*.81,y],[half,y-.0017],[half,y-.0025],[half*.73,y-.006]];
  const cap=new THREE.ExtrudeGeometry(new THREE.Shape(plane.map(xy=>new THREE.Vector2(...xy))),
    {depth:d*.52,bevelEnabled:true,bevelSize:.00024,bevelThickness:.00027,bevelSegments:1,steps:1});
  b.add(new THREE.BoxGeometry(half*1.38,.0065,end-start).translate(0,y-.0077,(start+end)*.5),A,F.graphite,m);
  b.add(new THREE.BoxGeometry(half*1.63,.0017,end-start).translate(0,y-.0049,(start+end)*.5),A,F.dark,m);
  for(let j=0;j<count;j++){
    const z=start+(j+.24)*d;
    const t=m.clone().multiply(mat4(0,0,z));
    b.add(cap,A,j%5===0?0x5e6263:F.receiver,t);
    if(!angle&&j%3===1){
      const trim=new THREE.BoxGeometry(.015*wide,.00023,.00031).translate(0,y+.00031,d*.465);
      b.add(trim,C,j%4===0?F.worn:F.grey,t);
    }
  }
}
function upper(b,R,g) {
  // Forged receiver. Flat pin lands below the arched carrier tunnel.
  const profile=[[-.0175,-.009],[-.018,.003],[-.0162,.011],[-.013,.016],[-.009,.021],[.009,.021],[.014,.016],[.0178,.009],[.0178,-.009]];
  plate(b,profile,.24,mat4(0,0,0),F.receiver,A,.0012);
  const carrier=mat4(0,.0067,0);
  turned(b,[[-.127,.0134],[-.123,.0161],[-.117,.0161],[-.112,.0158],[.105,.0158],[.115,.0155],[.122,.0125]],F.receiver,A,carrier,28);
  chunk(b,A,0,.0217,-.001,.014,.006,.232,F.iron);
  for(const s of [-1,1]){
    chunk(b,A,s*.01765,-.0091,-.003,.0035,.0023,.229,F.shadow);
    chunk(b,C,s*.01794,-.0082,.053,.0006,.00032,.078,F.grey);
    chunk(b,A,s*.016,.001,-.103,.0082,.016,.029,F.graphite,0,0,0,.002);
    chunk(b,A,s*.016,.003,.09,.0086,.02,.038,F.iron,0,0,0,.0027);
  }
  rail(b,-.119,.112,.0325);
  // Receiver pin, bolt-release paddle and fluted lower.
  side(b,[[-.111,-.011],[.113,-.011],[.119,-.024],[.105,-.043],[.092,-.046],
    [.088,-.049],[.013,-.049],[.004,-.056],[-.024,-.057],[-.084,-.048],[-.102,-.033]],
    .035,0,0x494d50,A,.002);
  side(b,[[-.101,-.019],[-.008,-.019],[-.003,-.04],[-.01,-.058],[-.017,-.077],
    [-.09,-.086],[-.093,-.082],[-.098,-.046]],.0435,0,F.receiver,A,.00175);
  side(b,[[-.095,-.076],[-.017,-.069],[-.013,-.075],[-.015,-.081],[-.095,-.089],[-.098,-.086]],.0475,0,F.iron,A,.0015);
  for(const s of [-1,1]){
    for(const [z,y,r] of [[-.104,-.017,.006],[.094,-.018,.0052],[.04,-.029,.003],[.018,-.021,.0027]]){
      b.cyl(s*.0196,y,z,r*1.24,r*1.24,.003,A,F.shadow,0,0,H,16);
      screw(b,s*.0212,y,z,r,s,z*26,false);
    }
    chunk(b,A,s*.0224,-.045,-.019,.0052,.037,.0095,F.iron,0,0,0,.00155);
    b.cyl(s*.0238,-.03,-.012,.0061,.0061,.0026,A,F.shadow,0,0,H,20);
  }
  // Trigger and rounded winter guard. The player's index finger remains in the opening.
  side(b,[[-.015,-.064],[-.005,-.074],[.012,-.077],[.086,-.077],[.101,-.057],[.098,-.053],[.083,-.071],
    [.013,-.071],[.002,-.069],[-.009,-.055]],.012,0,F.graphite,A,.00089);
  side(b,[[.064,-.045],[.072,-.045],[.073,-.054],[.068,-.062],[.060,-.067],[.056,-.066],[.064,-.059],[.066,-.054]],.006,0,F.grey,C,.00053);
  b.cyl(-.0195,-.027,.069,.009,.009,.0032,A,F.dark,0,0,H,22);
  b.cyl(-.0212,-.027,.069,.0068,.0068,.0029,C,F.grey,0,0,H,18);
  chunk(b,A,-.024,-.027,.078,.005,.0067,.024,F.graphite,0,0,0,.00151);
  for(let j=0;j<6;j++)chunk(b,C,-.0266,-.027,.073+j*.0026,.00065,.005,.00076,F.parker);
  chunk(b,A,-.0221,-.026,-.002,.004,.008,.035,F.iron);
  chunk(b,A,-.0246,-.016,.003,.006,.024,.006,F.dark);
  chunk(b,A,-.026,-.006,.003,.006,.013,.014,F.receiver);
  for(let j=0;j<5;j++)chunk(b,C,-.0293,-.0104+.0022*j,.003,.00074,.00074,.011,F.grey);
  screw(b,-.0247,-.021,.004,.0028,-1,.8);
  mark(b,3,-.01961,-.0155,.065,.042,.0064);
  mark(b,4,-.01963,-.037,.071,.025,.0063);
  mark(b,0,-.02372,-.035,-.058,.059,.009);
  mark(b,2,-.02372,-.048,-.058,.058,.009);
  mark(b,1,-.02372,-.06,-.058,.056,.0078);
  mark(b,7,-.01932,.0018,-.054,.066,.009);
  b.cyl(-.0211,-.028,.052,.0017,.0017,.002,A,0xb34d32,0,0,H,12);
  // Ejection recess with a travelling steel carrier behind the raised lip.
  chunk(b,A,.0189,.003,.004,.0027,.017,.084,F.black,0,0,0,.001);
  const [bolt,bb]=assembly();
  chunk(bb,C,.02085,.004,.001,.00191,.011,.071,F.grey);
  chunk(bb,A,.02184,.004,-.006,.00061,.009,.005,F.dark);
  for(let i=0;i<7;i++)chunk(bb,A,.02193,.004,.013+i*.0025,.0007,.007,.00117,F.iron);
  mergeInto(bb,R,bolt);g.add(bolt);
  for(const s of [-1,1])chunk(b,A,.0224,.003,.004+s*.038,.0067,.019,.006,F.receiver);
  chunk(b,A,.0217,.012,.004,.005,.003,.071,F.iron);
  b.cyl(.0239,-.005,.004,.0023,.0023,.086,C,F.grey,H,0,0,12);
  chunk(b,A,.0268,-.015,.004,.0024,.019,.073,F.receiver,0,0,.23);
  chunk(b,A,.024,.008,.055,.015,.021,.018,F.iron,0,-.39,0,.0029);
  b.cyl(.0239,.001,.092,.0087,.0087,.031,A,F.receiver,H,.58,0,20);
  b.cyl(.0335,.001,.104,.0092,.0092,.007,C,F.graphite,H,.59,0,20);
  // Rear charging handle wings, pivot, latch and retaining nut.
  chunk(b,A,0,.0169,.12,.023,.011,.029,F.iron,0,0,0,.0026);
  for(const s of [-1,1]){
    chunk(b,A,s*.014,.0164,.131,.031,.0094,.011,F.graphite,0,s*.24,0,.0024);
    chunk(b,G,s*.026,.0161,.122,.0083,.01,.022,F.dark,.039,s*.23,0,.002);
    for(let i=0;i<5;i++)chunk(b,A,s*.0301,.016,.116+i*.003,.0014,.007,.00123,F.parker);
    b.cyl(s*.015,.0214,.13,.003,.003,.0018,C,F.parker,0,0,0,16);
  }
  return bolt;
}
function furniture(b) {
  // Overmoulded grip with finger scallops, pebbled inserts and a rubber heel.
  side(b,[[.088,-.041],[.121,-.035],[.134,-.052],[.149,-.109],[.166,-.128],[.157,-.139],
    [.123,-.133],[.118,-.121],[.116,-.105],[.108,-.101],[.107,-.084],[.098,-.08],[.097,-.066],[.087,-.061]],
    .026,0,F.pad,G,.003);
  for(const s of [-1,1]){
    chunk(b,G,s*.0163,-.091,.128,.0029,.073,.027,F.dark,-.31,0,0,.0011);
    for(let i=0;i<12;i++)chunk(b,G,s*.01794,-.062-.0052*i,.119+.00168*i,.00079,.00161,.022,F.iron,-.51);
    screw(b,s*.0179,-.058,.116,.0027,s);
  }
  // Six-position extension and skeletal stock.
  b.cyl(0,0,.245,.0154,.0154,.258,A,F.graphite,H,0,0,26);
  chunk(b,A,0,-.0156,.243,.012,.007,.197,F.iron);
  band(b,.139,.018,.0149,.0206,F.graphite,A);
  ribs(b,mat4(0,0,.139),.0206,.003,.012,14,F.grey,A,.00133);
  for(let j=0;j<3;j++)band(b,.155+j*.0034,.002,.015,.0168,F.parker,C,null,24);
  side(b,[[.24,.017],[.414,.017],[.429,.006],[.429,-.084],[.406,-.077],[.323,-.032],[.254,-.027],[.246,-.019]],
    .039,0,F.pad,G,.0031,[[[.333,-.023],[.398,-.023],[.405,-.061],[.392,-.056]]]);
  chunk(b,G,0,-.028,.432,.048,.128,.019,F.shadow,0,0,0,.0036);
  chunk(b,A,0,-.032,.301,.021,.012,.067,F.iron,-.109,0,0,.002);
  for(let i=0;i<10;i++)chunk(b,G,0,-.077+.0104*i,.442,.041,.005,.004,F.pad);
  for(const s of [-1,1])screw(b,s*.0226,-.003,.277,.0043,s);
}

function guard(b){
  // Visible inner barrel behind the pierced handguard and diagonal ventilation rows.
  b.cyl(0,0,-.312,.0128,.0128,.372,A,F.dark,H,0,0,22);
  b.cyl(0,.0135,-.232,.0024,.0024,.226,C,F.parker,H,0,0,10);
  const z0=-.334,z1=-.14;
  for(const z of [-.339,-.314,-.202,-.146,-.135]){
    band(b,z,z===-.135?.011:.006,.0132,z===-.135?.029:.0256,F.iron,A,null,24);
  }
  ribs(b,mat4(0,0,-.134),.029,.0021,.0114,28,F.grey,A,.0015);
  const outline=[[z0,-.009],[z1,-.009],[z1,.009],[z0,.009]],holes=[];
  for(let j=0;j<6;j++){
    const x=z0+.016+j*.0316,r=.0046;
    holes.push([[x-.0094,-r],[x+.0094,-r],[x+.0121,-r*.51],[x+.0121,r*.51],[x+.0094,r],
      [x-.0094,r],[x-.0121,r*.51],[x-.0121,-r*.51]]);
  }
  for(let j=0;j<8;j++){
    const a=j*Math.PI/4;
    // Mesh local X = forward rail length, local Y wraps around the fore-end.
    const m=mat4(0,0,0,0,0,a).multiply(mat4(-.023,0,0,0,-H));
    plate(b,outline,.0026,m,j%2?F.iron:F.receiver,A,.0006,j%2?holes:[]);
  }
  rail(b,z0,z1,.0325);
  rail(b,z0+.013,z1-.011,.0291,.013,Math.PI,.87);
  for(const a of [-1,1]){
    rail(b,z0+.004,z0+.064,.029,.012,H*a,.93);
    // A ribbed insulating hand-stop on either side.
    chunk(b,G,.0264*a,-.001,-.204,.007,.026,.116,F.graphite,0,0,0,.0018);
    for(let j=0;j<12;j++){
      const z=-.254+j*.0092;
      chunk(b,G,.0307*a,-.001,z,.0038,.025,.0053,j===1?F.parker:F.pad,0,.09*a,0,.0013);
    }
    for(const z of [-.263,-.15])screw(b,a*.03,0,z,.00321,a,.4);
  }
  mark(b,11,0,.03296,-.164,.012,.006,0,-H);
}

function front(b){
  const z=-.365;
  b.cyl(0,0,-.427,.00974,.00974,.181,A,F.iron,H,0,0,24);
  for(const [centre,len,r,c] of [[z,.022,.017,F.graphite],[-.391,.012,.015,F.iron],[-.41,.019,.0113,F.receiver],[-.507,.019,.0112,F.dark],[-.518,.005,.012,F.grey]])
    band(b,centre,len,.0092,r,c,A,null,24);
  // Forged triangular front tower with clear opening, protected post and screw.
  side(b,[[-.397,.008],[-.35,.008],[-.35,.02],[-.355,.054],[-.373,.054],[-.394,.022]],.0125,0,F.iron,A,.001,
    [[[-.386,.018],[-.359,.018],[-.361,.044],[-.37,.044]]]);
  chunk(b,A,0,.0535,z,.024,.006,.018,F.receiver);
  for(const s of [-1,1]){
    plate(b,[[s*.008,.054],[s*.012,.054],[s*.012,.066],[s*.0149,.075],[s*.0124,.078],[s*.008,.069]],
      .012,mat4(0,0,z),F.graphite,A,.00063);
    screw(b,.0074*s,.023,z+.003,.0032,s,.8,false);
  }
  b.cyl(0,.058,z,.004,.005,.006,A,F.graphite,0,0,0,12);
  chunk(b,C,0,.0664,z,.00241,.0112,.00245,F.shadow);
  chunk(b,A,0,.0707,z+.00129,.00164,.00143,.00023,0xc8bb8d);
  chunk(b,A,0,-.018,z-.007,.009,.009,.015,F.dark);
  // Slotted, open-ended flash hider.
  band(b,-.528,.016,.006,.0129,F.graphite,A,null,24);
  band(b,-.564,.011,.0064,.0128,F.iron,A,null,24);
  for(let i=0;i<7;i++){
    const angle=i*Math.PI*2/7;
    chunk(b,A,Math.sin(angle)*.0097,Math.cos(angle)*.0097,-.547,.0059,.0059,.025,F.graphite,0,0,-angle,.001);
  }
  band(b,-.559,.0024,.0117,.0133,F.parker,C,null,24);
}

function aperture(R,g){
  const [rs,b]=assembly();
  chunk(b,A,0,.004,0,.031,.008,.019,F.dark);
  b.cyl(0,.006,0,.006,.006,.035,A,F.receiver,0,0,H,18);
  for(const s of [-1,1]){
    chunk(b,A,s*.0097,.023,0,.0044,.033,.011,F.iron,0,0,-s*.12,.0013);
    screw(b,.0176*s,.006,0,.0049,s,.3,false);
    screw(b,.014*s,.035,0,.0036,s,.36);
  }
  chunk(b,A,0,.024,0,.012,.02,.006,F.graphite);
  band(b,0,.0067,.0058,.009,F.iron,A,mat4(0,.04,0),36);
  band(b,.0033,.001,.00586,.0074,F.shadow,G,mat4(0,.04,0),36);
  mergeInto(b,R,rs);rs.position.set(0,.032,.085);g.add(rs);
  return rs;
}

// The alloy extensions are part of the main material batches. Nothing
// on the moving magazine is welded to the lower receiver.
function fittings(b){
  // Flared lip and the retained pivot under the front hinge.
  for(const a of [-1,1]){
    const x=.02345*a;
    side(b,[[-.099,-.025],[-.091,-.021],[-.081,-.021],[-.087,-.039],[-.096,-.05]],
      .002,a*.02199,F.parker,A,.00046);
    b.cyl(x,-.0283,-.0912,.004,.004,.0012,A,F.shadow,0,0,H,16);
    b.cyl(x+.0007*a,-.0283,-.0912,.0021,.0021,.00068,C,F.grey,0,0,H,12);
    side(b,[[-.097,-.077],[-.013,-.0678],[-.012,-.071],[-.097,-.07985]],
      .00145,.02365*a,F.parker,A,.00033);
    chunk(b,C,.02473*a,-.0784,-.074,.00024,.00053,.024,F.grey,-.107);
    // Low rib leading from the pivot to the receiver release.
    side(b,[[-.095,-.018],[-.082,-.014],[-.028,-.014],[-.021,-.019],[-.03,-.021],[-.085,-.021]],
      .00212,a*.02225,F.iron,A,.00049);
    chunk(b,A,a*.0208,-.045,.06,.0028,.0046,.052,F.graphite,0,0,0,.001);
    for(const z of [.024,.053]) {
      b.cyl(.0186*a,-.039,z,.00293,.00293,.0021,A,F.shadow,0,0,H,16);
      b.cyl(.0197*a,-.039,z,.00217,.00217,.00056,C,F.parker,0,0,H,16);
    }
    // A reinforcing gusset and punched-through detent at the guard.
    side(b,[[.074,-.046],[.094,-.052],[.097,-.066],[.091,-.071],[.083,-.067]],
      .00225,a*.01072,F.iron,A,.00072);
    b.cyl(.0126*a,-.063,.089,.00265,.00265,.00164,A,F.dark,0,0,H,12);
    chunk(b,C,.0064*a,-.074,.026,.0006,.0015,.053,F.grey,.013);
  }
  // A raised button brow. Keep its centre dark inside the step.
  b.cyl(.0226,-.032,-.005,.0071,.0071,.0044,A,F.parker,0,0,H,20);
  b.cyl(.0251,-.032,-.005,.0058,.0058,.0016,A,F.shadow,0,0,H,20);
  for(let k=-2;k<=2;k++)
    chunk(b,A,.0262,-.032,-.005+.00175*k,.0011,.009-.00147*Math.abs(k),.00084,F.grey);
  // Beaded, rounded leading edge of the trigger and fine contact ribs.
  const arc=new THREE.CatmullRomCurve3([[0,-.048,.064],[0,-.055,.064],[0,-.061,.061],
    [0,-.065,.055],[0,-.0653,.052]].map(p=>new THREE.Vector3(...p)));
  b.add(new THREE.TubeGeometry(arc,9,.00215,9,false),C,F.parker);
  for(let i=0;i<5;i++){
    const p=arc.getPoint(.244+.119*i);
    b.cyl(0,p.y-.00017,p.z-.00106,.00058,.00058,.0053,A,F.iron,0,0,H,7);
  }
  // Swivel folded back against the barrel band. The wire loop actually
  // passes through the clevis, clear of the launcher and the sight line.
  chunk(b,A,-.0167,-.003,-.361,.012,.015,.016,F.iron,0,0,0,.0028);
  b.cyl(-.021,-.003,-.361,.0057,.0057,.012,A,F.graphite,0,0,H,20);
  screw(b,-.026,-.003,-.361,.0048,-1,.43,true);
  const loop=[[-.023,.004,-.36],[-.026,.003,-.371],[-.031,-.012,-.372],
    [-.032,-.02,-.367],[-.032,-.02,-.345],[-.029,-.014,-.342],
    [-.025,.002,-.35]].map(p=>new THREE.Vector3(...p));
  b.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(loop,true),24,.00116,7,true),C,F.parker);
}

function magWear(b){
  for(const s of [-1,1]){
    const edge=.0174*s;
    // Overlapping cloth ends and the uneven upper edge of faded tape.
    chunk(b,G,edge,-.2118,-.070,.00095,.0058,.067,0xb3a685,.186);
    chunk(b,G,.01796*s,-.215,-.096,.00063,.0152,.0095,0x8c8468,.24);
    chunk(b,G,.01836*s,-.217,-.093,.00063,.012,.00183,0x665f4b,.19);
    chunk(b,C,.01828*s,-.2298,-.073,.00161,.0012,.069,F.grey,.17);
    // Witness dimples stamped into the reinforcing channel.
    for(let i=0;i<3;i++){
      const z=-.0309-i*.002,y=-.146-.013*i;
      b.cyl(s*.0157,y,z,.0023,.0023,.00093,A,F.grey,0,0,H,12);
      b.cyl(s*.01612,y,z,.00167,.00167,.00072,A,F.shadow,0,0,H,12);
    }
    for(let j=0;j<5;j++){
      const z=-.096+j*.0115;
      chunk(b,G,.01796*s,-.218-.17*(z+.071),z,.00043,.00061,.009,0x83765c,.16);
    }
  }
}

function magazine(R,g){
  const [mag,b]=assembly();
  // The lower third curves forward. Ribs, feed lips and a faded pull band follow it.
  const edge=[[-.091,-.058],[-.026,-.058],[-.026,-.145],[-.03,-.185],[-.039,-.23],[-.105,-.219],[-.097,-.173],[-.091,-.139]];
  side(b,edge,.026,0,F.parker,A,.00177);
  for(const a of [-1,1]){
    for(let j=0;j<4;j++){
      const z=-.084+.0164*j;
      side(b,[[z,-.08],[z+.008,-.08],[z+.008,-.145],[z+.004,-.184],[z-.004,-.216],[z-.012,-.215],[z-.004,-.176],[z,-.143]],
        .0013,a*.01483,F.iron,A,.00051);
    }
    mark(b,2,a*.0162,-.12,-.059,.053,.008,a*H);
  }
  chunk(b,G,0,-.216,-.071,.034,.018,.073,F.sand,.17,0,0,.002);
  chunk(b,G,0,-.23,-.073,.036,.012,.076,F.dark,.17,0,0,.002);
  for(const s of [-1,1])chunk(b,G,s*.0177,-.232,-.073,.0023,.008,.055,F.iron,.17);
  magWear(b);
  mergeInto(b,R,mag);g.add(mag);
  mag.userData.prims=[
    {box:[[0,-.105,-.059],[.015,.042,.033],[0,0,0]]},
    {box:[[0,-.182,-.065],[.016,.042,.034],[.17,0,0]]},
    {box:[[0,-.227,-.072],[.018,.012,.038],[.17,0,0]]}
  ];
  return mag;
}
export function carbine(R,g) {
  const b=new Builder(), boltG=upper(b,R,g);
  furniture(b);guard(b);front(b);fittings(b);mergeInto(b,R,g);
  const rs=aperture(R,g),mag=magazine(R,g);
  // These solids alone need to participate in the finger solver.
  const grip=[
    {box:[[0,-.078,.13],[.015,.054,.022],[-.3,0,0]]},
    {box:[[0,-.03,.015],[.021,.021,.105],[0,0,0]]},
    {box:[[0,-.074,.045],[.006,.003,.044],[0,0,0]]},
    {box:[[0,-.063,-.057],[.024,.023,.041],[0,0,0]]},
    {cyl:[[0,0,-.237],.0303,.102,[H,0,0]]},
    {box:[[0,.027,-.236],[.011,.005,.1],[0,0,0]]}
  ];
  return {rs,mag,boltG,grip};
}
