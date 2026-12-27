// The road crew’s three short flashes lead into the station. Exit beacons
// stay on their own batteries if the mains or the yard circuit goes down.
import { THREE as T, V3 } from './core.js';
import { Builder, canvasTex, mat4 } from './geom.js';
import { beam, cable } from './industry.js';
import { threeShort } from './repair-lamp.js';

const steel=0x484a47,dark=0x222622,brass=0x956023,cream=0xbeb694;
const half=Math.PI/2;
export function serviceBeacons(b,root){
  const glass=new Builder(),flares=[];
  for(const [x,y,z] of [[-1.24,2.25,5.23],[1.24,2.25,5.23],[8.02,1.98,3.3]]){
    const stairs=x>7;
    const cx=stairs?x+.16:x,cz=stairs?z:z+.074;
    b.boxC(cx,y-.179,cz,stairs?.38:.208,.084,stairs?.211:.376,'steel',steel);
    b.cyl(cx,y,cz,.104,.102,.32,'steel',dark,0,0,0,10);
    glass.cyl(cx,y,cz,.107,.11,.249,'lens',0xffffff,0,0,0,12);
    for(const k of [-1,1])b.cyl(cx,y+k*.139,cz,.131,.131,.033,'steel',steel,0,0,0,12);
    for(let j=0;j<8;j++)b.cyl(cx+.117*Math.cos(j*.7854),y,cz+.117*Math.sin(j*.7854),.008,.008,.28,'steel',dark,0,0,0,5);
    flares.push(V3(cx+(stairs?.165:0),y,cz+(stairs?0:.165)));
  }
  const lens=new T.MeshBasicMaterial({toneMapped:false});
  glass.build({lens},root,{cast:false});
  const map=canvasTex(64,64,c=>{
    const g=c.createRadialGradient(32,32,0,32,32,32);
    for(const [x,a] of [[0,1],[.12,.81],[.29,.29],[.58,.06],[1,0]])g.addColorStop(x,'rgba(255,255,255,'+a+')');
    c.fillStyle=g;c.fillRect(0,0,64,64);
  },{repeat:false});
  const glow=new T.PointsMaterial({size:1.42,map,color:0xff9c40,transparent:true,blending:T.AdditiveBlending,depthWrite:false});
  const dots=new T.Points(new T.BufferGeometry().setFromPoints(flares),glow);
  dots.name='Relay / reserve egress lights';root.add(dots);
  function pulse(t,on){
    const k=on?.38:threeShort(t);
    lens.color.setRGB(.16+k*4.9,.059+k*1.94,.012+k*.34);
    glow.opacity=.8*k;
  }
  pulse(0,false);
  return pulse;
}

// Mechanical panels are readable in the world, including with the HUD
// switched off. The legend is a single atlas; only LED colours change.
const panels=[
  ['radar','雷达',-.8,4.579,1.958,0,.72],
  ['gen','发电机',-9.305,1.07,.009,half,.694],
  ['comms','通信',-6.636,1.78,1.42,half,.618],
  ['spot','探照灯',7.45,1.5,-2.4,-half,.73],
  ['med','医疗',6.45,1.51,2.346,Math.PI,.72],
  ['ammo','弹药',-3.9,.53,3.637,Math.PI,.7],
  ['radar','雷达',-6.218,.657,-1.04,half,.684],
];
function legend(){
  return canvasTex(512,128*panels.length,(c,w,h,rand)=>{
    c.textBaseline='middle';
    for(const [i,[,name]] of panels.entries()){
      const y=i*128;
      c.fillStyle=i===4?'#2b6358':'#1d3035';c.fillRect(0,y,w,128);
      c.fillStyle=c.strokeStyle=i===4?'#eceddd':'#e7d6a0';
      c.lineWidth=3;c.strokeRect(8,y+8,w-16,112);
      c.font='bold 71px "Microsoft YaHei",sans-serif';
      c.fillText(name,38,y+67,264);
      c.font='bold 34px monospace';c.fillText('07 / 0'+(i%6+1),320,y+49);
      for(let j=0;j<380;j++){
        c.fillStyle=j%3?'#040b0d60':'#f1eac63f';
        c.fillRect(rand()*w,y+rand()*128,1+rand()*6,1+rand()*2);
      }
    }
  },{repeat:false});
}
function bench(b){
  // Weatherproof medical trunk, bevelled aluminium lips, hinge strap,
  // washable green cross and a clipped oxygen bottle alongside the case.
  b.boxC(6.45,1.477,2.728,1.258,.55,.632,'pWhite',0xffffff,0,0,0,.044);
  for(const y of [1.24,1.606,1.678])b.boxC(6.45,y,2.728,1.273,.043,.649,'steel',steel);
  for(const side of [-1,1]){
    const x=6.45+.505*side;
    b.boxC(x,1.482,2.412,.061,.544,.049,'steel',steel);
    b.boxC(x,1.594,2.368,.092,.143,.052,'steel',dark);
    b.boxC(x,1.59,2.339,.055,.078,.019,'steel',brass);
    for(const y of [1.322,1.705])b.cyl(x,y,2.379,.012,.012,.024,'steel',cream,half,0,0,6);
  }
  for(const top of [true,false])for(const long of [true,false]){
    const u=long?.342:.107,v=long?.107:.342;
    b.boxC(top?6.45:7.092,top?1.755:1.47,2.726,top?u:.005,top?.005:u,v,'pGreen',0xffffff);
  }
  b.cyl(5.614,1.543,2.934,.127,.132,.682,'steel',0x34635a);
  b.cyl(5.614,1.922,2.934,.036,.129,.097,'steel',steel);
  b.cyl(5.614,2.01,2.934,.054,.036,.11,'steel',brass);
  cable(b,[[5.615,2.03,2.94],[5.89,2.07,2.91],[5.84,1.48,2.85]],.023,'steel',dark);
  b.boxC(7.614,1.399,-2.4,.201,.9,.884,'steel',steel);
  b.boxC(7.505,1.394,-2.4,.029,.794,.786,'steel',dark);
  for(let i=0;i<8;i++){
    const z=-2.724+.092*i;
    b.boxC(7.464,1.211,z,.068,.145,.07,'steel',cream);
    b.boxC(7.418,1.228,z,.049,.053,.057,'steel',i===0?brass:dark,0,0,-.36);
    if(i%3===0)b.cyl(7.634,2.897,z,.023,.023,1.83,'steel',steel,0,0,0,6);
  }
  // Louvered diesel cowling and insulated feed on the west wall.
  for(let i=0;i<9;i++)for(const z of [-.974,.974]){
    b.boxC(-9.39,.39+i*.103,z,.141,.057,.721,'steel',i%4?steel:0x393b37,0,0,-.41);
  }
  for(const face of [-1,1])for(const y of [.41,1.43])b.boxC(-10.61,y,face*1.608,2.31,.071,.065,'steel',steel);
  for(const z of [-1.14,-.36,.39,1.16]){
    b.boxC(-11.822,.786,z,.039,1.273,.689,'steel',steel);
    b.boxC(-11.846,.837,z,.022,.983,.59,'steel',0x252d2d);
    for(let j=0;j<9;j++)b.boxC(-11.86,.444+j*.1,z,.072,.048,.562,'steel',0x555c54,0,0,.48);
    for(const y of [.222,1.368])for(const side of [-1,1])
      b.cyl(-11.858,y,z+side*.269,.022,.022,.038,'steel',cream,0,0,half,6);
  }
  for(const y of [1.647,2.424,2.86]){
    b.cyl(-11.2,y,-1,.151,.151,.056,'steel',steel,0,0,0,12);
    b.boxC(-11.057,y,-1,.086,.051,.069,'steel',brass);
  }
  cable(b,[[-9.39,.43,.29],[-9.25,.13,.35],[-8.23,.108,.4],[-8.04,.51,.38]],.039,'steel',dark);
}

function jammerCase(root,mats){
  const group=new T.Group(),b=new Builder();
  group.name='Storm / interference transmitter';root.add(group);
  b.boxC(0,.576,0,1.243,1.138,.887,'steel',0x4e5746,0,0,0,.049);
  for(const y of [.098,.72,1.079])b.boxC(0,y,0,1.269,.064,.913,'steel',dark);
  for(const side of [-1,1]){
    for(const sx of [-1,1])b.boxC(sx*.565,.568,.426*side,.079,1.129,.069,'steel',steel);
    b.boxC(0,.56,.447*side,.92,.72,.046,'steel',dark);
    for(let i=0;i<6;i++)b.boxC(0,.302+i*.061,.476*side,.79,.027,.042,'steel',steel,.43*side);
    for(const sx of [-1,1])b.boxC(sx*.391,.788,.473*side,.105,.055,.025,'steel',brass);
    b.cyl(side*.456,1.28,0,.039,.074,.287,'steel',dark);
    b.cyl(side*.456,1.985,0,.009,.026,1.26,'steel',steel);
    cable(b,[[side*.412,1.313,0],[side*.527,1.383,.247],[side*.485,.857,.45]],.019,'steel',dark);
  }
  b.cyl(0,1.801,0,.052,.081,1.412,'steel',dark);
  for(let i=0;i<4;i++){
    const x=.394*Math.cos(i*half),z=.394*Math.sin(i*half);
    beam(b,[0,2.101,0],[x,2.282,z],.028,.028,'steel',steel);
    b.cyl(x,2.46,z,.024,.036,.382,'steel',steel);
  }
  b.cyl(0,2.517,0,.129,.117,.175,'steel',steel);
  b.build(mats,group);
  const glow=new T.MeshBasicMaterial({toneMapped:false});
  const led=new Builder();
  for(const s of [-1,1])led.boxC(0,.791,.481*s,.586,.045,.02,'led',0xffffff);
  led.cyl(0,2.666,0,.088,.108,.132,'led',0xffffff);
  led.build({led:glow},group,{cast:false});
  group.visible=false;
  return {group,glow};
}

// Localised scorch and chipped enamel. A damaged board stays legible
// at night, even during a generator fault. One shared draw when needed.
function burntEnamel(){
  const map=canvasTex(192,192,(c,w,h,rand)=>{
    const soot=c.createRadialGradient(96,94,6,96,94,87);
    soot.addColorStop(0,'#090a0bfb');soot.addColorStop(.43,'#22140eaa');soot.addColorStop(1,'#39180600');
    c.fillStyle=soot;c.fillRect(0,0,w,h);
    for(let j=0;j<97;j++){
      const a=rand()*Math.PI*2,r=16+rand()**2*68;
      c.strokeStyle=j%5?'#0909069d':'#c69e737d';c.lineWidth=.7+rand()*1.8;
      c.beginPath();c.moveTo(96+Math.cos(a)*17,95+Math.sin(a)*18);
      c.lineTo(96+Math.cos(a+.096)*r,95+Math.sin(a)*r);c.stroke();
    }
    for(let i=0;i<470;i++){
      const r=rand()*79,a=rand()*6.283,k=rand()*3+.57;
      c.fillStyle=i%4?'#141310b0':'#aa947a70';c.fillRect(96+r*Math.cos(a),95+r*Math.sin(a),k,k);
    }
  },{repeat:false});
  const mesh=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({
    map,transparent:true,depthWrite:false,toneMapped:false
  }),panels.length);
  mesh.name='Storm / tripped breakers';
  mesh.count=0;mesh.visible=false;mesh.frustumCulled=false;
  return mesh;
}
export function serviceHardware(root,mats){
  const b=new Builder(),faces=new Builder(),atlas=legend();
  const labels=new T.MeshBasicMaterial({map:atlas,toneMapped:false});
  bench(b);
  const leds=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({toneMapped:false}),4*panels.length);
  const scorch=burntEnamel();root.add(scorch);
  leds.name='Storm / line indicators';
  const status=[],mat=new T.Matrix4(),world=V3();
  for(const [i,[id,,x,y,z,ry,w]] of panels.entries()){
    const p=mat4(x,y,z,0,ry,0);
    const h=w*.25;
    const plane=new T.PlaneGeometry(w,h),uv=plane.attributes.uv;
    for(let j=0;j<uv.count;j++)uv.setY(j,1-(i+1-.984*uv.getY(j)-.008)/panels.length);
    faces.add(plane,'plate',0xffffff,p,0);
    const behind=world.set(0,0,-.041).applyMatrix4(p);
    b.boxC(...behind.toArray(),w+.034,h+.042,.078,'steel',steel,0,ry,0,.014);
    for(let k=0;k<4;k++){
      mat.multiplyMatrices(p,mat4(w*(.131+.075*k),-.044*w,.009,0,0,0,.051*w,.028*w,.022));
      leds.setMatrixAt(4*i+k,mat);
      const v=world.set((k%2?1:-1)*(w*.5+.009),(k>1?1:-1)*(h*.5+.01),0).applyMatrix4(p);
      b.cyl(...v.toArray(),.006,.006,.009,'steel',brass,half,ry,0,6);
    }
    status.push({id,bar:-1,mark:p.multiply(mat4(.039,-.016,.006,0,0,.36*i,.319,.237,1))});
  }
  b.build(mats,root);faces.build({plate:labels},root,{cast:false});root.add(leds);
  const jammer=jammerCase(root,mats);
  const green=new T.Color(.22,3.78,.92),red=new T.Color(5,.133,.021),amber=new T.Color(4.3,1.53,.15),off=new T.Color(.014,.018,.018);
  let shown=0;
  function sync(units,t){
    const j=units.jammer;
    jammer.group.visible=j.active&&!j.broken;
    if(jammer.group.visible){
      jammer.group.position.set(j.pos.x,j.pos.y-.59,j.pos.z);
      jammer.glow.color.copy(red).multiplyScalar(.21+.89*Math.cos(5.89*t)**8);
    }
    let broken=0;
    for(let i=0;i<status.length;i++){
      const cell=status[i],u=units[cell.id];
      if(u.broken)broken|=1<<i;
      let bar=u.hp===u.maxHp?4:Math.min(3,Math.ceil(3*u.hp/u.maxHp));
      if(!bar&&t%.82>.42)bar=-1;
      if(cell.bar===bar)continue;
      cell.bar=bar;
      for(let k=0;k<4;k++)leds.setColorAt(i*4+k,bar===0?red:k>=bar?off:bar===4?green:amber);
      leds.instanceColor.needsUpdate=true;
    }
    if(broken!==shown){
      shown=broken;scorch.count=0;scorch.visible=!!broken;
      for(let i=0;i<status.length;i++)if(broken&(1<<i))scorch.setMatrixAt(scorch.count++,status[i].mark);
      scorch.instanceMatrix.needsUpdate=true;
    }
  }
  return {sync,jammer:jammer.group};
}
