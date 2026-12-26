// Shared viewmodel shop. Metres in weapon space, +Z points towards the eye.
// Finish, markings and lens reflections are generated locally, with no network assets.
import { THREE, mulberry32 } from './core.js';
import { Builder, mat4, canvasTex } from './geom.js';
import { TILE } from './mats.js';

export const H=Math.PI/2;
export const finish={
  receiver:0x52565a, shadow:0x24272b, dark:0x2d3034, lip:0x878686,
  iron:0x46494b, graphite:0x3a3f42, worn:0xa09b8d, black:0x15181a,
  parker:0x5e625f, pad:0x373838, sand:0xa29877, copper:0xb67e41, grey:0x747778
};
const F=finish, tau=2*Math.PI;

function machining() {
  const size=512, rand=mulberry32(153207);
  // Radial scuff, cold-rolled striation, handling marks and chipped phosphate.
  const c=document.createElement('canvas');c.width=c.height=size;
  const g=c.getContext('2d');
  g.fillStyle='#bababa';g.fillRect(0,0,size,size);
  for(let j=0;j<420;j++){
    const x=rand()*size,y=rand()*size,r=4+rand()**2*57;
    const light=rand()>.5?255:22;
    for(const dx of [0,x<size/2?size:-size])for(const dy of [0,y<size/2?size:-size]){
      const m=g.createRadialGradient(x+dx,y+dy,0,x+dx,y+dy,r);
      m.addColorStop(0,'rgba('+[light,light,light,.085].join(',')+')');
      m.addColorStop(1,'rgba('+[light,light,light,0].join(',')+')');
      g.fillStyle=m;g.fillRect(x+dx-r,y+dy-r,r*2,r*2);
    }
  }
  g.lineCap='round';
  for(let j=0;j<2400;j++){
    const x=rand()*size,y=rand()*size,l=rand()**6*96,dy=(rand()-.5)*l*.86;
    g.beginPath();g.moveTo(x,y);g.lineTo(x+l,y+dy);
    g.lineWidth=.45+rand()*.81;
    g.strokeStyle=rand()<.28?'rgba(25,25,25,.2)':'rgba(255,255,255,'+(.16+rand()*.76)+')';g.stroke();
  }
  const a=g.getImageData(0,0,size,size).data;
  const albedo=new Uint8ClampedArray(a.length),normals=new Uint8ClampedArray(a.length);
  for(let y=0;y<size;y++){
    const line=rand()*16-8;
    for(let x=0;x<size;x++){
      const i=(x+y*size)*4, base=a[i], pore=(rand()-.5)*29, scratch=Math.max(0,base-205);
      const col=base+line+pore+scratch*1.9;
      albedo[i]=col+3;albedo[i+1]=col;albedo[i+2]=col-3;albedo[i+3]=255;
      normals[i]=128+pore+.5*(base-a[i?i-4:a.length-4]);
      normals[i+1]=128+line*1.8+(rand()-.5)*19+.68*(base-a[(i+a.length-size*4)%a.length]);
      normals[i+2]=253;normals[i+3]=255;
    }
  }
  const texture=(array)=>{
    const tex=new THREE.DataTexture(new Uint8Array(array.buffer),size,size,THREE.RGBAFormat);
    tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.magFilter=THREE.LinearFilter;
    tex.minFilter=THREE.LinearMipmapLinearFilter;tex.anisotropy=4;tex.generateMipmaps=true;tex.needsUpdate=true;
    return tex;
  };
  return {map:texture(albedo),normalMap:texture(normals)};
}
function stamps() {
  const strings=['NS   /   R–21','14   •   0267','5.56    ×    45','AUTO   •   SEMI','SAFE','+     −','A     3     1','N O R T H','UP   ▴   1/2','7.62    ×    39','ОГ    АВ    ОД','07     14','8    7    6    5','N    /    17','62   •   07','↟   FRONT'];
  return canvasTex(512,1024,(g,w,h,rand)=>{
    g.clearRect(0,0,w,h);
    g.textAlign='center';g.textBaseline='middle';g.fillStyle='#dedbce';
    for(const [i,line] of strings.entries()){
      g.font='bold 46px Consolas, monospace';
      g.fillText(line,256,i*64+34,480);
    }
    g.globalCompositeOperation='destination-out';
    for(let i=0;i<12000;i++){g.fillStyle='rgba(0,0,0,'+(.1+rand()*.84)+')';g.fillRect(rand()*512,rand()*1024,rand()*4,rand()*3);}
  },{repeat:false});
}

export function armoryMaterials() {
  const maps=machining();
  Object.assign(TILE,{anodized:.132,chrome:.108,grip:.081});
  const metal=(roughness,metalness,envMapIntensity,ns)=>new THREE.MeshStandardMaterial({
    ...maps,roughnessMap:maps.map,vertexColors:true,roughness,metalness,envMapIntensity,
    normalScale:new THREE.Vector2(ns,ns)
  });
  const ink=new THREE.MeshStandardMaterial({map:stamps(),vertexColors:true,roughness:.82,
    metalness:.06,alphaTest:.31,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  return {anodized:metal(.65,.57,1.18,.36),chrome:metal(.47,.76,1.34,.27),
    grip:metal(.982,.046,.67,.76),ink};
}

// A printed face is one quad on a common atlas. Default faces the eye, -Y turn
// by PI/2 faces the left side of a weapon held in the right shoulder.
export function mark(b,row,x,y,z,w,h,ry=-H,rx=0,rz=0,col=0xf1ebd9) {
  const g=new THREE.PlaneGeometry(w,h),uv=g.attributes.uv;
  for(let i=0;i<4;i++)uv.setY(i,1-(row+1-uv.getY(i))/16);
  b.add(g,'ink',col,mat4(x,y,z,rx,ry,rz),0);
}

// Hollow, turned profiles. Use independent bevel corners to retain crisp, narrow
// highlights as the assembly rotates. Points are [axial z, radius, optional tint].
export function turned(b,profile,color=F.iron,key='anodized',matrix=null,segments=36) {
  const positions=[],normals=[],uv=[],tints=[],indices=[];
  for(let j=1;j<profile.length;j++){
    const [z0,r0,c0]=profile[j-1], [z1,r1,c1]=profile[j];
    const len=Math.hypot(z1-z0,r1-r0); if(len<1e-7)continue;
    const radial=(z1-z0)/len, nz=(r0-r1)/len, start=positions.length/3;
    const a=new THREE.Color(c0??color),d=new THREE.Color(c1??color);
    for(let i=0;i<=segments;i++){
      const angle=tau*i/segments, x=Math.cos(angle),y=Math.sin(angle);
      positions.push(x*r0,y*r0,z0,x*r1,y*r1,z1);
      normals.push(x*radial,y*radial,nz,x*radial,y*radial,nz);
      tints.push(a.r,a.g,a.b,d.r,d.g,d.b);
      uv.push(i/segments,z0*9+r0*11,i/segments,z1*9+r1*11);
      if(i){const n=start+2*i;indices.push(n-2,n,n+1,n-2,n+1,n-1);}
    }
  }
  const g=new THREE.BufferGeometry();
  for(const [name,values,n] of [['position',positions,3],['normal',normals,3],['color',tints,3],['uv',uv,2]])
    g.setAttribute(name,new THREE.Float32BufferAttribute(values,n));
  g.setIndex(indices);b.add(g,key,'keep',matrix,0);
}
export function band(b,z,len,ri,ro,color=F.iron,key='anodized',matrix=null,seg=32) {
  const d=Math.min(.00048,(ro-ri)*.28,len*.24), a=z-len/2,c=z+len/2;
  turned(b,[[a,ri],[a,ro-d],[a+d,ro],[c-d,ro],[c,ro-d],[c,ri],[a,ri]],color,key,matrix,seg);
}

// Closed cross section with an optional internal cut-out. Geometry is built about
// the local origin and then oriented along the long axis or left/right wall.
export function plate(b,xy,thickness,matrix,color=F.iron,key='anodized',edge=.00054,holes=[]) {
  const path=points=>points.map(([x,y])=>new THREE.Vector2(x,y));
  const shape=new THREE.Shape(path(xy));
  for(const p of holes)shape.holes.push(new THREE.Path(path(p)));
  const g=new THREE.ExtrudeGeometry(shape,{depth:thickness,bevelEnabled:edge>0,bevelSegments:1,
    bevelSize:edge,bevelThickness:edge,steps:1,curveSegments:3});
  g.translate(0,0,-thickness/2);
  b.add(g,key,color,matrix);
}
export function side(b,zy,width,x,color=F.iron,key='anodized',edge=.00055,holes=[]) {
  plate(b,zy,width,mat4(x,0,0,0,-H),color,key,edge,holes);
}
export function screw(b,x,y,z,r=.00265,axis=-1,angle=0,hex=true) {
  // Recessed socket with the dark socket inset in a slightly countersunk washer.
  const matrix=mat4(x,y,z,0,axis*H,angle);
  const len=r*.27;
  b.add(new THREE.CylinderGeometry(r*.84,r,len,16).rotateX(H).translate(0,0,len*.5),'anodized',F.grey,matrix);
  b.add(new THREE.CylinderGeometry(r*.72,r*.72,len*.4,16).rotateX(H).translate(0,0,1.09*len),'chrome',F.iron,matrix);
  const inner=hex?new THREE.CylinderGeometry(r*.418,r*.41,len*.11,6).rotateX(H):
    new THREE.BoxGeometry(1.25*r,r*.236,len*.1);
  b.add(inner.translate(0,0,len*1.32),'anodized',F.black,matrix);
}
export function ribs(b,matrix,radial,width,len,n,colour=F.iron,key='anodized',depth=.00062) {
  const g=new THREE.BoxGeometry(width,depth,len);
  for(let i=0;i<n;i++){
    const a=i*tau/n,m=mat4(-Math.sin(a)*radial,Math.cos(a)*radial,0,0,0,a);
    b.add(g,key,colour,m.premultiply(matrix));
  }
}
export function mergeInto(b,R,g){
  b.build(R,g,{cast:false});
  return g;
}
export function assembly() { return [new THREE.Group(),new Builder()]; }
