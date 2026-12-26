// Underbarrels share the existing attachment origin and the animated breech
// path. The mounting channel stays with the rifle when the M203 tube moves.
import { THREE } from './core.js';
import { mat4 } from './geom.js';
import { H, finish as F, plate, side, screw, turned, band, ribs, assembly, mergeInto } from './armory.js';
import { A,C,G, blue,plum, box,slot, workshop,stamp,stud } from './model-kit.js';

const sides=[-1,1];

function saddle(b,start,end,width){
  box(b,0,-.0027,(start+end)*.5,width,.0096,end-start,F.graphite);
  for(const s of sides){
    const x=(width/2-.001)*s;
    box(b,x,-.002,(start+end)*.5,.0048,.012,end-start,F.receiver,A,0,0,.11*s);
    for(const z of [start+.014,end-.018]){
      box(b,x,.0002,z,.008,.011,.019,blue);
      screw(b,x+s*.0041,-.0003,z,.00345,s,.4,false);
    }
  }
}
function trigger(b,z,y){
  side(b,[[z-.028,y],[z-.023,y-.019],[z-.017,y-.024],[z+.022,y-.024],[z+.029,y-.017],
    [z+.029,y-.002],[z+.023,y-.002],[z+.021,y-.016],[z+.018,y-.019],[z-.015,y-.019],
    [z-.018,y-.016],[z-.021,y]],.009,0,F.iron,A,.00078);
  side(b,[[z,y],[z+.008,y],[z+.007,y-.011],[z+.002,y-.016],[z-.005,y-.016],
    [z+.001,y-.01]],.0053,0,F.parker,C,.0005);
}
function bore(g,R,y,z,r){
  // Recessed black stop behind the bright front lip.
  const face=new THREE.Mesh(new THREE.CircleGeometry(r,26),R.bore);
  face.position.set(0,y,z);face.rotation.y=Math.PI;g.add(face);
}

function tube40(b,Y,Z,L,gp){
  const m=mat4(0,Y,0),a=Z-L/2,t=Z+L/2;
  turned(b,[[a,.0201],[a,.0227,F.parker],[a+.0017,.0236],[a+.008,.0236],[a+.0095,.0221],
    [t-.01,.0221],[t-.008,.0238],[t-.0014,.0238],[t,.0224,F.grey],[t,.0201,F.parker],
    [t-.001,.0199,F.shadow],[a+.001,.0199,F.shadow],[a,.0201]],gp?F.receiver:F.iron,A,m,28);
  if(gp){
    // Turned forward shoulder and segmented collars on the shorter unit.
    for(const [z,w,r] of [[a+.022,.011,.0245],[a+.058,.006,.024],[a+.094,.009,.0239],
      [t-.046,.01,.0239],[t-.024,.007,.0245]])band(b,z,w,.0219,r,blue,A,m,18);
    ribs(b,mat4(0,Y,a+.039),.0224,.0048,.024,13,F.iron,A,.0017);
    band(b,t-.017,.0027,.0221,.0227,F.parker,C,m,18);
    for(const s of sides){
      box(b,.0209*s,Y+.006,Z+.024,.0043,.011,.086,F.receiver);
      box(b,.0229*s,Y+.007,Z+.025,.001,.003,.067,F.graphite);
    }
  }else{
    // The ribbed elastomer sleeve is on the sliding barrel, including its
    // thumb stop and the small retaining washers at either end.
    const start=a+.034,end=t-.021;
    turned(b,[[start,.0219],[start+.004,.0248],[end-.003,.0248],[end,.022]],F.pad,G,m,24);
    for(let j=0;j<14;j++){
      const z=start+.008+j*(end-start-.016)/13;
      turned(b,[[z-.0029,.0246],[z-.0022,.026],[z+.0022,.026],[z+.0029,.0246]],F.iron,G,m,18);
    }
    for(const z of [a+.026,t-.014])band(b,z,.005,.0218,.0235,F.parker,C,m,20);
    for(const s of sides){
      box(b,.019*s,Y+.012,Z+.006,.009,.012,.149,F.graphite,G);
      box(b,.0218*s,Y+.013,Z+.002,.0049,.008,.136,F.iron,G);
    }
  }
}

function gpHousing(b,z){
  side(b,[[z,-.007],[z+.066,-.007],[z+.078,-.015],[z+.075,-.043],[z+.065,-.051],
    [z+.041,-.049],[z+.032,-.041],[z+.009,-.041],[z,-.035]],.037,0,F.receiver,A,.0019);
  side(b,[[z+.052,-.04],[z+.08,-.035],[z+.091,-.099],[z+.059,-.102],[z+.054,-.091],
    [z+.056,-.078],[z+.051,-.069]],.025,0,plum,G,.0027);
  trigger(b,z+.023,-.04);
  for(const s of sides){
    box(b,s*.0207,-.022,z+.047,.0037,.017,.048,F.graphite);
    for(const zz of [.03,.063])stud(b,s*.023,-.022,z+zz,.0037,s);
    for(let j=0;j<7;j++)box(b,s*.0155,-.057-j*.0058,z+.067+j*.00087,.00177,.0024,.022,0x482c2a,G,-.16);
    screw(b,s*.0156,-.091,z+.07,.0032,s,.6,false);
  }
  // Folding quadrant and scaled plate on the visible left shoulder.
  const x=-.0231,cz=z+.011,y=-.022;
  b.cyl(x,y,cz,.018,.018,.006,A,F.receiver,0,0,H,24);
  b.cyl(x-.004,y,cz,.0154,.0154,.003,A,F.iron,0,0,H,24);
  for(let i=0;i<14;i++){
    const a=.19*i-.82;
    box(b,x-.00576,y+.012*Math.cos(a),cz+.012*Math.sin(a),.00057,i%3?.0021:.0045,.00083,
      i===4?0xe7a455:F.sand,G,a);
  }
  box(b,x-.0061,y+.0003,cz-.018,.0027,.005,.043,F.graphite,A,-.028);
  screw(b,x-.00756,y,cz,.0048,-1,.47,false);
  stamp(b,20,-.02067,-.036,z+.049,.045,.008);
}

function glHousing(b,z){
  side(b,[[z,-.005],[z+.065,-.005],[z+.079,-.013],[z+.079,-.032],[z+.069,-.044],
    [z+.031,-.044],[z+.021,-.04],[z+.007,-.04],[z,-.034]],.041,0,F.receiver,A,.00195);
  b.cyl(0,-.026,z+.005,.022,.022,.012,A,F.graphite,H,0,0,22);
  trigger(b,z+.045,-.04);
  for(const s of sides){
    const x=.0226*s;
    box(b,x,-.012,z+.037,.003,.008,.068,F.iron);
    for(const zz of [.019,.066])screw(b,x+.0019*s,-.012,z+zz,.0029,s,.45,false);
    stud(b,x,-.036,z+.045,.0032,s);
    // Safety lever and external barrel release paddle.
    side(b,[[z-.002,-.024],[z+.017,-.019],[z+.024,-.024],[z+.019,-.029],[z-.007,-.03]],
      .004,s*.024,F.iron,A,.00062);
    stud(b,.027*s,-.024,z+.015,.0032,s);
    for(let i=0;i<4;i++)box(b,s*.0267,-.026,z-.003+i*.003,.001,.005,.0015,F.parker);
  }
  stamp(b,19,-.02268,-.024,z+.045,.044,.0076);
  stamp(b,18,-.02268,-.032,z+.049,.038,.0053);
}

export function buildM203(VM,gp){
  const R=workshop(VM),[g,b]=assembly(),[barrel,q]=assembly();
  const Y=-.026,L=gp?.19:.21,Z=gp?-.045:-.035;
  const rear=Z+L/2,front=Z-L/2;
  saddle(b,front+.021,rear+.058,.027);
  tube40(q,Y,Z,L,gp);
  if(gp)gpHousing(b,rear);
  else glHousing(b,rear);
  mergeInto(b,R,g);mergeInto(q,R,barrel);g.add(barrel);
  bore(barrel,R,Y,front+.038,.0202);
  return {g,barrel,kind:gp?'gp':'gl',Y,Z,L,muzzle:new THREE.Vector3(0,Y,front-.01),hand:-.046};
}

export function buildMasterkey(VM){
  const R=workshop(VM),[g,b]=assembly(),top=mat4(0,-.016,0),bottom=mat4(0,-.042,0);
  saddle(b,-.104,.117,.026);
  turned(b,[[-.173,.0096],[-.173,.0127],[-.172,.0134],[-.15,.0134],[-.149,.0121],
    [.068,.0121],[.071,.0136],[.079,.0136],[.079,.0095],[-.173,.0096,F.black]],blue,A,top,24);
  b.cyl(0,-.042,-.056,.0109,.0109,.182,A,F.graphite,H,0,0,18);
  for(const z of [-.168,-.152,.065])band(b,z,.0038,.012,.014,F.parker,C,top,20);
  band(b,-.143,.017,.0097,.0125,F.receiver,A,bottom,18);
  ribs(b,mat4(0,-.042,-.143),.0125,.0028,.013,16,blue,A,.0012);
  // Retaining strap and ventilated pump saddle around the two tubes.
  plate(b,slot(0,-.029,.032,.055,.009),.009,mat4(0,0,-.13),F.iron,A,.00085,
    [slot(0,-.016,.026,.024,.01),slot(0,-.042,.023,.022,.009)]);
  plate(b,[[-.015,-.016],[-.017,-.049],[-.012,-.056],[.012,-.056],[.017,-.049],[.015,-.016]],
    .085,mat4(0,0,-.078),F.pad,G,.0025);
  for(let j=0;j<8;j++){
    const z=-.114+j*.01;
    box(b,0,-.0569,z,.027,.004,.0057,F.graphite,G);
    for(const s of sides)box(b,.0188*s,-.037,z,.0034,.032,.0054,F.iron,G,.13);
  }
  for(const s of sides){
    box(b,s*.014,-.026,.014,.003,.006,.112,F.parker,C);
    screw(b,s*.0168,-.028,-.13,.0035,s,.13,false);
  }
  // Scalloped receiver with exposed underside loading port.
  side(b,[[-.004,-.011],[.124,-.011],[.137,-.019],[.139,-.048],[.129,-.056],
    [.08,-.056],[.077,-.031],[.004,-.031]],.028,0,blue,A,.00168);
  for(const s of sides){
    side(b,[[.004,-.029],[.081,-.029],[.086,-.054],[.007,-.054]],.003,.014*s,
      F.receiver,A,.00067);
    for(const z of [.008,.077,.122])stud(b,.0162*s,-.037,z,.00267,s);
    screw(b,.01598*s,-.02,.126,.0039,s,.27,false);
    box(b,.0148*s,-.013,.055,.003,.005,.104,F.graphite);
  }
  box(b,0,-.032,.047,.024,.002,.064,F.shadow);
  box(b,0,-.034,.041,.016,.003,.057,F.grey,C,.08);
  box(b,.016,-.024,.039,.003,.012,.056,F.black);
  box(b,.0176,-.024,.045,.002,.009,.039,F.parker,C);
  box(b,.022,-.024,.06,.013,.008,.01,F.iron);
  stamp(b,21,-.01595,-.023,.055,.069,.0089);
  stamp(b,18,-.01589,-.043,.105,.039,.0054);
  trigger(b,.106,-.052);
  mergeInto(b,R,g);bore(g,R,-.016,-.135,.0096);
  return {g,kind:'sg',muzzle:new THREE.Vector3(0,-.016,-.18),hand:-.04};
}
