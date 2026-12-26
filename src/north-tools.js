// Civilian viewmodel. One warm light follows the lens in the world. The metal
// and hands are drawn through the same anti-aliased viewmodel pass as the campaign.
import { THREE, G, V3, clamp, smooth, damp, lerp } from './core.js';
import { Builder, mat4, canvasTex } from './geom.js';
import { hand } from './hands.js';
import { forearm } from './sleeves.js';
import { plate, screw } from './armory.js';
import { input } from './input.js';
import { face } from './industry.js';
import { useReceiver, resetReceiver } from './north-receiver.js';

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
// Bake each grip once. The glove and the tool stay rigidly together, but the
// sleeve can follow the elbow during a turn or knock. The actual wrist returned
// by the contact solver includes any displacement caused by the grip.
const cuffs=new WeakMap();
export function grasp(g,b,mats,o){
  const {m}=hand(b,{...o,cuff:false});
  const arm=new THREE.Group(),cloth=new Builder();
  arm.name=o.tag+'-sleeve';
  // Extra cloth beyond the elbow keeps the sleeve opening off wide screens.
  forearm(cloth,{side:o.side,wrist:[0,0,0],elbow:[0,0,.475],r0:.039,r1:.048},
    V3(),new THREE.Matrix4(),'glove');
  cloth.build(mats,arm,{cast:false});
  arm.position.setFromMatrixPosition(m);
  g.add(arm);
  cuffs.set(g,{arm,across:V3().setFromMatrixColumn(m,0)});
}
const axis=V3(),side=V3(),up=V3(),frame=new THREE.Matrix4(),inv=new THREE.Quaternion();
export function support(g,x,y,z){
  const {arm,across}=cuffs.get(g);
  axis.set(x,y,z).sub(g.position).applyQuaternion(inv.copy(g.quaternion).invert()).sub(arm.position).normalize();
  side.copy(across).projectOnPlane(axis).normalize();
  up.crossVectors(axis,side);
  arm.quaternion.setFromRotationMatrix(frame.makeBasis(side,up,axis));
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
  // Transverse carrying bail. The pivots sit on the casting, outside the
  // heat fins. Leave clearance below the grip for the curled fingertips.
  for(const s of [-1,1]){
    const x=s*.065;
    b.cyl(s*.057,.032,.003,.012,.012,.022,'grip',rubber,0,0,H,18);
    b.cyl(x,.032,.003,.012,.012,.011,'anodized',ochre,0,0,H,18);
    b.boxC(x,.067,.003,.01,.074,.024,'anodized',ochre,0,0,0,.003);
    b.boxC(s*.0701,.069,.003,.001,.048,.012,'anodized',0x743a1a,0,0,0,.00045);
    b.cyl(x,.105,.003,.014,.014,.011,'anodized',ochre,0,0,H,18);
    b.cyl(s*.058,.105,.003,.0168,.0168,.005,'chrome',steel,0,0,H,18);
    for(const y of [.032,.105]){
      b.cyl(s*.071,y,.003,.008,.008,.002,'grip',rubber,0,0,H,16);
      screw(b,s*.072,y,.003,.0056,s);
    }
  }
  // Allow a millimetre of rubber and glove padding to compress around the hard core.
  b.cyl(0,.105,.003,.0157,.0157,.113,'grip',rubber,0,0,H,20);
  for(let i=-8;i<=8;i++)b.cyl(i*.0065,.105,.003,.0162,.0162,.0044,'grip',0x353631,0,0,H,20);
  b.boxC(0,.023,.076,.065,.035,.005,'anodized',0x322b24,0,0,0,.002);
  const ident=canvasTex(384,204,(c,w,h)=>{
    c.fillStyle='#bd9446';c.fillRect(0,0,w,h);c.fillStyle='#281f13';c.font='bold 176px Arial';
    c.textAlign='center';c.fillText('17',w/2,167);c.strokeStyle='#3a2513';c.lineWidth=6;c.strokeRect(7,7,w-14,h-14);
    for(const x of [33,351]){c.beginPath();c.arc(x,h/2,12,0,6.284);c.fill();}
  });
  face(g,[0,.023,.079],.061,.031,ident,0,0,.54);
  b.cyl(.031,-.029,.077,.0062,.0062,.007,'lens',0xffffff,H);
  const grip=[{cyl:[[0,.105,.003],.0148,.058,[0,0,H]]},
    {box:[[0,0,.005],[.051,.049,.064],[0,0,0]]},
    ...[-1,1].map(s=>({box:[[s*.065,.073,.003],[.005,.035,.012],[0,0,0]]}))];
  grasp(g,b,mats,{side:'L',tag:'lamp',palm:[-.005,.123,.019],fwd:[.29,-.02,-1],up:[-.02,1,-.02],
    grip,curl:Array(4).fill([1.69,1.88,.85]),spread:.04,thumb:{dir:[-.15,-.88,-.93],bend:[.15,.85,.56]}});
  b.build(mats,g,{cast:false});
  return g;
}
function spanner(mats){
  const g=new THREE.Group(),b=new Builder();g.name='foreman-tool';
  // One forging. Millimetre profiles for the rolled shoulders of a 24 mm
  // offset jaw and the twelve lobes of the box end.
  const mm=points=>points.map(([x,y])=>[x*.001,y*.001]);
  const body=mm([[-9,-84],[-11,-89],[-16,-95],[-19,-100],[-20,-106],[-20,-111],
    [-18,-117],[-15,-122],[-10,-125],[-5,-127],[0,-127.7],[5,-127],[10,-125],
    [15,-122],[18,-117],[20,-111],[20,-106],[19,-100],[16,-95],[11,-89],[9,-84],
    [9,98],[10,110],[12,117],[15,123],[22,130],[26,136],[28,141],[29,149],
    [28,157],[25,166],[21,173],[16,179],[10,184],[6,186],[4,185],[3.7,183.5],
    [11,156],[9,152],[5,149.5],[-4,147],[-9.5,147],[-13.4,149.5],
    [-20.4,176],[-22,177],[-24,176],[-28,171],[-31,165],[-33,157],[-33,151],
    [-31,142],[-28,136],[-23,130],[-16,124],[-12,118],[-10,110],[-9,98]]);
  const ring=Array.from({length:24},(_,i)=>{
    const a=i*Math.PI/12,r=i%2?.0129:.0146;
    return [r*Math.sin(a),-.107+r*Math.cos(a)];
  });
  plate(b,body,.0114,mat4(0,0,0),0xa39d89,'chrome',.0008,[ring]);
  const inset=mm([[-7,51],[7,51],[7,112],[6,116],[4,118],[-4,118],[-6,116],[-7,112]]);
  for(const s of [-1,1]){
    plate(b,inset,.0008,mat4(0,0,s*.0064),0x5c5952,'anodized',.00036);
    b.add(new THREE.TorusGeometry(.0174,.0009,6,32),'chrome',0xbeb9ae,mat4(0,-.107,s*.00655));
    for(const x of [-.006,.006])b.boxC(x,.085,s*.00718,.0013,.056,.00072,'chrome',steel,0,0,0,.00033);
    // Faded paint bands and die-stamped size, visible from both faces.
    for(let j=0;j<3;j++)b.boxC(0,.101+.005*j,s*.00726,.011,.0029,.0005,'anodized',ochre,0,0,.18*s,.00021);
    const die=mat4(0,.133,s*.00649,0,s<0?Math.PI:0);
    for(const glyph of [
      [[-9,4],[-7,7],[-3,7],[-1,5],[-1,2],[-6,-4],[-1,-4],[-1,-6],[-9,-6],[-9,-4],[-3,2],[-3,4],[-4,5],[-6,5],[-7,3]],
      [[1,0],[4,7],[6,7],[3,0],[6,0],[6,3],[8,3],[8,0],[9,0],[9,-2],[8,-2],[8,-6],[6,-6],[6,-2],[1,-2]]
    ])plate(b,mm(glyph),.00026,die,0x494537,'anodized',.00016);
  }
  // A millimetre of compliant rubber over the rigid contact cylinder.
  const profile=[new THREE.Vector2(.0147,-.074)];
  for(let i=0;i<16;i++){
    const y=-.072+i*.0075;
    for(const [r,d] of [[.015,0],[.0155,.0013],[.0155,.0053],[.015,.0065]])
      profile.push(new THREE.Vector2(r,y+d));
  }
  b.add(new THREE.LatheGeometry(profile,20),'grip',0x363737,mat4(0,0,0));
  for(const s of [-1,1]){
    const y=-.012+s*.063;
    b.cyl(0,y,0,.016+.0006*s,.016-.0006*s,.009,'anodized',ochre,0,0,0,24);
    b.cyl(0,y+s*.005,0,.0146,.0146,.0025,'chrome',steel,0,0,0,24);
    b.cyl(0,y-s*.005,0,.0157,.0157,.0024,'grip',rubber,0,0,0,24);
    b.cyl(0,y-s*.011,0,.0157,.0157,.0034,'anodized',0x97451c,0,0,0,24);
  }
  const grip=[{cyl:[[0,-.012,0],.014,.058,[0,0,0]]},
    ...[-1,1].map(s=>({cyl:[[0,-.012+s*.063,0],.0166,.0055,[0,0,0]]}))];
  grasp(g,b,mats,{side:'R',tag:'spanner',palm:[.02325,-.006,.00187],fwd:[-.632,.26,-.803],up:[.803,-.03,-.632],
    grip,curl:Array(4).fill([1.7,1.84,1.08]),spread:-.39,thumb:{dir:[-.70,-.88,-.63],bend:[.05,1.03,.80]}});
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
  tools={root,lamp,wrench,spot,lens,mats,aim:0,stroke:0,lift:0,reach:0,previous:0,duration:.36};
  resetReceiver(tools);
}
const focus=V3(),offset=V3();
export function leaveWork(){
  if(!tools)return;
  resetReceiver(tools);
  tools.root.visible=tools.spot.visible=false;tools.spot.intensity=0;
  tools.aim=tools.stroke=tools.lift=tools.reach=tools.previous=0;tools.duration=.36;
}
export function updateWork(W,p,m,dt){
  const n=G.north;
  if(!n){if(tools?.root.visible)leaveWork();return;}
  if(!tools)assemble(W,m);
  const {root,lamp,wrench,spot,lens}=tools;
  W.root.visible=W.flash.visible=W.knife.pivot.visible=W.throwArm.pivot.visible=false;
  W.flashLight.intensity=0;
  root.visible=!W.hidden&&!n.shot&&!n.panel&&!n.transition;
  spot.visible=true; // Preserve the same light count in the bridge interlude.
  const width=clamp(W.cam.aspect*9/16,.53,1.11),narrow=Math.max(0,.85-width);
  const pocket=useReceiver(tools,n,p,dt,grasp,support,width);
  const hasLamp=!n.lampLeft, on=(n.light||n.flash)&&hasLamp&&pocket<1;
  const aim=tools.aim=damp(tools.aim,input.rmb&&on?1:0,8,dt);
  const reach=tools.reach=damp(tools.reach,n.key||n.using?1:0,12,dt);
  const sprint=W.sprintT, stride=p.bobPhase*6.2832;
  const swing=Math.cos(stride)*p.bobAmt,step=Math.sin(stride*2)*p.bobAmt;
  // A knock may last .24, .30 or .36 s. Normalise the countdown so a
  // quick crank starts from the held pose instead of jumping into impact.
  if(n.strike>tools.previous)tools.duration=n.strike;
  tools.previous=n.strike;
  const t=1-n.strike/tools.duration;
  const draw=smooth(t/.125)*(1-smooth((t-.125)/.17));
  const tap=smooth((t-.09)/.222)*(1-smooth((t-.33)/.67));
  const bounce=smooth((t-.315)/.115)*(1-smooth((t-.43)/.24));
  const turn=reach*(1-tap),work=turn+tap;
  const twist=turn*Math.sin(G.t*6.9);
  const bob=step*.006+Math.sin(G.real*2)*.0019;
  const delta=clamp(1/Math.max(dt*60,.2),.45,2.4);
  tools.stroke=damp(tools.stroke,clamp(p.lookDX*.00082*delta,-.04,.04),10,dt);
  tools.lift=damp(tools.lift,clamp(p.lookDY*.00054*delta,-.012,.012),9,dt);
  lamp.visible=hasLamp&&pocket<1;
  wrench.visible=pocket<1;
  lamp.rotation.set(.1-.085*aim-.09*sprint+.033*step+tools.lift,-.397+.224*aim+tools.stroke,-.03+.047*swing);
  lamp.position.set((-.177+.022*aim)*width+.009*swing-.24*tools.stroke,
    -.225+bob-.024*sprint+.029*aim-.008*reach+tools.lift-.43*pocket,-.608+.024*swing+.021*aim-.17*narrow);
  support(lamp,-.184-.15*width,-.264+.017*aim,-.182);

  const carry=1-work;
  wrench.rotation.set(-.085+.026*turn-.106*tap+.12*draw+.063*bounce+(.055*swing-.17*sprint)*carry,
    .231-.164*turn-.324*tap+tools.stroke*carry,
    -.151+.48*turn+.658*tap-.112*draw-.057*bounce+.18*twist+.061*swing*carry);
  wrench.position.set((.149-.061*tap+.014*draw)*width-(.012*swing+.27*tools.stroke)*carry,
    -.101+(bob-.031*sprint+tools.lift)*carry-.038*tap+.013*draw+.006*bounce,
    -.54-.029*swing*carry-.11*tap+.033*draw+.012*bounce-.17*narrow);
  // When turning a bolt, keep the jaw in one place and orbit the hand around it.
  const jaw=offset.set(-.004,.164,0).applyQuaternion(wrench.quaternion);
  wrench.position.lerp(focus.set(.034*width,.02,-.674-.17*narrow).sub(jaw),turn);
  wrench.position.y-=.48*pocket;
  support(wrench,.17+.175*width+.023*work,-.268+.047*work-.018*sprint*carry,-.11);
  lens.color.set(on?0xffcf75:0x49382a).multiplyScalar(on?4.17:.37);
  // The beam originates close to the eye to avoid shining through walls when
  // the player approaches a relay panel. Only direction and cone width vary.
  const cam=G.camera;
  spot.position.copy(cam.position).add(offset.set(-.123,-.076,-.062).applyQuaternion(cam.quaternion));
  focus.set(.04+swing*.02,-.12+aim*.119,-1).applyQuaternion(cam.quaternion);
  spot.target.position.copy(spot.position).addScaledVector(focus,14);
  spot.angle=lerp(.47,.21,aim);
  spot.intensity=on&&!n.shot&&!n.transition?(1-pocket)*(n.flash?138:(n.zone==='pump'?31:36)*(1+.77*aim)):0;
}
