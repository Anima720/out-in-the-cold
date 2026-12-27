// Shared, indexed vehicle parts. The fixed panels, fittings and instruments
// are batched by finish once, then reused by every vehicle of that type.
import { THREE as T, V3, clamp } from './core.js';
import { canvasTex, rbox } from './geom.js';
import { fleetFinish } from './fleet-finish.js';
import { M } from './mats.js';

export const H=Math.PI/2, TAU=Math.PI*2, sides=[-1,1];
const point=V3(), normal=V3(), start=V3(), delta=V3(), end=V3(), up=V3(0,1,0);
const transform=new T.Matrix4(), rotation=new T.Quaternion(), euler=new T.Euler();
const tint=new T.Color(), scale=V3(), nm=new T.Matrix3(), solids=new Map();
const cached=(key,create)=>{if(!solids.has(key))solids.set(key,create());return solids.get(key);};
const ink=0x1a2124,steel=0x6c7777;
let materials;
function markings() {
  return canvasTex(1024,1024,(c,w,h,rand)=>{
    const words=['М 3864 47','М 9173 47','А 2741 47','Т 6125 47','СЕВЕР · 04','СПАСАТЕЛИ','СМЕНА 12','БОРТ  216'];
    for(const [i,label] of words.entries()) {
      c.save();c.translate(i%2*512,Math.floor(i/2)*128);
      c.fillStyle=i===5?'#85362e':i===6?'#8f5923':'#15191b';c.fillRect(0,0,512,128);
      c.strokeStyle=c.fillStyle='#edead5';c.lineWidth=4;c.strokeRect(10,9,492,110);
      c.font='bold '+(i<4?81:65)+'px Consolas,Arial,sans-serif';c.textAlign='center';c.textBaseline='middle';
      c.fillText(label,256,66,454);c.restore();
    }
    for(let i=0;i<4;i++) {
      c.save();c.translate(128+i*256,640);
      c.fillStyle='#12191b';c.fillRect(-128,-128,256,256);
      for(let j=0;j<51;j++) {
        const angle=2.3+j*.098;
        c.save();c.rotate(angle);
        c.fillStyle=j>42?'#e16e4b':'#d1dfd2';
        c.fillRect(89,-(j%5?1:3),j%5?7:16,j%5?2:6);
        c.restore();
        if(j%5===0) {
          c.fillStyle='#dce4cf';c.font='bold 16px Arial';c.textAlign='center';
          c.fillText(String(i===0?j*3:j/5),70*Math.cos(angle),6+70*Math.sin(angle));
        }
      }
      c.fillStyle='#869d8f';c.font='bold 14px Arial';c.fillText(['км/ч','×1000','°C','БАК'][i],0,49);
      c.rotate([3.58,3.21,4.56,5.32][i]);c.fillStyle='#f3824f';c.fillRect(-25,-3,109,6);
      c.fillStyle='#b4bfb9';c.beginPath();c.arc(0,0,11,0,TAU);c.fill();c.restore();
    }
    c.fillStyle='#b4ab8f';c.fillRect(0,768,1024,256);
    for(let i=0;i<14500;i++){
      c.fillStyle=rand()<.5?'#05060935':'#b8b19927';
      c.fillRect(rand()*w,rand()*h,rand()*4+.8,rand()*3+.3);
    }
  },{repeat:false,seed:47});
}

function finishes() {
  if(materials)return materials;
  // Use the mine's own paint grain with a lighter coat on serviced vehicles.
  const paint={normalMap:M.pWhite?.normalMap,map:canvasTex(512,512,(c,w,h,rnd)=>{
    c.fillStyle='#f4f3ed';c.fillRect(0,0,w,h);
    c.globalAlpha=.51;
    if(M.pWhite?.map?.image)c.drawImage(M.pWhite.map.image,0,0,w,h);
    c.globalAlpha=1;
    for(let j=0;j<780;j++) {
      const x=w*rnd(),y=h*rnd(),len=rnd()**3*23;
      c.strokeStyle=j%3?'#4339342b':'#ffffe037';
      c.lineWidth=.25+.92*rnd();c.beginPath();c.moveTo(x,y);
      c.lineTo(x+len,y+(rnd()-.56)*len*.82);c.stroke();
    }
  })},textile=M.tarp;
  const standard=(base,r,metal,extra)=>new T.MeshStandardMaterial({
    map:base?.map || null,normalMap:base?.normalMap || null,
    normalScale:new T.Vector2(.57,.57),roughness:r,metalness:metal,vertexColors:true,
    envMapIntensity:.81,...extra,
  });
  materials={
    shell:standard(paint,.66,.25), cloth:standard(textile,.93,.015,{side:T.DoubleSide}),
    plate:standard(paint,.73,.24,{side:T.DoubleSide}),
    glass:standard(null,.15,.21,{color:0x89aeba,transparent:true,opacity:.22,depthWrite:false,
      side:T.DoubleSide,forceSinglePass:true,envMapIntensity:1.5}),
    light:new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),
    label:standard(null,.58,.23,{map:markings(),polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}),
  };
  fleetFinish(materials.shell,true);fleetFinish(materials.plate,true);
  for(const [k,m] of Object.entries(materials))m.name='vehicle '+k;
  return materials;
}

// Fast paths for many small repeated fittings. Atlas panels preserve their
// supplied UVs. Other parts use a fixed metre scale for the worn paint.
export class Panels {
  constructor(){this.batch=new Map();}
  bucket(key) {
    if(!this.batch.has(key))this.batch.set(key,{p:[],n:[],uv:[],c:[],idx:[],far:[]});
    return this.batch.get(key);
  }
  add(geo,x,y,z,w,h,d,color,rx=0,ry=0,rz=0,key='shell',quat=null,tile=null) {
    const b=this.bucket(key),base=b.p.length/3,first=b.idx.length;
    const {position:p,normal:n,uv}=geo.attributes;
    // runWheels uses a YXZ steering rotation on this scratch Euler.
    // Restore body-space order regardless of vehicle construction order.
    transform.compose(point.set(x,y,z),quat||rotation.setFromEuler(euler.set(rx,ry,rz,'XYZ')),scale.set(w,h,d));
    nm.getNormalMatrix(transform);tint.set(color);
    for(let i=0;i<p.count;i++) {
      point.fromBufferAttribute(p,i).applyMatrix4(transform);
      normal.fromBufferAttribute(n,i).applyNormalMatrix(nm);
      const nx=Math.abs(normal.x),ny=Math.abs(normal.y),nz=Math.abs(normal.z);
      let u=nx>ny&&nx>nz?point.z:point.x, v=ny>nx&&ny>nz?point.z:point.y;
      if(tile) {
        u=(tile[0]+1+uv.getX(i)*(tile[2]-2))/1024;
        v=1-(tile[1]+1+(1-uv.getY(i))*(tile[3]-2))/1024;
      }
      const shade=(key==='shell'?(.91+.09*normal.y):1);
      b.p.push(point.x,point.y,point.z);b.n.push(normal.x,normal.y,normal.z);b.uv.push(u,v);
      b.c.push(tint.r*shade,tint.g*shade,tint.b*shade);
    }
    if(geo.index)for(const j of geo.index.array)b.idx.push(j+base);
    else for(let i=0;i<p.count;i++)b.idx.push(base+i);
    if(key==='shell') {
      // Preserve the silhouette and all crew/window openings. At distance
      // the second index buffer skips hardware under ~12 cm and fine ribs.
      if(!geo.boundingBox)geo.computeBoundingBox();
      geo.boundingBox.getSize(delta).multiply(scale);
      const a=delta.x,l=delta.y,d=delta.z;
      if(Math.max(a,l,d)>.23||Math.max(a*l,l*d,a*d)>.026) {
        for(let j=first;j<b.idx.length;j++)b.far.push(b.idx[j]);
      }
    }
  }
  block(x,y,z,w,h,d,col,rx=0,ry=0,rz=0,round=0,key='shell') {
    if(round) {
      const radius=Math.min(round,.029,Math.min(w,h,d)*.255);
      const geo=cached([w,h,d,radius].join(),()=>rbox(w,h,d,radius));
      this.add(geo,x,y,z,1,1,1,col,rx,ry,rz,key);
    } else this.add(cached('box',()=>new T.BoxGeometry()),x,y,z,w,h,d,col,rx,ry,rz,key);
  }
  rod(x,y,z,r,h,col,rx=0,rz=0,seg=10,top=1,key='shell') {
    const geo=cached('c'+seg+'/'+top,()=>new T.CylinderGeometry(top,1,1,seg));
    this.add(geo,x,y,z,r,h,r,col,rx,0,rz,key);
  }
  link(a,b,r,col,seg=7,key='shell') {
    start.fromArray(a);end.fromArray(b);delta.subVectors(end,start);
    const h=delta.length();
    if(h<1e-6)return;
    start.lerp(end,.5);rotation.setFromUnitVectors(up,delta.normalize());
    this.add(cached('l'+seg,()=>new T.CylinderGeometry(1,1,1,seg)),start.x,start.y,start.z,r,h,r,col,0,0,0,key,rotation);
  }
  hoop(x,y,z,r,t,col,rx=0,ry=0,seg=20,key='shell') {
    const geo=cached('h'+seg+'/'+t/r,()=>new T.TorusGeometry(1,t/r,6,seg));
    this.add(geo,x,y,z,r,r,r,col,rx,ry,0,key);
  }
  window(x,y,z,w,h,rx=0,ry=0) {
    this.add(cached('plane',()=>new T.PlaneGeometry()),x,y,z,w,h,1,0xffffff,rx,ry,0,'glass');
  }
  sign(i,x,y,z,w,h,ry=0,rx=0) {
    const tile=i<8?[i%2*512,Math.floor(i/2)*128,512,128]:[(i-8)*256,512,256,256];
    this.add(cached('plane',()=>new T.PlaneGeometry()),x,y,z,w,h,1,0xffffff,rx,ry,0,'label',null,tile);
  }
  quad(a,b,c,d,col,key='shell') {
    const B=this.bucket(key),i=B.p.length/3;
    normal.crossVectors(delta.fromArray(b).sub(start.fromArray(a)),end.fromArray(c).sub(start)).normalize();
    tint.set(col);
    const vertical=Math.abs(normal.y)>.55,side=Math.abs(normal.x)>.55;
    for(const p of [a,b,c,d]){
      B.p.push(...p);B.n.push(normal.x,normal.y,normal.z);B.c.push(tint.r,tint.g,tint.b);
      B.uv.push(side?p[2]:p[0],vertical?p[2]:p[1]);
    }
    B.idx.push(i,i+1,i+2,i,i+2,i+3);
    if(key==='shell')B.far.push(i,i+1,i+2,i,i+2,i+3);
  }
  build(group,name='body') {
    const mats=finishes();
    for(const [key,b] of this.batch) {
      const geom=new T.BufferGeometry();
      const attr=(key,a,k=3)=>geom.setAttribute(key,new T.Float32BufferAttribute(a,k));
      attr('position',b.p);attr('normal',b.n);attr('color',b.c);attr('uv',b.uv,2);
      if(key==='shell'||key==='plate')geom.setAttribute('panelMask',
        new T.BufferAttribute(new Uint8Array(2*geom.attributes.position.count),2,true));
      geom.setIndex(b.idx);geom.computeBoundingSphere();
      const m=new T.Mesh(geom,mats[key]);
      m.name=name+' '+key;m.castShadow=key==='shell'||key==='cloth'||key==='plate';m.receiveShadow=key!=='light';
      if(key==='shell'&&b.idx.length>8000&&b.far.length>0&&b.far.length<b.idx.length*.86&&name!=='tire'){
        const coarse=new T.BufferGeometry();
        for(const [a,attr] of Object.entries(geom.attributes))coarse.setAttribute(a,attr);
        coarse.setIndex(b.far);coarse.boundingSphere=geom.boundingSphere;
        const far=m.clone();far.geometry=coarse;
        const lod=new T.LOD();lod.addLevel(m,0);lod.addLevel(far,34,.17);
        group.add(lod);
      } else group.add(m);
    }
    this.batch.clear();
  }
}

export function pivot(parent,name,x=0,y=0,z=0) {
  const g=new T.Group();g.name=name;g.position.set(x,y,z);parent.add(g);return g;
}

// One grid follows the existing suspension samples. The wide penumbra
// under the chassis and the dark tyre patches share a draw and material.
const shades=new Map();
export function contact(group,width,length,z,layout) {
  const sx=width*1.41,sz=length*1.14;
  const {radius:r,width:w,tread,axles}=layout;
  const key=[sx,sz,z,r,w,tread,...axles].join();
  if(!shades.has(key)){
    const map=canvasTex(160,336,(c,n,m)=>{
      const s=c.createImageData(n,m);
      for(let i=0;i<n*m;i++){
        const u=2*(i%n+.5)/n-1,v=2*(Math.floor(i/n)+.5)/m-1;
        const x=Math.abs(u*sx*.5)-tread,y=z+v*sz*.5;
        let d=Infinity;
        for(const axle of axles)d=Math.min(d,Math.abs(y-axle));
        const skirt=Math.max(0,1-(u*u)**2)*Math.max(0,1-(v*v)**2);
        const body=.53*Math.max(0,1-u*u*1.31)*Math.max(0,1-(v*v)**2*1.28);
        const core=Math.exp(-((x/(w*.65))**4+(d/(r*.68))**2));
        const soft=Math.exp(-((x/(w*1.25))**2+(d/(r*1.19))**2));
        const a=(.58*core+.46*soft)*Math.min(1,skirt*3.1);
        const k=i*4;
        s.data[k]=13;s.data[k+1]=21;s.data[k+2]=31;
        s.data[k+3]=Math.round(255*Math.min(.915,body+a*(1-body)));
      }
      c.putImageData(s,0,0);
    },{repeat:false});
    shades.set(key,new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,
      polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
  }
  const g=new T.Mesh(cached('patch',()=>new T.PlaneGeometry(1,1,2,20)),shades.get(key));
  g.name='underbody shade';g.rotation.x=-H;g.scale.set(sx,sz,1);
  g.position.set(0,.036,z);group.add(g);
}

function bindChassisShade(group,wheels,{axles}){
  const pad=group.getObjectByName('underbody shade');
  if(!pad)return;
  const g=pad.geometry=pad.geometry.clone();
  g.computeBoundingSphere();
  const p=g.attributes.position;
  p.setUsage(T.DynamicDrawUsage);
  const rows=[];
  for(let i=0;i<p.count;i+=3){
    const z=pad.position.z-p.getY(i)*pad.scale.y;
    let j=0;
    while(j+2<axles.length&&axles[j+1]<z)j++;
    rows.push([j*2,clamp((z-axles[j])/(axles[j+1]-axles[j]),0,1)]);
  }
  wheels.patch={g,p,rows};
}
function moveShade({wheels,suspension:s}){
  if(!s||!wheels.patch)return;
  const {rows,p}=wheels.patch;
  let changed=false;
  for(let i=0;i<rows.length;i++){
    const [j,u]=rows[i];
    const a=s[j]*(1-u)+s[j+2]*u,b=s[j+1]*(1-u)+s[j+3]*u;
    const k=i*3;
    if(Math.abs(a-p.getZ(k))<.00085&&Math.abs(b-p.getZ(k+2))<.00085)continue;
    p.setZ(k,a);p.setZ(k+1,(a+b)*.5);p.setZ(k+2,b);changed=true;
  }
  if(changed)p.needsUpdate=true;
}

export function seat(b,x,y,z,w=.55) {
  b.block(x,y-.249,z,w*.76,.28,.43,ink);
  b.block(x,y-.14,z,w,.136,.501,0x393d3c,0,0,0,.027);
  b.block(x,y+.215,z+.252,w,.683,.113,0x323737,.097,0,0,.026);
  for(let j=-2;j<=2;j++)
    b.block(x+w*.162*j,y+.249,z+.186,w*.144,.54,.054,j%2?0x49524f:0x424a48,.097,0,0,.009);
  for(const a of sides){
    b.block(x+a*w*.46,y+.18,z+.181,.073,.6,.13,ink,.097,0,0,.018);
    b.rod(x+a*.078,y+.562,z+.29,.012,.109,steel);
  }
  b.block(x,y+.653,z+.28,w*.68,.208,.122,0x343b3c,.097,0,0,.025);
  b.block(x+w*.46,y-.017,z+.098,.052,.117,.056,0x5d6464);
  b.block(x+w*.46,y+.043,z+.098,.049,.02,.048,0xbd4236);
}

// Steering shaft, dished wheel and a recessed instrument panel. Local +Z
// faces the occupants so the dials stay readable through an open door.
export function dashboard(b,parent,cab) {
  const {x,y,z,r,w}=cab, dy=y+.055;
  b.block(0,y-.039,z-.295,w,.285,.263,0x303b3d,0,0,0,.025);
  b.block(0,dy+.085,z-.303,w+.03,.052,.312,ink,0,0,0,.012);
  b.block(x,dy,z-.161,.473,.18,.07,0x172023,.15,0,0,.013);
  for(const [i,off] of [-.081,.08,-.187,.188].entries()) {
    const radius=i<2?.071:.032;
    b.rod(x+off,dy,z-.127,radius,.027,steel,H,0,18);
    b.sign(i+8,x+off,dy,z-.112,radius*1.85,radius*1.85);
  }
  for(const offset of [0,-.175,.175,.799]) {
    b.block(offset,dy+.014,z-.16,.128,.078,.019,ink);
    for(let j=-1;j<=1;j++)b.block(offset,dy+.014+j*.018,z-.147,.108,.008,.014,steel);
  }
  b.block(.026,y-.063,z-.105,.314,.078,.168,0x161b1d);
  b.block(.022,y-.058,z-.017,.157,.026,.006,0x89b697,0,0,0,0,'light');
  for(const side of sides)b.rod(.023+side*.126,y-.062,z-.007,.023,.03,steel,H);
  for(let j=-2;j<=2;j++)b.block(.029+j*.048,y-.129,z-.036,.032,.037,.06,j===0?0xa33722:0x687270);
  b.link([x,y-.17,z-.2],[x,y,z],.042,ink,12);
  const wheel=pivot(parent,'steering',x,y,z);
  const f=new Panels();
  f.hoop(0,0,0,r,.018,ink,0,0,30);
  f.rod(0,0,-.017,.063,.067,ink,H,0,16);
  for(const t of [.14,Math.PI-.14,-H]){
    const px=r*Math.cos(t),py=r*Math.sin(t);
    f.link([0,0,-.034],[px,py,0],.021,0x414949);
    f.link([0,0,-.014],[px*.85,py*.85,.011],.007,steel);
  }
  f.rod(0,0,.019,.05,.009,0x59605b,H,0,15);
  f.build(wheel,'steering');
  b.block(.054,y-.546,z+.37,.299,.4,.76,0x202524);
  b.link([.047,y-.385,z+.38],[.013,y-.19,z+.28],.019,steel,9);
  b.rod(.013,y-.188,z+.28,.04,.057,0x181d1c);
  for(const a of sides)b.block(x+.159*a,y-.724,z-.129,.102,.105,.047,ink,-.43);
}

// Positive X is the outer face. The opposite side is turned through pi.
// One instanced draw covers all running wheels, with true rolling radius.
const tyres=new Map();
export function tire(r,w,color) {
  const id=[r,w,color].join();
  if(tyres.has(id))return tyres.get(id);
  const b=new Panels(),black=0x282b2c;
  b.rod(0,0,0,r*.925,w,black,0,H,28);
  for(const a of sides) {
    b.rod(a*w*.461,0,0,r*.885,w*.14,0x242628,0,H,24);
    b.hoop(a*w*.504,0,0,r*.801,.022,0x393b3b,0,H,24);
    b.hoop(a*w*.524,0,0,r*.653,.011,0x151718,0,H,24);
  }
  const edge=w*.55;
  b.rod(edge,0,0,r*.543,.044,color,0,H,24);
  b.hoop(edge+.018,0,0,r*.517,.013,steel,0,H,24);
  b.rod(edge+.024,0,0,r*.419,.031,0x171c1e,0,H,20);
  b.rod(edge+.044,0,0,r*.318,.061,color,0,H,18);
  b.rod(edge+.081,0,0,r*.173,.068,0x303532,0,H,12);
  const count=r>.46?26:21;
  for(let i=0;i<count;i++) {
    const t=i*TAU/count;
    for(const side of sides) {
      const a=t+side*.031;
      b.block(side*w*.243,r*.944*Math.cos(a),r*.944*Math.sin(a),w*.51,r*.101,r*3.92/count,
        i%7===2?0x454743:0x303333,a,side*.26);
    }
  }
  for(let i=0;i<8;i++) {
    const t=i*TAU/8;
    b.rod(edge+.083,r*.247*Math.cos(t),r*.247*Math.sin(t),r*.031,.032,steel,0,H,6);
    b.block(edge+.049,r*.37*Math.cos(t+.2),r*.37*Math.sin(t+.2),.04,r*.137,r*.108,color,t+.2);
  }
  const g=new T.Group();b.build(g,'tire');
  const geom=g.children[0].geometry;tyres.set(id,geom);return geom;
}
export function fitWheels(group,layout) {
  const {radius:r,width:w,tread,axles,color}=layout;
  const wheels=new T.InstancedMesh(tire(r,w,color),finishes().shell,2*axles.length);
  wheels.name='running tires';wheels.castShadow=true;wheels.receiveShadow=true;
  wheels.instanceMatrix.setUsage(T.DynamicDrawUsage);
  wheels.boundingSphere=new T.Sphere(V3(0,r,0),Math.max(...axles.map(Math.abs))+tread+r);
  const id='distant '+[r,w,color];
  const geo=cached(id,()=>{
    const b=new Panels();
    b.rod(0,0,0,r*.98,w,0x292b2a,0,H,16);
    b.rod(w*.54,0,0,r*.545,.063,color,0,H,14);
    b.rod(w*.54+.034,0,0,r*.357,.044,0x31332f,0,H,12);
    b.rod(w*.54+.066,0,0,r*.23,.058,color,0,H,10);
    const g=new T.Group();b.build(g,'tire');return g.children[0].geometry;
  });
  const far=new T.InstancedMesh(geo,wheels.material,wheels.count);
  far.instanceMatrix=wheels.instanceMatrix;far.boundingSphere=wheels.boundingSphere;
  far.castShadow=far.receiveShadow=true;
  const lod=new T.LOD();lod.addLevel(wheels,0);lod.addLevel(far,28,.17);group.add(lod);
  bindChassisShade(group,wheels,layout);
  return wheels;
}

export function runWheels(rig,travel,steer) {
  const {wheels,layout:{radius:r,tread,axles,steerAxles=1}}=rig;
  let n=0;
  for(let j=0;j<axles.length;j++)for(const side of sides) {
    const a=j<steerAxles?steer*(j===0?1:.65):0;
    rotation.setFromEuler(euler.set(-side*travel/r,a+(side<0?Math.PI:0),0,'YXZ'));
    const flat=rig.flats?.has(n);
    const y=r+(rig.suspension?.[n]||0)-(flat?r*.28:0);
    transform.makeRotationFromQuaternion(rotation);
    if(flat){
      // Flatten vertically in chassis space; the tread keeps rotating.
      for(const k of [1,5,9])transform.elements[k]*=.72;
    }
    wheels.setMatrixAt(n++,transform.setPosition(side*tread,y,axles[j]));
  }
  wheels.instanceMatrix.needsUpdate=true;
  moveShade(rig);
  if(rig.wheel)rig.wheel.rotation.set(-.36,0,clamp(steer*1.76,-.86,.86));
}

export function seated(driver=false) {
  return {driver,seat:V3(),barL:V3(),barR:V3(),footL:V3(),footR:V3(),
    forward:V3(0,0,-1),up:V3(0,1,0),lean:driver ? .135 : 0,kneeOut:.095};
}

// Grip and foot targets share the vehicle transform, including suspension.
// Read the wheel's own world matrix so changing the lock rolls both hands.
export function driveSeat(rig,h,x,y,z) {
  const m=rig.group.matrixWorld,wm=rig.wheel.matrixWorld,s=h.sit,r=rig.cab.r;
  s.seat.set(x,y,z).applyMatrix4(m);
  s.forward.set(0,0,-1).transformDirection(m);
  s.up.set(0,1,0).transformDirection(m);
  s.barL.set(-r*.966,r*.26,0).applyMatrix4(wm);
  s.barR.set(r*.966,r*.26,0).applyMatrix4(wm);
  s.footL.set(x-.162,y-.394,z-.492).applyMatrix4(m);
  s.footR.set(x+.162,y-.39,z-.472).applyMatrix4(m);
}

// Material.clone preserves the indoor flag but drops shader callbacks.
// Keep glass, fuselage decals and body panels on the prelinked programs.
export function scorched(source,factor){
  const copy=source.clone();
  copy.onBeforeCompile=source.onBeforeCompile;
  copy.customProgramCacheKey=source.customProgramCacheKey;
  copy.color.multiplyScalar(factor);
  if(copy.emissive)copy.emissiveIntensity=0;
  return copy;
}
export function darken(rig) {
  const burnt=new Map();
  rig.group.traverse(o=>{
    if(!o.isMesh||o.name==='underbody shade')return;
    if(o.material.name==='vehicle glass'||o.material.name==='vehicle light'){o.visible=false;return;}
    if(!burnt.has(o.material)) {
      const m=scorched(o.material,.2);m.roughness=.96;
      burnt.set(o.material,m);
    }
    o.material=burnt.get(o.material);
  });
  rig.burnt=burnt;
}
export function releaseRig(rig) {
  if(!rig)return;
  rig.wheels.patch?.g.dispose();
  for(const w of rig.wheels.parent.children)w.dispose();
  rig.burnt?.forEach(m=>m.dispose());
  for(const crack of rig.fractures||[]){crack.removeFromParent();crack.geometry.dispose();}
  rig.fractures=null;
}
