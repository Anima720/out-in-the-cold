// Pumping station 04. Front aisle in +Z, a full-height service spine divides the
// machine hall and the return gallery. The glazed tile line is 2.4 m above datum.
import { THREE, G, V3, mulberry32, clamp, smooth } from './core.js';
import { Builder, canvasTex, mat4 } from './geom.js';
import { block, cable, beam } from './industry.js';
import { addBox } from './physics.js';
import { IN, setIndoor } from './indoor.js';
import { pumpMaterials, lightFrame, glare, floodSurface } from './pump-light.js';

const PI=Math.PI,H=PI*.5;
export const PUMP={
  start:V3(0,0,7), intake:V3(0,1.25,-18.86), bypass:V3(27.86,1.25,-13),
  relief:V3(12,1.25,-35.86), locker:V3(-8.9,1.35,-28.9), exit:V3(-3,1.4,-36.8),
  steam:[V3(11.4,1,-17.3),V3(24.7,1,-29.9),V3(7,1,-29.05)]
};
// The dry access walk crosses the front of the two machines, avoiding the leak
// in the shorter service aisle behind them. Rails keep the ramps walkable.
const ramp=x=>.76*clamp(Math.min(x-3,22-x)/3.6,0,1);
export function floorPump(x,z) { return Math.abs(z+7.2)<1.14 ? ramp(x) : 0; }
export function pumpGust(i,n) {
  if(n.pumpMask&(i===0?2:4))return 0;
  const p=(G.t+1.65*i+.56)%(4.7+.57*i);
  return smooth(p/.48)*(1-smooth((p-1.91)/.74));
}

const S={};
const ink=0x222725,iron=0x484b45,edge=0x929588,ivory=0xe1daad;
const sea=0x29686c,slate=0x344849,brass=0xb47c46,ochre=0xf4b432,red=0xae3622;
const paint=[0x279bb2,0xf5ac29,0xd44428], line=['#3299ad','#efab29','#e34929'];
const amber=0xffad52,cold=0xa8dcff,alert=0xff3413;
const box=(b,x,y,z,w,h,d,c=iron,k='alloy',ry=0)=>block(b,x,y,z,w,h,d,k,c,ry);
const hit=(x,y,z,w,h,d,m='metal',tag='')=>S.boxes.push([x-w/2,y-h/2,z-d/2,x+w/2,y+h/2,z+d/2,m,tag]);
// Preserve circumferential UVs on the bends and lines. A planar projection
// across the seam of a cylinder would smear chips into long triangular streaks.
function barrel(r,h,s) {
  const g=new THREE.CylinderGeometry(r,r,h,s),uv=g.attributes.uv;
  for(let i=0;i<uv.count;i++) {
    const cap=Math.abs(g.attributes.normal.getY(i))>.99;
    uv.setXY(i,uv.getX(i)*(cap?2*r:2*PI*r)*.61,uv.getY(i)*(cap?2*r:h)*.61);
  }
  return g;
}
function elbowMesh(r,t,s,n,arc) {
  const g=new THREE.TorusGeometry(r,t,s,n,arc),uv=g.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*r*arc*.61,uv.getY(i)*t*3.83);
  return g;
}
const rod=(b,x,y,z,r,h,c,k='alloy',axis='y',s=12)=>b.add(barrel(r,h,s),k,c,mat4(x,y,z,axis==='z'?H:0,0,axis==='x'?H:0),0);
const lamp=(b,x,y,z,w,h,d,c,p=4,alarm=false)=>box(b,x,y,z,w,h,d,new THREE.Color(c).multiplyScalar(p),alarm?'red':'lamp');
const light=(x,y,z,c,power,reach,alarm=false)=>S.lights.push([x,y,z,c,power,reach,alarm]);
const halo=(x,y,z,c,size,alpha,alarm=0)=>S.halos.push([x,y,z,c,size,alpha,alarm]);
const ring=(b,x,y,z,r,t,c,k='alloy',arc=PI*2,rot=0,axis='z',n=32)=>
  b.add(elbowMesh(r,t,t<.024?5:7,n,arc),k,c,mat4(x,y,z,axis==='y'?H:0,axis==='x'?H:0,rot),0);
const up=V3(0,1,0);
function stem(b,a,d,r,c,k='alloy',s=10) {
  const dir=d.clone().sub(a), p=a.clone().addScaledVector(dir,.5), h=dir.length();
  const q=new THREE.Quaternion().setFromUnitVectors(up,dir.normalize());
  b.add(barrel(r,h,s),k,c,new THREE.Matrix4().compose(p,q,V3(1,1,1)),0);
}
// Sweep true constant-radius elbows, cut the adjoining straights to the tangent
// points, then add paired flanges. All paths here turn 90 degrees.
function pipe(b,path,r,c,elbow=.55,key='alloy'){
  const points=path.map(v=>V3(...v)),s=r>.19?14:9;
  let a=points[0];
  for(let j=1;j<points.length;j++){
    const p=points[j],prev=p.clone().sub(points[j-1]),end=points[j+1];
    let to=p,next;
    if(end){
      const outgoing=end.clone().sub(p);
      const bend=Math.min(elbow,prev.length()*.485,outgoing.length()*.485);
      prev.normalize(); outgoing.normalize();
      to=p.clone().addScaledVector(prev,-bend);next=p.clone().addScaledVector(outgoing,bend);
      const axis=outgoing.clone().negate(),normal=axis.clone().cross(prev);
      const frame=new THREE.Matrix4().makeBasis(axis,prev,normal);
      frame.setPosition(to.clone().addScaledVector(outgoing,bend));
      b.add(elbowMesh(bend,r,s,8,H),key,c,frame,0);
    }
    if(a.distanceToSquared(to)>.0001)stem(b,a,to,r,c,key,s);
    if(j>1&&a.distanceToSquared(to)>.1) {
      const u=to.clone().sub(a).normalize(),width=Math.min(.11,r*.49);
      stem(b,a.clone().addScaledVector(u,-.012),a.clone().addScaledVector(u,width),r*1.16,iron,'trim',s);
    }
    a=next;
  }
}
function fixture(b,x,y,z,angle,draw){
  const part=new Builder(),local=mat4(x,y,z,0,angle,0);
  draw(part);
  for(const [key,list] of part.parts){
    if(!b.parts.has(key))b.parts.set(key,[]);
    for(const g of list)b.parts.get(key).push(g.applyMatrix4(local));
  }
}
function moving(x,y,z,angle,draw) {
  const b=new Builder(),group=new THREE.Group();draw(b);
  S.moves.push([b,group]);S.root.add(group);
  group.position.set(x,y,z);group.rotation.set(0,angle,0,'YXZ');
  return group;
}
function bolts(b,x,y,z,r,n,c=edge,d=.032){
  for(let i=0;i<n;i++){
    const a=(i+.5)*2*PI/n;
    rod(b,x+r*Math.cos(a),y+r*Math.sin(a),z,d,d*.87,c,'trim','z',6);
  }
}

// One atlas for enamel signs, manometers, machine plates and safety markings.
function enamel(){
  return canvasTex(2048,2048,(g,w,h,rng)=>{
    function text(str,x,y,size,color='#ede7cb',max=472,align='center'){
      g.fillStyle=color;g.font='900 '+size+'px Arial, sans-serif';
      g.textBaseline='middle';g.textAlign=align;g.fillText(str,x,y,max);
    }
    function disc(x,y,r,color){
      g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,2*PI);g.fill();
    }
    function arrow(x,y,r,dir=1,color='#e7ddc1'){
      g.save();g.translate(x,y);g.scale(dir,1);g.fillStyle=color;
      g.beginPath();g.moveTo(-r,-r*.22);g.lineTo(.05*r,-r*.22);
      g.lineTo(.05*r,-.7*r);g.lineTo(r,0);g.lineTo(.05*r,.7*r);
      g.lineTo(.05*r,r*.22);g.lineTo(-r,r*.22);g.fill();g.restore();
    }
    const labels=[
      ['НАСОСНАЯ  04','ПОРЯДОК ПУСКА'],
      ['2','ПРИЁМ'],['1','ОБХОД'],['3','СБРОС'],
      ['ВЫХОД',''],['ШЛЮЗ','СЛУЖЕБНЫЙ  /  04'],['Н–01','ГИДРОМАШ'],['Н–02','ГИДРОМАШ'],
      ['МПа',''],['ОПАСНО','ПАР'],['2','ПРИЁМ'],['1','ОБХОД'],
      ['3','СБРОС'],['ШЛЮЗ',''],['АВАРИЙНЫЙ','ПРОХОД'],['ЩИТ  04','380 В'],
      ['04','НАСОСНАЯ'],['4.5','т'],['ПАР','4 атм'],['ПУСК','→'],
      ['УРОВЕНЬ',''],['К–14','ЭЛЕКТРО'],['РЕЗЕРВ','02'],['ШЛЮЗ',''],
      ['',''],['СМЕНА  •  17','04     12     20'],['МЕДПУНКТ','+'],['ВНИМАНИЕ','НАПРЯЖЕНИЕ'],
      ['ЭВАКУАЦИЯ',''],['Б–4','1000 л']
    ];
    for(let i=0;i<labels.length;i++){
      const [a,b]=labels[i];
      g.save();g.translate((i%4)*512,(i>>2)*256);
      g.beginPath();g.rect(1,1,510,254);g.clip();
      g.fillStyle=({0:'#1a2d30',4:'#14604a',5:'#26454b',9:'#bd321a',14:'#385648',15:'#9e381f',16:'#203739',18:'#bf421e'})[i]||'#202d30';
      g.fillRect(0,0,512,256);g.lineWidth=4;g.strokeStyle='#e5dbbc';g.strokeRect(13,13,486,230);
      if(i===0) {
        text(a,256,44,37,'#eadcb4');
        for(let j=0;j<3;j++){
          const x=83+j*173;
          disc(x,134,52,line[j]);text('213'[j],x,138,84,'#152528');
          if(j<2)arrow(x+86,134,26);
        }
        text(b,256,215,29);
      } else if(i<=3||i>=10&&i<=12) {
        const id=(i-1)%9;g.fillStyle=line[id];g.fillRect(24,23,153,210);
        text(a,100,141,182,'#142527');
        text(b,333,88,60,'#e7dfca',274);
        if(i>=10)arrow(333,163,61,i===12?-1:1);
        else {g.fillStyle=line[id];g.fillRect(204,134,255,7);text('Ду  400   •   Ру  16',332,183,25);}
      } else if(i===8) {
        g.save();g.scale(2,1);disc(128,128,127,'#dad2b4');
        for(let j=0;j<=40;j++){
          g.save();g.translate(128,128);g.rotate(-2.28+j*4.56/40);
          g.fillStyle=j>=34?'#a22619':'#322d27';g.fillRect(-1.5,-115,3,j%5===0?23:10);g.restore();
        }
        text('0',60,186,19,'#161814');text('4',195,186,19,'#861d14');
        text('2',128,50,21,'#161814');text(a,128,166,20,'#2b302c');g.restore();
      } else if(i===24){
        g.fillStyle='#c5953b'; g.fillRect(0,0,512,256);g.fillStyle='#1d211e';
        for(let j=-1;j<5;j++){
          g.beginPath();g.moveTo(j*142,0);g.lineTo(j*142+71,0);
          g.lineTo(j*142-57,256);g.lineTo(j*142-128,256);g.fill();
        }
      } else if(i===13||i===28) {
        text(a,256,83,94);arrow(256,177,54,-1);
      } else if(i===4||i===23) {
        text(a,256,134,115,'#ede7cb',426);
      } else {
        text(a,256,98,108,'#e9dfbf',432);
        text(b,256,191,51,'#d7cc9f',439);
      }
      for(let j=0;j<990;j++){
        g.fillStyle=j%3?'#29160742':'#efdfb42c';g.fillRect(rng()*512,rng()*256,.8+rng()*4,rng()**5*19+1);
      }
      if(i!==8&&i!==24) for(const x of [29,483])for(const y of [28,228]){
        disc(x,y,6,'#192322');disc(x-1,y-1,4,'#7d7969');
      }
      g.restore();
    }
  },{repeat:false,seed:559});
}
function plaque(b,id,x,y,z,w,h,angle=0){
  const g=id===8?new THREE.CircleGeometry(.5,32):new THREE.PlaneGeometry(1,1),uv=g.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,((id%4)+.012+.976*uv.getX(i))/4,(7-(id>>2)+.018+.964*uv.getY(i))/8);
  b.add(g,'cards',0xffffff,mat4(x,y,z,0,angle,0,w,h,1),0);
}
function pendant(b,x,z,y,c,h=7.84){
  rod(b,x,(y+h)*.5,z,.023,h-y,ink,'trim');
  rod(b,x,y+.3,z,.129,.21,iron,'trim');
  b.cyl(x,y+.145,z,.132,.415,.19,'alloy',slate,0,0,0,16);
  rod(b,x,y+.041,z,.423,.037,iron,'trim','y',16);
  rod(b,x,y+.017,z,.363,.025,new THREE.Color(c).multiplyScalar(2.6),'lamp','y',16);
  b.sphere(x,y-.04,z,.17,'lamp',new THREE.Color(c).multiplyScalar(5),1,.92,1,12);
  for(let i=0;i<5;i++)rod(b,x+Math.sin(i*1.257)*.18,y-.11,z+Math.cos(i*1.257)*.18,.009,.21,ink,'trim');
  rod(b,x,y-.21,z,.18,.022,iron,'trim');
  light(x,y-.25,z,c,c===cold?15:13,8.8);
  halo(x,y-.18,z,c,2,.54);
}
function caged(b,x,y,z,angle,c=alert) {
  fixture(b,x,y,z,angle,p=>{
    box(p,0,0,.056,.29,.47,.116,slate);
    box(p,0,0,.147,.265,.42,.08,ink);
    lamp(p,0,0,.208,.157,.314,.071,c,5,c===alert);
    for(let i=-1;i<=1;i++)box(p,0,i*.109,.254,.24,.015,.029,iron,'trim');
    for(const i of [-1,1])box(p,.103*i,0,.234,.014,.38,.07,iron,'trim');
  });
  const ax=Math.sin(angle),az=Math.cos(angle);
  light(x+.51*ax,y,z+.51*az,c,4.4,4.85,c===alert);
  halo(x+.285*ax,y,z+.285*az,c,1.86,.61,c===alert?1:0);
}
function slab(b,x,y,z,w,h,d,c=0xcecbbb){
  box(b,x,y,z,w,h,d,c,'stone');
  hit(x,y,z,w,h,d,'rock');
}
function wall(b,x,z,w,y,angle) {
  const dx=Math.sin(angle),dz=Math.cos(angle);
  const cx=x-dx*.22,cz=z-dz*.22;
  slab(b,cx,y*.5,cz,Math.abs(w*dz+.44*dx),y,Math.abs(w*dx+.44*dz));
  fixture(b,x,0,z,angle,p=>{
    box(p,0,1.21,.019,w,2.42,.046,0x397074,'stone');
    box(p,0,.22,.057,w,.44,.093,slate);
    box(p,0,2.42,.058,w,.071,.044,ivory);
    box(p,0,2.29,.048,w,.038,.052,0xa59365);
    for(let i=-w*.5+.25;i<w*.5;i+=1.56){
      box(p,i,1.39,.043,.012,1.78,.006,slate,'trim');
      for(let k=3;k<y;k+=1.37)rod(p,i,k,.016,.026,.037,slate,'trim','z',6);
    }
    for(let j=.77;j<2.28;j+=.39)box(p,0,j,.044,w,.012,.006,slate,'trim');
  });
}

function structure(b){
  // Main hall, narrow entrance, low release gallery and the technician's lock.
  for(const [x,z,w,d,h] of [[10,-20.5,38,33,8.24],[0,2.5,6.4,13,4.39],[-10.5,-28.9,3.1,2.76,3.25]]) {
    box(b,x,-.21,z,w+.02,.42,d+.02,0xa7a8a1,'stone');
    slab(b,x,h+.19,z,w+.64,.38,d+.65,0x938e7e);
  }
  wall(b,-9,-11.78,15.56,8.24,H);
  wall(b,-9,-23.54,7.96,8.24,H);
  wall(b,-9,-33.64,6.72,8.24,H);
  wall(b,29,-20.5,33,8.24,-H);
  wall(b,10,-37,38,8.24,0);
  for(const [x,w] of [[-6.1,5.8],[16.1,25.8]])wall(b,x,-4,w,8.24,PI);
  slab(b,0,6.28,-3.8,6.4,3.99,.4);
  for(const s of [-1,1])wall(b,3.2*s,2.5,13,4.39,-s*H);
  wall(b,0,9,6.4,4.39,PI);
  // The inaccessible space inside the service spine is one blocker.
  wall(b,4.5,-20,27,8.24,0);wall(b,4.5,-25,27,8.24,PI);
  wall(b,18,-22.5,5,8.24,H);hit(4.5,4,-22.5,26.74,8,4.4,'rock');
  for(const [z,d] of [[-34.375,5.25],[-25.91,1.82]]) {
    slab(b,2,4.12,z,.64,8.24,d);
    box(b,2,1.19,z,.68,2.38,d+.04,sea,'stone');
  }
  slab(b,2,5.83,-29.28,.64,4.84,5);
  box(b,-3.5,4.94,-31,11,.27,12,slate,'stone');
  for(const x of [1.66,2.34]){
    for(const z of [-31.72,-26.84])box(b,x,1.64,z,.16,3.28,.24,iron);
    box(b,x,3.35,-29.28,.17,.2,5.05,ink);
    plaque(b,23,x+(x<2?-.1:.1),3.85,-29.28,2.4,.78,x<2?-H:H);
  }
  caged(b,2.34,2.58,-32.21,H,amber);
  // Worn concrete contracts in the main floor, drains at the low points.
  for(const x of [-1.92,1.92])box(b,x,.006,-5.28,.093,.009,23.73,ochre,'trim');
  for(const z of [-15.23,-18.48])box(b,13.18,.004,z,22.1,.008,.084,ochre,'trim');
  for (const x of [-6,0,5.8,11.6,17.4,23.2,28.44]){
    for(const z of [-4.35,-19.65,-25.35,-36.65]){
      if(Math.abs(x)<.5||z===-19.65&&x>18||z===-25.35&&x>18||z===-36.65&&Math.abs(x-12)<2)continue;
      slab(b,x,4.12,z,.56,8.24,.61);
      box(b,x,.79,z,.64,1.58,.67,0x34484a);
      for(const k of [.94,1.24])box(b,x,k,z,.655,.13,.686,ochre,'trim');
      box(b,x,6.75,z,.78,.34,.82,iron);
    }
    box(b,x,7.63,-20.52,.23,.51,32.92,iron);
    for(const y of [7.31,7.94])box(b,x,y,-20.52,.56,.118,32.95,slate);
    for(let z=-5;z>-35;z-=2.32)beam(b,[x-.22,7.33,z],[x-.22,7.91,z-1.38],.056,.073,'trim',ink);
  }
  for(const z of [-4.6,-19.24,-26,-35.9]){
    box(b,10,6.44,z,37.8,.52,.31,ink);
    box(b,10,6.18,z,37.8,.081,.53,iron);
    box(b,10,6.71,z,37.8,.082,.56,iron);
    for(let x=-8.5;x<26;x+=3.2){
      beam(b,[x,7.346,z],[x+1.6,6.64,z],.08,.075,'trim',iron);
      beam(b,[x+1.6,6.64,z],[x+3.2,7.346,z],.08,.075,'trim',iron);
    }
  }
  // The traveling crane still holds a pair of hooks over the turbine joint.
  for(const x of [9.96,11.42]){
    box(b,x,5.84,-11.84,.57,.74,15.14,0xb87b37);
    for(const y of [5.44,6.23])box(b,x,y,-11.84,.78,.087,15.4,iron);
    for(let z=-5.1;z>-18.6;z-=1.4)box(b,x,5.87,z,.629,.715,.07,slate,'trim');
  }
  box(b,10.69,5.22,-12.15,2.23,.49,1.41,slate);
  rod(b,10.69,4.98,-12.14,.32,1.84,ink,'alloy','x');
  for(const s of [-1,1])rod(b,10.69+s*.18,4.21,-12.14,.034,1.44,iron,'trim');
  rod(b,10.69,3.49,-12.14,.245,.24,ochre,'alloy','z');
  ring(b,10.69,3.12,-12.14,.195,.049,iron,'alloy',1.53*PI,H);
  plaque(b,17,9.624,5.83,-10,1.07,.54,-H);
  // Slotted clerestories and roof louvers throw cold bars across the ceiling.
  for(const [x,z,n] of [[-6,-19.77,0],[5.8,-19.77,0],[12,-19.77,0],[24,-36.77,0],[4.96,-36.77,0],[4.1,-4.23,PI],[15,-4.23,PI],[24,-4.23,PI]]) {
    fixture(b,x,4.7,z,n,p=>{
      box(p,0,0,0,4.39,2.22,.16,ink);
      lamp(p,0,0,.091,4.12,1.97,.04,cold,1.53);
      for(let i=-4;i<=4;i++)box(p,i*.45,0,.174,.069,2,.073,iron,'trim');
      for(let i=-3;i<=3;i++)p.boxC(0,i*.28,.253,4.09,.118,.24,'trim',slate,-.35,0,0,0);
    });
    light(x,4.53,z+Math.cos(n),0x7bc8ff,9.5,6.7);
    halo(x,4.7,z+.52*Math.cos(n),cold,2.94,.15);
    // Shafts fan out slightly through the upper frost louvers.
    for(const s of [-1,0,1]){
      const facing=Math.cos(n);
      S.halos.push([x+s*.91,4.91+s*.11,z+.28*facing,0x91caff,s?.49:.93,
        s?.049:.044,0,[1.21+s*.28,-4.37,5.3*facing]]);
    }
  }
}
function feedTunnel(b) {
  for(const z of [8.1,5.17,2.24,-.7,-3.63]){
    for(const s of [-1,1]) {
      box(b,s*2.97,1.91,z,.29,3.82,.31,slate);
      hit(s*2.97,1.91,z,.29,3.82,.31);
      box(b,s*2.97,.4,z,.4,.8,.47,iron);
      box(b,s*2.97,.68,z,.417,.14,.48,ochre,'trim');
      beam(b,[s*2.98,2.74,z],[s*1.95,3.95,z],.165,.205,'alloy',slate);
      box(b,s*2.98,2.83,z,.36,.5,.355,iron);
      for(const k of [-1,1])rod(b,s*2.98,2.84+k*.14,z+.208,.047,.056,edge,'trim','z',6);
    }
    box(b,0,3.94,z,6.29,.31,.28,slate);
    box(b,0,3.74,z,6.24,.063,.414,iron);
  }
  for(const [x,y,r,c] of [[-2.51,1.02,.221,paint[0]],[-2.58,1.58,.105,0x507578],[2.52,2.11,.117,iron],[2.54,1.82,.073,red],[2.16,3.43,.134,ochre],[-2.19,3.4,.18,iron]]) {
    const end=x===-2.51?-19.44:-4.59;
    const path=[[x,y,8.8],[x,y,end]];
    if(end<-10)path.push([-1,1.02,end]);
    else path.push([Math.sign(x)*3.39,y,end]);
    pipe(b,path,r,c,.44);
    for(let z=7;z>end;z-=2.93){
      rod(b,x,y,z,r*1.26,.094,ink,'trim','z');
      if(r>.18){
        for(const d of [-1,1])rod(b,x,y,z+d*.073,r*1.46,.052,iron,'trim','z');
        bolts(b,x,y,z+.117,r*1.28,8,edge,.023);
      }
    }
  }
  for(const s of [-1,1]) {
    hit(s*2.86,1.16,2.34,1.03,2.33,12.91);
    for(let j=0;j<2;j++){
      const path=[];
      for(let z=8;z>-5;z-=1.47)path.push([s*(2.34-.095*j),3.45-j*.06-(path.length%2)*.442,z]);
      cable(b,path,.024,'trim',j?ink:0xa87d4d);
    }
  }
  hit(-2.49,.96,-11.74,.48,1.07,15.49);
  // A diagram over the threshold and a second copy on the relay cabinet.
  box(b,0,3.1,-.68,3.91,1.4,.146,ink);
  plaque(b,0,0,3.11,-.598,3.77,1.27);
  box(b,0,3.75,-.555,3.89,.137,.44,iron);
  lamp(b,0,3.682,-.39,3.57,.054,.087,cold,2.7);
  light(0,3.34,.04,cold,1.85,3.79);
  for (const x of [-1.87,1.87])box(b,x,3.64,-.71,.054,.91,.065,iron);
  box(b,2.6,1.37,3.53,.84,2.4,1.71,0x425b5d);
  hit(2.6,1.37,3.53,.84,2.4,1.71);
  plaque(b,0,2.16,1.44,3.53,1.57,.85,-H);
  plaque(b,15,2.15,2.15,3.53,.74,.29,-H);
  caged(b,2.21,2.44,2.37,-H,amber);
  caged(b,-2.58,2.15,-2.56,H);
  pendant(b,-.62,5.3,3.24,amber,4.3);
  pendant(b,.64,-3.71,3.25,cold,4.3);
  box(b,0,1.52,8.72,2.44,3.04,.39,ink);hit(0,1.5,8.7,2.48,3,.4);
  for(const s of [-1,1])box(b,.59*s,1.42,8.49,1.115,2.82,.106,sea);
  plaque(b,16,0,2,8.41,1.18,.6,PI);
}
function catwalk(b) {
  const z=-7.2;
  for(const [x,X] of [[3,6.6],[6.6,18.4],[18.4,22]]) {
    const a=ramp(x),c=ramp(X),angle=Math.atan2(c-a,X-x),length=Math.hypot(X-x,c-a);
    b.boxC((x+X)*.5,(a+c)*.5-.073,z,length,.146,2.31,'alloy',iron,0,0,angle,0);
    for(const j of [-1,1]){
      const side=z+1.109*j;
      for(const h of [.11,.53,1.08])stem(b,V3(x,h+a,side),V3(X,h+c,side),h===1.08?.043:.031,h===.11?iron:ochre);
      b.boxC((x+X)*.5,(a+c)*.5+.055,side,length,.119,.106,'alloy',ochre,0,0,angle,0);
    }
  }
  for(let x=3.2;x<22;x+=.214)box(b,x,ramp(x)+.003,z,.052,.018,2.12,0x747465,'trim');
  for(const j of [-1,1]){
    const side=z+1.109*j;
    hit(12.5,.87,side,19,1.74,.098,'metal','fence');
    for(let i=0;i<=10;i++){
      const x=3+i*1.9,y=ramp(x);
      rod(b,x,(y+1.081)*.5,side,.046,y+1.081,ochre,'alloy');
      rod(b,x,y+.14,side,.063,.26,iron,'trim');
    }
  }
  for(const x of [7.3,10.6,14.3,17.7])box(b,x,.28,z,.21,.56,2.14,ink);
  box(b,2.939,.811,-6.09,.077,.501,1.031,ink);
  plaque(b,14,2.894,.811,-6.09,.93,.427,-H);
}

// The wheels, gauge pointers and pilot lamps are independent from the static
// body. Local +Z faces the operator, so all three handles turn in screen space.
function valve(b,x,z,angle,i){
  const tint=paint[i],ax=Math.sin(angle),az=Math.cos(angle),key='abc'[i],r=[.367,.321,.39][i];
  const angleAt=f=>x+ax*f,depthAt=f=>z+az*f;
  fixture(b,x,0,z,angle,p=>{
    box(p,0,1.51,.103,2.43,3.02,.204,ink);
    box(p,0,1.54,.24,2.25,2.92,.104,0x465354);
    for(const dx of [-1.11,1.11]) {
      box(p,dx,1.49,.333,.086,2.84,.138,iron);
      for(let y=.36;y<3;y+=.419)rod(p,dx,y,.414,.035,.034,edge,'trim','z',6);
    }
    box(p,0,2.59,.342,2.09,.88,.119,ink);
    plaque(p,1+i,0,2.59,.414,1.98,.793);
    box(p,0,3.142,.48,2.49,.159,.71,slate);
    lamp(p,0,3.056,.61,1.84,.079,.247,ivory,4.3);
    rod(p,0,.96,.505,.208,1.938,tint,'alloy','y',22);
    rod(p,0,1.94,.505,.238,.052,slate,'trim','y',18);
    // Cast end boxes at the junctions, with side-mounted bell flanges.
    const junctions=i===0?[[-1,1.02,.56],[-1,1.78,.56],[1,1.94,.59]]:
      i===1?[[-1,1.55,.62],[1,1.93,.62]]:[[-1,1.95,.46],[1,1.78,.55]];
    for(const [s,y,f] of junctions){
      p.boxC(s*1.076,y,f*.61,.304,.727,f+.508,'alloy',slate,0,0,0,.028);
      rod(p,s*1.254,y,f,.33,.096,iron,'alloy','x',18);
      rod(p,s*1.332,y,f,.31,.061,slate,'trim','x',18);
      for(const side of [-1,1])rod(p,s*1.079,y+side*.246,f*1.11+.271,.029,.053,edge,'trim','z',6);
    }
    for(const y of [.65,1.85]){
      for(const dir of [-1,1])rod(p,0,y+dir*.045,.505,.327,.078,iron,'alloy','y',24);
      rod(p,0,y,.505,.333,.019,ink,'trim','y',24);
      for(let j=0;j<8;j++)rod(p,.284*Math.cos(j*PI*.25),y+.079,.505+.284*Math.sin(j*PI*.25),.031,.069,edge,'trim','y',6);
    }
    rod(p,0,1.25,.648,.295,.318,tint,'alloy','z',26);
    rod(p,0,1.25,.81,.269,.085,0x30373a,'alloy','z',26);
    bolts(p,0,1.25,.869,.228,10,edge,.026);
    rod(p,0,1.25,.941,.129,.205,brass,'alloy','z',12);
    rod(p,0,1.25,1.053,.051,.197,edge,'alloy','z',16);
    for(const s of [-1,1]) {
      pipe(p,[[s*.26,.78,.504],[s*.737,.78,.504],[s*.737,1.53,.504]],.032,brass,.12,'trim');
      rod(p,s*.737,1.294,.504,.074,.087,iron,'trim','y',6);
    }
    rod(p,-.737,1.658,.509,.23,.257,ink,'alloy','z',32);
    ring(p,-.737,1.658,.643,.213,.024,brass);
    plaque(p,8,-.737,1.658,.645,.397,.397);
    box(p,.734,1.645,.509,.51,.713,.309,ink);
    box(p,.734,1.645,.686,.47,.675,.057,iron);
    rod(p,.734,1.71,.729,.115,.079,ink,'trim','z',22);
    p.sphere(.734,1.71,.775,.081,key,0xffffff,1,1,.66);
    for(const s of [-1,1])rod(p,.734+s*.15,1.92,.732,.024,.032,edge,'trim','z',6);
    box(p,.734,1.432,.721,.202,.056,.037,ivory,'trim');
    for(const y of [.4,2.059])plaque(p,24,0,y,.353,2.09,.101);
  });
  const wheel=moving(angleAt(1.14),1.25,depthAt(1.14),angle,p=>{
    const spokes=[5,4,7][i];
    ring(p,0,0,0,r,.036,tint,'alloy',PI*2,0,'z',44);
    ring(p,0,0,0,r,.0374,ivory,'alloy',.47,1.33,'z',7);
    for(let j=0;j<spokes;j++){
      const a=j*PI*2/spokes;
      const pt=V3(r*Math.cos(a),r*Math.sin(a),0);
      stem(p,V3(.038*Math.cos(a),.038*Math.sin(a),-.04),pt,i===1?.029:.021,tint,'alloy',7);
      p.sphere(pt.x,pt.y,0,.039,'alloy',tint,1,1,.96,7);
    }
    if(i===2)ring(p,0,0,-.019,.176,.017,tint);
    rod(p,0,0,-.021,.091,.113,tint,'alloy','z',20);
    rod(p,0,0,.046,.061,.04,edge,'alloy','z',6);
    rod(p,0,0,.074,.029,.029,ink,'alloy','z',10);
    rod(p,0,r,.072,.027,.139,edge,'alloy','z');
    rod(p,0,r,.121,.036,.099,ink,'alloy','z');
  });
  const needle=moving(angleAt(.648)-.737*az,1.658,depthAt(.648)+.737*ax,angle,p=>{
    box(p,0,.058,.002,.012,.207,.013,red);
    rod(p,0,0,.012,.022,.012,ink,'alloy','z',10);
  });
  S.wheels.push({wheel,needle,key});
  hit(angleAt(.508),1.58,depthAt(.508),Math.abs(az)>.5?2.24:1.04,3.16,Math.abs(az)>.5?1.04:2.24);
  light(angleAt(1.27),2.51,depthAt(1.27),0xffdab0,4.3,4.47);
  light(angleAt(2.04)+.52*az,1.14,depthAt(2.04)-.52*ax,cold,1.54,3.84);
  light(angleAt(1.2)-1.51*az,1.36,depthAt(1.2)+1.51*ax,tint,2.3,3.7);
  halo(angleAt(.731),3.02,depthAt(.731),0xffdfa0,.937,.34);
}

function turbine(b,x,i){
  const z=-11.97,c=i?0xb34c35:0x257478;
  slab(b,x,.459,z,4.23,.918,4.94);
  hit(x,1.98,z,3.09,3.96,4.51);
  box(b,x,.963,z,3.6,.17,4.68,ink);
  for(const s of [-1,1]){
    box(b,x+s*1.17,1.32,z,.35,.61,4.09,slate);
    box(b,x+s*1.17,1.058,z,.52,.125,4.52,iron);
    for(let j=-2;j<=2;j++)rod(b,x+s*1.17,1.18,z+j*.92,.079,.185,edge,'trim','y',6);
  }
  const y=2.44;
  rod(b,x,y,z,1.364,3.35,c,'alloy','z',36);
  for(let j=0;j<27;j++) {
    const t=j*PI*2/27,dx=Math.sin(t),dy=Math.cos(t);
    b.boxC(x+dx*1.391,y+dy*1.391,z,.071,.149,2.86,'trim',c,0,0,-t,0);
  }
  for(const s of [-1,1]){
    const a=s>0?0:PI;
    fixture(b,x,y,z+s*1.57,a,p=>{
      rod(p,0,0,.09,1.47,.21,slate,'alloy','z',44);
      rod(p,0,0,.278,1.42,.189,c,'alloy','z',44);
      rod(p,0,0,.392,1.319,.098,ink,'alloy','z',44);
      ring(p,0,0,.449,1.34,.103,c,'alloy',2*PI,0,'z',44);
      ring(p,0,0,.472,1.219,.051,edge,'alloy',2*PI,0,'z',44);
      bolts(p,0,0,.514,1.276,24,iron,.05);
      for(const radius of [.5,.873,1.17])ring(p,0,0,.693,radius,.019,iron,'trim');
      for(let j=0;j<16;j++){
        const t=j*PI/8;
        stem(p,V3(0,0,.701),V3(Math.cos(t)*1.18,Math.sin(t)*1.18,.701),.019,iron,'trim',6);
      }
      rod(p,0,0,.674,.326,.15,slate,'alloy','z',22);
      rod(p,0,0,.759,.215,.055,brass,'trim','z',18);
      bolts(p,0,0,.792,.18,6,iron,.026);
      plaque(p,6+i,0,-1.82,.911,1.21,.418);
      plaque(p,24,0,-2.087,.911,3.68,.093);
      // Inspection lamp hung over the bearing face, on a bent steel stem.
      const ox=i===0?-1.61:1.61,bulb=i===0?0xffc67a:0x8bd5ed;
      pipe(p,[[ox,-1.47,.534],[ox,.097,.534],[ox,.097,1.17]],.045,iron,.179,'trim');
      box(p,ox,-.24,1.18,.184,.758,.126,ink);
      lamp(p,ox,-.24,1.247,.177,.58,.11,bulb,2.93);
      for(const h of [-.546,.064])box(p,ox,h,1.226,.249,.117,.199,slate,'trim');
      for(let k=-1;k<=1;k++)box(p,ox,-.24+k*.14,1.237,.232,.019,.174,iron,'trim');
      light(x+s*ox,y-.08,z+s*2.902,bulb,5.81,4.92);
      halo(x+s*ox,y-.22,z+s*2.832,bulb,1.21,.31);
      light(x+s*ox*.28,y+.33,z+s*3.94,i===0?0x98b8c9:0xfeb077,1.91,4.17);
    });
    const rotor=moving(x,y,z+s*2.138,a,p=>{
      for(let j=0;j<12;j++){
        const t=j*PI/6;
        p.boxC(Math.sin(t)*.688,Math.cos(t)*.688,0,.27,.9,.062,'alloy',j?edge:ochre,0,.363,-t-.205,0);
      }
      rod(p,0,0,0,.378,.093,iron,'alloy','z',20);
    });
    S.rotors.push({rotor,i,dir:s});
  }
  pipe(b,[[x-1.2,y,z],[x-2.64,y,z],[x-2.64,5.06,z],[x-2.64,5.06,-19.83]],.378,c,.73);
  for(const h of [3.26,4.1])rod(b,x-2.64,h,z,.46,.146,iron,'trim','y',16);
  rod(b,x,4.14,z,.39,1.02,c,'alloy');
  rod(b,x,4.6,z,.547,.137,slate,'alloy');
  rod(b,x,4.714,z,.433,.109,edge,'trim');
  hit(x-2.53,2.66,z,1.07,1.42,1.15);
  for(const a of [-1,1]) {
    pipe(b,[[x+1.28*a,.63,z-2.284],[x+1.86*a,.63,z-2.284],[x+1.86*a,1.65,z-2.284]],.047,ochre,.14,'trim');
    pipe(b,[[x+1.86*a,1.65,z-2.284],[x+1.86*a,1.65,z+2.284],[x+1.86*a,.92,z+2.284]],.047,ochre,.22,'trim');
  }
}

function services(b){
  // Index colours run from the wheel outlets to the next station. Branches
  // have actual bends, flange pairs and suspension points at each roof bay.
  for(const [path,r,c] of [
    [[[-1,1.78,-19.44],[-1.92,1.78,-19.44],[-1.92,4.42,-19.44],[-6.92,4.42,-19.44],[-6.92,.14,-19.44]],.182,paint[0]],
    [[[1,1.94,-19.41],[2.27,1.94,-19.41],[2.27,3.48,-19.41],[26.73,3.48,-19.41],[26.73,3.48,-11.14],[28.38,3.48,-11.14],[28.38,1.93,-11.14],[28.38,1.93,-12]],.219,paint[1]],
    [[[28.38,1.55,-14],[28.38,1.55,-16.35],[28.38,4.25,-16.35],[28.38,4.25,-35.68],[13.84,4.25,-35.68],[13.84,1.78,-35.68],[13.84,1.78,-36.45],[12.98,1.78,-36.45]],.273,paint[2]],
    [[[11,1.95,-36.54],[9.65,1.95,-36.54],[9.65,1.95,-35.79],[4.18,1.95,-35.79],[4.18,.04,-35.79]],.169,sea],
    [[[-8.63,.14,-6.73],[-8.63,5.53,-6.73],[20.21,5.53,-6.73],[20.21,5.53,-27.18],[20.21,.12,-27.18]],.34,0x884739]
  ])pipe(b,path,r,c,.65);
  for(let x=3.95;x<27;x+=3.293) {
    rod(b,x,3.48,-19.41,.279,.119,slate,'trim','x');
    rod(b,x,3.83,-19.41,.029,.52,iron,'trim');
    rod(b,x,4.05,-19.67,.034,.64,iron,'trim','z');
    if(x>14)rod(b,x,4.25,-35.68,.363,.137,slate,'trim','x');
  }
  for(let z=-16.9;z>-35;z-=3.1){
    rod(b,28.38,4.25,z,.347,.158,iron,'trim','z');
    rod(b,28.74,4.25,z,.071,.47,slate,'trim','x');
  }
  for(const z of [-5.12,-18.82,-25.87,-36.42]){
    const ends=z<-20?[3.12,28.1]:[-8.1,28.1];
    for(const delta of [-.25,0,.3]){
      const path=[];
      for(let x=ends[0];x<ends[1];x+=2.43)path.push([x,5.79+delta-(path.length%2)*(.43+S.rng()*.43),z+delta]);
      cable(b,path,.037,'trim',delta===.3?0x9e7743:ink);
    }
  }
  // Feed accumulators west of the intake and beyond the dividing wall.
  for(const [x,z,h,c] of [[-6.28,-8.66,4.43,0x985142],[-6.28,-13.3,4.3,sea],[20.31,-22.64,5.02,0x687b75],[20.31,-26.81,4.63,sea],[17.8,-31.75,4.1,0x7f5142],[21.04,-31.75,4.1,0x89402d]]){
    const r=z===-31.75?1.19:1.43;
    hit(x,h*.5,z,r*1.87,h,r*1.87);
    rod(b,x,h*.5,z,r,h-.4,c,'alloy','y',24);
    b.sphere(x,h-.2,z,r,'alloy',c,1,.41,1,16);
    rod(b,x,.27,z,r*1.08,.54,iron,'alloy','y',24);
    for(let j=1;j<=3;j++)rod(b,x,h*j*.236,z,r+.035,.081,slate,'trim','y',24);
    rod(b,x,h+.5,z,.223,.514,slate,'alloy');
    rod(b,x,h+.77,z,.359,.114,edge,'trim');
    for(const j of [-1,1])plaque(b,22,x,1.61,z+j*(r+.016),1.27,.54,j<0?PI:0);
  }
  // Service pipes and relay cabinets down the return gallery.
  for(const [x,z,ry] of [[-6.1,-25,PI],[-3.9,-25,PI],[9.55,-25,PI],[12.69,-25,PI],[15.6,-25,PI],[29,-8,-H],[4.6,-37,0]]) {
    fixture(b,x,0,z,ry,p=>{
      box(p,0,1.24,.391,1.92,2.48,.891,iron);
      for(const a of [-1,1]){
        box(p,.472*a,1.23,.887,.91,2.24,.114,slate);
        for(let i=0;i<6;i++)box(p,.47*a,1.96+.05*i,.964,.64,.025,.044,ink,'trim');
        for(let i=0;i<4;i++)box(p,.47*a,.426+.06*i,.962,.64,.029,.036,ink,'trim');
        box(p,.472*a,1.63,.963,.36,.163,.065,ink,'trim');
        for(const s of [-1,1])lamp(p,.472*a+s*.091,1.64,1.006,.06,.06,.015,s>0?amber:0x8fb885,1.42);
        rod(p,.12*a,1.17,.984,.027,.29,edge,'trim');
        pipe(p,[[.55*a,2.34,.32],[.55*a,2.92,.32],[.55*a,2.92,0]],.058,ink,.11,'trim');
      }
      plaque(p,15,-.53,1.16,.951,.44,.49);
    });
    hit(x+Math.sin(ry)*.507,1.25,z+Math.cos(ry)*.507,Math.abs(Math.sin(ry))>.2?1.03:1.938,2.5,Math.abs(Math.sin(ry))>.2?1.938:1.03);
  }
  // Directional plates are repeated at the turns, not just at the destination.
  plaque(b,11,4.32,2.51,-19.81,2.42,.93);
  plaque(b,11,16.27,2.51,-19.81,1.82,.77);
  plaque(b,12,28.78,2.4,-18.75,2.48,.87,-H);
  plaque(b,12,24.71,2.44,-36.72,2.68,.911);
  plaque(b,13,9.76,2.8,-36.81,1.94,.673);
  for(const [x,z,y,c] of [[0,-11,4.97,cold],[6,-16.48,4.18,amber],[12.5,-8,4.89,cold],[18.79,-13,5.05,cold],[24.76,-10.83,4.11,amber],[24.72,-23.27,3.79,cold],[15.17,-30.87,4.74,amber],[5.3,-30.26,3.68,cold],[-5.81,-29.8,3.67,amber]])pendant(b,x,z,y,c,x<1&&z<-25?4.84:7.84);
  for(const [x,y,z,ry] of [[-8.83,2.81,-11,H],[4.05,1.95,-19.88,0],[18.22,2.15,-21.46,H],[28.84,2.06,-26.45,-H],[5.75,1.75,-25.84,PI]])caged(b,x,y,z,ry);
  light(-4.35,2.5,-14.72,0x75afd2,5.74,7.3);
  light(16.27,1.78,-34.45,0x6aadc9,4.686,5.1);
  light(22.34,1.65,-28.19,0xd78853,3.59,4.5);
}
function leaks(b){
  for(let i=0;i<3;i++){
    const p=PUMP.steam[i],x=p.x,z=p.z;
    box(b,x,.012,z,1.67,.027,1.67,ink);
    for(let j=-5;j<=5;j++)box(b,x+j*.133,.044,z,.063,.052,1.52,edge,'trim');
    for(const j of [-1,1])box(b,x,.027,z+.81*j,1.611,.081,.119,ochre);
    rod(b,x,.103,z,.347,.139,ink);
    rod(b,x,.206,z,.274,.085,brass);
    if(i===1) {
      rod(b,x,.259,z,.159,.103,iron);
      box(b,x,.69,z-1.28,.094,1.38,.108,iron);
      plaque(b,9,x,1.29,z-1.22,.873,.466);
      caged(b,x,1.78,z-1.3,0);
    } else {
      const dir=i?-1:1,oz=i?-25.6:-19.4;
      pipe(b,[[x,2.82,oz],[x,.975,oz],[x,.975,oz+.46*dir]],.167,0x915438,.281);
      rod(b,x,.975,oz+.44*dir,.261,.099,iron,'alloy','z',16);
      hit(x,1.36,oz+.171*dir,.568,2.72,1.14);
      plaque(b,9,x,1.654,oz+.215*dir,.83,.486,i?PI:0);
      caged(b,x+.61,1.665,oz,i?PI:0);
    }
  }
}

// Workers' end of the gallery. Lockers, hose reels, a parts trolley and the
// abandoned shift record make a different silhouette from the machine room.
function workshop(b){
  for(const [x,z,ry] of [[-7.43,-36.95,0],[2.43,-34.26,H],[28.91,-30.78,-H]]){
    fixture(b,x,0,z,ry,p=>{
      const c=0x9d4936;
      box(p,0,1.47,.127,1.31,1.36,.19,iron);
      box(p,0,1.46,.232,1.212,1.241,.055,c);
      for(let j=0;j<4;j++)ring(p,0,1.46,.42+.051*j,.426,.033,0xbba479,'trim',2*PI,0,'z',22);
      rod(p,0,1.46,.425,.133,.534,slate,'alloy','z',16);
      ring(p,0,1.46,.706,.498,.039,c);
      for(let j=0;j<3;j++)p.boxC(0,1.46,.693,.059,.983,.033,'trim',c,0,0,j*PI/3,0);
      rod(p,0,1.46,.738,.087,.059,edge,'trim','z',6);
      pipe(p,[[-.84,3.8,0],[-.84,3.8,.245],[-.84,1.46,.245],[0,1.46,.245]],.078,c,.21);
      cable(p,[[.38,1.32,.519],[.32,.64,.412],[.68,.48,.307],[.78,1.24,.29]],.046,'trim',ivory);
      rod(p,.78,1.29,.29,.071,.274,brass,'trim');
      box(p,0,2.38,.292,.931,.14,.242,iron);
      lamp(p,0,2.302,.31,.792,.044,.106,amber,1.72);
    });
    const a=Math.sin(ry),c=Math.cos(ry);
    light(x+a*1.16,2.36,z+c*1.16,amber,1.98,3.88);
    hit(x+a*.39,1.31,z+c*.39,Math.abs(a)>.1?.798:1.76,2.62,Math.abs(a)>.1?1.76:.798);
  }
  // Green sheet-metal lockers on the free side of the exit door.
  box(b,-.031,1.283,-36.44,2.58,2.422,.886,ink);
  hit(-.031,1.23,-36.35,2.61,2.46,1.038);
  for(let i=0;i<4;i++){
    const x=-.99+.638*i,c=i===1?0x566969:0x386563;
    box(b,x,1.29,-35.948,.604,2.34,.096,c);
    for(const y of [.29,1.956])for(let j=0;j<4;j++)
      box(b,x,y+j*.061,-35.894,.42,.032,.033,ink,'trim');
    box(b,x,1.69,-35.892,.263,.127,.025,edge,'trim');
    box(b,x,1.693,-35.872,.214,.089,.011,ivory,'trim');
    box(b,x-.19,1.16,-35.87,.063,.23,.064,ink,'trim');
    rod(b,x-.179,1.144,-35.801,.02,.194,edge,'trim','y',7);
  }
  box(b,-.036,2.51,-36.42,2.743,.12,1.17,iron);
  // Spare lamps and hard hats on the shelf.
  for(const x of [-.976,-.475,.504]){
    b.sphere(x,2.606,-36.211,.179,'alloy',ochre,1,.78,1.12,12);
    rod(b,x,2.606,-36.19,.2,.019,ochre,'trim');
    rod(b,x,2.682,-36.04,.059,.08,ink,'trim','z');
    rod(b,x,2.682,-35.991,.036,.02,ivory,'trim','z');
  }
  for(const y of [4.116,4.348]) {
    const corner=y<4.2?-5.36:-5.086;
    pipe(b,[[1.82,y,-36.708],[corner,y,-36.708],[corner,y,-34.7],[corner,4.91,-34.7]],.068,y<4.2?slate:brass,.216);
    for(const x of [-4.994,-1.176,.34])rod(b,x,y,-36.708,.093,.091,ink,'trim','x');
  }
  for(const z of [-31.28,-35.46]){
    box(b,-3.41,4.48,z,10.19,.258,.132,iron);
    for(const x of [-6.53,-3.08,.371]){
      beam(b,[x,4.401,z],[x-.87,4.804,z],.08,.08,'trim',edge);
      beam(b,[x,4.401,z],[x+.87,4.804,z],.08,.08,'trim',edge);
    }
  }
  cable(b,[[-8.88,3.57,-31],[-6.36,3.07,-31.44],[-3.47,4.36,-31.28],[.37,3.16,-31.28],[1.59,3.44,-31.28]],.039,'trim',ink);
  for(const [x,w] of [[-.73,1.74],[-7.43,1.42]]){
    box(b,x,4.217,-34.93,w+.1,.231,.41,iron);
    lamp(b,x,4.087,-34.93,w,.054,.31,cold,3.02);
    light(x,3.88,-34.93,cold,5.64,5.433);halo(x,4.04,-34.93,cold,1.18,.18);
  }
  box(b,1.21,.61,-33.29,.814,1.214,2.319,slate);
  hit(1.21,.626,-33.29,.918,1.252,2.49);
  box(b,1.215,1.24,-33.29,.97,.101,2.511,edge);
  for(let j=0;j<4;j++) {
    box(b,.795,.302+j*.249,-33.29,.077,.213,2.158,iron,'trim');
    box(b,.744,.328+j*.249,-33.29,.079,.053,.66,ink,'trim');
  }
  for(let i=0;i<7;i++)box(b,1.18,1.296+i*.006,-33.743,.41,.011,.316,ivory,'trim',.37-i*.1);
  rod(b,1.079,1.43,-32.847,.106,.277,0x6e3726,'alloy');
  rod(b,1.079,1.578,-32.847,.109,.032,edge,'trim');
  plaque(b,25,1.59,2.42,-33.32,1.471,.764,-H);
  light(.63,2.056,-33.517,amber,1.94,3.62);
  caged(b,1.55,2.19,-34.505,-H,amber);
  // Painted approach markings and a drain under the hatch.
  for(const x of [-4.487,-1.513])box(b,x,.006,-34.51,.088,.011,3.94,ochre,'trim');
  box(b,-3,.012,-35.617,2.75,.028,.719,ink);
  for(let i=-11;i<=11;i++)box(b,-3+i*.113,.032,-35.617,.061,.029,.69,edge,'trim');
  // Emergency bypass plenum. Used to ventilate the two service rooms.
  for(const y of [4.72,5.73]){
    pipe(b,[[2.351,y,-34.988],[4.029,y,-34.988],[4.029,y,-26.616],[2.351,y,-26.616]],.345,y>5?iron:sea,.676);
    for(const z of [-27.84,-30.64,-33.44]){
      rod(b,4.029,y,z,.399,.115,slate,'alloy','z',16);
      box(b,4.029,y-.381,z,.853,.079,.124,iron,'trim');
      for(const x of [3.591,4.467])rod(b,x,y+.57,z,.024,1.953,edge,'trim');
    }
  }
  for(const [x,z] of [[21.04,-31.75],[17.8,-31.75],[20.31,-22.64],[20.31,-26.81],[-6.28,-13.3],[-6.28,-8.66]]) {
    const r=z===-31.75?1.23:1.46;
    for(const s of [-1,1]){
      box(b,x+r,2.172,z+s*.312,.068,4.148,.038,ochre,'trim');
      for(const y of [.91,2.34,3.875])box(b,x+r-.14,y,z+s*.312,.339,.053,.052,iron,'trim');
    }
    for(let j=0;j<13;j++)box(b,x+r,.272+j*.303,z,.051,.043,.638,ochre,'trim');
    rod(b,x,6.128,z,.099,4.11,iron,'trim');
  }
}

function rescueLock(b) {
  const z=-28.9;
  wall(b,-12,z,2.76,3.25,H);
  for(const s of [-1,1])wall(b,-10.5,z+1.38*s,3,3.25,s<0?0:PI);
  slab(b,-9.112,5.48,z,.38,5.52,2.76);
  hit(-8.976,1.41,z,.171,2.82,2.76,'metal','fence');
  fixture(b,-8.985,0,z,H,p=>{
    for(const a of [-1,1]) {
      box(p,1.28*a,1.43,0,.21,2.86,.298,iron);
      box(p,1.186*a,1.47,.159,.074,2.79,.083,brass);
      for(let i=0;i<6;i++)rod(p,1.261*a,.29+i*.449,.169,.04,.051,edge,'trim','z',6);
    }
    box(p,0,.439,.049,2.42,.878,.12,slate);
    for(let i=-6;i<=6;i++)rod(p,.184*i,1.77,0,.022,1.91,iron,'alloy','y',7);
    for(const h of [.921,1.201,2.068,2.454,2.69])box(p,0,h,.017,2.42,.061,.091,iron);
    box(p,0,1.069,.182,1.53,.102,.436,edge);
    // Punch card and a short ring spanner on the transfer shelf.
    box(p,.351,1.128,.223,.316,.011,.206,ivory,'trim',.095);
    for(let j=0;j<5;j++)box(p,.274+j*.039,1.136,.224,.017,.006,.025,ink,'trim');
    ring(p,-.447,1.139,.236,.052,.013,0xaca398,'trim',2*PI,0,'y',12);
    box(p,-.249,1.139,.252,.313,.021,.038,edge,'trim',-.09);
    ring(p,-.059,1.139,.269,.039,.013,0xaca398,'trim',2*PI,0,'y',10);
    box(p,0,2.845,.142,2.83,.263,.28,slate);
    plaque(p,5,0,3.221,.165,2.51,.707);
    plaque(p,24,0,.717,.126,2.3,.146);
    box(p,.834,1.45,.161,.364,.547,.176,slate);
    for(const s of [-1,1])rod(p,.834,1.444+s*.116,.275,.07,.072,s<0?red:ink,'trim','z');
    // The small lamp is the only visible sign of the trapped worker.
    box(p,-.257,.852,-1.134,1.44,.095,.627,slate);
    rod(p,-.131,1.112,-1.073,.129,.421,ink);
    rod(p,-.131,1.319,-1.073,.153,.132,brass);
    rod(p,-.131,1.361,-1.041,.145,.248,iron,'alloy','z');
    rod(p,-.131,1.361,-.907,.119,.041,ivory,'trim','z',22);
    rod(p,-.131,1.361,-.877,.093,.026,0xffffff,'head','z',22);
    cable(p,[[.03,1.044,-1.1],[.42,.964,-1.15],[.67,.33,-.62]],.019,'trim',ink);
    for(const s of [-1,1])box(p,-.24+.636*s,.43,-1.039,.071,.86,.42,iron);
    box(p,.58,1.24,-2.56,1.12,2.48,.416,slate);
    for(let j=0;j<5;j++)box(p,.58,1.76+.072*j,-2.337,.798,.046,.046,ink,'trim');
    plaque(p,15,.58,1.31,-2.342,.464,.317);
    box(p,-.65,1.27,-2.84,1.31,2.54,.223,ink);
    lamp(p,-.65,2.48,-2.661,.96,.094,.13,0x70ffd7,3);
  });
  light(-10.048,1.65,z+.13,amber,2.43,3.06);
  light(-11.032,2.2,z-.18,cold,1.43,3.42);
  caged(b,-8.85,2.002,z+1.576,H,amber);
  S.lock=moving(-11.6,0,z+1.18,H,p=>{
    box(p,.531,1.19,0,1.058,2.38,.079,sea);
    rod(p,.839,1.22,.085,.099,.115,iron,'alloy','z');
    box(p,.858,1.22,.165,.273,.039,.051,edge);
  });
  // Main hatch faces the player separately from the technician's inner lock.
  fixture(b,-3,0,-37,0,p=>{
    box(p,0,1.61,.141,2.69,3.22,.292,ink);
    box(p,0,1.52,.328,2.21,3.04,.128,slate);
    box(p,0,1.52,.406,1.99,2.88,.069,sea);
    for(const s of [-1,1]){
      box(p,s*1.192,1.585,.33,.09,3.17,.205,ochre);
      for(let j=0;j<4;j++) {
        const h=.37+.75*j;
        rod(p,s*1.023,h,.47,.069,.398,iron,'alloy');
        box(p,.929*s,h,.469,.251,.118,.159,iron);
      }
    }
    for(const i of [-1,1]) box(p,0,1.5+i*.681,.473,1.77,.1,.12,iron);
    rod(p,0,2.254,.492,.379,.225,ink,'alloy','z',32);
    rod(p,0,2.254,.606,.311,.053,cold,'door','z',32);
    bolts(p,0,2.254,.629,.345,12,iron);
    for(const i of [-1,0,1])box(p,i*.154,2.254,.64,.028,.526,.028,ink);
    rod(p,0,1.435,.516,.141,.176,brass,'alloy','z');
    ring(p,0,1.435,.654,.336,.029,ivory);
    for(let i=0;i<3;i++)p.boxC(0,1.435,.633,.045,.663,.04,'alloy',ivory,0,0,i*PI/3,0);
    rod(p,0,1.435,.663,.088,.106,iron,'alloy','z',8);
    plaque(p,4,0,3.599,.178,2.24,.731);
    box(p,0,3.126,.417,1.55,.13,.142,0xffffff,'door');
    plaque(p,24,0,.362,.487,1.856,.259);
  });
  hit(-3,1.59,-36.71,2.77,3.18,1.02,'metal','fence');
  light(-3,3,-35.7,0x97e5da,5.75,5.91);
  halo(-3,3.07,-36.51,0x97e5da,1.55,.38);
}
function build(){
  S.root=new THREE.Group(); S.root.name='04 / Pump gallery';
  S.rng=mulberry32(8913);S.moves=[];S.boxes=[];S.lights=[];S.halos=[];S.wheels=[];S.rotors=[];
  S.indoor=[[-13,-1,-38,30,9,10]];
  const b=new Builder();
  structure(b);feedTunnel(b);catwalk(b);services(b);
  turbine(b,7.18,0);turbine(b,14.35,1);
  valve(b,0,-20,0,0);valve(b,29,-13,-H,1);valve(b,12,-37,0,2);
  rescueLock(b);leaks(b);workshop(b);
  S.mats=pumpMaterials(S.lights,S.boxes,enamel());
  const flags={cast:false,receive:false};
  const staticParts=b.build(S.mats,S.root,flags);
  for(const [part,parent] of S.moves)part.build(S.mats,parent,flags);
  const reflect=staticParts.filter(m=>m.material!==S.mats.trim);
  S.water=floodSurface(S.root,reflect,S.mats.common);
  glare(S.root,S.mats.common,S.halos);
  S.moves.length=0;
  G.scene.add(S.root);
}

export function showPump(){
  if(!S.root)build();
  S.root.visible=true;S.t=0;S.leak=0;S.water.reset();
  for (const data of S.boxes)addBox(...data);
  setIndoor(S.indoor);
  for(const {rotor} of S.rotors)rotor.rotation.z=0;
  animatePump(0,{pumpMask:0,phase:'intake',hold:0,flood:1});
  return S.root;
}
export function hidePump(){
  if(!S.root)return;
  S.root.visible=false;
  if(IN.boxes===S.indoor)setIndoor();
}
const phases=['intake','bypass','relief'];
function steam(n) {
  const gas=G.fx?.alpha;
  if(!gas)return;
  for(let i=0;i<3;i++){
    if(n.pumpMask&(i===0?2:4))continue;
    const p=PUMP.steam[i],g=pumpGust(i,n),r=S.rng;
    if(p.distanceToSquared(G.camera.position)>28*28)continue;
    const x=p.x+(r()-.5)*.12, y=i===1?.41:.975, z=i===1?p.z:i===0?-18.85:-26.09;
    const vz=i===1?0:(i===0?1:-1)*(1.9+g*7.6);
    gas.spawn(x,y,z,r()-.5,(i===1?1.1+g*5.3:1.23)+r()*.61,vz,{
      life:.81+r()*.41,size:.29+g*.137,grow:3.1+g,drag:2.45,alpha:.12+g*.54,
      c:[.74,.85,.94],stretch:.078,fadeIn:.029
    });
    if(g>.27)gas.spawn(x,y,z,r()-.5,i===1?3.3:.64,vz*.78,{
      life:.48,size:.183,grow:4.22,drag:1.71,alpha:g*.51,c:[1,.82,.69],stretch:.106
    });
  }
}
export function animatePump(dt,n){
  if(!S.root?.visible)return;
  S.t+=dt;
  const mask=n.pumpMask,m=S.mats;
  lightFrame(m.common,S.t);
  if(mask===7)m.common.pulse.value*=.16;
  S.water.set(n.flood??1);
  for(let i=0;i<3;i++){
    const {wheel,needle,key}=S.wheels[i],done=mask&(1<<i),current=n.phase===phases[i];
    const f=done?1:current?clamp(n.hold||0,0,1):0;
    wheel.rotation.z=-f*PI*(i===1?2.81:3.41);
    needle.rotation.z=1.92-f*3.44+.014*Math.cos(S.t*19+i);
    m[key].uniforms.tint.value.set(done?0x61ff9b:current?0xffac2f:0xca3829).multiplyScalar(done?4:current?3+.7*Math.sin(S.t*6):1.17);
  }
  for(const {rotor,i,dir} of S.rotors)
    rotor.rotation.z+=dt*dir*((mask&(1<<i))?4.53:1.12);
  const freed=n.phase==='exit';
  m.head.uniforms.tint.value.set(0xffbc65).multiplyScalar(freed?.03:6+.42*Math.sin(11*S.t));
  m.door.uniforms.tint.value.set(freed?0x94ffc9:0xfeae38).multiplyScalar(freed?3.84:.61);
  const open=H+(freed?-1.36:0);
  S.lock.rotation.y=dt?open+(S.lock.rotation.y-open)*Math.exp(-3*dt):open;
  if(dt>0&&(S.leak-=dt)<=0){
    S.leak=.056;
    steam(n);
  }
}
