// Switch 14. The four landmarks carry their own collision data and working fittings.
// +Z is the south approach. This yard has its own coordinate frame, separate from the moving train.
import { THREE, G, mulberry32, clamp, damp } from './core.js';
import { Builder, TEX } from './geom.js';
import { M } from './mats.js';
import { beam, block, cable, sign } from './industry.js';
import { W } from './world.js';
import { addBox } from './physics.js';
import { treeMeshes } from './trees.js';
import { FX } from './fx.js';

const V=(...args)=>new THREE.Vector3(...args), H=Math.PI/2;
const steel=0x565e62, black=0x272c30, red=0x954538;
const S={};
export const LAND = {
  switch:V(3.4,1.25,3.3), door:V(-10,1.45,-5.3), wheel:V(12,1.25,-19.4),
  truck:V(.8,1.2,-41.8), fuse:V(6.6,1.15,-28),
};
export function snowHeight(x,z) {
  const a=clamp(Math.max(Math.abs(x)-19,-z-48,z-18)*.055,0,1);
  return a*a*(1.3+1.25*Math.sin(x*.15-z*.07)+2.7*Math.cos(z*.22+x*.09)+1.4*Math.sin(z*.41));
}
const lit=(color,n)=>new THREE.MeshBasicMaterial({color:new THREE.Color(color).multiplyScalar(n)});
// Condensation at the muntins, droplets, frosted corners and silhouettes behind
// glass. Bake once. Each pane uses a different crop of the same metre-space map.
function winterGlass() {
  const c=document.createElement('canvas');c.width=768;c.height=512;
  const g=c.getContext('2d'),rand=mulberry32(499);
  const field=g.createRadialGradient(218,185,18,303,225,562);
  field.addColorStop(0,'#fff1b7');field.addColorStop(.43,'#e2aa6c');field.addColorStop(1,'#724633');
  g.fillStyle=field;g.fillRect(0,0,768,512);
  g.filter='blur(14px)';g.fillStyle='rgba(44,37,30,.66)';
  g.fillRect(50,0,32,512);g.fillRect(423,0,22,512);
  for(let i=0;i<24;i++)g.fillRect(rand()*768,336+163*rand(),14+rand()*50,180);
  g.fillRect(262,410,377,91);g.filter='none';
  for(let i=0;i<1800;i++){
    const x=rand()*768,y=rand()*512;
    g.fillStyle='rgba(246,244,211,'+(.013+rand()*.13)+')';
    g.fillRect(x,y,.5+rand()*1.6,rand()**3*116);
  }
  for(let i=0;i<40000;i++){
    const x=rand()*768,y=rand()*512;
    const icy=Math.pow(Math.abs(2*y/512-1),5);
    g.fillStyle=rand()<.5?'rgba(81,46,33,.11)':'rgba(235,246,243,'+(.07+icy*.57)+')';
    g.fillRect(x,y,rand()*4,rand()*5);
  }
  const tex=new THREE.CanvasTexture(c);tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
  return new THREE.MeshBasicMaterial({map:tex,vertexColors:true,color:new THREE.Color(1.87,1.43,.95)});
}
function point(x,y,z,tint,power,radius) {
  const lamp=new THREE.PointLight(tint,power,radius,1.75);
  lamp.position.set(x,y,z); S.root.add(lamp); return lamp;
}
function haze(x,y,z,tint,r,opacity) {
  const s=new THREE.Sprite(new THREE.SpriteMaterial({map:TEX.soft,color:tint,opacity,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true}));
  s.scale.set(r,r,1); s.position.set(x,y,z); S.root.add(s); return s;
}
function lamp(b,x,z,facing=1) {
  const lx=x+facing*1.65;
  b.cyl(x,2.85,z,.084,.14,5.8,'wood',0xffffff);
  for (const h of [1.1,4.97,5.53]) b.cyl(x,h,z,.135,.135,.14,'steel',steel);
  beam(b,[x,5.54,z],[lx,5.84,z],.078,.11);
  beam(b,[x,4.95,z],[lx-.4*facing,5.74,z],.045,.06);
  b.cyl(lx,5.71,z,.126,.34,.24,'pGreen',0xffffff);
  b.cyl(lx,5.585,z,.32,.21,.087,'amber',0xffffff);
  b.cyl(lx,5.5,z,.13,.091,.14,'amber',0xffffff);
  S.halos.push(haze(lx,5.4,z,0xffab62,3,.55));
  // The beam is additive, depth tested and feathered in cone coordinates.
  const cone=new THREE.Mesh(new THREE.ConeGeometry(3.05,5.6,32,6,true),S.beam);
  cone.position.set(lx,2.71,z);S.root.add(cone);
  return lx;
}
function solid(b,x,y,z,w,h,d,key='pGrey',color=0xffffff) {
  block(b,x,y,z,w,h,d,key,color);
  S.boxes.push([x-w/2,y-h/2,z-d/2,x+w/2,y+h/2,z+d/2,key==='wood'||key==='crate'?'wood':'metal']);
}
function crate(b,x,z,y=0) {
  solid(b,x,y+.555,z,1.8,1.11,1.38,'crate');
  for(const side of [-1,1]) {
    block(b,x+side*.61,y+.56,z,.064,1.17,1.41,'steel',black);
    block(b,x,y+.56,z+side*.7,1.72,.12,.05,'wood');
  }
  block(b,x,y+1.15,z,1.81,.082,1.4,'snow');
}
function shed(b,x,z,width,key,title,sub,hasDoor) {
  const h=4.36,w=width/2;
  for(const a of [-1,1]) {
    solid(b,x+w*a,2.15,z-3.2,.25,h,6.5,key);
    solid(b,x+(w+1)*.5*a,2.15,z,w-1,h,.28,key);
    for(let j=1.25;j<w;j+=.56)block(b,x+j*a,2.15,z+.17,.052,h,.086,'steel',steel);
    for(const j of [0,2.2,4.4,6.3])block(b,x+(w+.13)*a,2.15,z-j,.12,h,.21,'steel',steel);
    const wx=x+a*(w*.58+.56);
    block(b,wx,2.41,z+.22,2.52,1.69,.11,'steel',black);
    for(const i of [-1,0,1]) for(const j of [-1,1])
      block(b,wx+.778*i,2.41+.369*j,z+.285,.722,.678,.033,'window',j===-1?0xe9d7c2:0xfff9ea);
    block(b,wx,1.54,z+.29,2.74,.144,.31,'snow');
    block(b,x+a*1.08,1.41,z+.195,.15,2.82,.22,'steel',black);
    block(b,x+a*w,.25,z-3.2,.44,.56,6.65,'concrete');
  }
  solid(b,x,2.2,z-6.4,width,4.4,.32,'concrete');
  solid(b,x,3.5,z,2,1.58,.28,key);
  solid(b,x,4.46,z-3.2,width+.9,.22,7.53,'pGrey');
  block(b,x,4.64,z-3.23,width+1,.21,7.5,'snow');
  for(let k=-w;k<w;k+=.59) {
    const len=.11+S.rng()**2*.45;
    b.cyl(x+k,4.39-len/2,z+.54,.032,.002,len,'ice',0xffffff,.035,0,0,5);
  }
  sign(S.root,[x,3.6,z+.26],4.52,1.03,title,sub,0,'#263733','#f8ddac');
  if(hasDoor){
    const door=new THREE.Group(), d=new Builder();
    door.position.set(-11,0,z+.14);S.root.add(door);S.door=door;
    block(d,1,1.36,0,2,2.72,.105,'pRust');
    for(let i=0;i<12;i++)block(d,1,.14+.22*i,.07,1.99,.029,.06,'steel',black);
    block(d,1,1.12,.12,.42,.06,.095,'steel',0xbea17c);
    d.build(S.mats,door);
    S.doorBox=[x-1,0,z-.16,x+1,2.71,z+.24,'metal'];
    // A frost-covered steam riser doubles as the three-knock clue.
    for(const dx of [-1.32,-1.55]){
      b.cyl(x+dx,1.46,z+.4,.074,.074,2.96,'steel',0x849095);
      for(const y of [.34,1.7,2.38])b.cyl(x+dx,y,z+.4,.109,.109,.064,'pRed',0xffffff);
    }
    for(let i=0;i<3;i++) crate(b,x+2.1+i*.45,z-3.94,i*1.185);
    block(b,x-3.55,.76,z-4,2.8,.1,1.05,'wood');
    for(const dx of [-4.58,-2.4])block(b,x+dx,.4,z-4,.125,.8,.85,'pGrey');
    for(const dx of [-4.23,-3.46])b.cyl(x+dx,.97,z-4,.081,.1,.32,'amber',0xffffff);
    sign(S.root,[x,2.4,z-6.22],3.4,1.3,'14','СЕВЕР  /  17',0,'#603b2c');
  } else {
    solid(b,x,1.36,z,2,2.72,.22,'pGrey');
    for(let j=0;j<7;j++) block(b,x,1.5+j*.14,z+.165,1.82,.076,.08,'dark',steel);
    b.cyl(x,1.23,z+.43,.114,.114,.62,'steel',steel,H);
    const pivot=S.wheel=new THREE.Group(), wheel=new Builder();
    pivot.position.set(x,1.23,z+.75);S.root.add(pivot);
    wheel.add(new THREE.TorusGeometry(.35,.037,10,32),'pRed',0xffffff);
    for(let i=0;i<3;i++)wheel.boxC(0,0,0,.053,.7,.05,'pRed',0xffffff,0,0,i*Math.PI/3,.009);
    wheel.cyl(0,0,0,.09,.09,.1,'steel',0xb1a990,H,0,0,8);wheel.build(S.mats,pivot);
    for(const dx of [3.1,3.95]){
      b.cyl(x+dx,4.65,z-3.2,.3,.56,9.2,'pRust',0xffffff);
      for(const y of [4.8,7.6,8.98])b.cyl(x+dx,y,z-3.2,.45,.45,.21,'pWhite',0xffffff);
    }
    const vent=S.vent=new THREE.Group(), vb=new Builder();
    vent.position.set(x-2.71,.05,z+1.67);S.root.add(vent);
    block(vb,0,0,.7,1.62,.134,1.42,'pGrey');
    for(let i=-3;i<=3;i++)block(vb,.22*i,.086,.7,.07,.044,1.31,'steel',black);
    vb.build(S.mats,vent);
    block(b,x-2.71,.017,z+2.35,1.62,.03,1.45,'dark',0x07090c);
    for(const a of [-1,1]){
      block(b,9.29+.827*a,.047,-17.815,.078,.122,1.56,'pGrey');
      block(b,9.29,.047,-17.815+.73*a,1.64,.105,.08,'steel',0xa59978);
      b.cyl(9.29+.27*a,.17,-17.121,.03,.03,.405,'pGrey',0xffdd91,0,0,0,12);
      b.cyl(9.29+.27*a,.37,-17.121,.038,.038,.051,'pRust',0xffffff);
      // Tripod winch. The grip at the end of the red crank drives Anya's hand IK.
      const bx=10.016+.12*a;
      for(const j of [-1,1])beam(b,[bx,.08,-17.46+.255*j],[bx,.81,-17.46],.053,.056,'pGrey');
      b.cyl(bx,.778,-17.46,.156,.156,.042,'pRed',0xffffff,0,0,H,20);
    }
    b.cyl(10.014,.778,-17.46,.109,.109,.23,'steel',0x5a5256,0,0,H,18);
    for(let j=-5;j<=5;j++)b.cyl(10.014+j*.018,.778,-17.46,.118,.118,.012,'steel',0x847769,0,0,H,18);
    beam(b,[9.978,.811,-17.556],[9.7,.086,-17.44],.021,.021,'steel',0xad9a76);
    const wind=S.wind=new THREE.Group(),cw=new Builder();
    S.root.add(wind);wind.position.set(10.179,.778,-17.46);
    cw.cyl(0,0,0,.043,.043,.089,'steel',0x48433f,0,0,H);
    block(cw,0,.103,0,.036,.21,.038,'pRed');
    cw.cyl(.075,.205,0,.025,.025,.164,'steel',0xb48b61,0,0,H);
    cw.cyl(.091,.205,0,.036,.036,.104,'pGrey',0xffffff,0,0,H);
    cw.build(S.mats,wind);
  }
}
function switchBox(b,x,z,key) {
  solid(b,x,.89,z,1.43,1.82,.71,'pGreen');
  block(b,x,1.84,z,1.57,.14,.78,'snow');
  block(b,x,1.12,z+.38,1.23,1.21,.085,'steel',black);
  for(const i of [-1,0,1]){
    b.cyl(x+i*.34,1.48,z+.462,.103,.119,.09,'steel',0x6f7877,H,0,0,24);
    b.cyl(x+i*.34,1.48,z+.51,.092,.098,.017,'steel',0x20231d,H,0,0,24);
    b.sphere(x+i*.34,1.48,z+.518,.079,key,0xffffff,1,1,.6,20);
    for(let n=-1;n<=1;n++)block(b,x+i*.34+n*.043,1.48,z+.563, .008,.158,.009,'steel',0x6f7676);
    for(const a of [-1,1])b.cyl(x+i*.34+a*.11,1.325,z+.43,.014,.014,.018,'steel',0x9c9287,H,0,0,6);
  }
  const pull=S[key+'Lever']=new THREE.Group(),d=new Builder();
  pull.position.set(x,1.05,z+.56);S.root.add(pull);
  for(const dx of [-.24,.24]){
    block(b,x+dx,1.012,z+.466,.105,.53,.09,'pWhite');
    for(const a of [-1,1])b.cyl(x+dx,1.02+a*.2,z+.518,.036,.036,.053,'steel',0x998552,H);
    b.cyl(x+dx,1.055,z+.549,.073,.073,.11,'steel',0x988760,0,0,H,16);
    block(d,dx,0,.146,.039,.046,.31,'steel',0x978774);
  }
  d.cyl(0,0,.32,.06,.06,.635,'pRed',0xffffff,0,0,H,20);
  for(const k of [-1,1])d.cyl(k*.329,0,.32,.063,.063,.029,'steel',0x353c3b,0,0,H,16);
  d.build(S.mats,pull);
  sign(S.root,[x,.36,z+.367],1.13,.31,'14  /  Б','',0,'#e7b250','#1e2a2d');
}
function lamp17(){
  const b=new Builder(), lamp=S.lamp17=new THREE.Group();
  // The miner's numbered lamp starts on the sill. It goes dark when the crew leaves.
  for(const a of [-1,1]){
    b.cyl(0,.166+a*.128,0,.131,.128,.054,'pGreen',0xffffff,0,0,0,20);
    b.cyl(0,.166+a*.099,0,.132,.132,.009,'steel',0xdab36c,0,0,0,20);
    for(const d of [-1,1])b.cyl(a*.076,.161,d*.079,.011,.011,.21,'steel',0x433d32);
  }
  b.cyl(0,.165,0,.082,.092,.19,'amp17',0xffffff,0,0,0,20);
  b.cyl(0,.319,0,.067,.128,.041,'steel',0x484537,0,0,0,20);
  b.cyl(0,.35,0,.034,.042,.023,'steel',0xbc9b63);
  b.add(new THREE.TorusGeometry(.093,.009,6,24,Math.PI),'steel',0x766e56,new THREE.Matrix4().setPosition(0,.321,0));
  b.build(S.mats,lamp);
  sign(lamp,[0,.043,.132],.127,.066,'17','',0,'#4d412d','#ffefb8');
  lamp.position.set(-6.88,1.616,-5.114);
  S.root.add(lamp);
  S.lampGlow=haze(-6.88,1.79,-4.981,0xff913d,1.63,.74);
}
function rescueVan(b,x,z){
  // A high-roof snow rescue truck, doors folded back, ramp ready.
  solid(b,x,1.54,z-2.85,2.9,2.22,5.7,'pOlive');
  block(b,x,2.74,z-2.85,3.09,.26,5.94,'snow');
  block(b,x,1.62,z+.033,2.47,1.98,.08,'dark',0x101114);
  for(const a of [-1,1]){
    block(b,x+a*1.37,1.63,z+.71,.124,2.08,1.53,'pGreen',0xffffff,-a*.19);
    block(b,x+a*1.44,1.99,z+.75,.13,.76,.84,'dark',steel,-a*.19);
    for(const dz of [-4.9,-1.26]){
      b.cyl(x+a*1.34,.57,z+dz,.575,.575,.5,'dark',0x16171d,0,0,H,22);
      b.cyl(x+a*1.61,.57,z+dz,.31,.31,.052,'steel',steel,0,0,H,14);
    }
    block(b,x+a*1.048,.83,z+.113,.23,.24,.09,'brake');
    block(b,x+a*.92,2.91,z-.21,.39,.19,.29,'blue');
    for(const dz of [-.5,-1.7,-2.9,-4.12])
      block(b,x+a*1.465,2.02,z+dz,.086,.64,.92,'window');
  }
  sign(S.root,[x,2.12,z+.103],1.78,.58,'СПАСАТЕЛИ','СЕВЕР • 04',0,'#742922','#ffffee');
  block(b,x,1.52,z+.102,.78,.82,.07,'pWhite');
  for(const [w,h] of [[.54,.16],[.16,.54]])block(b,x,1.52,z+.15,w,h,.06,'pRed');
  for(let i=0;i<3;i++)solid(b,x,.095+i*.17,z+1.34-i*.39,2.2,.18,.41,'steel',steel);
  S.blue=haze(x,3.23,z-.21,0x619fff,6,.7);
}
function build(){
  S.root=new THREE.Group(); S.root.name='north-line'; S.rng=mulberry32(14017);
  S.mats={...M,window:winterGlass(),amp17:lit(0xffbe5e,4),amber:lit(0xffc172,4),blue:lit(0x5eaeff,5),
    brake:lit(0xff2611,3.7),power:lit(0x68ffba,3),fuse:lit(0xff9041,3)};
  S.halos=[];S.boxes=[];S.beam=new THREE.ShaderMaterial({
    uniforms:{gain:{value:.86}},depthWrite:false,transparent:true,blending:THREE.AdditiveBlending,side:THREE.BackSide,
    vertexShader:`varying vec3 d,n; varying float h;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        n=normalMatrix*normal;d=-p.xyz;h=uv.y;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`varying vec3 d,n; varying float h;uniform float gain;
      void main(){
        float edge=abs(dot(normalize(d),normalize(n)));
        float depth=smoothstep(.04,.49,h)*(.25+.75*h*h);
        float a=.108*gain*depth*smoothstep(.02,.71,edge);
        gl_FragColor=vec4(1.,.52,.19,a*smoothstep(.12,2.5,length(d)));
      }`,
  });
  const b=new Builder(), geo=new THREE.PlaneGeometry(320,320,96,96);
  geo.rotateX(-H);
  const p=geo.attributes.position;
  for(let i=0;i<p.count;i++) p.setY(i,snowHeight(p.getX(i),p.getZ(i)));
  geo.computeVertexNormals(); b.add(geo,'ground',0xffffff,null,1/6);
  S.mats.ground=W.mat.snow;
  // An approach fan with sleepers, switch blades, ballast and mileposts.
  for(let z=-75;z<45;z+=.83) {
    block(b,0,.015,z,2.67,.061,.26,'wood');
    if(z<3) block(b,-Math.max(0,3-z)*.19,.018,z,2.65,.063,.26,'wood',0xffffff,.19);
  }
  for(const x of [-.78,.78]) {
    block(b,x,.087,-15,.086,.112,120,'steel',0x7c8087);
    beam(b,[x,.09,3],[x-14.8,.09,-75],.09,.116,'steel',0x898890);
  }
  lamp17();
  shed(b,-10,-5.6,11.2,'pGreen','ПОСТ 14','СЕВЕРНАЯ ЛИНИЯ',true);
  shed(b,12,-20.2,10.7,'pRust','НАСОСНАЯ','АВАРИЙНЫЙ СБРОС',false);
  switchBox(b,3.4,2.92,'power');switchBox(b,6.6,-28.49,'fuse');
  rescueVan(b,.8,-43.5);
  const lamps=[[-4,8,1],[-4,-3,-1],[6,-15,1],[-5,-25,1],[6,-39,-1]];
  for(const [x,z,d] of lamps)lamp(b,x,z,d);
  for(let i=1;i<lamps.length;i++){
    const [x,z]=lamps[i-1], [xx,zz]=lamps[i];
    cable(b,[[x,5.71,z],[(x+xx)/2,4.63,(z+zz)/2],[xx,5.71,zz]],.021);
  }
  // Water main running from the pump across the track. A breach marks the trapped technician.
  for(const z of [-15.5,-16.3]){
    b.cyl(0,5.1,z,.32,.32,49,'pRust',0xffffff,0,0,H,16);
    for(let x=-23;x<24;x+=2.2)b.cyl(x,5.1,z,.39,.39,.12,'pGrey',0xffffff,0,0,H,16);
  }
  for (const x of [-18,-5.2,5.2,18]) {
    solid(b,x,2.45,-15.9,.38,4.9,.65,'steel',steel);
    block(b,x,4.73,-15.9,1.12,.17,2.33,'pGrey');
    for(const a of [-1,1])beam(b,[x,3.2,-15.9],[x+a*1.37,4.87,-15.9],.14,.17);
  }
  sign(S.root,[0,5.11,-15.13],3.8,1.32,'14','—  СЕВЕР  —',0,'#633525');
  for(const [x,z,n] of [[1,9,1],[6.8,1,2],[-1.5,-4,1],[3.8,-7.3,1],[-6,-13,1],[-1.1,-19.2,2],[3.7,-23.4,1],[-6,-29,2],[-4.4,-29,1],[8,-35,1],[-9,-36,1],[16,-14,2],[15,-32,1],[-13,6,1]]) {
    for(let i=0;i<n;i++)crate(b,x,z,i*1.19);
  }
  for(const [x,z] of [[-13,-19],[-14,-32],[17,1]]) {
    solid(b,x,1.31,z,3.1,2.64,9.4,'pRed');block(b,x,2.71,z,3.2,.18,9.52,'snow');
    for(let i=-4.55;i<4.6;i+=.46) for(const a of [-1,1]) block(b,x+1.56*a,1.29,z+i,.096,2.54,.093,'steel',steel);
    for(const a of [-1,1])block(b,x+a*.94,1.22,z+4.75,.068,2.38,.071,'steel',steel);
  }
  for (const a of [-1,1]) {
    const x=22*a;
    solid(b,x,.63,-15,.46,1.51,70,'concrete');
    for(let z=-50;z<=20;z+=5) {
      block(b,x,1.14,z,.17,2.79,.17,'steel',steel);
      for(let i=0;i<3;i++)block(b,x,1.58+i*.34,z,.027,.026,5.2,'steel',black);
    }
    for(const z of [-50,20]) solid(b,a*11.7,1.2,z,20.7,2.6,.27,'pGreen');
  }
  for (const z of [-52,21]) S.boxes.push([-27,-2,z-.09,27,9,z+.09,'metal','inv']);
  for (const x of [-22,22]) S.boxes.push([x-.1,-2,-53,x+.1,9,21,'metal','inv']);
  // Snowbanks, pylons and distant silhouettes break up the straight industrial lines.
  const trees=[[],[],[]];
  for(let i=0;i<220;i++){
    const a=S.rng()*6.283, r=1+S.rng()*2.45;
    const x=27*Math.cos(a)*r,z=42*Math.sin(a)*r-15;
    const s=.53+S.rng()*1.28;
    trees[i%3].push(new THREE.Matrix4().compose(V(x,snowHeight(x,z)-.19,z),new THREE.Quaternion().setFromAxisAngle(V(0,1,0),a),V(s,s,s)));
  }
  S.forest=treeMeshes(trees); S.root.add(S.forest);
  for(let k=0;k<45;k++){
    const x=(k%2?1:-1)*(19.7+S.rng()*3),z=-45+S.rng()*61;
    b.sphere(x,-.34,z,.94,'snow',0xffffff,2+S.rng(),.6+.63*S.rng(),2.3,8);
  }
  for(let i=0;i<3;i++){
    const x=-20-i*6.8, z=-43-i*2, y=12+i*3;
    b.cyl(x,y/2,z,.63,1.26,y,'pRust',0xffffff);
    for(let j=1;j<=3;j++) b.cyl(x,y-j*1.51,z,.89,1,.73,'pWhite',0xffffff);
    b.cyl(x,y,z,.21,.25,.16,'brake',0xffffff);
    haze(x,y+.22,z,0xff2816,2,.78);
  }
  b.build(S.mats,S.root);
  S.a=point(-8.9,2.48,-3.82,0xffa059,55,12);
  S.b=point(10.8,3,-17.95,0xff9449,42,13);
  S.c=point(1.45,3.32,-41.55,0x699aff,38,16);
  S.d=point(2.2,2.74,5.33,0xffa967,38,11);
  G.scene.add(S.root);
}
export function showNorth() {
  if (!S.root) build();
  S.root.visible=true; S.t=0; S.steam=0; S.turn=0;
  for(const box of S.boxes)addBox(...box);
  S.gate=addBox(...S.doorBox);
  S.door.position.y=0; S.vent.rotation.x=0;
  return S;
}
export function hideNorth(){ if(S.root)S.root.visible=false; }
export function animateNorth(dt,run) {
  S.t+=dt;
  const on=run.power?1:0;
  S.forest.userData.refresh(G.camera.position.x,G.camera.position.z);
  const left=run.phase==='escort'&&!run.detour;
  S.lampGlow.visible=S.lamp17.visible=left||run.phase==='choice';
  S.lampGlow.material.opacity=(.72+.073*Math.sin(S.t*12))*(left?1.13:.82);
  const amber=.08+on*(.92+.036*Math.sin(8*S.t));
  S.a.intensity=(run.open?23:32)*amber; S.b.intensity=run.fused?43:29;
  S.c.intensity=26+29*Math.pow(.5+.5*Math.sin(6*S.t),8);
  S.blue.material.opacity=S.c.intensity/64;
  S.beam.uniforms.gain.value=amber;
  S.mats.amber.color.set(0xffca78).multiplyScalar(4*amber);
  S.mats.power.color.set(run.power?0x55ffc5:0xb1190e).multiplyScalar(1.89);
  S.mats.fuse.color.set(run.fused?0x6affab:0xd45628).multiplyScalar(1.86);
  for(const h of S.halos) h.material.opacity=.59*amber;
  S.door.position.y=damp(S.door.position.y,run.open?2.96:0,3.75,dt);
  S.gate.enabled=S.door.position.y<1.94;
  S.vent.rotation.x=damp(S.vent.rotation.x,run.released?-1.73:0,3.8,dt);
  S.wind.rotation.x=run.reel||0;
  S.wheel.rotation.z=run.turn*6.283*1.4;
  for(const key of ['power','fuse']){
    const lever=S[key+'Lever'];
    const f=(key==='power'?run.power:run.fused)?1:run.phase===key?run.hold/.86:0;
    const target=.87-1.74*Math.min(1,f);
    lever.rotation.x=dt?damp(lever.rotation.x,target,17,dt):target;
  }
  if ((S.steam-=dt)<=0) {
    S.steam=.12;
    for (const x of [15.1,15.95,-20])FX.smoke(V(x,x<0?12:9.2,x<0?-43:-23.4),{vx:1.5,vy:1.45,color:0x8895ab,size:1.38,grow:2,life:4.5,alpha:.22});
    if(!run.released) FX.smoke(V(9.29,.16,-17.7),{vy:1.45,color:0xffdfbe,life:1.55,alpha:.34});
  }
}
