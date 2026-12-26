// Shared details for the hand-held models. Coordinates are in the same local
// space as carbine.js. The silhouette, shading and control surfaces are baked
// into the static batches. Only actual moving parts need separate parents.
import { THREE } from './core.js';
import { mat4, canvasTex } from './geom.js';
import { TILE } from './mats.js';
import { H, finish as F, plate, side, screw, turned } from './armory.js';

export const A='anodized', C='chrome', G='grip', L='laminate';
export const darkBlue=0x343b42, blue=0x545e66, plum=0x694139, brass=0xb89251;
export const box=(b,x,y,z,w,h,d,c=F.iron,k=A,rx=0,ry=0,rz=0,r=.0016)=>
  b.boxC(x,y,z,w,h,d,k,c,rx,ry,rz,Math.min(r,w*.27,h*.27,d*.27));
export const block=(x,y,z,w,h,d,rx=0)=>({box:[[x,y,z],[w/2,h/2,d/2],[rx,0,0]]});
export const tube=(x,y,z,r,h)=>({cyl:[[x,y,z],r,h/2,[H,0,0]]});
export const slot=(x,y,w,h,r=h*.33)=>{
  const a=x-w*.5,z=x+w*.5,v=y+h*.5,u=y-h*.5;
  return [[a+r,u],[z-r,u],[z,u+r],[z,v-r],[z-r,v],[a+r,v],[a,v-r],[a,u+r]];
};

const legends=[
  'АК–74М','АК–12','АКС–74У','СВД','САЙГА–12','ПКМ','ОГ    АВ    ОД','П   1   2   3',
  '5,45 × 39','7,62 × 54','12  /  76','МТ   7134','К   01694','ПСО–1','Ш   04–28','Л   0   П',
  'M1911  A1','CAL.  .45  AUTO','Nº  271 846','M203   /   40 MM','ГП–25','M26   /   12 GA','ГР    0842','7   6   5   4',
  '9К38     ИГЛА','РПГ–7','ГРАНАТА','ОПАСНО','14–Б    /    82','100   ПАТР.','02  85','ТР   086',
];
let inks;
function labelAtlas(){
  return canvasTex(512,64*legends.length,(ctx,w,h,rnd)=>{
    ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillStyle='#ede9d9';
    ctx.font='bold 49px Consolas, monospace';
    for(let i=0;i<legends.length;i++)ctx.fillText(legends[i],w/2,i*64+34,w-16);
    ctx.globalCompositeOperation='destination-out';
    for(let i=0;i<15100;i++){
      ctx.globalAlpha=rnd()*.85;
      ctx.fillRect(rnd()*w,rnd()*h,1+rnd()*5,1+rnd()*2.9);
    }
  },{repeat:false,seed:28151});
}

// Ash and varnished birch use the same tile. Ring spacing varies slowly and
// longitudinal fibres follow the growth rings, even at each wrap of the UVs.
function grain(){
  return canvasTex(512,256,(ctx,w,h,rnd)=>{
    const img=ctx.createImageData(w,h),data=img.data, tau=2*Math.PI;
    const rings=Array.from({length:256},()=>rnd()*18-9);
    for(let i=0;i<w;i++){
      const u=i/w*tau,warp=2.2*Math.sin(u)+1.6*Math.cos(2*u)+.55*Math.sin(3*u+.45);
      for(let j=0;j<h;j++){
        const v=j/h*tau,t=j+warp+2.3*Math.sin(v*2+u)+1.7*Math.sin(v*5-u*2);
        const q=Math.sin(t/4* Math.PI),pore=rings[Math.round(t)&255],noise=22*rnd();
        const l=190+noise+pore+17*Math.sin(t*Math.PI/16)-48*Math.max(0,q)**9;
        const n=(j*w+i)*4;
        data[n]=l+20; data[n+1]=l; data[n+2]=l-18; data[n+3]=255;
      }
    }
    ctx.putImageData(img,0,0);
  },{seed:76343});
}
export function workshop(R){
  // Attachments receive a shallow copy of the same weapon material library.
  if(!inks || inks.grip!==R.grip){
    const stamp=R.ink.clone();stamp.map=labelAtlas();
    const laminate=R.grip.clone();laminate.map=grain();laminate.roughness=.72;
    laminate.normalScale.set(.26,.22);TILE.laminate=.236;
    inks={grip:R.grip,stamp,laminate};
  }
  return {...R,...inks};
}
export function stamp(b,i,x,y,z,w,h,ry=-H,rx=0,rz=0,tint=0xd1c9b6,wrap=null){
  const vertical=wrap && wrap.length>2;
  const g=new THREE.PlaneGeometry(w,h,wrap&&!vertical?16:1,vertical?8:1),uv=g.attributes.uv,pt=g.attributes.position;
  for(let p=0;p<uv.count;p++){
    uv.setY(p,1-(i+1-uv.getY(p))/legends.length);
    if(wrap){
      const offset=vertical?pt.getY(p)+wrap[2]:pt.getX(p);
      pt.setZ(p,wrap[1]*(Math.sqrt(Math.max(0,1-(offset/wrap[0])**2))-1));
    }
  }
  if(wrap)g.computeVertexNormals();
  b.add(g,'stamp',tint,mat4(x,y,z,rx,ry,rz),0);
}

// Rolled roof with pressed ribs. Each station is [z, half-width, rise, tint].
// Consecutive faces have independent slopes and share radial smoothing.
export function crown(b,base,stations,color=blue,key=A,n=16) {
  const pos=[],norm=[],tint=[],uv=[],index=[];
  for(let j=1;j<stations.length;j++){
    const [z0,w0,h0,c0=color]=stations[j-1],[z1,w1,h1,c1=color]=stations[j];
    const t0=new THREE.Color(c0),t1=new THREE.Color(c1);
    for(let i=0;i<=n;i++){
      const a=i*Math.PI/n-H, x=Math.sin(a), y=Math.cos(a);
      const dx=x*(h0+h1)*.5,dy=y*(w0+w1)*.5;
      const nx=dx*(z1-z0),ny=dy*(z1-z0),nz=-dx*x*(w1-w0)-dy*y*(h1-h0);
      const len=1/Math.hypot(nx,ny,nz);
      const k=pos.length/3;
      pos.push(x*w0,base+y*h0,z0,x*w1,base+y*h1,z1);
      norm.push(nx*len,ny*len,nz*len,nx*len,ny*len,nz*len);
      tint.push(t0.r,t0.g,t0.b,t1.r,t1.g,t1.b);
      uv.push(z0*8,a*.156,z1*8,a*.156);
      if(i)index.push(k-2,k-1,k,k,k-1,k+1);
    }
  }
  const geo=new THREE.BufferGeometry();
  for(const [k,v,a] of [['position',pos,3],['normal',norm,3],['color',tint,3],['uv',uv,2]])
    geo.setAttribute(k,new THREE.Float32BufferAttribute(v,a));
  geo.setIndex(index);b.add(geo,key,'keep',null,0);
  for(const [z,w,h,c=color] of [stations[0],stations.at(-1)]){
    const path=[];
    for(let i=0;i<=n;i++){
      const a=i*Math.PI/n-H;
      path.push([w*Math.sin(a),base+h*Math.cos(a)]);
    }
    plate(b,path,.0003,mat4(0,0,z),c,key,0);
  }
}

// Press studs are small enough to use the plate's surface as their inner cap.
export function stud(b,x,y,z,r=.003,axis=-1,tone=F.parker){
  const m=mat4(x,y,z,0,H*axis);
  turned(b,[[0,r,F.shadow],[r*.18,r*.98],[r*.4,r*.78,tone],[r*.43,0]],tone,A,m,10);
}
export function pinRow(b,x,y,z0,z1,count,r=.0025){
  for(let i=0;i<count;i++)stud(b,x,y,z0+(z1-z0)*i/(count-1),r,Math.sign(x));
}

// Two flat witness marks frame a cut-through V at a fixed height. Seen down
// the sights the post, the notch and the HUD centre coincide at rest.
export function notch(b,z,y,half=.014,gap=.0029,depth=.0063,thickness=.005,paint=0xcac5ab) {
  plate(b,[[-half,-depth-.004],[half,-depth-.004],[half,-.003],[half-.002,0],
    [gap,0],[gap*.85,-depth*.83],[gap*.64,-depth],[-gap*.64,-depth],
    [-gap*.85,-depth*.83],[-gap,0],[-half+.002,0],[-half,-.003]],
    thickness,mat4(0,y,z),F.iron,A,.00029);
  const face=z+thickness*.5+.00031;
  for(const s of [-1,1]){
    const x=s*(gap+.00215);
    box(b,x,y-.00134,face,.0027,.00114,.0002,paint,G);
    box(b,s*(half+gap-.001)*.5,y+.00031,z,(half-gap)*.55,.00012,thickness*.8,F.grey,C);
    for(let i=0;i<3;i++)box(b,s*(half+gap)*.5,y-.0034-.0015*i,face,half-gap-.002,.00043,.00022,darkBlue,A);
  }
}
export function tangent(b,z,y){
  // Tangent leaf, stepped slider and the hinge below the elevation scale.
  const q=y-.017;
  side(b,[[z-.085,q-.016],[z+.018,q-.016],[z+.016,q-.003],[z-.049,q+.006],
    [z-.081,q+.005]],.029,0,blue,A,.0012);
  box(b,0,q+.005,z-.036,.017,.008,.084,F.graphite,A,-.034);
  for(const s of [-1,1]){
    box(b,s*.0114,q+.003,z-.059,.006,.009,.037,F.receiver,A);
    screw(b,s*.0157,q-.0003,z-.068,.0034,s,.09,false);
    box(b,s*.0117,q+.0064,z-.024,.009,.008,.014,blue);
    for(let i=0;i<3;i++)box(b,.0164*s,q+.0064,z-.028+.004*i,.00054,.006,.00127,F.grey,C);
    for(let j=0;j<6;j++)box(b,.0066*s,q+.0093,z-.067+.0058*j,.0028,.00089,.00076,F.sand,G);
  }
  box(b,0,q+.0104,z-.024,.021,.0038,.0135,blue);
  box(b,0,q-.002,z+.011,.023,.006,.011,F.shadow);
  screw(b,0,q-.001,z+.017,.0036,0,.35,false);
  notch(b,z,y);
}

// A narrow forged bridge, slotted web and curved ears retain the silhouette
// even in profile. The post is separate from the ears to keep the sight open.
export function post(b,z,y,low=.011,ring=false){
  const v=y-.017;
  const wall=[[-.021,low],[.017,low],[.014,low+.009],[.009,v+.001],[-.009,v+.001],[-.015,low+.008]];
  side(b,wall.map(([a,c])=>[z+a,c]),.012,0,F.receiver,A,.0011,
    v-low>.026?[[[z-.009,low+.008],[z+.007,low+.008],[z+.004,v-.005],[z-.005,v-.005]]]:[]);
  box(b,0,v,z,.022,.005,.016,F.graphite);
  b.cyl(0,v-.002,z,.0052,.0052,.025,A,F.iron,0,0,H,12);
  for(const s of [-1,1]){
    screw(b,s*.01255,v-.002,z,.0037,s,.3,false);
    if(!ring){
      const edge=[[.006,-.016],[.0088,-.016],[.0112,-.011],[.012,-.005],[.0112,.002],[.0081,.006],
        [.006,.0052],[.0086,.001],[.0091,-.005],[.0081,-.011]];
      plate(b,edge.map(([x,h])=>[s*x,y+h]),.011,mat4(0,0,z),F.iron,A,.00038);
    }
  }
  if(ring)turned(b,[[-.006,.01075],[-.006,.014],[-.005,.0144],[.005,.0144],[.006,.01375,F.grey],
    [.006,.01075,F.iron],[-.006,.01075,F.dark]],F.iron,A,mat4(0,y-.003,z),28);
  b.cyl(0,v+.0048,z,.003,.0045,.005,A,F.dark,0,0,0,12);
  box(b,0,y-.0056,z,.00232,.0112,.0032,F.shadow);
  box(b,0,y-.00128,z+.00168,.0019,.0019,.00024,new THREE.Color(2.25,1.19,.28),G);
}
export function slottedTip(b,y,end,r,len=.067,n=6){
  const m=mat4(0,y,end);
  turned(b,[[0,r*.54],[0,r*.95],[.001,r],[.009,r],[.011,r*.84],[.011,r*.53],[0,r*.54]],F.receiver,A,m,20);
  turned(b,[[len-.024,r*.56],[len-.024,r*.9],[len-.023,r],[len-.014,r],[len-.013,r*1.05,F.grey],
    [len-.009,r*1.05,F.iron],[len-.007,r*.92],[len,r*.92],[len,r*.64]],F.graphite,A,m,20);
  for(let j=0;j<n;j++){
    const a=Math.PI*2*j/n,t=r*.742;
    box(b,t*Math.sin(a),y+t*Math.cos(a),end+len*.5-.006,r*.42,r*.47,len-.03,F.iron,A,0,0,-a);
  }
}
export function rifleGrip(b,tone=F.pad,mat=G){
  side(b,[[.092,-.032],[.142,-.032],[.159,-.106],[.17,-.123],[.164,-.132],
    [.124,-.137],[.116,-.127],[.105,-.086],[.101,-.071],[.094,-.066]],.027,0,tone,mat,.0026);
  for(const s of [-1,1]){
    box(b,.0163*s,-.087,.132,.003,.073,.031,tone,mat,-.29);
    if(mat!==L)for(let i=0;i<11;i++)
      box(b,.018*s,-.058-i*.00585,.123+i*.00173,.00074,.0023,.023,F.dark,G,-.47);
    for(const [y,z] of [[-.052,.121],[-.119,.142]])screw(b,s*.01795,y,z,.0034,s,.53,false);
  }
  side(b,[[-.01,-.033],[.006,-.035],[.019,-.055],[.029,-.06],[.086,-.06],
    [.099,-.042],[.109,-.042],[.092,-.064],[.085,-.067],[.024,-.067],[.015,-.064]],.012,0,F.graphite,A,.00084);
  side(b,[[.07,-.031],[.079,-.031],[.079,-.043],[.076,-.051],[.069,-.055],
    [.063,-.054],[.071,-.048],[.073,-.042]],.006,0,F.grey,C,.0006);
}
export const commonGrip=()=>[
  block(0,-.078,.13,.032,.108,.046,-.3),block(0,-.002,.03,.043,.065,.302),
  block(0,-.064,.055,.012,.006,.064),block(0,-.049,.019,.012,.029,.009,-.38)
];
