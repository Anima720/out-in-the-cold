// Winter dispatch motorcycle. Local -Z is forward, as on the road rigs.
// Fixed fittings and both spoked wheels are batched once by finish.
import {THREE,V3} from './core.js';
import {Panels,pivot,contact,H,TAU,sides,seated} from './motor-kit.js';

const rubber=0x222629,steel=0x788083,ink=0x293337,coat=0x516662;
const teal=0x52decb,snow=0xdde9eb,amber=0xffaf37,radius=.368;
let stock;
function rim(){
  const b=new Panels(),g=new THREE.Group();
  b.hoop(0,0,0,.305,.057,rubber,0,H,28);
  for(const sign of sides){
    b.hoop(sign*.031,0,0,.27,.014,steel,0,H,26);
    b.hoop(sign*.033,0,0,.248,.012,ink,0,H,24);
    b.hoop(sign*.042,0,0,.328,.008,0x34383a,0,H,26);
    for(let n=0;n<28;n++){
      const a=(n+.18*sign)*TAU/28,y=Math.cos(a),z=Math.sin(a);
      b.block(sign*.032,.352*y,.352*z,.083,.031,.046,n%9?rubber:0x454b4b,a,.21*sign);
      if(!(n%2))b.link([sign*.048,.064*y,.064*z],
        [sign*.02,.257*Math.cos(a+.31*sign),.257*Math.sin(a+.31*sign)],.0046,steel,5);
    }
  }
  b.rod(0,0,0,.064,.117,ink,0,H,16);
  b.rod(.057,0,0,.143,.01,steel,0,H,22);
  b.hoop(.066,0,0,.127,.012,0x9ea0a1,0,H,22);
  for(let i=0;i<12;i++)b.rod(.066,.103*Math.cos(i*TAU/12),.103*Math.sin(i*TAU/12),.016,.009,ink,0,H,7);
  b.rod(0,0,0,.034,.245,steel,0,H);
  b.build(g,'spokes');return g;
}
function model(){
  const g=new THREE.Group(),shell=new Panels(),fork=new Panels();
  contact(g,.72,2.4,0,{radius,width:.163,tread:0,axles:[-.777,.766]});
  const stem=pivot(g,'steering head',0,0,-.68),wheel=rim();
  const front=wheel.clone();front.name='front wheel';front.position.set(0,radius,-.097);stem.add(front);
  wheel.name='rear wheel';wheel.position.set(0,radius,.766);g.add(wheel);
  const tank=new THREE.SphereGeometry(1,16,10);
  shell.add(tank,0,.891,-.322,.226,.191,.342,coat,.12);
  shell.add(tank,0,.979,-.349,.194,.103,.256,snow,.18);
  shell.rod(0,1.077,-.334,.058,.022,ink);
  shell.block(0,.803,.344,.353,.132,1.089,rubber,-.051,0,0,.029);
  shell.block(0,.828,.616,.358,.14,.558,0x353738,-.064,0,0,.024);
  shell.block(0,.689,.724,.372,.111,.704,coat,-.113,0,0,.028);
  shell.block(0,.674,1.082,.263,.085,.052,0xff4432,0,0,0,0,'light');
  shell.sign(1,0,.539,1.087,.373,.098,0,-.052);
  shell.block(0,.459,-.16,.349,.261,.513,ink,.023,0,0,.024);
  for(let i=0;i<8;i++)shell.block(0,.541+i*.024,-.204-i*.006,.397,.011,.219,steel);
  for(const s of sides){
    const x=s*.132;
    // Telescopic forks, frame rails, swing arm, rear spring and footpegs.
    fork.link([x,.366,-.097],[x,.884,.024],.034,steel);
    fork.link([x,.64,-.035],[x,1.108,.094],.048,coat);
    fork.link([x,.69,-.037],[x,.841,-.001],.051,rubber);
    shell.link([x,.994,-.544],[x,.288,-.307],.029,ink);
    shell.link([x,.288,-.307],[x,.317,.193],.03,steel);
    shell.link([x,.317,.193],[x,.75,.503],.026,ink);
    shell.link([x,.338,.071],[x,.369,.766],.034,ink);
    shell.link([x,.379,.746],[x,.73,.456],.028,steel);
    for(let i=0;i<7;i++)shell.hoop(x,.413+i*.034,.712-i*.028,.047,.01,0x966840,H-.68,0,10);
    shell.rod(s*.196,.426,-.073,.138,.077,steel,0,H,16);
    shell.rod(s*.242,.426,-.073,.084,.017,ink,0,H,15);
    for(const z of [-.164,.334])shell.rod(.242*s,.412,z,.024,.139,rubber,0,H);
    // Waterproof saddle packs with cinch straps and recognition tape.
    shell.block(.29*s,.641,.793,.244,.389,.459,coat,0,0,0,.028,'cloth');
    shell.block(.29*s,.839,.793,.266,.071,.476,0x647873,0,0,0,.022,'cloth');
    for(const z of [.66,.92])shell.block(.29*s,.686,z,.268,.404,.047,ink);
    shell.block(.411*s,.734,.789,.018,.038,.179,teal,0,0,0,0,'light');
    shell.link([.153*s,.849,.551],[.229*s,.969,.675],.019,steel);
    shell.link([.229*s,.969,.675],[.203*s,.964,.934],.019,steel);
    fork.link([0,1.061,.087],[s*.3,1.168,.192],.023,steel);
    fork.rod(s*.34,1.168,.192,.026,.163,ink,0,H);
    fork.link([s*.25,1.161,.19],[s*.294,1.332,.045],.011,steel);
    fork.block(s*.302,1.337,.036,.131,.079,.028,ink,0,.31*s,0,.019);
    fork.block(s*.302,1.337,.054,.113,.06,.009,0xb9c7ca,0,.31*s);
    fork.block(s*.187,.952,-.094,.088,.049,.052,amber,0,0,0,0,'light');
  }
  shell.link([.187,.388,-.306],[.222,.313,.271],.034,steel);
  shell.link([.222,.313,.271],[.237,.388,1.017],.064,ink);
  shell.link([.232,.336,.493],[.234,.38,.92],.068,steel);
  fork.block(0,.784,-.133,.237,.053,.624,coat,.03,0,0,.023);
  fork.rod(0,1.004,-.03,.144,.212,ink,H,0,18);
  fork.rod(0,1.004,-.145,.126,.024,0xffecc5,H,0,18,1,'light');
  fork.hoop(0,1.004,-.161,.133,.013,steel);
  fork.window(0,1.256,-.064,.343,.286,.271);
  fork.build(stem,'fork');shell.build(g,'dispatch');tank.dispose();
  return g;
}
export function bikeRig(){
  const group=(stock??=model()).clone();
  const front=group.getObjectByName('front wheel'),rear=group.getObjectByName('rear wheel');
  const bars=group.getObjectByName('steering head');
  return {group,front,rear,bars,turn(travel,steer){
    bars.rotation.y=steer;front.rotation.x=rear.rotation.x=-travel/radius;
  }};
}
export function mountBike(m,driver){
  const h=m.h,s=h.sit=seated(driver);s.kneeOut=.19;
  h.grips={L:s.barL,R:s.barR};h.noWeapon=true;
}
const direction=V3(0,0,-1);
export function poseBiker(v,p,t=0){
  const {m,ride:d}=p,h=m.h,a=h.sit,seat=d.ls;
  const rig=v.rig,matrix=rig.group.matrixWorld;
  a.seat.copy(seat);a.seat.y+=.095*t;a.seat.x+=d.sx*.194*t;
  a.seat.applyMatrix4(matrix);
  a.forward.copy(direction).transformDirection(matrix);
  a.up.set(0,1,0).transformDirection(matrix);
  a.lean=(d.drv?.196:.078)+.06*t;
  for(const side of sides){
    const grip=side<0?a.barL:a.barR,foot=side<0?a.footL:a.footR;
    if(d.drv)grip.set(.342*side,1.168,.192).applyMatrix4(rig.bars.matrixWorld);
    else grip.set(.196*side,1.086,.316).applyMatrix4(matrix);
    const swing=side!==d.sx?Math.sin(t*Math.PI):0;
    foot.set(.245*side+d.sx*t*.41,.438+.562*swing,seat.z-.226+.36*swing).applyMatrix4(matrix);
  }
  h.aim.copy(a.forward);h.yaw=v.yaw;
}
