// A rest-space cutting pattern for the scanned hand, in millimetres. Baked once
// and shared across weapon poses. The seam and the padding move with the finger.
import { THREE, mulberry32 } from './core.js';
import { HAND } from './handmesh.js';
import { fabricMaps } from './fabric.js';
import { mat4 } from './geom.js';

function gloveAtlas() {
  const c=document.createElement('canvas');c.width=1536;c.height=1024;
  const g=c.getContext('2d'),rand=mulberry32(729);
  g.fillStyle='#ddd7cd';g.fillRect(0,0,c.width,c.height);
  const line=(coords,colour,width,dash=[])=>{
    g.lineWidth=width;g.strokeStyle=colour;g.setLineDash(dash);
    g.beginPath();for(let i=0;i<coords.length;i+=2)g.lineTo(coords[i],coords[i+1]);g.stroke();g.setLineDash([]);
  };
  const pad=(x,y,w,h,r,col,stitched=true)=>{
    g.beginPath();g.roundRect(x-w/2,y-h/2,w,h,r);
    g.fillStyle=col;g.fill();
    g.lineWidth=1.07;g.strokeStyle='#3b362f';g.stroke();
    if(stitched){
      g.beginPath();g.roundRect(x-w/2+1.3,y-h/2+1.3,w-2.6,h-2.6,r*.71);
      g.lineWidth=.52;g.strokeStyle='#e8deba';
      g.setLineDash([1.23,.82]);g.stroke();g.setLineDash([]);
    }
  };
  for(const back of [true,false]){
    g.save();g.translate(back?420:1188,800);g.scale(4,4);
    if(back) {
      // The shell has a bias-cut ripstop insert. Raised rubber overlays follow
      // the metacarpals even when the finger is fully curled.
      pad(5,-47,83,86,26,'#91887a');
      pad(6,-43,56,45,12,'#c9c2b4');
      for(let i=0;i<6;i++)line([-23+i*10,-58,-16+i*10,-19],'#958978',.79);
      for(let j=0;j<6;j++)line([-24,-59+j*7,34,-63+j*7],'#817969',.35);
      line([-25,-27,3,-35,33,-27],'#5a554b',3.9);
      line([-25,-27,3,-35,33,-27],'#dfd1b5',.71,[1.65,.83]);
      pad(5,-42,29,15,3,'#494944');
      g.textAlign='center';g.fillStyle='#f6f4e8';g.font='bold 7px monospace';g.fillText('N-04',5,-39.5);
    }else{
      pad(0,-48,75,83,25,'#c5bba4');
      g.save();g.rotate(-.21);
      pad(3,-39,51,44,11,'#867e72');pad(20,-77,65,24,9,'#a29985');
      for(let k=0;k<5;k++)line([-9,-50+6*k,22,-55+6*k],'#554e46',1.5);
      g.restore();
    }
    // Reinforced thumb saddle and heel.
    g.save();g.translate(-46,-56);g.rotate(-.806);
    pad(1,0,32,69,11,back?'#736f66':'#b5ae9d');
    pad(0,-12,25,31,9,back?'#b4a994':'#655f53');
    for(let j=0;j<4;j++)line([-10,6+j*2.77,11,4+j*2.77],'#4c4740',1.05);
    pad(1,-37,23,17,6,'#685f55');g.restore();
    const rows=[[-23,-90,.042,45,39],[-2,-92,.096,46,43],[17,-85,.228,42,38],[35,-74,.24,35,32]];
    for(let i=0;i<rows.length;i++){
      const [x,y,theta,l,k]=rows[i];g.save();g.translate(x,y);g.rotate(theta);
      const w=i===3?16.25:19.2;
      pad(0,-l*.43,w+1.8,l+7,6,'#a69d8a');
      if(back){
        pad(0,4,w,24,7,'#7a756a');
        pad(0,-.01,w-3,12,5,'#aaaa9d',false);
        for(let j=0;j<3;j++)line([-w*.33,-4+3*j,w*.33,-4+3*j],'#3e403c',1.37);
        pad(0,-l*.53,w-3,l*.45,4,'#99988c');
        for(let j=0;j<4;j++)line([-w*.26,-l*.37-3.2*j,w*.26,-l*.37-3.2*j],'#5c5c59',1.17);
        pad(0,-l-12,w-3,17,4,'#716d61');
      }else{
        pad(0,-l*.43,w-2,l*.64,4,'#8e8574');
        pad(0,-l-13,w-2,20,5,'#817b71');
        for(let j=-2;j<=2;j++)line([-w*.41,-l*.43+j*3,w*.41,-l*.43+j*3-2],'#5a564c',.89);
      }
      for(let j=-1;j<=1;j++)line([-w*.48,-l+j*2,w*.48,-l+j*2],'#484743',1.23);
      pad(0,-l-k+5,w+.52,24,6,back?'#aaa293':'#615d58');
      g.restore();
    }
    g.restore();
  }
  const image=g.getImageData(0,0,c.width,c.height),data=image.data;
  for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){
    const i=(x+y*c.width)*4;
    const weave=((x+y)%5===0?-19:6)+((x-y)%4===0?-11:2);
    const roll=(rand()-.5)*56+weave;
    data[i]+=roll;data[i+1]+=roll;data[i+2]+=roll;
  }
  g.putImageData(image,0,0);
  const t=new THREE.CanvasTexture(c);t.anisotropy=4;return t;
}
export function gauntletMaterial() {
  const n=fabricMaps().normalMap.clone();n.repeat.set(5,3);n.needsUpdate=true;
  return new THREE.MeshStandardMaterial({name:'work gloves',map:gloveAtlas(),normalMap:n,
    normalScale:new THREE.Vector2(.53,.53),roughness:.8,metalness:.036,
    vertexColors:true,envMapIntensity:.91});
}

let patterns=[];
export function gloveSkin(g,mirror) {
  // UV seams are per triangle, chosen in the straight rest pose. Never project
  // from the posed hand: that caused a smeared thumb during magazine changes.
  const flat=g.toNonIndexed(),index=g.index.array;
  const id=mirror?1:0;
  if(!patterns[id]){
    const uv=new Float32Array(index.length*2);
    for(let j=0;j<index.length;j+=3){
      const sy=HAND.nrm[index[j]*3+1]+HAND.nrm[index[j+1]*3+1]+HAND.nrm[index[j+2]*3+1];
      for(let t=0;t<3;t++){
        const n=index[j+t]*3;
        const x=HAND.pos[n],z=HAND.pos[n+2];
        uv[2*(j+t)]=((sy>=0?420:1188)+4000*x)/1536;
        uv[2*(j+t)+1]=1-(800+4000*z)/1024;
      }
    }
    patterns[id]=new THREE.BufferAttribute(uv,2);
  }
  flat.setAttribute('uv',patterns[id]);
  return flat;
}

// Smooth, low-profile joint armour. Infer local axes from the actual grip pose.
// Use the glove's own skin rather than a radius assumption for each finger.
export function knuckles(b,H,P,m,mirror,skin,key) {
  const v=(...p)=>new THREE.Vector3(...p), matrix=new THREE.Matrix4();
  const axis=(t,i)=>{const a=v().setFromMatrixColumn(t,i).normalize();if(mirror)a.x=-a.x;return a;};
  const pt=t=>{const p=v().setFromMatrixPosition(t);if(mirror)p.x=-p.x;return p;};
  for(let j=0;j<5;j++){
    const chain=j===4?H.thumb:H.fingers[j], bone=chain[1];
    const a=pt(P[bone]),z=pt(P[chain[2]]),x=axis(P[bone],0),along=z.clone().sub(a).normalize();
    const y=axis(P[bone],1);
    const back=v().crossVectors(x,along).normalize();if(back.dot(y)<0)back.negate();
    x.crossVectors(along,back).normalize();
    const origin=a.lerp(z,j===4?.51:.48),delta=v(),r=j===3?.0074:.0085;
    let high=.006;
    for(const i of H.byJ[bone]){
      delta.set(skin[i*3],skin[i*3+1],skin[i*3+2]).sub(origin);
      if(Math.abs(delta.dot(along))<.012)high=Math.max(high,delta.dot(back));
    }
    const t=origin.addScaledVector(back,high-.0017);
    matrix.makeBasis(x,back,along.clone().negate()).setPosition(t);
    matrix.premultiply(m);
    const pad=new THREE.SphereGeometry(1,9,5);
    pad.scale(r,.0039,j===3?.0088:.011);
    b.add(pad,key,0x66605a,matrix,9);
    for(let q=-1;q<=1;q++){
      const rib=new THREE.BoxGeometry(.011,.0012,.00145).translate(0,.0033,q*.0041);
      b.add(rib,key,0xa39780,matrix,12);
    }
  }
}
