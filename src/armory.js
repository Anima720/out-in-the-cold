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

// Two layers of rolled finish. The substrate has a fine cutting direction.
// Oil, chips and drag marks affect the colour, normal and roughness differently.
// Each stroke wraps across the tile, including its antialiased edge.
function machining() {
  const size=512,mask=size-1,n=size*size,rand=mulberry32(153207);
  const patina=new Float32Array(n),scuff=new Float32Array(n);
  for(let j=0;j<550;j++){
    const x=rand()*size|0,y=rand()*size|0,r=3+(rand()**2*44|0);
    const amp=(rand()-.535)*60,rr=1/(r*r);
    for(let b=-r;b<=r;b++){
      const row=((y+b)&mask)*size;
      for(let a=-r;a<=r;a++){
        const t=1-(a*a+b*b)*rr;
        if(t>0)patina[row+((x+a)&mask)]+=amp*t*t;
      }
    }
  }
  for(let i=0;i<2290;i++){
    const x=rand()*size|0,y=rand()*size,len=2+(rand()**6*74|0);
    const slope=(rand()-.5)*(i%3?.23:1.51),cut=(rand()<.21?-42:94)*(.29+.71*rand());
    const split=rand()>.83;
    for(let a=0;a<len;a++){
      const u=(x+a)&mask,v=y+a*slope+size,b=v|0,k=v-b;
      const wear=cut*Math.min(1,a*.32,(len-a)*.17)*(.51+.49*rand());
      scuff[(b&mask)*size+u]+=wear*(1-k);
      scuff[((b+1)&mask)*size+u]+=wear*k;
      scuff[((b-1)&mask)*size+u]-=wear*.28;
      if(split)scuff[((b+3)&mask)*size+u]+=wear*.32;
    }
  }
  const color=new Uint8ClampedArray(n*4),normal=new Uint8ClampedArray(n*4);
  // MeshStandardMaterial reads G for roughness. An RG tile keeps that channel
  // independent of colour with half the storage of another RGBA texture.
  const rough=new Uint8ClampedArray(n*2);
  for(let y=0,i=0;y<size;y++){
    const line=rand()*12-6;
    const row=y*size,prev=((y-1)&mask)*size;
    for(let x=0;x<size;x++,i++){
      const k=i*4,pore=rand()*32-16,chip=scuff[i],oil=patina[i];
      const value=209+oil+line+pore+.88*chip;
      color[k]=value+2-.14*oil;color[k+1]=value;color[k+2]=value-3+.06*oil;color[k+3]=255;
      normal[k]=128+pore+.47*(chip-scuff[row+((x-1)&mask)]);
      normal[k+1]=128+line*1.4+rand()*20-10+.76*(chip-scuff[prev+x]);
      normal[k+2]=252;normal[k+3]=255;
      // Store bare edges separately from cloudy oil in the second channel.
      rough[2*i]=Math.max(0,chip*2.43-oil*.217);
      rough[2*i+1]=Math.max(151,218+.8*oil-.6*chip+.76*pore+.72*line);
    }
  }
  const texture=(data,format=THREE.RGBAFormat)=>{
    const tex=new THREE.DataTexture(new Uint8Array(data.buffer),size,size,format);
    tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.magFilter=THREE.LinearFilter;
    tex.minFilter=THREE.LinearMipmapLinearFilter;tex.anisotropy=4;tex.generateMipmaps=true;tex.needsUpdate=true;
    return tex;
  };
  return {map:texture(color),normalMap:texture(normal),roughnessMap:texture(rough,THREE.RGFormat)};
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
    ...maps,vertexColors:true,roughness,metalness,envMapIntensity,
    normalScale:new THREE.Vector2(ns,ns)
  });
  const ink=new THREE.MeshStandardMaterial({map:stamps(),vertexColors:true,roughness:.82,
    metalness:.06,alphaTest:.31,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  return {anodized:metal(.755,.445,1.08,.30),chrome:metal(.56,.73,1.20,.26),
    grip:metal(.971,.037,.68,.58),ink};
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
    const buff=key==='anodized' && len<.0032 && Math.abs(radial*nz)>.18;
    for(let i=0;i<=segments;i++){
      const angle=tau*i/segments, x=Math.cos(angle),y=Math.sin(angle);
      positions.push(x*r0,y*r0,z0,x*r1,y*r1,z1);
      normals.push(x*radial,y*radial,nz,x*radial,y*radial,nz);
      if(buff){
        const q=rub(x*r0,y*r0,z0)*.58;
        tints.push(a.r+(.38-a.r)*q,a.g+(.36-a.g)*q,a.b+(.32-a.b)*q,
          d.r+(.38-d.r)*q,d.g+(.36-d.g)*q,d.b+(.32-d.b)*q);
      }else tints.push(a.r,a.g,a.b,d.r,d.g,d.b);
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
  // A clockwise outer path does not trigger the extruder's winding fix.
  // Orient every cut-out explicitly so the inner wall faces the aperture.
  for(const p of holes){
    const ring=path(p);
    if(THREE.ShapeUtils.isClockWise(ring))ring.reverse();
    shape.holes.push(new THREE.Path(ring));
  }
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
// Buff just the narrow chamfers. The contact pattern is fixed in part space,
// so it survives weapon sway and changes in resolution without sparkling.
function rub(x,y,z) {
  const i=((x*247|0)*173+(y*383|0)*43+(z*317|0)*37)|0;
  const h=Math.imul(i^(i>>>13),0x45d9f3b);
  const t=((h^(h>>>16))&1023)/1023;
  return .052+.66*t*t;
}
function burnish(parts,k){
  if(!parts)return;
  for(const geo of parts){
    const wall=geo.type==='ExtrudeGeometry',box=geo.userData.milled;
    if(!wall&&!box)continue;
    const a=geo.attributes,p=a.position.array,n=a.normal.array,c=a.color.array;
    for(let i=0;i<p.length;i+=9){
      let bevel;
      if(wall){
        // The first triangle is a cap, so its normal is the extrusion axis.
        const d=Math.abs(n[i]*n[0]+n[i+1]*n[1]+n[i+2]*n[2]);
        bevel=d>.09&&d<.965;
      }else{
        const d=n[i]*(n[i+3]+n[i+6])+n[i+1]*(n[i+4]+n[i+7])+n[i+2]*(n[i+5]+n[i+8]);
        bevel=d<1.72;
      }
      if(!bevel)continue;
      for(let j=i;j<i+9;j+=3){
        const v=k*rub(p[j],p[j+1],p[j+2])*(.79+.21*n[j+1]);
        c[j]+=(.43-c[j])*v;
        c[j+1]+=(.409-c[j+1])*v;
        c[j+2]+=(.359-c[j+2])*v;
      }
    }
  }
}
export function mergeInto(b,R,g){
  burnish(b.parts.get('anodized'),1);
  burnish(b.parts.get('chrome'),.69);
  burnish(b.parts.get('grip'),.12);
  b.build(R,g,{cast:false});
  return g;
}
export function assembly() { return [new THREE.Group(),new Builder()]; }
