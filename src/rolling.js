// Freight-car details are built into the car that carries them, including the fall from the bridge.
import { THREE, mulberry32, clamp } from './core.js';
import { mat4, canvasTex } from './geom.js';
import { block, beam, cable, face, sign } from './industry.js';

const chunk = new THREE.IcosahedronGeometry(1,0);
const half = Math.PI * .5;
function mound(c,x,z) {
  let h=.018 + .011*Math.sin(x*6.3+z*2.9);
  for (const [a,b] of c.heaps){
    const dx=(x-a)*1.38,dz=(z-b)*1.24;
    h+=.94*Math.pow(Math.max(0,1-dx*dx-dz*dz),.64);
  }
  return h;
}
function crust(c,x,z) {
  return .46 + .22*Math.sin(z*1.66-x*2.3)+.17*Math.cos(x*3.4+z*.65)+.11*Math.sin(3.3*z+4.5*x)+
    .13*Math.sin(z*6.5-x*1.67)+.26*Math.pow(Math.abs(x)*.703,3)+.09*mound(c,x,z);
}

export function loadedOre(b,c,base) {
  const r=mulberry32(149+c.idx);
  // One cap follows the collision heaps. Give the lee side heavier snow than the footpath.
  const nx=34,nz=146,L=c.z1-c.z0-.25;
  const cap=new THREE.PlaneGeometry(2.834,L,nx,nz);
  cap.rotateX(-half);
  const p=cap.attributes.position, col=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++){
    const x=p.getX(i), z=p.getZ(i)+(c.z1+c.z0)*.5;
    const cvr=clamp((crust(c,x,z)+r()*.17-.54)*3.1,0,1);
    const edge=Math.abs(x)>1.4||Math.abs(z-(c.z0+c.z1)*.5)>L*.5-.05;
    const v=.024+r()*.029+cvr*(.68+r()*.21);
    const y=mound(c,x,z)+.07*cvr+r()*.053;
    p.setXYZ(i,x,base+(edge?-.012:y),z);
    col.set([v*.94,v*.965,v],i*3);
  }
  cap.setAttribute('color',new THREE.BufferAttribute(col,3));cap.computeVertexNormals();
  b.add(cap,'crust','keep');
  for(let i=0;i<630;i++){
    const x=(r()-.5)*2.52,z=c.z0+.3+(L-.36)*r();
    const size=.04+r()*.12, y=base+mound(c,x,z)+.027;
    const drift=crust(c,x,z)>.68;
    if(drift&&r()<.84)continue;
    b.add(chunk,drift?'crust':'ore',drift?0xd6dade:0xd2c6b9,mat4(x,y,z,r()*3,r()*6,r()*2,size,size*.78,size*.92));
  }
  for(const side of [-1,1]) {
    const x=side*1.404;
    for(let z=c.z0+.55;z<c.z1;z+=1.54) {
      block(b,x,2.1,z,.045,1,.075,'pRust');
      for(const y of [1.87,2.37]) b.cyl(x-side*.033,y,z,.023,.023,.03,'steel',0x826d5c,0,0,half,6);
    }
    block(b,x,2.219,(c.z1+c.z0)/2,.037,.049,L,'pRust');
    block(b,side*.69,2.1,c.z1+.007,.103,.93,.014,'paint',0xc9943d);
    for(let i=0;i<4;i++) block(b,side*.69,1.76+i*.228,c.z1+.018,.106,.12,.01,'dark',0x262528);
  }
}

export function straps(b,cx,y0,cz,w,h,d,tarp) {
  const gap=tarp ? .044 : .024;
  for(const side of [-1,1]) {
    const x=cx+w*side*.303;
    block(b,x,y0+h+(tarp ? .059 : .018),cz,.05,.025,d+2*gap,'paint',0x41423d);
    for(const s of [-1,1]){
      const z=cz+(d/2+gap)*s;
      block(b,x,y0+h*.5+.022,z,.048,h+.04,.015,'paint',0x46463d);
      block(b,x,y0+h*.39,z+s*.011,.066,.088,.022,'steel',0xb2afa4);
      block(b,x,y0+h*.39,z+s*.027,.042,.057,.022,'dark',0x333430);
    }
  }
  if(!tarp) beam(b,[cx-w*.38,y0+.09,cz+d/2+.009],[cx+w*.38,y0+h-.09,cz+d/2+.009],.074,.026,'wood',0x927853);
}

function warning(b,z,deck) {
  for(const side of [-1,1]){
    block(b,side*1.06,deck+.007,z,.81,.017,.22,'paint',0xcf9036);
    for(let j=0;j<4;j++){
      block(b,side*(.729+j*.202),deck+.018,z,.1,.014,.205,'dark',0x2d2927,-.34*side);
    }
  }
}

function flat(b,c,deck) {
  const middle=(c.z1+c.z0)*.5;
  for(const s of [-1,1]) {
    const x=s*1.5;
    block(b,x,deck+.027,middle,.073,.057,c.z1-c.z0,'steel',0x655c4f);
    for(let i=0;i<8;i++){
      const z=c.z0+.8+i*1.6;
      block(b,x,deck+.498,z,.114,.108,.114,'paint',0xdba353);
      block(b,x,deck+.609,z,.116,.026,.116,'snow');
      block(b,s*1.446,deck+.111,z,.05,.198,.17,'steel',0x726753);
      if(i<7) cable(b,[[x,deck+.41,z],[x,deck+.257,z+.8],[x,deck+.41,z+1.6]],.016,'steel',0x675745);
    }
    for(let z=c.z0+.28;z<c.z1;z+=.53) block(b,s*1.26,deck+.006,z,.024,.012,.042,'steel',0x4a4a43);
  }
  warning(b,c.z0+.111,deck);warning(b,c.z1-.111,deck);
  if(c.type==='rear') {
    for(const x of [-1.39,-.44])block(b,x,deck+.34,23.205,.06,.62,.05,'steel',0x353c38);
    block(b,-.9,deck+.66,23.212,1.07,.055,.065,'steel',0x353c38);
    for(const x of [-1.21,-.61])block(b,x,deck+.55,23.249,.072,.16,.028,'steel',0xb4b8b5);
  }
}
function cabTrim(b,c) {
  for(const side of [-1,1]) {
    for(const z of [-55.17,-52.75])block(b,1.398*side,3.422,z,.04,1.24,.063,'steel',0x364342);
    for(const y of [2.85,4.005])block(b,1.392*side,y,-54.16,.08,.059,4,'cabin',0x38453d);
    block(b,.716*side,4.141,-56.06,1.225,.22,.087,'cabin',0x4e615a);
    block(b,.716*side,4.147,-56.004,1.138,.14,.037,'cabin',0x263432);
    for(let i=0;i<12;i++)block(b,side*(.22+i*.091),4.143,-55.974,.05,.084,.044,'cabin',i===3?0x8b412d:0x516559);
    for(let j=0;j<3;j++)block(b,side*1.37,2.17+j*.109,-54.25,.04,.046,3.54,'cabin',0x3f544c);
    b.cyl(side*1.315,4.22,-54.1,.033,.033,4.04,'steel',0x607065,half,0,0,8);
  }
  for(const x of [-.46,.46])block(b,x,4.32,-54.1,.079,.045,4.05,'cabin',0x4c6259);
  block(b,-1.15,2.84,-55.74,.28,.18,.165,'cabin',0x252d29);
  for(let i=0;i<5;i++)block(b,-1.228+.025*i,2.84,-55.653,.011,.12,.026,'dark',0x171818);
  cable(b,[[-1.09,2.78,-55.65],[-1,2.76,-55.58],[-.95,2.53,-55.55],[-.86,2.37,-55.55],[-.746,2.78,-55.659]],.012);
  block(b,-.75,2.801,-55.74,.18,.062,.077,'dark');
  // Hang a paper route card where the driver can see it, clear of the central sight line.
  block(b,1.374,3.447,-53.54,.064,.52,.423,'wood',0x5d4a37);
  const route=canvasTex(240,320,(x,w,h,r)=>{
    x.fillStyle='#c7bca2';x.fillRect(0,0,w,h);x.fillStyle='#41372c';x.font='bold 21px monospace';
    x.fillText('МАРШРУТ  /  17',19,45);
    for(let i=0;i<8;i++){
      x.fillStyle=i===5?'#97401e':'#454744';
      x.fillRect(18,63+i*29,204,.8);
      x.font='bold 14px monospace';x.fillText('0'+(5+Math.floor(i/3))+'.'+(10+(i*17)%49),19,83+i*29);
      x.fillRect(94,77+i*29,35+67*r(),4);
    }
  },{repeat:false});
  face(c.inner,[1.338,3.448,-53.54],.35,.454,route,-half);
  block(b,1.33,3.679,-53.54,.025,.05,.154,'steel',0x64716d);
  sign(c.inner,[0,4.133,-56.03],.52,.127,'2241');
}

export function carDetails(b,c,deck) {
  if (c.type==='loco') return cabTrim(b,c);
  if (c.type==='flat'||c.type==='rear') flat(b,c,deck);
  const id=String(c.idx+1).padStart(2,'0');
  if (c.type==='gond') sign(c.inner,[-1.07,2.221,c.z1+.022],.545,.227,'КМ   '+id,'ГРУЗ  63 Т',0,'#532f22');
  if (c.crates) for(const [x0,x1,,z1,h,tarp] of c.crates) {
    sign(c.inner,[(x0+x1)*.5,deck+.745*h,z1+(tarp ? .039 : .028)],.408,.16,'СЕВЕР','ТРАНЗИТ / '+id,0,tarp?'#374136':'#594536');
  }
  if (c.type==='rear')sign(c.inner,[-.9,deck+.364,23.215],.48,.21,'ТЭМ  2','2241',0,'#374338');
}
