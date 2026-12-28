// Captured six-wheel lorry. The campaign still owns the DShK and both
// humans. The conversion clips onto the existing troop body and the roof
// load is carried to the chassis by four external pairs of uprights.
import { THREE as T, V3, clamp, mulberry32, yawOf } from './core.js';
import { H, TAU, sides, Panels, pivot as mount, runWheels, releaseRig, driveSeat, seated } from './motor-kit.js';
import { roadRig } from './motor-vehicles.js';
import { driveCab } from './driver-motion.js';
import { prefs } from './preferences.js';

const floor=3.6,gunY=floor+.968,gunZ=1.204;
const iron=0x354343,pine=0x49573e,olive=0x697857,soot=0x20292a,steel=0x8b9595;
const frost=0xc2d5df,snow=0xe4edf2,tape=0xd59b39,canvas=0x806b49;

function rack(b){
  for(const s of sides){
    const x=s*1.309;
    b.block(x,3.492,1.231,.081,.147,4.689,pine);
    for(const z of [-.965,.124,2.313,3.398]){
      b.block(x,2.741,z,.082,1.685,.098,iron);
      b.block(x,2.195,z,.106,.209,.163,olive);
      b.block(x,3.389,z,.117,.146,.163,olive);
      for(const y of [2.131,2.251,3.405,3.515])
        b.rod(x+s*.065,y,z,.021,.039,steel,0,H,6);
      b.link([x,3.117,z],[x,3.485,z+.251*(z<1?1:-1)],.033,iron,6);
      b.link([x,2.727,z],[s*.98,3.474,z],.039,pine);
      b.block(x,2.703,z,.091,.124,.101,tape);
    }
    for(const z of [-.965,.124,1.189,2.313]){
      const length=z===.124||z===1.189?1.087:1.071;
      b.link([x,2.44,z],[x,3.467,z+length],.029,iron,6);
      b.link([x,3.467,z],[x,2.44,z+length],.026,pine,6);
    }
    b.block(x,2.38,1.222,.083,.096,4.57,pine);
    for(let i=0;i<7;i++){
      const z=-.835+i*.66;
      b.block(x+s*.046,3.492,z,.015,.078,.236,i%2?tape:frost);
      b.block(x+s*.046,3.492,z+.23,.014,.077,.127,soot);
    }
    // Side-mounted spare cans, strapped outside the passenger compartment.
    for(let i=0;i<2;i++){
      const z=.619+i*.439;
      b.block(x+s*.097,2.259,z,.195,.537,.378,olive,0,0,0,.024);
      b.block(x+s*.096,2.504,z,.208,.057,.384,pine);
      b.rod(x+s*.107,2.561,z+.115,.055,.052,soot);
      b.link([x+s*.16,2.499,z-.117],[x+s*.16,2.563,z-.085],.015,iron);
      b.link([x+s*.16,2.563,z-.085],[x+s*.16,2.563,z+.061],.015,iron);
      for(const j of sides)b.link([x+s*.197,2.069,z+.129*j],[x+s*.197,2.421,z-.129*j],.009,pine);
    }
    b.block(x+s*.104,1.97,.839,.263,.056,.945,iron);
    b.block(x+s*.209,2.288,.836,.048,.056,.949,soot);
    b.block(x+s*.235,2.294,.853,.036,.083,.138,steel);
    // Tail ladder folds flush against the rolled canvas.
    const dx=s*.266+.469;
    b.rod(dx,2.479,3.802,.027,2.248,iron);
    for(const y of [1.414,2.277,3.529])b.link([dx,y,3.542],[dx,y,3.806],.032,pine);
    b.rod(dx,3.391,3.802,.03,.146,tape);
  }
  for(let j=0;j<8;j++){
    const y=1.433+j*.289;
    b.rod(.469,y,3.801,.023,.548,j%3?iron:steel,0,H,8);
    b.block(.47,y+.019,3.792,.331,.011,.034,frost);
  }
  // Composite planks over the roof bows with nonslip tread around the ring.
  b.block(0,3.556,1.212,2.622,.068,4.682,iron);
  for(let i=-6;i<=6;i++)b.block(i*.199,floor-.007,1.217,.194,.014,4.625,
    [0x586159,0x576055,0x626960][(i+6)%3]);
  for(const z of [-1.067,-.479,.31,1.832,2.644,3.491]){
    b.block(0,floor+.006,z,2.581,.012,.064,iron);
    for(const x of [-1.148,-.671,.677,1.173])b.rod(x,floor+.013,z,.017,.013,steel,0,0,6);
  }
  for(const s of sides)for(let j=0;j<6;j++){
    const x=s*(.419+j*.129);
    for(let i=0;i<8;i++)b.block(x,floor+.008,.631+i*.131,.084,.01,.018,
      i%3?0x727973:0x606861,0,j%2?.532:-.532);
  }
}

function bearing(b){
  // A fixed bearing meets the campaign weapon's moving cradle at -0.70 m.
  b.rod(0,floor+.036,gunZ,.493,.069,soot,0,0,24);
  b.rod(0,floor+.084,gunZ,.454,.047,pine,0,0,24);
  b.hoop(0,floor+.111,gunZ,.333,.02,steel,H,0,24);
  b.rod(0,floor+.166,gunZ,.236,.145,iron,0,0,20,.764);
  b.rod(0,floor+.231,gunZ,.183,.042,steel,0,0,20);
  b.rod(0,floor+.258,gunZ,.106,.063,soot,0,0,18);
  for(let j=0;j<12;j++){
    const a=j*TAU/12,x=Math.sin(a),z=Math.cos(a);
    b.rod(.391*x,floor+.121,gunZ+.391*z,.023,.031,steel,0,0,6);
    if(j%3===0)b.link([x*.292,floor+.107,gunZ+z*.292],[x*.117,floor+.236,gunZ+z*.117],.037,pine,6);
  }
  for(const s of sides){
    const x=s*1.255;
    let prev=null;
    for(const [z,h] of [[-.893,.043],[-.267,.226],[.468,.369],[1.412,.414],[2.145,.303],[2.84,.153],[3.304,.043]]){
      const cap=[x,floor+h,z];
      b.rod(x,floor+h/2,z,.028,h,iron,0,0,8);
      b.block(x,floor+.022,z,.109,.052,.132,pine);
      if(prev){
        b.link(prev,cap,.031,olive,8);
        b.link([x,prev[1]+.023,prev[2]], [x,cap[1]+.023,z],.013,frost,6);
      }
      if(h>.23)b.rod(x,floor+h-.061,z,.032,.069,tape,0,0,8);
      prev=cap;
    }
    for(const z of [-1.066,3.501])b.block(s*.568,floor+.028,z,.961,.052,.041,pine);
  }
}

function supply(b,x,z,caseColor,tall=false){
  const w=.423,h=tall?.239:.181,d=.651,y=floor+.019;
  b.block(x,y+h/2,z,w,h,d,caseColor,0,0,0,.015);
  b.block(x,y+h,z,w+.022,.052,d+.032,pine,0,0,0,.009);
  for(const j of sides){
    const a=z+j*.184;
    b.block(x,y+h+.033,a,w+.03,.023,.046,soot);
    for(const s of sides){
      b.block(x+s*.218,y+h*.53,a,.025,h+.013,.045,soot);
      b.block(x+s*.233,y+h-.038,a,.017,.066,.064,steel);
      b.block(x+s*.244,y+h-.038,a,.009,.033,.039,iron);
    }
    const v=z+j*.342;
    b.block(x,y+.105,v,.157,.063,.023,iron);
    b.rod(x,y+.123,v+j*.027,.013,.121,steel,0,H,7);
    b.block(x+.139,y+.096,v,.046,.093,.02,tape);
    b.block(x+j*.168,y+h+.034,z,.023,.019,.28,steel);
  }
  // A webbed canvas pouch and brass clips are recognisable from the gun.
  b.block(x,y+h+.031,z,.244,.036,.161,canvas,0,0,0,.008);
  for(const j of sides)b.block(x+j*.054,y+h+.054,z,.027,.014,.154,pine);
  if(!tall)for(let i=0;i<5;i++){
    const dx=x+(i-2)*.068;
    b.rod(dx,y+h+.043,z+.247,.012,.121,0xb68842,H,0,7);
    b.rod(dx,y+h+.043,z+.178,.009,.039,0x916e3b,H,0,7,.167);
  }
}

function winterEquipment(b){
  const random=mulberry32(22411);
  for(const s of sides){
    supply(b,s*.912,.062,s<0?0x60583c:0x576b56);
    supply(b,s*.917,2.218,s<0?0x6d8058:0x5c6657,true);
    // Small retaining cleats and the edges of compacted snow on the roof.
    for(let i=0;i<15;i++){
      const z=-1.032+i*.298;
      const a=s*(1.143-random()*.086),c=s*(1.064+random()*.1);
      b.quad([a,floor+.016,z],[s*1.29,floor+.026,z],[s*1.29,floor+.029,z+.287],
        [c,floor+.02,z+.287],i%3?frost:snow,'plate');
      if(i%4===1)b.block(s*1.017,floor+.028,z,.151,.031,.054,pine);
    }
    // Packed snow on the fenders, hood, windscreen brow and cab grips.
    b.block(s*1.06,1.358,-3.577,.293,.019,1.114,frost);
    b.block(s*.677,1.969,-3.736,.18,.028,.894,frost,-.133);
    b.block(s*.969,2.709,-3.164,.372,.041,.127,snow);
    for(let i=0;i<6;i++){
      const l=.061+.122*random();
      b.rod(s*(.611+random()*.496),2.682-l*.5,-3.237,.004,l,frost,0,0,5,2.75);
    }
    for(const z of [-2.431,-1.573])b.block(s*1.137,2.715,z,.113,.046,.231,snow);
    b.block(s*1.043,2.807,-2.321,.103,.092,1.568,soot);
    b.rod(s*1.042,2.893,-2.325,.029,1.539,steel,H,0,8);
    // Windshield-side marker lamps, at the actual cab roof line.
    b.block(s*.968,2.792,-3.062,.19,.142,.176,pine,0,0,0,.012);
    b.block(s*.968,2.819,-3.161,.128,.043,.041,0xffb242,0,0,0,0,'light');
    // Passenger grab rail fixed to the dash. These two mounts carry the
    // same bar the avatar's palms target.
    b.link([.566+s*.217,1.976,-2.797],[.566+s*.217,1.981,-2.579],.023,iron);
  }
  b.rod(.566,1.981,-2.579,.016,.477,steel,0,H,12);
  for(const s of sides)b.rod(.566+s*.147,1.981,-2.579,.022,.102,soot,0,H,10);
  for(let i=-3;i<=3;i++)b.block(.267*i,2.754,-2.42,.122,.023,1.162,i%2?snow:frost);
  // Snow on the front sill is kept low enough to see the road on full depression.
  for(let i=-8;i<=8;i++)b.block(i*.119,3.653,-1.087,.113,.023,.054,i%2?snow:frost);
}

function headlamps(group,body,owned){
  // Luminous dust in two lamp cones, plus feathered pools underneath them.
  // No additional world lights, so the landscape shader set stays unchanged.
  const material=new T.MeshBasicMaterial({
    vertexColors:true,transparent:true,blending:T.AdditiveBlending,
    depthWrite:false,side:T.DoubleSide,forceSinglePass:true
  });
  owned.add(material);
  function build(parent,name,rows,cols,vertex){
    const p=[],rgba=[],index=[];
    for(const s of sides)for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
      const [x,y,z,a]=vertex(s,i/rows,j/cols);
      p.push(x,y,z);rgba.push(1,.782,.478,a);
      if(!i||!j)continue;
      const n=p.length/3-1;
      index.push(n-cols-2,n-cols-1,n,n-cols-2,n,n-1);
    }
    const geom=new T.BufferGeometry();
    geom.setAttribute('position',new T.Float32BufferAttribute(p,3));
    geom.setAttribute('color',new T.Float32BufferAttribute(rgba,4));
    geom.setIndex(index);owned.add(geom);
    const m=new T.Mesh(geom,material);m.name=name;m.renderOrder=1;parent.add(m);
  }
  build(body,'headlamp haze',15,18,(s,u,v)=>{
    const a=v*TAU,w=.112+u*1.614,h=.112+u*.749;
    return [s*(.969+.701*u)+w*Math.cos(a),1.509-u*1.457+h*Math.sin(a),
      -4.342-u*10.08,.157*(1-u)**3];
  });
  build(group,'headlamp footprints',29,18,(s,u,v)=>{
    const x=v*2-1,spread=.842+u*4.711;
    const mask=Math.max(0,1-x*x)**2.93;
    const bright=.386*mask*Math.min(1,u*7)*(1-u)**1.47;
    return [s*(.969+u*1.46)+x*spread,.049,-5.051-21.05*u,bright];
  });
}

export function buildRoadTruck(parent){
  const group=mount(parent,'captured truck'),rig=roadRig('truck'),body=rig.group;
  const shadow=body.getObjectByName('underbody shade');
  group.add(body);
  if(shadow)group.add(shadow);
  const kit=mount(body,'gun deck'),b=new Panels(),owned=new Set();
  rack(b);bearing(b);winterEquipment(b);b.build(kit,'truck conversion');
  kit.traverse(node=>{if(node.geometry)owned.add(node.geometry);});
  headlamps(group,body,owned);
  const v={kind:'truck',rid:'river-escort',rig,v:0,s:0,arrived:false};
  const driverSeat={ls:V3(-.566,1.71,-2.124)};
  const crew=new Map(),pivot=V3();
  let time=0,bend=0,disposed=false;
  function locate(){
    if(!disposed)body.localToWorld(pivot.set(0,gunY,gunZ));
    return pivot;
  }
  function drive(x,distance,steer,t){
    if(disposed)return;
    const dt=t-time;
    v.v=dt>0&&dt<.4?clamp((distance-v.s)/dt,0,44):distance>0?22:0;
    v.s=distance;time=t;
    bend=clamp(steer,-1,1);
    group.position.set(x,0,0);
    group.rotation.set(0,-bend*.093,0);
    // Body, gun pivot and eye must share the same suspension.
    const travel=Math.min(1,Math.max(0,distance*.26))*(prefs.steady?.15:1);
    const heave=(.011*Math.sin(distance*.467)+.006*Math.sin(distance*1.129))*travel;
    const pitch=(.0052*Math.sin(distance*.423)+.0032*Math.sin(distance*1.16))*travel;
    const roll=.021*bend+.0047*Math.sin(distance*.843)*travel;
    body.position.y=heave;body.rotation.set(pitch,0,roll,'YXZ');
    let j=0;
    for(const z of rig.layout.axles)for(const s of sides)
      rig.suspension[j++]=-heave+pitch*z-roll*rig.layout.tread*s;
    rig.steer=-.212*bend;
    runWheels(rig,distance,rig.steer);
    group.updateWorldMatrix(true,true);
    return locate();
  }
  function seat(h,driver){
    if(disposed||!h||h.removed||h.alive===false)return;
    driver=!!driver;
    let state=crew.get(h);
    if(!state){
      state={prior:{sit:h.sit,grips:h.grips,noWeapon:h.noWeapon,sidearm:h.sidearm,handL:h.handL}};
      crew.set(h,state);
    }
    if(!state.pose||state.pose.driver!==driver){
      state.pose=seated(driver);
      if(!driver)state.pose.cabPose={roll:0,twist:0,duck:.69,handed:1};
      state.hands=driver?null:{L:V3(),R:V3()};
    }
    const s=h.sit=state.pose,m=body.matrixWorld;
    h.noWeapon=true;h.sidearm=0;h.handL=null;h.grips=state.hands;
    if(driver)driveCab(v,h,driverSeat,m);
    else{
      driveSeat(rig,h,.566,1.692,-2.124);
      const breath=Math.sin(2.17*time),bob=Math.sin(.808*v.s);
      s.lean=.358+.018*breath+.014*bob;
      s.cabPose.roll=.037*bend+.018*breath;
      s.cabPose.twist=-.073+.078*Math.sin(.73*time);
      s.cabPose.duck=.73+.111*bob;
      s.barL.set(.419,1.981,-2.579).applyMatrix4(m);
      s.barR.set(.713,1.981,-2.579).applyMatrix4(m);
      // Passenger grips are wrist targets, unlike the steering solution
      // which solves to the palm centre. Leave a glove's length behind the rail.
      h.grips.L.set(.371,1.973,-2.535).applyMatrix4(m);
      h.grips.R.set(.766,1.987,-2.541).applyMatrix4(m);
      s.footL.set(.402,1.318,-2.516).applyMatrix4(m);
      s.footR.set(.728,1.318,-2.54).applyMatrix4(m);
      h.pos.copy(s.seat);h.pos.y-=.9;
      h.aim.set(.093+.146*Math.sin(.83*time),-.136+.028*breath,-1).transformDirection(m);
    }
    h.yaw=yawOf(s.forward);
  }
  function dispose(){
    if(disposed)return;
    disposed=true;
    for(const [h,state] of crew)if(h.sit===state.pose)Object.assign(h,state.prior);
    crew.clear();
    group.removeFromParent();releaseRig(rig);
    for(const item of owned)item.dispose();
    owned.clear();group.clear();
  }
  drive(0,0,0,0);
  return {group,get pivot(){return locate();},drive,seat,dispose};
}
