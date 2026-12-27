// Sheared slate, broken timber and a pulled-out service run. Everything static
// is folded into the existing rock / rail / timber batches in buildMine.
import { THREE, mulberry32 } from './core.js';
import { mat4 } from './geom.js';
import { beam, cable, block } from './industry.js';

const rock=[0x85796f,0x817873,0xaaa39a,0x887e74,0x999691,0x817671,0xb0a496];
function slab(rng){
  // Two chipped faces of one stratum. The shared tilt keeps the break planes
  // readable across the entire block. Flat side normals catch the moving torch.
  const pts=[], hi=[], lo=[];
  const dx=rng()*.4-.2, dz=rng()*.35-.17;
  for(const [x,z] of [[-1,-.56],[-.90,.64],[-.38,1],[.82,.86],[1,-.4],[.45,-1],[-.5,-.91]]){
    const u=x+(.12*rng()-.06),v=z+(.12*rng()-.06),slant=u*dx+v*dz;
    lo.push([u-dx,-.77-rng()*.24+slant,v-dz]);
    hi.push([u*(.68+.32*rng())+dx,.65+rng()*.34+slant,v*(.76+.24*rng())+dz]);
  }
  for(let i=0;i<hi.length;i++){
    const j=(i+1)%hi.length;
    pts.push(...lo[i],...lo[j],...hi[i],...hi[i],...lo[j],...hi[j]);
    if(i && j)pts.push(...hi[0],...hi[i],...hi[j],...lo[0],...lo[j],...lo[i]);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));
  geo.computeVertexNormals();
  return geo;
}

// Walkers and grenades use a handful of boxes. A rifle impact needs the real
// plane and surface normal or its decal hangs in front of the jagged edge.
// Keep only position streams from this small end of the gallery, no scene scan.
function impactSurface(b,start) {
  const parts=[], bounds=new THREE.Box3(), ray=new THREE.Ray(), hit=new THREE.Vector3();
  const a=new THREE.Vector3(),v=new THREE.Vector3(),c=new THREE.Vector3();
  for(const [key,list] of b.parts)for(let i=start.get(key)||0;i<list.length;i++){
    const pos=list[i].attributes.position,box=new THREE.Box3().setFromBufferAttribute(pos);
    if(box.max.z<-4.8)continue;
    box.mat=key==='rock'||key==='wood'?key:'metal';
    box.tag='slate';bounds.union(box);parts.push({box,pos});
  }
  return (o,d,max)=>{
    if(o.z<bounds.min.z && (d.z<=0||o.z+d.z*max<bounds.min.z))return null;
    ray.set(o,d);
    if(!ray.intersectsBox(bounds))return null;
    let best=max*max, result=null;
    for(const {box,pos} of parts) {
      if(!ray.intersectsBox(box))continue;
      for(let i=0;i<pos.count;i+=3) {
        a.fromBufferAttribute(pos,i);v.fromBufferAttribute(pos,i+1);c.fromBufferAttribute(pos,i+2);
        if(!ray.intersectTriangle(a,v,c,true,hit))continue;
        const dd=hit.distanceToSquared(o);
        if(dd>=best)continue;
        best=dd;
        if(!result)result={normal:new THREE.Vector3()};
        result.box=box;result.mat=box.mat;
        THREE.Triangle.getNormal(a,v,c,result.normal);
      }
    }
    if(result)result.t=Math.sqrt(best);
    return result;
  };
}

export function brokenGallery(b,cols) {
  const start=new Map([...b.parts].map(([k,list])=>[k,list.length]));
  const r=mulberry32(34301), shapes=Array.from({length:8},()=>slab(r));
  function chip(x,y,z,w,h,d,rx,ry,rz,tint) {
    b.add(shapes[Math.floor(r()*8)],'rock',tint??rock[Math.floor(r()*rock.length)],
      mat4(x,y,z,rx,ry,rz,w,h,d));
  }

  // The accessible end is the toe of the fall. Match its five irregular bays
  // with visible, shootable rock, not a single wall behind the whole pile.
  for(const [x,w,toe] of [[-2.84,.77,-.55],[-1.58,.63,-.16],[-.26,.69,.15],[1.18,.75,-.34],[2.74,.84,-.73]]){
    cols.push([x-w,0,toe,x+w,1.07,2.2,'rock','slate'],[x-w,1.07,toe+.63,x+w,4.5,2.2,'rock','slate']);
    let y=-.07;
    for(let j=0;j<10&&y<4.63;j++){
      const h=.19+r()*.41, front=toe+Math.min(1.18,Math.max(0,y*.54));
      chip(x,y+h,front+.75+r()*.11,.24+w+r()*.26,h*1.52,.88+r()*.29,
        -.13+r()*.30,-.2+r()*.40,-.26+r()*.60);
      if(y<1.85)chip(x-w*.5,y+.09,front-.04,.19+r()*.4,h*.86,.24+r()*.13,.34,r(),r()-.6);
      y+=h*1.73;
    }
    for(let j=0;j<36;j++){
      const f=r(),size=.023+.28*f*f;
      chip(x+w*(r()*2-1),.024+size*.55,toe-1.3+1.47*f,size*(.7+r()),size*.9,
        size,.24+r()*.33,r()*3,r()-.5);
    }
  }

  // A brace pierced the falling debris. The copper bundle follows the intact
  // hangers to z=-2, then splits into loose tails over the buckled steel.
  for (const [a,c] of [
    [[-3.42,3.89,.51],[.44,.14,-.32]],
    [[3.36,3.22,.02],[1,.11,-.34]],
    [[-1.3,4.56,.55],[3.4,2.89,.01]],
    [[-3.44,1.34,-.61],[-1.08,.09,-.92]]
  ]){
    beam(b,a,c,.22,.245,'wood',0x604d39);
    for(const u of [.085,.146,.74]){
      const mid=a.map((v,i)=>v+(c[i]-v)*u);
      const end=mid.map((v,i)=>v+(c[i]-a[i])*.018);
      beam(b,mid,end,.24,.27,'pRust',0xffffff);
    }
  }
  for(let i=0;i<3;i++) {
    const a=i*.084;
    cable(b,[[2.92-a,3.1+a,-2],[2.61-a,2.77,-1.12],[1.69-a,2.07-a,.06],
      [.76-a,2.54+a,.17],[.43,3.3,.24],[.23,3.37,.08],[-.11,3.2-a,.07],[-.26-a,2.03-a,-.27]],.022+i*.006);
  }
  for(const s of [-1,1]) {
    beam(b,[s*.62,.11,-.91],[s*.64,.26,-.11],.093,.10,'steel',0x554e42);
    beam(b,[s*.64,.26,-.11],[s*.84,.56,.29],.093,.10,'steel',0x655b4c);
    for(let j=0;j<12;j++){
      const x=s*(.45+r()*2.7);
      beam(b,[x,.07,-.28],[x+s*(.1+r()*.24),.06,-.57-r()*.98],.031+r()*.055,.04,'wood',0x795738);
    }
  }

  // Roof seams and broad bedding planes along portal shoulders. Clear the
  // office and the tracks. Lower rock stays inside the walkable envelope.
  for(let i=0;i<78;i++){
    const z=-2-r()*97;
    if(z<-55 && z>-69)continue;
    chip((r()-.5)*5.6,4.55+r()*.05,z,.52+r()*1.56,.095+r()*.16,.7+r()*1.58,r()*.04,r()*.48-.24,r()*.12-.06);
  }
  for(const s of [-1,1])for(let z=-2;z>-99;z-=1.9+r()*1.3){
    if(s>0 && z<-53 && z>-71)continue;
    const a=r()*.21-.09;
    for(let j=0;j<4;j++){
      chip(s*(3.57+r()*.12),2.93+j*.411,z+r()*.37,.18+j*.112,.29+r()*.29,.93+r()*1.36,a,s*.09*r(),-s*(.07+.08*j));
    }
  }
  const face=impactSurface(b,start);
  // Ties have paired cut spikes. Oxide along the web breaks up the otherwise
  // perfectly bright rails in the torch's specular reflection.
  for(const s of [-1,1]){
    block(b,s*.62,.088,-59.45,.147,.025,120.35,'pRust',0xffffff);
    for(let i=0;i<40;i++){
      const z=-i*.9;
      for(const dx of [-.092,.092])
        block(b,s*.62+dx,.113,z,.038,.037,.048,'steel',0x50483b,r()*.28-.14);
      if(i%6===2){
        block(b,s*.676,.117,z-.18,.028,.052,.47,'pRust',0xffffff);
        for(const d of [-.35,-.23,-.14,0])b.cyl(s*.696,.118,z+d,.016,.016,.016,'steel',0x796651,0,0,Math.PI/2,6);
      }
    }
  }
  return face;
}
