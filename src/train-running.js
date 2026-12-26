// Each axle belongs to the car shell. The two spinning wheels share a
// continuous turned section so neither flange overlaps another spinning face.
import { THREE as T } from './core.js';
import { mat4 } from './geom.js';
import { plate } from './train-print.js';
import { block, beam } from './industry.js';
// world.js places a 100 mm rail at y=.39. Keep both the campaign and
// background train rolling at the tread radius above its running surface.
export const RADIUS=.35, AXLE=.44+RADIUS;
const H=Math.PI*.5, sides=[-1,1];
const {sin,cos,sqrt}=Math;
const pipe=new T.CylinderGeometry(1,1,1,6,1,true);

export function wheelRim(b){
  const profile=[[.048,-.059],[.186,-.045],[.404,-.061],[.44,-.05],
    [.44,.05],[.404,.061],[.186,.045],[.048,.059]];
  const rim=new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),12);
  const p=rim.attributes.position,c=new T.BufferAttribute(new Float32Array(3*p.count),3);
  for(let i=0;i<p.count;i++){
    const d=Math.hypot(p.getX(i),p.getZ(i)),k=d>.437?.56:d>.36?.11:d>.19?.066:.17;
    c.setXYZ(i,k,k*.965,k*.94);
  }
  rim.setAttribute('color',c);
  b.add(rim,'dark','keep',mat4(0,0,0,0,0,H,RADIUS/.44,1,RADIUS/.44));
  for(const s of sides)block(b,.055*s,.232,0,.026,.109,.055,'dark',0x70695a);
}
export function wheelBox(b,z){
  b.add(pipe,'dark',0x343535,mat4(0,AXLE,z,0,0,H,.066,2.08,.066));
  for(const s of sides){
    block(b,s*.99,AXLE+.105,z,.284,.408,.332,'dark',0x373938);
    block(b,s*1.139,AXLE,z,.053,.244,.274,'steel',0x4c4b43);
    b.cyl(s*1.185,AXLE,z,.102,.105,.068,'dark',0x242927,0,0,H,7);
    block(b,s*1.053,AXLE+.171,z,.228,.092,.5,'dark',0x494541);
  }
}
export function hanger(b,z,span){
  for(const s of sides){
    for(const end of sides)beam(b,[s*1.041,.744,z+.414*end],[s*1.041,.609,z+span*end],.099,.078,'dark',0x383a37);
    block(b,s*1.05,.565,z,.183,.081,.838,'steel',0x333433);
    for(let i=0;i<3;i++){
      block(b,s*1.137,.635+.065*i,z,.064,.034,.657-i*.127,'steel',0x574e40);
    }
    // Inspection squares on the underframe beside the bearing cap.
    for(const d of [-span,span])block(b,s*1.575,1.298,z+d,.023,.079,.231,'steel',0x8f8270);
  }
}
export function walkwayJoint(b,a,c,y){
  const z=(a.z1+c.z0)*.5;
  for(const s of sides){
    for(const d of [.21,-.21]){
      block(b,s*.885,y-.015,z+d,.602,.016,.036,'steel',0x3c423d);
    }
    // Brake jumper is fixed to the same trailing headstock as the footplate.
    const path=new T.QuadraticBezierCurve3(new T.Vector3(s*.64,1.19,a.z1-.019),
      new T.Vector3(s*.955,.37,z),new T.Vector3(s*.657,1.19,c.z0+.025));
    b.add(new T.TubeGeometry(path,6,.036,5),'dark',0x252821);
    b.cyl(s*.807,.794,z,.051,.05,.147,'steel',0x786047,H,0,0,6);
    block(b,s*1.235,y+.002,z,.042,.015,.878,'steel',0x95896d);
    block(b,s*1.234,y-.031,z,.056,.061,.887,'steel',0x4e4f45);
  }
}

export function fanDeck(b,y,front){
  // Radiator fans emerge above the snow. Circular rims cast a shallow
  // shadow under the slats without transparent grille textures.
  for(const z of [front+1.6,front+3.2]){
    b.cyl(0,y+.119,z,.638,.664,.081,'dark',0x151616,0,0,0,16);
    b.add(new T.TorusGeometry(.598,.021,4,20),'steel',0x535853,mat4(0,y+.175,z,H));
    for(let j=-4;j<=4;j++){
      const dz=j*.127;
      block(b,0,y+.17,z+dz,2*sqrt(.601**2-dz**2),.033,.057,'steel',0x545c54);
    }
    block(b,0,y+.194,z,.042,.026,1.185,'steel',0x757969);
    b.cyl(0,y+.207,z,.116,.134,.046,'dark',0x393f38,0,0,0,10);
  }
  block(b,0,y+.135,-58.6,1.19,.049,1.29,'dark',0x464a45);
  block(b,0,y+.158,-58.6,1.067,.041,1.15,'paint',0x56704f);
  for(const s of sides){
    block(b,s*.502,y+.195,-58.6,.033,.041,.976,'steel',0x4f534c);
    block(b,s*.486,y+.211,-58.762,.061,.017,.528,'snow');
  }
  b.cyl(.35,y+.553,-61.2,.204,.211,.037,'dark',0x343635,0,0,0,10);
  b.cyl(.35,y+.605,-61.2,.141,.141,.03,'dark',0x0d0d0d,0,0,0,10);
}

export function gunPosition(b,y,pivot){
  // Toe plates mark the low jump-side walkway without closing the gap.
  for(let z=-49.5;z<=-39.5;z+=2.5){
    block(b,1.739,y-.163,z,.413,.079,.095,'dark',0x3a3932);
    beam(b,[1.537,y-.385,z],[1.917,y-.157,z],.049,.078,'steel',0x59574c);
  }
  block(b,1.941,y-.081,-44.5,.049,.049,11.493,'steel',0x85745a);
  for(let i=0;i<21;i++){
    const z=-49.835+i*.535;
    block(b,1.758,y-.062,z,.299,.016,.046,'dark',0x4b4a40);
    block(b,1.942,y-.055,z,.058,.014,.275,'cabin',0xcf953b);
  }
  block(b,1.917,y+.022,-45.2,.061,.235,.081,'steel',0x4f514f);
  b.cyl(1.92,y+.976,-45.2,.027,.027,.314,'cabin',0xe0b467,0,0,0,8);
  b.cyl(1.92,y+1.141,-45.2,.031,.031,.037,'dark',0x252524,0,0,0,8);
  // Bearing ring and a bolted base plate darken the gun's contact shadow.
  for(let i=0;i<8;i++){
    const a=i*Math.PI*.25;
    b.cyl(.38*sin(a),y+.109,pivot+.38*cos(a),.03,.032,.026,'steel',0x817d72,0,0,0,6);
  }
  b.cyl(0,y+.773,pivot,.174,.172,.078,'steel',0x4f5242,0,0,0,12);
  b.cyl(0,y+.711,pivot,.151,.151,.032,'dark',0x171918,0,0,0,12);
}

export function brakeWheel(b,z,y){
  const x=.9;
  block(b,x,y+1.085,z-.157,.086,.376,.083,'dark',0x272a2b);
  b.cyl(x,y+1.25,z-.215,.046,.052,.156,'steel',0x6c5843,H,0,0,8);
  b.add(new T.TorusGeometry(.231,.024,5,18),'steel',0x90502f,mat4(x,y+1.25,z-.252));
  for(let i=0;i<3;i++){
    const a=i*Math.PI/3;
    const d=.218*sin(a),h=.218*cos(a);
    for(const s of sides)beam(b,[x+s*d,y+1.25+s*h,z-.25],[x+s*d*.17,y+1.25+s*h*.17,z-.25],.025,.022,'steel',0x5c4936);
  }
  b.cyl(x+.225,y+1.25,z-.313,.021,.023,.127,'dark',0x222423,H,0,0,7);
  block(b,-1.2,y+1.046,z-.115,.083,.292,.094,'steel',0x494849);
  b.cyl(-1.2,y+1.15,z-.07,.104,.1,.152,'dark',0x3e413e,H,0,0,9);
}

// Close-up ammunition links share the existing gun metal material. Thin
// raised edges catch the sky without moving the sight, muzzle or grips.
export function gunFeed(b){
  const shape=[[.0008,-.068],[.007,-.041],[.007,-.029],[.008,-.019],[.008,.051],[.005,.057],[0,.057]];
  const round=new T.LatheGeometry(shape.map(p=>new T.Vector2(...p)),7);
  const p=round.attributes.position,c=new T.BufferAttribute(new Float32Array(3*p.count),3);
  for(let i=0;i<p.count;i++){
    const brass=p.getY(i)>-.032;
    c.setXYZ(i,brass?8.4:5.3,brass?4.86:1.74,brass?1.54:.8);
  }
  round.setAttribute('color',c);
  for(let i=0;i<6;i++){
    const t=i/5,x=-.182+t*.094,y=.093+sin(t*Math.PI)*.026;
    b.add(round,'gunW','keep',mat4(x,y,.059,H));
    for(const z of [.059,.088]){
      b.cyl(x,y,z,.01,.01,.012,'gun',0,H,0,0,7);
      if(i<5)block(b,x+.009,y-.004,z,.018,.005,.011,'dark',0x363535);
    }
  }
  for(const z of [.019,.11])block(b,-.149,.09,z,.061,.012,.008,'dark',0x181a1b);
  for(const x of [-.062,.062]){
    block(b,x,.057,.433,.018,.023,.016,'gunW');
    b.cyl(x,.059,.446,.006,.006,.013,'steel',0x6d675c,H,0,0,7);
    for(const z of [-.118,.266])b.cyl(x,.127,z,.004,.004,.007,'gunW',0,0,0,0,7);
  }
  block(b,0,.111,.334,.056,.011,.073,'dark',0x151718);
  for(const x of [-.021,.021])block(b,x,.121,.333,.019,.011,.055,'gunW');
  for(let j=0;j<4;j++)block(b,0,.126,.316+j*.012,.054,.004,.005,'steel',0x676960);
  block(b,-.201,.017,.225,.054,.093,.013,'dark',0x404033);
  block(b,-.201,.041,.234,.071,.048,.012,'steel',0x665945);
  for(const x of [-.264,-.138])block(b,x,-.028,.224,.014,.174,.012,'steel',0x555840);
}

// A pressed rib with a narrow crown. The wider feet meet the wagon skin.
const rib=new T.BoxGeometry(.087,1,.17);
{
  const p=rib.attributes.position;
  for(let i=0;i<p.count;i++)if(p.getX(i)>0)p.setZ(i,p.getZ(i)*.57);
  rib.computeVertexNormals();
}
export function gondolaRib(b,side,z,y,top){
  b.add(rib,'pRust',0xffffff,mat4(side*1.568,(y+top)*.5,z,0,side===1?0:Math.PI,0,1,top-y-.009,1));
}
export function tailBeam(b,z,y){
  // Keep the centre free for boarding. The paint and ladders belong to
  // the existing endboard and extend no farther than the original coupler.
  block(b,0,y+.956,z-.042,2.869,.091,.062,'steel',0x777665);
  block(b,0,y+.085,z-.036,2.857,.127,.056,'paint',0x8f2a22);
  for(const side of sides){
    const x=side*1.126;
    block(b,side*.922,y+.528,z-.028,.874,.725,.053,'pOlive');
    for(let j=0;j<3;j++){
      block(b,side*.91,y+.28+j*.151,z+.008,.757,.049,.037,'steel',0x454d44);
    }
    for(const u of [.432,1.382])block(b,u*side,y+.477,z-.006,.067,.848,.105,'steel',0x52574c);
    block(b,side*.921,y+.773,z+.006,.774,.153,.033,'dark',0x252827);
    plate(b,'warning',side*.921,y+.773,z+.027,.747,.121);
    b.cyl(x,y-.266,z+.057,.104,.142,.31,'dark',0x353938,H,0,0,8);
    b.cyl(x,y-.266,z+.223,.182,.176,.035,'steel',0x5e564e,H,0,0,10);
    const grip=side*.73;
    for(const y0 of [.225,.633])block(b,grip,y+y0,z+.056,.052,.044,.119,'steel',0x847258);
    b.cyl(grip,y+.427,z+.105,.022,.022,.446,'steel',0xb8a277,0,0,0,7);
    block(b,side*.413,y+.009,z+.142,.238,.038,.199,'steel',0x726f5a);
    beam(b,[side*.42,y-.169,z+.007],[side*.42,y-.014,z+.21],.05,.048,'dark',0x393632);
    block(b,side*.167,y-.294,z+.457,.092,.172,.217,'steel',0x504d44);
  }
  block(b,0,y+.571,z-.024,.771,.339,.059,'dark',0x42443b);
  plate(b,'tail',0,y+.571,z+.01,.739,.29);
  for(const x of [-.253,.253]){
    block(b,x,y+.247,z-.042,.127,.162,.067,'steel',0x444540);
    b.cyl(x,y+.257,z+.012,.031,.032,.061,'steel',0x8a7258,H,0,0,6);
  }
}
