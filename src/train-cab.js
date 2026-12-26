// The cab's metalwork belongs to the rigid shell. Only the rotating needles,
// door leaf and two handles need to move independently.
import { THREE as T, clamp } from './core.js';
import { Builder, mat4 } from './geom.js';
import { beam, block } from './industry.js';
import { plate } from './train-print.js';

const H=Math.PI*.5, cos=Math.cos(.6), sin=Math.sin(.6);
const glass=new T.PlaneGeometry();
export function pane(b,x,y,z,w,h,ry=0){
  b.add(glass,'glassT',0xffffff,mat4(x,y,z,0,ry,0,w,h,1));
}
export function doorFrame(b,w,h){
  const x=-w*.5,W=w-.02;
  block(b,x,.561,0,W,1.122,.052,'paint',0x56704f);
  block(b,x,(h+1.778)*.5,0,W,h-1.778,.052,'paint',0x56704f);
  for(const side of [-1,1]){
    block(b,x+.34*side,1.45,0,.1,.656,.052,'paint',0x56704f);
    block(b,x+.294*side,1.45,0,.037,.692,.071,'steel',0x262d29);
    block(b,x,1.45+side*.326,0,.578,.041,.069,'steel',0x262d29);
    block(b,x+.321*side,.52,.031,.022,.32,.02,'dark',0x35402d);
    b.cyl(-.028,.93+side*.61,.02,.023,.023,.112,'steel',0x736653,0,0,0,7);
    block(b,-w+.085,.986,side*.031,.089,.149,.018,'dark',0x303731);
    b.cyl(-w+.085,1.013,side*.048,.022,.022,.026,'steel',0x958771,H,0,0,8);
    block(b,-w+.151,1.019,side*.065,.155,.029,.024,'steel',0xb3ad9b);
  }
  pane(b,x,1.45,0,.579,.649);
  block(b,x,.15,.029,w-.04,.29,.014,'paint',0x8f2a22);
  block(b,x,.883,-.026,w-.115,.035,.04,'dark',0x222222);
}
function bezel(b,x,y,z,w,h){
  for(const side of [-1,1]){
    block(b,x+side*w*.5,y,z,.048,h+.065,.058,'steel',0x2a3029);
    block(b,x,y+side*h*.5,z,w-.036,.054,.056,'steel',0x242827);
  }
}

function consolePoint(row,depth,assist=false){
  return [(assist?2.9:2.97)+row*cos+depth*sin,(assist?-55.98:-55.92)-row*sin+depth*cos];
}
const dialX=[.422,.674,.927,1.179,-.712,-.494];
const dialAt=(i,depth)=>[dialX[i], ...consolePoint(i>=4?.011:-.013,depth,i>=4)];
const dialRadius=i=>i>=4?.061:.077;
function consoleDetails(b){
  for(let i=0;i<dialX.length;i++){
    const r=dialRadius(i);
    b.cyl(...dialAt(i,.038),r+.012,r+.016,.029,'steel',0x282c28,H-.6,0,0,16);
    b.cyl(...dialAt(i,.054),r+.004,r+.009,.014,'steel',0x806e54,H-.6,0,0,20);
    plate(b,'dial'+i,...dialAt(i,.063),2*r,2*r,0,-.6,true);
    b.cyl(...dialAt(i,.071),.007,.008,.013,'steel',0x3b3d32,H-.6,0,0,8);
  }
  for(let i=0;i<6;i++){
    const x=.32+i*.17;
    b.cyl(x,...consolePoint(.123,.042),.025,.029,.024,'steel',0x191d1b,H-.6,0,0,8);
    b.cyl(x,...consolePoint(.123,.058),.018,.018,.015,['red','indG','indA'][i%3],0,H-.6,0,0,8);
  }
  // Leave the gantry clear of the moving throttle grip.
  for(const x of [.569,.768,.966,1.165]){
    block(b,x,2.836,-55.621,.094,.016,.112,'cabin',0x4d5850);
    b.cyl(x,2.849,-55.62,.023,.026,.016,'steel',0x696c61,0,0,0,8);
    b.cyl(x,2.878,-55.631,.009,.013,.054,'steel',0xbab8a9,-.49,0,0,7);
    block(b,x,2.902,-55.644,.032,.013,.025,'cabin',0x2d302c);
  }
  for(let i=0;i<8;i++){
    block(b,.385,2.964,-55.74+.033*i,i%2?.026:.043,.009,.007,'cabin',0xd8c08a);
  }
  for(const [x,key] of [[.66,'panel'],[1.032,'volts']])plate(b,key,x,2.835,-55.505,.187,.051,0,-H);
  // A steel saddle and pipe take the brake valve down into the desk.
  block(b,1.19,2.758,-55.381,.288,.083,.453,'cabin',0x455047);
  beam(b,[1.19,2.458,-55.527],[1.19,2.733,-55.211],.116,.061,'steel',0x505b50);
  b.cyl(1.196,2.56,-55.39,.028,.029,.362,'steel',0x775537,0,0,0,8);
  b.cyl(1.196,2.395,-55.459,.024,.024,.178,'steel',0x775537,H,0,0,8);
  b.cyl(1.2,2.93,-55.39,.096,.108,.029,'steel',0x896749,0,0,0,12);
  plate(b,'valve',1.19,2.758,-55.151,.193,.054);
  for(let i=0;i<3;i++){
    const x=-1.199+.095*i;
    b.cyl(x,2.866,-55.629,.028,.028,.041,'steel',0x24261d,H,0,0,9);
    block(b,x,2.882,-55.605,.005,.018,.008,'cabin',0xe6dec5);
  }
}

export function instrumentCluster(material){
  const b=new Builder();
  block(b,0,.255,0,.041,.766,.018,'arm',0x161b1a);
  block(b,0,.627,0,.032,.184,.021,'arm',0xb43a22);
  const pointers=new T.InstancedMesh(b.geometry('arm'),material,dialX.length);
  const axes=dialX.map((x,i)=>{
    const r=dialRadius(i);return mat4(...dialAt(i,.069),-.6,0,0,r,r,r);
  });
  const m=new T.Matrix4();
  const settings=[[.67,0,-.24],[.055,0,.65],[.14,.53,0],[.73,-.051,0],[.57,0,0],[.64,0,-.13]];
  let throttle=-1,brakes=-1;
  function sync(lever,brake){
    if(lever===throttle&&brake===brakes)return;
    throttle=lever;brakes=brake;
    for(let i=0;i<axes.length;i++){
      const [idle,power,air]=settings[i], f=idle+power*lever+air*brake;
      m.makeRotationZ((.685-1.37*clamp(f,0,1))*Math.PI).premultiply(axes[i]);
      pointers.setMatrixAt(i,m);
    }
    pointers.instanceMatrix.needsUpdate=true;
  }
  sync(0,0);
  pointers.boundingSphere=new T.Sphere(new T.Vector3(.25,2.995,-55.888),1.22);
  return {pointers,sync};
}

export function cabFinish(b){
  consoleDetails(b);
  const rz=-51.989;
  bezel(b,-.675,3.425,rz,1.05,.85);
  for(const side of [-1,1]){
    bezel(b,.71*side,3.5,-56.105,1.18,.9);
    for(const z of [-55.65,-54])block(b,side*1.424,3.45,z,.078,.938,.061,'steel',0x242d27);
    for(const y of [3.002,3.9])block(b,side*1.424,y,-54.825,.072,.065,1.58,'steel',0x242d27);
    // The red marker stays clear of the rear window and the opening door.
    const x=side*1.297;
    b.cyl(x,4.125,-51.965,.087,.096,.113,'steel',0x273027,H,0,0,10);
    b.cyl(x,4.125,-51.895,.061,.061,.032,'red',0,H,0,0,12);
    block(b,x,4.228,-51.931,.18,.028,.176,'dark',0x364134);
    block(b,x,4.251,-51.937,.156,.028,.139,'snow');
    block(b,side*.991,1.381,-51.95,.497,.304,.149,'paint',0x8f2a22);
    for(const y of [2.31,3.692]){
      block(b,side*1.398,y,-51.945,.062,.074,.139,'steel',0x4e524a);
    }
    b.cyl(side*1.398,3,-51.896,.023,.023,1.437,'steel',0xb4ad98,0,0,0,7);
  }
  block(b,-.619,2.567,-51.978,1.059,.323,.068,'dark',0x343328);
  plate(b,'loco',-.619,2.567,-51.94,.988,.277);
  // Window motor, boot seal and pulls. Avoid putting new pieces in front
  // of the crewman's hands or the step to the gun car.
  block(b,-.298,3.924,-51.957,.211,.095,.11,'dark',0x252a29);
  beam(b,[-.294,3.923,-51.89],[-.806,3.335,-51.89],.023,.021,'dark',0x232523);
  beam(b,[-.943,3.071,-51.914],[-.678,3.574,-51.914],.033,.046,'dark',0x1c2021);
  for(const x of [.31,1.316]){
    block(b,x,2.835,-51.958,.067,.785,.087,'steel',0x2e3028);
    b.cyl(x,2.835,-51.89,.018,.018,.725,'steel',0xb69662,0,0,0,7);
    for(const y of [2.505,3.161])block(b,x,y,-51.93,.046,.052,.126,'steel',0x655738);
  }
  for(const z of [-51.957,-51.901])block(b,.82,1.914,z,.709,.013,.023,'steel',0x363a36);
  block(b,-.971,3.777,-53.412,.047,.191,.517,'cabin',0x323529);
  plate(b,'watch',-.943,3.777,-53.412,.482,.168,H);
  for(const z of [-53.782,-53.011])block(b,-.962,3.31,z,.064,.21,.04,'steel',0x747365);
}
