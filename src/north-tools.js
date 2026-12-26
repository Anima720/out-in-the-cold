// Civilian viewmodel. One warm light follows the lens in the world. The metal
// and hands are drawn through the same anti-aliased viewmodel pass as the campaign.
import { THREE, G, V3, clamp, smooth, damp, lerp } from './core.js';
import { Builder, mat4, canvasTex, TEX } from './geom.js';
import { hand } from './hands.js';
import { plate, screw } from './armory.js';
import { input } from './input.js';
import { face } from './industry.js';

let tools;
const H=Math.PI*.5,steel=0x86847b,rubber=0x24211c,ochre=0xb25c22;
function workCoat(base) {
  const sleeve=base.clone();
  const stamp=canvasTex(384,384,(c,w,h,rng)=>{
    c.fillStyle='#91532d';c.fillRect(0,0,w,h);
    for(let i=0;i<w;i+=2){
      c.fillStyle=i%4?'#29190e25':'#ffcf9135';c.fillRect(i,0,1,h);
      c.fillStyle='#19191630';c.fillRect(0,i,w,1);
    }
    for(const [x,y,n,col] of [[110,180,206,'#24160959'],[246,100,83,'#f2ba7766'],[200,330,106,'#27180f57']]){
      const g=c.createRadialGradient(x,y,3,x,y,n);g.addColorStop(0,col);g.addColorStop(1,'#130f0900');c.fillStyle=g;c.fillRect(0,0,w,h);
    }
    for(let j=0;j<31000;j++){
      c.fillStyle=j%2?'#170d0582':'#eed4a742';c.fillRect(rng()*w,rng()*h,1,1+rng()*3);
    }
    c.fillStyle='#c4ba83';c.fillRect(0,135,w,44);c.fillStyle='#888870';c.fillRect(0,140,w,32);
    c.fillStyle='#e6e4be';c.fillRect(0,142,w,27);
    for(let x=0;x<w;x+=6){c.fillStyle='#493224c0';c.fillRect(x,134,4,2);c.fillRect(x,179,4,2);}
  });
  sleeve.map=stamp;sleeve.color.setHex(0xfbeedb);return sleeve;
}
function lampModel(mats){
  const g=new THREE.Group(),b=new Builder(); g.name='lamp17';
  const casing=0x3f4a45;
  // Die-cast housing and a neoprene rear seal.
  b.boxC(0,0,.005,.099,.101,.114,'anodized',casing,0,0,0,.013);
  for(const [z,w,len,k,c] of [[.058,.107,.021,'grip',rubber],[.066,.096,.018,'anodized',ochre],[-.043,.104,.018,'anodized',ochre]]){
    b.boxC(0,0,z,w,w,len,k,c,0,0,0,.009);
  }
  for(let i=-3;i<=3;i++){
    b.boxC(0,-.003+i*.009,.0752,.077,.0038,.0045,'grip',rubber,0,0,0,.0013);
  }
  for(const side of [-1,1]){
    for(let i=-3;i<=3;i++)b.boxC(side*.0497,-.006,i*.009,.0051,.048,.0033,'anodized',casing,0,0,0,.001);
    for(const y of [-.036,.036])for(const z of [-.033,.032])screw(b,.0491*side,y,z,.003,side,1,false);
  }
  b.cyl(0,0,-.061,.058,.062,.023,'chrome',steel,H,0,0,32);
  b.cyl(0,0,-.074,.057,.066,.017,'grip',rubber,H,0,0,32);
  b.cyl(0,0,-.081,.049,.05,.009,'lens',0xffffff,H,0,0,32);
  for(let j=0;j<22;j++){
    const a=j*Math.PI/11;
    b.boxC(.061*Math.sin(a),.061*Math.cos(a),-.07,.01,.006,.024,'grip',rubber,0,0,-a,.001);
  }
  for(const z of [-.051,.057]){
    b.boxC(0,.081,z,.026,.076,.011,'anodized',ochre,0,0,0,.003);
    b.cyl(0,.059,z,.006,.006,.031,'chrome',steel,0,0,H);
    screw(b,.013,.061,z,.004,1);
  }
  b.cyl(0,.116,.003,.012,.012,.122,'grip',rubber,H,0,0,16);
  for(let i=0;i<13;i++)b.cyl(0,.116,-.042+.007*i,.013,.013,.003,'grip',0x383934,H,0,0,16);
  b.boxC(0,.023,.076,.065,.035,.005,'anodized',0x322b24,0,0,0,.002);
  const ident=canvasTex(384,204,(c,w,h)=>{
    c.fillStyle='#bd9446';c.fillRect(0,0,w,h);c.fillStyle='#281f13';c.font='bold 176px Arial';
    c.textAlign='center';c.fillText('17',w/2,167);c.strokeStyle='#3a2513';c.lineWidth=6;c.strokeRect(7,7,w-14,h-14);
    for(const x of [33,351]){c.beginPath();c.arc(x,h/2,12,0,6.284);c.fill();}
  });
  face(g,[0,.023,.079],.061,.031,ident,0,0,.54);
  b.cyl(.031,-.029,.077,.0062,.0062,.007,'lens',0xffffff,H);
  const prims=[{box:[[0,.116,.003],[.0116,.0116,.056],[0,0,0]]}];
  hand(b,{side:'L',tag:'lamp',palm:[-.011,.131,.002],fwd:[.93,-.18,-.24],up:[.11,.98,.02],curl:'fist',
    grip:prims,thumb:{dir:[-.84,-.6,-.32],bend:[.12,.36,.27]},spread:-.18,elbow:[-.161,-.051,.445]});
  b.build(mats,g,{cast:false});
  return g;
}
function spanner(mats){
  const g=new THREE.Group(),b=new Builder();g.name='foreman-tool';
  // A worn open jaw, stamped reinforcing lip and a ring end, all one forging.
  const body=[[-.012,-.095],[-.019,-.106],[-.018,-.119],[-.009,-.127],[.007,-.127],
    [.018,-.12],[.02,-.108],[.013,-.094],[.012,.108],[.019,.136],[.029,.15],
    [.027,.173],[.018,.187],[.009,.19],[.014,.158],[-.011,.148],[-.022,.152],[-.027,.175],
    [-.033,.165],[-.034,.145],[-.024,.13],[-.014,.121]];
  const ring=Array.from({length:12},(_,i)=>[.011*Math.sin(i*Math.PI/6),-.11+.011*Math.cos(i*Math.PI/6)]);
  plate(b,body,.012,mat4(0,0,0),0xa39d89,'chrome',.00137,[ring]);
  for(const z of [-.0065,.0065]){
    b.boxC(0,.083,z,.018,.097,.0027,'anodized',0x6c6457,0,0,0,.001);
    b.boxC(0,.101,z*1.15,.003,.049,.0017,'chrome',steel,0,0,0,.0007);
    for(let k=0;k<3;k++)b.boxC(0,.108+.006*k,z*1.22,.014,.003,.0015,'anodized',ochre,0,0,0,.0003);
  }
  b.boxC(0,-.013,0,.031,.134,.023,'grip',rubber,0,0,0,.005);
  for(let j=0;j<17;j++){
    b.boxC(0,-.071+j*.0074,0,.032,.0042,.024,'grip',j%5===0?ochre:0x353536,0,.039,.022,.001);
  }
  for(const y of [.054,-.079])b.boxC(0,y,0,.033,.007,.025,'anodized',ochre,0,0,0,.001);
  hand(b,{side:'R',tag:'spanner',palm:[.014,-.009,.016],fwd:[-.09,-.067,-.994],up:[.97,0,.22],
    grip:[{box:[[0,0,0],[.016,.067,.012],[0,0,0]]}],curl:'fist',spread:-.28,
    thumb:{dir:[-.64,-.78,-.34],bend:[.12,.47,.23]},elbow:[.157,-.22,.382]});
  b.build(mats,g,{cast:false});return g;
}
function assemble(W,m){
  const lens=new THREE.MeshBasicMaterial({color:0xffd477});
  const mats={...m,sleeve:workCoat(m.sleeve),lens};
  const lamp=lampModel(mats),wrench=spanner(mats);
  const root=new THREE.Group();root.name='night-shift-kit';root.add(lamp,wrench);W.cam.add(root);
  const spot=new THREE.SpotLight(0xffd494,0,38,.46,.61,1.61);
  spot.name='hand-lamp';spot.castShadow=false;spot.visible=false;
  G.scene.add(spot,spot.target);
  tools={root,lamp,wrench,spot,lens,aim:0,stroke:0,reach:0};
}
const focus=V3(),offset=V3();
export function leaveWork(){
  if(!tools)return;
  tools.root.visible=tools.spot.visible=false;tools.spot.intensity=0;
  tools.aim=tools.stroke=tools.reach=0;
}
export function updateWork(W,p,m,dt){
  const n=G.north;
  if(!n){if(tools?.root.visible)leaveWork();return;}
  if(!tools)assemble(W,m);
  const {root,lamp,wrench,spot,lens}=tools;
  W.root.visible=W.flash.visible=W.knife.pivot.visible=W.throwArm.pivot.visible=false;
  W.flashLight.intensity=0;
  root.visible=!W.hidden&&!n.shot&&!n.panel&&!n.transition;
  spot.visible=!n.shot&&!n.transition;
  const hasLamp=!n.lampLeft, on=(n.light||n.flash)&&hasLamp;
  const aim=tools.aim=damp(tools.aim,input.rmb&&on?1:0,8,dt);
  const reach=tools.reach=damp(tools.reach,n.key||n.using?1:0,12,dt);
  const sprint=W.sprintT, stride=p.bobPhase*6.2832;
  const swing=Math.cos(stride)*p.bobAmt,step=Math.sin(stride*2)*p.bobAmt;
  const tap=n.strike>0?smooth(n.strike/.1)*smooth((.36-n.strike)/.091):0;
  const bob=step*.008+Math.sin(G.real*2)*.0019;
  const twist=reach*Math.sin(G.t*6.9);
  const bank=clamp(p.lookDX*.00082,-.04,.04);
  tools.stroke=damp(tools.stroke,bank,10,dt);
  lamp.visible=hasLamp;
  lamp.rotation.set(.14-.3*sprint-.2*aim+step*.025,-.28-.15*aim+tools.stroke,-.13+.06*swing);
  lamp.position.set(-.247+swing*.009+.048*aim+W.swayX,-.196+bob-.028*sprint+.047*aim-.023*reach+W.swayY,-.536+.034*swing+.04*aim);
  wrench.position.set(.196-swing*.014+W.swayX-.081*reach-.114*tap,-.172+bob-.044*sprint+W.swayY+.067*reach+.061*tap,
    -.378-.042*swing-.123*reach-.191*tap);
  wrench.rotation.set(-.36-.67*tap-.31*reach-.48*sprint+.063*swing,.31-.29*reach-.51*tap+tools.stroke,-.25+.36*reach+.33*twist+.14*sprint+.05*swing);
  lens.color.set(on?0xffcf75:0x49382a).multiplyScalar(on?4.17:.37);
  // The beam originates close to the eye to avoid shining through walls when
  // the player approaches a relay panel. Only direction and cone width vary.
  const cam=G.camera;
  spot.position.copy(cam.position).add(offset.set(-.123,-.076,-.062).applyQuaternion(cam.quaternion));
  focus.set(.04+swing*.02,-.12+aim*.119,-1).applyQuaternion(cam.quaternion);
  spot.target.position.copy(spot.position).addScaledVector(focus,14);
  spot.angle=lerp(.47,.21,aim);
  spot.intensity=on?(n.flash?138:(n.zone==='pump'?31:36)*(1+.77*aim)):0;
}
