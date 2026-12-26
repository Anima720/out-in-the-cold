// North junction, 06:07. Coordinates are fixed to the switch. Unlike the
// train chapter it is the rolling stock, not the terrain, that moves.
import { WireBatch } from './wire-batch.js';
import { bridgeLead, dressCrossing } from './north-crossing.js';
import { dressJunction } from './north-landmarks.js';
import { northernSnow } from './north-snow.js';
import { THREE, G, V3, mulberry32, clamp, lerp, smooth, damp } from './core.js';
import { Builder, TEX, canvasTex, mat4 } from './geom.js';
import { M } from './mats.js';
import { block, beam, sign, cable, face } from './industry.js';
import { W,makeGorge } from './world.js';
import { makePost14, SPAN_DISTANCE, triples } from './track14.js';
import { buildPassingTrain } from './train.js';
import { attachBody, detachBody, syncBody } from './mobile-collision.js';
import { hindMesh } from './vehicles.js';
import { treeMeshes } from './trees.js';
import { addBox } from './physics.js';
import { FX } from './fx.js';
import { A, loop, play } from './audio.js';

const H=Math.PI/2, D=SPAN_DISTANCE,steel=0x52585b,gunmetal=0x26282a,cream=0xf0dcc1;
const S={};
export const RAIL={
  start:V3(15.97,0,32.48), desk:V3(14.25,1.12,18.05), wagon:V3(-1.48,1.2,5.81),
  switch:V3(3.12,1.15,10.2), shelter:V3(9.55,1.39,-5.85),
  wire:V3(13.2,1.52,-26.15), road:V3(29.12,1.15,-28.4),
};
export function railFloor(x,z){
  // A cut through the snow, dropping away on the north approach to the gorge.
  const s=smooth((Math.abs(x)-31)/48);
  return (z<-D-90||z>-D)?s*(5+2.7*Math.sin(z*.086-x*.012)+1.8*Math.cos(z*.133+x*.07)+1.7*Math.sin(z*.011-x*.224)): -34;
}
const lamp=(c,n=1)=>new THREE.MeshBasicMaterial({color:new THREE.Color(c).multiplyScalar(n)});
function box(b,x,y,z,w,h,d,k,c=0xffffff){
  block(b,x,y,z,w,h,d,k,c);
  S.boxes.push([x-w/2,y-h/2,z-d/2,x+w/2,y+h/2,z+d/2,k==='wood'?'wood':'metal']);
}
function hazy(group,x,y,z,w,tint,alpha){
  const v=new THREE.Sprite(new THREE.SpriteMaterial({map:TEX.soft,transparent:true,color:tint,blending:THREE.AdditiveBlending,opacity:alpha,depthWrite:false}));
  v.position.set(x,y,z);v.scale.setScalar(w);group.add(v);return v;
}
function light(x,y,z,col,power,range){
  const l=new THREE.PointLight(col,power,range,1.68);
  l.position.set(x,y,z);S.root.add(l);return l;
}
function field(rng,b) {
  const ground=new Builder();
  for(const [z0,z1] of [[-D,190],[-D-258,-D-90]]){
    const geo=new THREE.PlaneGeometry(620,z1-z0,120,Math.ceil((z1-z0)/4)).rotateX(-H).translate(0,0,(z1+z0)/2);
    const p=geo.attributes.position;
    // The last terrain vertex belongs to the rim. The floor function
    // samples the riverbed exactly at either boundary of the gorge.
    for(let i=0;i<p.count;i++)p.setY(i,railFloor(p.getX(i),clamp(p.getZ(i),z0+.01,z1-.01)));
    geo.computeVertexNormals();ground.add(geo,'bed',0xffffff,null,1/6);
  }
  ground.build(S.mats,S.root,{cast:false,recv:true});
  const forest=[[],[],[]];
  for(let i=0;i<430;i++){
    const x=(i%2?-1:1)*(33+rng()*102),z=rng()*364-223;
    if(x>0&&((z< -22&&z> -33)||(z< -140&&x<76)))continue;
    const y=railFloor(x,z)-.12,s=.68+rng()*.72;
    forest[i%3].push(new THREE.Matrix4().compose(V3(x,y,z),new THREE.Quaternion().setFromAxisAngle(V3(0,1,0),rng()*6.283),V3(s,s,s)));
  }
  S.trees=treeMeshes(forest); S.root.add(S.trees);
  // Snow fences and broken ledges line both vehicle paths. Keep a clear view
  // along the track for the passing freight and along the eastbound road.
  for(const side of [-1,1]) {
    const x=side===-1?-22:29.7;
    for(let z=-52;z<50;z+=4.2){
      if(side>0&&z>-34&&z<-22)continue;
      block(b,x,1,z,.14,2.02,.14,'wood');block(b,x,2.02,z,.19,.04,.18,'snow');
      // Meet at each post. Even a small overlap doubles all four faces of
      // each joint, making differently weathered boards shimmer at range.
      for(let j=0;j<4;j++)block(b,x+.09,.42+j*.37,z+2.1,.08,.23,4.2,'wood',0x988776);
      block(b,x+.09,1.69,z+2.1,.125,.044,4.2,'snow');
      b.sphere(x-.39*side,.01,z,1.22,'snow',0xffffff,1+rng(),.25+.4*rng(),1+rng()*1.7,7);
    }
    S.boxes.push([x-.26,-1,-49,x+.26,2.3,48,'wood']);
  }
  for(const z of [-43,41]) S.boxes.push([-26,-1,z-.1,33,6,z+.1,'metal','inv']);
  // Service road disturbed by the bus. The stripes sit just above the snow.
  for(const z of [-29.56,-27.36]){
    block(b,44,.011,z,53,.016,.4,'gravel',0xbcc5ca);
    for(let x=18;x<67;x+=.54)block(b,x,.017,z,.18,.015,.415,'snow',0xbbc4cf,.27);
  }
  for(let i=0;i<56;i++){
    const x=(i%2?-1:1)*(3.45+rng()*18),z=-42+rng()*80;
    if(Math.abs(z+28)<4||x>0&&x<19&&z> -13)continue;
    b.sphere(x,-.28,z,1.04,'snow',0xffffff,1+rng(),.34+.18*rng(),1.2+rng()*1.4,7);
  }
  for(let i=0;i<9;i++){
    const x=-23.4-(i%4)*4.8,z=-45+i*9,h=6+rng()*6.8;
    b.cyl(x,h/2,z,3.04,3.12,h,'pGrey',0x8c9997,0,0,0,16);
    b.cyl(x,h+.86,z,.6,3.2,1.81,'pRust',0x89796a,0,0,0,16);
    b.cyl(x,h+.94,z,.68,3.3,1.67,'snow',0xffffff,0,0,0,16);
    for(let j=1;j<=3;j++)b.cyl(x,h*j*.25,z,3.18,3.18,.23,'steel',steel,0,0,0,16);
    b.cyl(x,h+2.13,z,.43,.48,1,'dark',gunmetal);
    if(i%3===0)block(b,x,h+2.72,z,.28,.19,.25,'red');
  }
}
function rails(b){
  const track=new Builder();
  for(const side of [-1,1]){
    const x=side*.76;
    block(track,x,.124,-47,.09,.151,353.96,'steel',0x6e767f);
    block(track,x,.187,-47,.125,.053,354,'steel',0xadb4ba);
    block(track,x,.124,-388,.09,.151,148,'steel',steel);
    beam(track,[x,.142,11],[x-18.6,.142,-66],.11,.13,'steel',0x989e9e);
  }
  for(let z=-D+.3;z<102;z+=.79){
    block(track,0,.029,z,2.73,.089,.27,'wood',0x847260);
    if(z<11&&z>-66)block(track,-(11-z)*.24155,.031,z,2.73,.089,.27,'wood',0x89766a,.238);
    if(z> -51&&z<43)for(const side of [-1,1]){
      block(track,side*.76,.088,z,.36,.054,.14,'dark',0x242828);
      block(track,side*.94,.12,z,.057,.066,.062,'steel',steel);
    }
  }
  for(const [x,z] of [[0,-47],[-7.35,-19]]){
    // Keep the branch below the main ballast at the junction. Its upper
    // surface still clears the snow while both sets of sleepers remain proud.
    block(track,x,x===0?.012:.002,z,3.62,.025,x===0?354:65,'gravel',0x969696,x===0?0:.237);
  }
  track.build(S.mats,S.root,{cast:false});
  const blade=new Builder();S.points=new THREE.Group();S.points.position.z=11;
  for(const x of [-.76,.76])beam(blade,[x,.171,0],[x-.14,.175,-6],.12,.095,'steel',0xc9cfd5);
  blade.build(S.mats,S.points);S.root.add(S.points);
  // The branch ends at a rockfall. From the points the orange X is legible.
  for(let i=0;i<6;i++)b.sphere(-12+Math.sin(i*7)*2,0,-37+i*.89,2.23,'rock',0x9d948a,1,.7+(i%3)*.4,1.1,7);
  beam(b,[-13,.14,-33],[-8.5,3,-33],.3,.3,'pRed');beam(b,[-8.5,.14,-33],[-13,3,-33],.3,.3,'pRed');
  sign(S.root,[-10.7,2.16,-32.7],3.16,.8,'ПУТЬ ЗАКРЫТ','',.19,'#862c1d');
  S.post=makePost14();S.post.group.position.set(4.8,0,0);S.root.add(S.post.group);
  S.boxes.push([4.31,-1,-.41,5.25,6.3,.43]);
}
function dispatcher(b){
  const x=14.4,z=19,red=0x923b2b;
  for(const side of [-1,1]){
    const a=x+side*4.64;
    // West wall has a wide opening facing the track.
    if(side===1) box(b,a,1.92,z,.22,3.88,7.6,'pGreen',0x8da595);
    else {
      box(b,a,1.89,z-2.92,.22,3.82,1.66,'pGreen');
      box(b,a,1.89,z+2.92,.22,3.82,1.66,'pGreen');
      block(b,a,3.47,z,.24,.72,6,'wood');
    }
    for(const t of [-1,1]){
      block(b,a,1.93,z+t*3.68,.32,3.84,.27,'wood',cream);
      if(side===1)block(b,x,3.71,z+t*3.68,9.53,.21,.32,'pWhite');
    }
    box(b,x+side*2.95,1.89,z+3.73,3.48,3.81,.2,'pGreen');
    block(b,x+side*1.22,1.9,z+3.87,.19,3.82,.24,'pWhite');
  }
  box(b,x,1.91,z-3.72,9.4,3.84,.18,'wood',0x776355);
  block(b,x,3.41,z+3.79,2.47,.92,.15,'wood');
  block(b,x,3.96,z,10.29,.32,8.6,'pGrey');
  block(b,x,4.18,z,10.42,.19,8.76,'snow');
  sign(S.root,[x,3.42,z+4.011],3.74,.93,'ДЕЖУРНЫЙ','ПОСТ   14',0,'#203f3b');
  // A wall of numbered charging hooks, one empty hook with its cable hanging.
  const bank=new Builder();
  for(let i=0;i<17;i++){
    const xx=x-2.85+(i%9)*.655,y=1.48+Math.floor(i/9)*.9;
    block(bank,xx,y,.05,.505,.79,.24,'pGrey',0x929c9f);
    block(bank,xx,y,.191,.433,.42,.13,'dark',gunmetal);
    for(const dx of [-.145,.145])block(bank,xx+dx,y+.065,.318,.037,.28,.05,'steel',0xbcbab3);
    if(i<16){
      bank.cyl(xx,y+.075,.262,.146,.146,.11,'pOlive',0x7d827b,H);
      bank.cyl(xx,y+.075,.33,.107,.107,.04,'opal',0xffffff,H);
      block(bank,xx,y-.26,.252,.073,.043,.043,'green');
    }else{
      block(bank,xx,y-.26,.252,.073,.043,.043,'red');
      cable(bank,[[xx-.14,y,.31],[xx-.179,y-.39,.38],[xx+.08,y-.37,.34],[xx+.1,y+.12,.3]]);
      sign(S.root,[xx,y+.53,z-3.25],.62,.31,'17','',0,'#773623');
    }
  }
  const panel=new THREE.Group();bank.build(S.mats,panel);panel.position.z=z-3.55;S.root.add(panel);
  block(b,x,3.44,z-.1,2.56,.105,.37,'steel',steel);
  block(b,x,3.37,z-.1,2.38,.043,.26,'warm');
  block(b,x,2.82,z+4.49,1.47,.082,.52,'warm');
  S.deskLamp=light(x,2.87,z-.2,0xffba71,18,9);
  hazy(S.root,x,3.27,z,1.8,0xffc779,.41);
  box(b,x,.46,z-1.27,3.94,.93,1.04,'wood',0x947057);
  block(b,x,.971,z-1.27,4.13,.085,1.21,'wood');
  const phone=x-.86;
  b.boxC(phone,1.15,z-1.31,.52,.26,.46,'pGreen',0x636d58,.13,0,0,.026);
  b.cyl(phone,1.31,z-1.26,.12,.12,.04,'steel',steel,.23,0,0,20);
  b.cyl(phone,1.38,z-1.49,.049,.049,.49,'dark',gunmetal,0,0,H);
  for(const side of [-1,1])b.cyl(phone+.226*side,1.32,z-1.46,.084,.069,.14,'dark',gunmetal,-.21);
  cable(b,[[phone-.17,1.39,z-1.49],[phone-.46,1.31,z-1.38],[phone-.49,1.02,z-1.26],[phone-.26,1.14,z-1.24]],.021);
  const note=canvasTex(512,448,(ctx,w,h)=>{
    ctx.fillStyle='#d5c492';ctx.fillRect(0,0,w,h);ctx.fillStyle='#302f2b';ctx.font='bold 34px monospace';
    ctx.fillText('ПОСТ 14    06:07',36,65);
    ctx.lineWidth=7;ctx.strokeStyle='#302f2b';ctx.beginPath();ctx.moveTo(272,394);ctx.lineTo(272,95);ctx.moveTo(260,275);ctx.lineTo(107,112);ctx.stroke();
    ctx.strokeStyle='#853024';ctx.beginPath();ctx.moveTo(75,140);ctx.lineTo(132,86);ctx.moveTo(75,86);ctx.lineTo(132,140);ctx.stroke();
    ctx.fillStyle='#903521';ctx.fillText('×',142,295);ctx.fillText('17',375,356);
  });
  face(S.root,[x+.173,1.024,z-1.19],1.04,.89,note,-.22,-H);
  b.cyl(x+1.28,1.14,z-1.21,.096,.082,.24,'pWhite',cream);
  b.cyl(x+1.28,1.262,z-1.21,.089,.089,.013,'dark',0x372718);
  block(b,x+.86,1.041,z-1.16,.023,.035,.43,'pRed',red,.17);
}

function switchHouse(b){
  const cart=new Builder();
  S.car=new THREE.Group();S.root.add(S.car);S.car.rotation.y=.237;
  for(const side of [-1,1]){
    block(cart,side*.963,.68,0,.125,.192,2.36,'pRust');
    block(cart,side*.987,.98,.02,.087,.44,2.19,'wood');
    for(const sign of [-1,1]){
      const x=.76*side,z=.786*sign;
      cart.cyl(x,.463,z,.27,.27,.096,'dark',gunmetal,0,0,H,16);
      cart.cyl(x+side*.057,.463,z,.216,.216,.043,'steel',steel,0,0,H,12);
      cart.cyl(x+side*.089,.463,z,.105,.105,.083,'pRed',0xffffff,0,0,H,12);
      if(side===1)cart.cyl(0,.463,z,.042,.042,1.63,'steel',steel,0,0,H);
      block(cart,side*.964,.876,z,.11,.79,.126,'pGrey');
      block(cart,side*.82,1.4,sign*1.08,.083,1.22,.083,'pRust');
    }
    block(cart,.02,1.96,side*1.08,1.65,.073,.077,'pRust');
    block(cart,0,.689,side*1.11,2.18,.256,.131,'pRed');
    block(cart,0,.96,side*1.048,1.88,.297,.075,'wood');
  }
  for(let j=0;j<12;j++)block(cart,0,.73,-1+j*.175,2.068,.115,.164,'wood');
  for(let i=-3;i<=3;i++)block(cart,i*.28,.687,1.192,.123,.213,.03,'pWhite');
  for(let i=0;i<4;i++){
    cart.cyl(-.47,1.11,i*.39-.5,.18,.18,.68,'pRust',0xffffff);
    for(const y of [.87,1.15,1.31])cart.cyl(-.47,y,i*.39-.5,.19,.19,.054,'steel',steel);
  }
  block(cart,.35,.978,-.48,.78,.39,.78,'crate');
  block(cart,.35,1.176,-.48,.79,.034,.79,'snow');
  cart.cyl(.151,1.46,.964,.035,.041,.95,'steel',steel,0,0,H);
  cart.cyl(.533,1.46,.964,.25,.25,.084,'pGreen',0xffffff,0,0,H);
  cart.add(new THREE.TorusGeometry(.264,.036,8,24),'pRed',0xffffff,mat4(-.27,1.46,1.09));
  for(let i=0;i<3;i++)cart.boxC(-.27,1.46,1.09,.029,.51,.029,'pRed',0xffffff,0,0,i*Math.PI/3);
  cart.build(S.mats,S.car);
  sign(S.car,[0,.96,1.09],.91,.29,'04 • ДРЕЗИНА','',0,'#51372b');
  // Lever, rods and the backing plate at the toe of the switch.
  const x=3.12,z=9.87;
  box(b,x,.37,z,1.39,.76,1.18,'pGrey');
  block(b,x,.816,z,1.36,.17,1.08,'pGreen');
  for(const dx of [-.28,.28])block(b,x+dx,.891,z,.084,.45,.67,'steel',steel);
  b.cyl(x,1.04,z,.179,.17,.77,'steel',steel,0,0,H,16);
  b.cyl(1.85,.15,z-.55,.064,.057,2.9,'steel',steel,0,0,H);
  const shaft=new Builder();
  shaft.cyl(0,.42,0,.038,.074,.88,'steel',steel);
  shaft.cyl(0,.87,0,.058,.058,.46,'pRed',0xffffff,0,0,H);
  shaft.cyl(0,-.33,0,.187,.15,.284,'pWhite',0xffffff,0,0,H);
  S.rod=new THREE.Group();S.rod.position.set(x,1.036,z);shaft.build(S.mats,S.rod);S.root.add(S.rod);
  sign(S.root,[x,.459,z+.605],.99,.52,'14','СТРЕЛКА',0,'#311f18');
  // A raised roof and a windbreak for the signalman.
  for(const dx of [-1,1])for(const dz of [-1,1]){
    box(b,9.56+dx*1.84,1.79,-6.2+dz*1.6,.178,3.6,.171,'wood',0xa49681);
    beam(b,[9.56+dx*1.84,2.59,-6.2+dz*1.6],[9.56+dx*1.84,3.56,-6.2+dz*.46],.111,.14,'wood');
  }
  block(b,9.56,3.6,-6.2,4.38,.17,3.95,'pGreen');block(b,9.56,3.76,-6.2,4.46,.174,4.05,'snow');
  block(b,9.56,3.19,-6.2,.54,.188,.54,'warm');
  box(b,11.45,1.78,-6.2,.11,3.56,3.24,'wood');
  box(b,9.56,.495,-7.76,3.54,1,.098,'wood',0x94816c);
  box(b,7.71,.495,-6.2,.128,1,3.23,'wood',0x998777);
  sign(S.root,[9.56,3.15,-4.557],2.85,.68,'УКРЫТИЕ','',0,'#193933');
  S.canopy=light(9.56,2.85,-6.2,0xffb267,23,8);
  for(const x1 of [5,6,7,8,9]){
    box(b,x1*.551+1.3,.57,1.55,.115,1.137,.115,'pRed');
    block(b,x1*.551+1.3,.96,1.55,.116,.19,.117,'pWhite');
  }
  block(b,5.2,1.12,1.55,2.34,.138,.149,'pRed');
}
function overhead(b){
  const wires=new WireBatch();
  for(let z=33;z>-D-332;z-=24){
    if(z<=-D&&z>=-D-90)continue;
    const x=13.2, y=8.37;
    b.cyl(x,4.17,z,.098,.174,8.32,'wood',0x91836e);
    block(b,x,y,z,3.29,.18,.22,'wood');
    block(b,x,y+.102,z,3.35,.052,.218,'snow');
    beam(b,[x-1.38,y,z],[x,y-1.47,z],.09,.106);
    beam(b,[x+1.38,y,z],[x,y-1.47,z],.09,.106);
    for(const dx of [-1.4,-.92,.92,1.4]){
      for(let k=0;k<3;k++)b.cyl(x+dx,y+.16+k*.12,z,.077,.11,.095,'pWhite');
      if(z>-D&&z-24<=-D){
        bridgeLead(wires,x,z,dx,-D,1);
        continue;
      }
      if(z<-D-90&&z+24>=-D-90)bridgeLead(wires,x,z,dx,-D-90,-1);
      if(z> -D-285)wires.path([[x+dx,8.82,z],[x+dx,7.56,z-12],[x+dx,8.82,z-24]],.016,12);
    }
    if(z> -44)S.boxes.push([x-.141,-1,z-.148,x+.141,8,z+.146]);
  }
  wires.build(S.root);
  const x=13.2,z=-26.52;
  box(b,x,.87,z,1.61,1.74,.64,'pGreen');
  block(b,x,1.791,z,1.77,.12,.75,'snow');
  block(b,x,1.19,z+.351,1.45,.91,.105,'pGrey');
  sign(S.root,[x,.49,z+.336],1.23,.38,'06 • НАСОС','',0,'#432116');
  for(let i=0;i<3;i++){
    const xx=x+(i-1)*.39;
    b.cyl(xx,1.46,z+.427,.064,.086,.066,'live',0xffffff,H);
    block(b,xx,1.075,z+.452,.141,.27,.108,'dark',gunmetal);
    block(b,xx,1.12,z+.538,.174,.078,.089,'pRed');
  }
  cable(b,[[x,1.9,z-.2],[x,2.6,z-.5],[x,3.49,-29.5],[x,4.94,-39]],.064);
  S.failure=hazy(S.root,x,1.44,z+.521,2,0xff5216,.36);
  for(const dx of [-1,1]){
    const z0=-28.46+dx*3;
    box(b,28.7,2,z0,.25,4.4,.25,'wood');
    block(b,28.7,4,z0,.62,.3,.62,'pGrey');
    b.cyl(28.7,3.78,z0,.17,.24,.21,'warm',0xffffff);
  }
  sign(S.root,[28.41,3.23,-25.46],3.55,.97,'НАСОСНАЯ  →','СЛУЖЕБНАЯ ДОРОГА',-1.24);
  S.arm=new THREE.Group();const bar=new Builder();
  block(bar,0,0,-2.96,.095,.167,6.1,'pRed');
  for(let k=0;k<10;k++)block(bar,0,0,-k*.6-.23,.096,.17,.28,'pWhite');
  bar.build(S.mats,S.arm);S.arm.position.set(28.68,1.04,-25.47);S.root.add(S.arm);
}
function build(){
  S.root=new THREE.Group();S.root.name='north-junction';S.boxes=[];
  S.mats={...M,bed:W.mat.snow,red:lamp(0xff4312,4),green:lamp(0x81ffc3,3),live:lamp(0x66ffaa,2),
    warm:lamp(0xffb252,4.1),opal:lamp(0xf8f2d9,.7),lamp14:lamp(0xffffe4,7)};
  const b=new Builder();
  field(mulberry32(1446),b);dispatcher(b);rails(b);overhead(b);switchHouse(b);
  dressJunction(S,b); b.build(S.mats,S.root);
  const {grp,mid}=makeGorge(D);S.root.add(grp);S.span=mid;S.gorge=grp;
  S.crossingLamps=dressCrossing(grp,mid,D,railFloor);
  S.train=buildPassingTrain();S.root.add(S.train.group);
  const cabLamp=S.train.group.getObjectByProperty('isPointLight',true);
  if(cabLamp)S.cab={lamp:cabLamp,mount:cabLamp.parent,power:cabLamp.intensity};
  const lamps=new Builder();
  for(const sx of [-1,1]){
    for(const dx of [1.18,.84])lamps.cyl(sx*dx,2.18,-70.04,.12,.121,.16,'lamp14',0xffffff,H,16);
    hazy(S.train.cars[0].inner,sx*1.08,2.19,-70.25,3.65,0xffe3a3,.79);
  }
  lamps.cyl(0,3.67,-70.14,.214,.214,.184,'lamp14',0xffffff,H,16);
  hazy(S.train.cars[0].inner,0,3.66,-70.4,6.03,0xddefff,.72);
  lamps.build(S.mats,S.train.cars[0].inner);
  S.air=hindMesh();S.root.add(S.air);
  S.headlight=light(0,2.36,110,0xffd9a2,0,19);
  S.fire=light(0,6,-D-14,0xff9c45,0,56);
  northernSnow(S,'rail');
  G.scene.add(S.root);
}

// Keep the same point-light count across the cut. Move the unlit cab
// fixture out of the hidden train, preserving its local transform.
function trainVisible(show){
  S.train.group.visible=show;
  if(!S.cab)return;
  const {lamp,mount,power}=S.cab,host=show?mount:S.root;
  if(lamp.parent!==host)host.add(lamp);
  lamp.intensity=show?power:0;
}

export function showRail(){
  if(!S.root)build();
  S.root.visible=true;
  for(const box of S.boxes)addBox(...box);
  S.car.position.set(-1.415,.023,5.14);
  attachBody(S.cartBody??={group:S.car},'cart');
  attachBody(S.airBody??={group:S.air},'hind');
  trainVisible(false);S.air.visible=false;
  S.headlight.intensity=S.fire.intensity=0;
  S.t=0;S.smokeT=0;S.crack=0;S.thump=0;S.embers=0;
  for(const c of S.train.cars){
    c.group.position.set(0,1.45,(c.z0+c.z1)/2);
    c.group.rotation.set(0,0,0);
  }
  S.span.position.y=0;S.span.rotation.set(0,0,0);
  S.arm.rotation.x=0;S.rod.rotation.x=1.05;
}
function quiet(){
  S.track?.stop();S.rotor?.stop();
  S.track=S.rotor=null;
}
export function hideRail(){
  if(S.cartBody)detachBody(S.cartBody);
  if(S.airBody)detachBody(S.airBody);
  if(S.root)S.root.visible=false;
  quiet();
}
export function animateRail(dt,n){
  S.t+=dt;S.trees.userData.refresh(G.camera.position.x,G.camera.position.z);
  // Cull geometry beyond the haze while at the office. Warmup still sees
  // the entire railway, including the trusses revealed by the camera cut.
  S.gorge.visible=n.phase==='passing'||(D+G.camera.position.z-5)*W.fogDensity<2.37;
  const a=n.cart||0,d=5.14-a*14.6,x=-(11-d)*.24155;
  if(S.car.position.z!==d || S.car.position.x!==x){
    S.car.position.set(x,.023,d); syncBody(S.cartBody);
  }
  const on=n.point??0, power=!n.blackout;
  S.points.rotation.y=lerp(.189,-.023,on);
  S.rod.rotation.x=damp(S.rod.rotation.x,lerp(1.05,-1.09,on),7,dt);
  S.arm.rotation.x=damp(S.arm.rotation.x,n.isolated?H:0,2.6,dt);
  S.post.show(on,power&&(n.flash||n.phase==='passing'&&triples(n.elapsed))?1:0);
  S.mats.warm.color.set(power?0xffcb87:0x463925).multiplyScalar(power?3.7:.38);
  S.lightSpill.value=power?1:0;
  S.deskLamp.intensity=power?18:0;S.canopy.intensity=power?23:0;
  const blink=n.blackout&&!n.isolated?1.4+Math.sin(S.t*6.7)*.97:0;
  S.failure.material.opacity=blink*.22;
  S.mats.live.color.set(power?0x61ffab:0xff3803).multiplyScalar(power?2:blink);
  if(n.phase==='passing')passage(dt,n);
  if(n.blackout)S.span.position.y=-31;
  // The collapsing feeder span takes the bridge lamps with it.
  S.crossingLamps.color.set(0xff8a32).multiplyScalar(power&&Math.abs(S.span.rotation.x)<.01?2.45:.07);
  if(n.blackout&&!n.isolated&&(S.crack-=dt)<0){
    S.crack=.41+1.36*Math.abs(Math.cos(S.t*1.35));
    FX.smoke(V3(13.16,1.73,-26.81),{vy:.64,size:.28,grow:2.91,life:2.2,alpha:.28,color:0x575b5e,wind:.23});
    FX.flash(V3(13.18,1.59,-26.11),0x89cfff,8.6,7.6,.064);
  }
}
function on(t,d){return S.last<t&&d>=t;}
// All clocks here are local to this crossing. The camera cut is deliberately
// outside the cab so the player sees which span also carried the mine feeders.
const eye=V3(),target=V3(),atmos=V3();
function passage(dt,n){
  const t=n.elapsed, air=S.air,train=S.train;
  if(!S.track){
    S.last=-1;
    S.track=loop('track',{vol:0});S.rotor=loop('heli',{vol:0});
    S.track.setRate(1.12);
  }
  const brake=Math.max(t-11,0);
  const nose=104-22*t+.75*brake*brake;
  trainVisible(true); train.group.position.set(0,-.218,nose+70);
  S.headlight.position.z=nose-2;S.headlight.intensity=t<9?75:0;
  S.track.setVol(.13+.5*smooth(t/4)*(1-smooth((t-6)/3))+.3*smooth((t-12)/1.9)*(1-smooth((t-15.2)/1.6)));
  S.rotor.setVol(.049+.39*smooth((t-2)/5)*(1-smooth((t-10.3)/4)));
  if(on(1.77,t)||on(11.63,t))play('horn',{vol:.65,rev:.23});
  // Drops occur only once the leading bogie has gone clear of the lip.
  for(const c of train.cars){
    const z=nose+70+c.z0;
    const f=clamp((-D-z-2)/(c.idx===0?13:11),0,2.37);
    c.group.position.y=1.45-Math.min(33,3.15*f+6.23*f*f);
    c.group.rotation.x=-Math.min(1.23,f*.84);
    c.group.rotation.z=.125*f*(c.idx%2?1:-1);
  }
  train.roll(104-nose);
  // No chase AI or weapons are spawned: this is the aircraft from the main line.
  air.visible=t<17;
  air.userData.rotor.rotation.y+=27*dt;air.userData.tail.rotation.x+=48*dt;
  const turn=smooth((t-2)/6),leave=smooth((t-10.16)/6.4);
  air.position.set(-9-19*turn+73*leave,12+6*turn+18*leave,-42-163*turn-141*leave);
  air.rotation.set(-.081-.268*turn+.52*leave,-.849*turn+.14*leave,-.09-.34*leave);
  if(air.visible)syncBody(S.airBody);
  if((S.smokeT-=dt)<0){
    S.smokeT=.064;
    if(nose>-D-4){
      FX.smoke(atmos.set(.17,4.64,nose+6.26),{vy:1.56,vz:3.1,size:1.66,grow:3.06,life:2.4,alpha:.29,color:0x646365,wind:.05});
      if(t>3.5&&t<10)for(const sx of [-1,1]){
        FX.smoke(atmos.set(sx*1.14,.21,nose+3.84),{vx:sx*3.54,vy:1.04,vz:-4.8,size:1.44,grow:3.7,life:1.56,alpha:.47,color:0xcedde6,wind:0});
      }
    }
    if(t>=10.36)FX.smoke(atmos.set(Math.sin(t*4)*1.6,3.52,-D-15+Math.sin(t)*7.27),{vy:6.42,vx:1.9,size:4.88,grow:7.37,life:4.8,alpha:.68,color:0x27272a,wind:.09});
  }
  for(let j=0;j<6;j++){
    const u=j*.17, hit=10.29+u;
    const mark=atmos.set(j%2?1.21:-1.24,1.62,-D-3.6-8.4*(j%3));
    if(on(hit-.69,t)){
      FX.tracer(air.position,mark,{speed:air.position.distanceTo(mark)/.69,width:.176,len:6.27});
      FX.flash(air.position,0xffce75,32,14,.122);
    }
    if(on(hit,t)){
      FX.explosion(mark,[4.2,3.2,2.8,2.4,3,2.5][j],{wind:0});
      if(j===0||j===4)play('explosion',{vol:j===0?.88:.63,rev:.23});
    }
  }
  if(on(10.62,t))play('tear',{vol:.89,rev:.35});
  const fall=clamp(t-10.29,0,1.94);
  S.fire.intensity=t>=10.29?1920*Math.exp(-fall*1.68):0;
  S.span.position.y=1.5*fall-9.5*fall*fall;
  S.span.rotation.x=.31*fall;S.span.rotation.z=.091*fall;
  if(on(12.19,t)||on(16.03,t)){
    const p=V3(0,-31,-D-8);
    FX.debrisBurst(p,32,{speed:26,min:.23,size:1.1,wind:0});
    play('crash_big',{vol:.63});
    FX.smoke(p,{vy:9.2,size:7.52,grow:8,life:4.2,alpha:.62,color:0x98afb9,wind:.1});
  }
  let fov=53;
  const shaking=t>10.29?Math.exp(-(t-10.29)*1.75)*.82:0;
  if(t<6.83){
    // Shoulder-height view from the refuge, following the locomotive.
    eye.set(6.81,1.71,-6.72);
    target.set(0,2.46,nose+2+21*smooth((t-4.3)/1.82));fov=39+22*smooth(t/5);
  }else if(t<9.43){
    const a=(t-6.83)/2.6;
    eye.set(8.8+1.6*a,5.1+3.4*a,nose+32+11*a);
    target.set(-3,4.8,nose-25);fov=49;
  }else if(t<13.71){
    const a=(t-9.43)/4.28;
    eye.set(42+22*a,14+5*a,-D+56-21*a);
    target.set(-5,8-7.4*a,-D-9.55);
    fov=47;
  }else if(t<16.68) {
    eye.set(12.36,3.38,-D+9+(t-13.71)*4.38);
    target.set(2.38,1.67,nose+25.63);
    fov=46;
  }else{
    eye.set(35,7.1-(t-16.68)*1.44,-D-21);
    target.set(0,-8.3-.9*(t-16.68),-D+2.1);
    fov=54;
  }
  target.y+=Math.sin(62*t)*shaking;
  target.x+=Math.sin(43*t)*.78*shaking;
  n.shot={eye,target,fov};
  S.last=t;
}
export function finishPass(n){
  quiet();
  trainVisible(false);S.air.visible=false;S.headlight.intensity=0;
  S.span.position.y=-31;n.shot=null;
}
