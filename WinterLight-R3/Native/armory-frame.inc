// View and field pieces are drawn from one pattern book. Draw at the same
// scale as the authored meshes, then join each finish after R2 bakes its
// contact masks. No extra scene nodes for lettering, tape, or wear marks.
import { mergeGeometries as joinPolar } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
const OX='anodized',BR='chrome',NY='grip',BOTH=[-1,1];
const ivory=0xe3d7b5,alloy=0x91968f,carbon=0x242a2f,rust=0xd58439;
const colorsByModel={m4:0xc4a35f,ak:0xb66a43,ak12:0x94aca9,smg:0xafa36b,
 saiga:0xc37547,pkm:0xa9a165,svd:0xc4ac75,pistol:0xd3bd83,rpg:0xc8a469,igla:0xcaa46a};
const family=new Set(['ak','ak12','smg','saiga','svd']);
const fieldExtras=new Map();
const toM=x=>x*.001;
const pmat=(x,y,z,rx=0,ry=0,rz=0)=>mat4(toM(x),toM(y),toM(z),rx,ry,rz);

// Each wrap uses a closed octagonal section. The diagonal bands are cut
// perpendicular to the tilted part, so the ink stays on the cloth in motion.
function pWrap(b,x,y,z,w,h,d,c,angle=0,slope=0,radius=3,far=false){
 const w2=w*.5,h2=h*.5,r=Math.min(w2*.67,h2*.67,radius);
 const poly=[[-w2+r,-h2],[w2-r,-h2],[w2,-h2+r],[w2,h2-r],[w2-r,h2],
   [-w2+r,h2],[-w2,h2-r],[-w2,-h2+r]];
 const p=[],idx=[];
 // Half-depth stations bevel the leading and trailing edge.
 const t=Math.min(.7,d*.18),rings=[[-d/2,-.87],[-d/2+t,0],[d/2-t,0],[d/2,-.87]];
 for(const [z0,shrink] of rings)for(let i=0;i<8;i++){
   const P=poly[i],X=P[0]+shrink*Math.sign(P[0]),Y=P[1]+shrink*Math.sign(P[1]),Z=z0+X*slope;
   p.push(X*.001,Y*.001,Z*.001);
 }
 for(let k=0;k<3;k++)for(let j=0;j<8;j++){
   const u=k*8+j,v=k*8+(j+1)%8;
   idx.push(u,v,u+8,u+8,v,v+8);
 }
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(idx);
 const non=g.toNonIndexed();non.computeVertexNormals();
 b.add(non,NY,c,pmat(x,y,z,angle));
 b.parts.get(NY).at(-1).userData.polarMid=far;
}
function pPanel(b,x,y,z,w,h,d,c,key=OX,rx=0,ry=0,rz=0,bevel=.4,far=false){
 const r=Math.min(w*.25,h*.25,d*.25,bevel);
 // Use the milled box at a larger scale to resolve subpixel chamfers.
 const g=r>=.19&&!b.polarLo?rbox(w*.01,h*.01,d*.01,r*.01).scale(.1,.1,.1):new THREE.BoxGeometry(w*.001,h*.001,d*.001);
 b.add(g,key,c,pmat(x,y,z,rx,ry,rz));b.parts.get(key).at(-1).userData.polarMid=far;
}
function pWheel(b,x,y,z,r,d,c,key=OX,rx=0,rz=0,n=12){
 b.cyl(toM(x),toM(y),toM(z),toM(r),toM(r),toM(d),key,c,rx,0,rz,n);
}
function pLine(b,x,y,z,h,w,c,ry=0,rz=0,rx=0,key=NY){
 const g=new THREE.PlaneGeometry(w*.001,h*.001);
 b.add(g,key,c,pmat(x,y,z,rx,ry,rz));
}
// Flush inlays use two flat faces on field models. Their covered backs and
// tiny bevels would consume more triangles than the entire visible plate.
function pSpot(b,x,y,z,r,s=-1,col=alloy){
 if(b.polarLo){
   b.add(new THREE.CircleGeometry(toM(r),8),OX,col,pmat(x+s*.29,y,z,0,s*H));
   b.add(new THREE.CircleGeometry(toM(r*.57),6),NY,0x1b2024,pmat(x+s*.51,y,z,0,s*H));
   return;
 }
 pWheel(b,x,y,z,r,.58,col,OX,0,H,10);
 pWheel(b,x+s*.35,y,z,r*.57,.21,0x1b2024,NY,0,H,6);
}
function pBand(b,z,d,inner,outer,c,key,m,n){
 if(!b.polarLo)return band(b,z,d,inner,outer,c,key,m,n);
 const shell=new THREE.CylinderGeometry(outer,outer,d,20,1,true);
 b.add(shell.rotateX(H).translate(0,0,z),key,c,m);
}
// A modern, low-profile condition plate. Three slanted bars are repeated on
// the optic collar and the magazine band. The insignia has no brand artwork.
function pPlate(b,x,y,z,w,h,s,c){
 pPanel(b,s*x,y,z,1.34,h,w,0x282c2f,NY,0,0,0,.26,true);
 pLine(b,s*(x+.69),y,z,h-1.6,w-1.4,0x454846,s*H);
 for(let j=0;j<3;j++)pLine(b,s*(x+.8),y,z+s*(w*.35-j*2.65),h*.55,1.45,j===2?c:ivory,s*H,.31);
 for(let j=0;j<9;j++)if(j!==4)pLine(b,s*(x+.81),y,z-s*w*(.04+j*.036),h*(j%3?.43:.55),j%4?.42:.87,j===7?c:0xaba89a,s*H);
}
function pRearSling(b,x,y,z,angle,shade){
 // A captive metal loop and its folded textile keeper sit at the stock heel.
 for(const s of BOTH){
   const X=s*x;
   pPanel(b,X,y,z,1.3,17,24,shade,NY,angle,0,0,.24,true);
   for(const k of BOTH)pPanel(b,X+s*1.1,y+k*5,z-k*5*angle,2.1,1.6,22,alloy,OX,angle);
   pPanel(b,X+s*1.1,y-10*angle,z-10,2.1,10,2.2,alloy,OX,angle);
   pPanel(b,X+s*1.1,y+9.7*angle,z+9.7,2.1,10,2.2,alloy,OX,angle);
   pPanel(b,X+1.5*s,y,z+2,2.9,11.4,10,0x585743,NY,angle);
   for(const k of BOTH)pLine(b,X+s*3.1,y+3.7*k,z+2,.54,8,0xbab59a,s*H,0,angle);
 }
}
// A stitched keeper, a faded stripe and a metal tab identify individual
// field kits. Keep cloth flat against the forward shell and clear of hand
// contact zones. The same broad silhouette survives at medium distance.
const polarKits={
 m4:[-318,0,58.4,62.3,15.5,0x71654b,0xdab472,.081],
 ak:[-374,11,59.4,76.4,21.8,0x594a3e,0xbc774f,-.095],
 ak12:[-372,12,65.6,78.7,22.8,0x505852,0xb5c0ad,.076],
 smg:[-264,9.5,59.6,78,14.6,0x594637,0xc98e52,-.062],
 svd:[-441,9.2,50.4,69.4,19.8,0x5f4b3b,0xb7a479,.08],
 saiga:[-382,10,60.3,77,21.8,0x634f3e,0xc2844f,-.081],
};
function pKit(b,id){
 const kit=polarKits[id];if(!kit)return;
 const [z,y,w,h,depth,main,rim,k]=kit;
 pWrap(b,0,y,z,w,h,depth,main,0,k,12.9,true);
 pWrap(b,0,y,z-depth*.269,w+.83,h+.84,depth*.25,rim,0,k,13.2,true);
 pWrap(b,0,y,z+depth*.325,w+.92,h+.89,1.61,0xb8ac8c,0,k,13.2);
 for(const s of BOTH){
   const wide=w*.5+.76,zi=z+s*k*w*.5,yi=y-4.3;
   pPanel(b,s*wide,yi,zi,2.03,17.7,depth+1.36,0x373b39,NY,0,0,0,.8,true);
   pPanel(b,s*(wide+.89),yi,zi,.93,13.1,depth-2,0x79786c,OX);
   for(let i=0;i<3;i++)pLine(b,s*(wide+1.46),yi,zi+s*(i-1)*3.63,8.2,1.95,i===0?rim:ivory,s*H,.31);
   for(const q of BOTH){
     pPanel(b,s*(wide+1.25),yi+q*8.21,zi,1.01,1.75,depth+1.24,alloy,OX,0,0,0,.21);
     if(!b.polarLo)for(let i=0;i<3;i++)pLine(b,s*(wide+.07),yi+(q>0?1:-1)*(10.44+i*3.84),zi,1.31,depth*.65,main,s*H);
   }
 }
 if(id==='ak12'||id==='m4'){
   const m4=id==='m4',base=m4?-334:-384,d=(m4?194/16:185/15),hh=m4?33.01:61.79;
   // Narrow witness marks are confined to the top of a tooth. They never
   // span the rail slots or cross into the sight opening.
   for(const j of [2,3,10,13]){
     const zz=base+d*(j+.51);
     pLine(b,0,hh,zz,3.71,14.56,j===2||j===10?0x9a8d71:0x696c66,0,0,-H);
     pLine(b,0,hh+.08,zz-.57,1.19,12.21,j===2?rim:ivory,0,0,-H);
   }
 }
}
// Draw the small stamped keeper on the otherwise featureless end of a
// polymer grip. The near plate and its raised outline follow the grip rake.
function pInlay(b,s){
 const x=s*16.04,angle=-.237;
 pPanel(b,x,-118,48.8,1.6,5.52,14.38,0x564238,OX,angle,0,0,.47);
 pPanel(b,x+s*.91,-118,48.8,.52,3.95,12.12,0xae925d,OX,angle,0,0,.16);
 for(let i=-1;i<=1;i++)pLine(b,x+1.26*s,-118+i*.59,48.8+i*2.55,2.96,1.54,carbon,s*H,.11,angle);
}
function pReceiver(b,id){
 pKit(b,id);
 const accent=colorsByModel[id];
 if(id==='m4'){
   // Low relief on the flat side of the receiver. Keep the original legend.
   pPlate(b,19.95,.87,34,36,10,-1,accent);
   for(const s of BOTH){
     pPanel(b,s*18.98,6,-52,.76,1.9,72,0x33383b,OX,0,0,0,.15);
     pPanel(b,s*18.79,8,-51,.45,.72,67,0x80898b,BR);
     for(const z of [-88,-17])pSpot(b,19.37*s,4.9,z,1.73,s);
     for(const [y,z] of [[-17,-104],[-18,94]])pLine(b,24.1*s,y,z,1.38,5.73,accent,s*H,.48);
     pLine(b,23.8*s,-66,-55,.95,63,accent,s*H,0,.048);
     pLine(b,23.85*s,-67.44,-72,.69,27,ivory,s*H,0,.048);
     pPanel(b,s*20.77,-4,90,1.1,11,31,0x323739,NY,0,0,0,.25);
     for(let j=0;j<7;j++)pPanel(b,s*21.6,-4,76+j*4.3,1.1,9,1.23,j%3?0x565b60:0x6a6d6c,OX,.2,0,0,0);
   }
   // Narrow serial ticks on the rail teeth, offset from the sight axis.
   for(let i=1;i<19;i+=2){
     const z=-119+(i+.5)*231/19;
     pLine(b,-5.56,32.88,z,1.46,3.12,i===13?accent:0xb0ae9c,0,0,-H);
     pLine(b,-2.85,32.89,z,1.46,.88,0xabaea4,0,0,-H);
   }
   pWrap(b,0,-1,354,46.8,43,39,0x7e775d,0,.086,6,true);
   pWrap(b,0,-1,342,47.8,44,7,accent,0,.086,6,true);
   pWrap(b,0,-1,368,47.9,44.1,2.5,0xa9a07c,0,.086,6);
   pRearSling(b,23.9,-4,358,0,0x535449);
 }else if(family.has(id)){
   // The blued-metal lip separates the lid from the sidewall in shade.
   for(const s of BOTH){
     pPanel(b,s*21.82,29.4,14,.71,.94,227,0x757a7b,BR,0,0,0,0);
     pPanel(b,s*21.75,26.2,-51,.72,2.65,87,0x343c40,OX);
     pPanel(b,s*22.05,25.6,-67,.42,.62,48,0xa09b89,BR);
     for(const z of [-114,-109,155])pLine(b,24.5*s,z===-109?1:z===155?-22:-24,z,1.17,3.46,accent,s*H,.5);
     for(let j=0;j<6;j++)pPanel(b,s*22.1,20.1,-90+j*4.62,1.1,6,1.45,j===1?accent:0x5c6061,OX,.36,0,0,0);
   }
   pPlate(b,22.17,20.3,-24,38,9,-1,accent);
   const rail=id==='ak12',short=id==='smg';
   if(rail){
     pWrap(b,0,12,339,44.8,48.6,53,0x635f50,0,.054,5,true);
     pWrap(b,0,12,323,46,49.8,9,accent,0,.054,5,true);
     pWrap(b,0,12,352,46,49.8,2.8,0xa19e82,0,.054,5);
     pRearSling(b,23.1,11,344,0,0x535349);
     for(let i=1;i<21;i+=3){
       const z=-102+(i+.5)*253/21;
       pLine(b,-4.8,61.71,z,1.58,5.4,i===13?accent:0xaab1ad,0,0,-H);
     }
   }else if(short){
     pWrap(b,0,7,309,23,14.3,89,0x776649,.05,.13,4,true);
     for(let j=0;j<4;j++)pWrap(b,0,7.9-j*.93,278+j*19,24,15.35,4.7,j===0?accent:0x514a3c,.05,.09,4);
   }else if(id==='svd'){
     pWrap(b,0,25.9,329,42.4,27,34,0x594537,-.025,-.054,7,true);
     for(const z of [317,341])pWrap(b,0,26, z,43,27.6,2.24,accent,-.025,-.054,7);
   }else{
     pWrap(b,0,-15,310,47,68,43,0x585447,.032,-.099,6,true);
     pWrap(b,0,-15,299,48,69,8,accent,.032,-.099,6,true);
     pRearSling(b,24.3,-9,318,0,0x69644e);
   }
 }else if(id==='pistol'){
   for(const s of BOTH){
     pInlay(b,s);
     pSpot(b,s*13.01,-2.3,-95,1.7,s);
     for(let i=0;i<6;i++)pPanel(b,13.34*s,1.1,-90+i*3.6,.8,3.1,1.07,0x969a96,OX,.18,0,0,0);
   }
 }else if(id==='pkm'){
   pPlate(b,25,-4,101,42,11,-1,accent);
   for(const [z,r,w,c] of [[-463,14.35,15.2,0x554f3e],[-459,14.78,5.9,accent],[-467,14.83,2.1,0xbfb29b]]){
      pBand(b,toM(z),toM(w),.0104,toM(r),c,NY,pmat(0,4,0),18);
   }
   pWrap(b,-34,17,-218,21,21,17.8,0x63513b,0,.04,5.8,true);
   pWrap(b,-34,17,-222,22,22,4.5,accent,0,.04,6,true);
   pWrap(b,0,13,315,43.8,27.8,57,0x625242,.019,.1,5,true);
   for(const z of [292,331])pWrap(b,0,13,z,45,29,6,accent,.019,.1,6,true);
   for(const s of BOTH){
     pPanel(b,24.4*s,0,33,1.4,2.2,131,0x828580,OX);
     for(let j=0;j<8;j++)pPanel(b,24.64*s,-10,1+j*4.5,1.5,9,1.24,0x585d60,OX,.24,0,0,0);
   }
 }else if(id==='rpg'||id==='igla'){
   const launcher=id==='rpg',x=launcher?60:130,r=launcher?22.55:47.8,z=launcher?-326:-638;
   for(const [off,width,c] of [[0,24,0x494e40],[3,6,accent],[9.4,2,ivory]]){
     pBand(b,toM(z+off),toM(width),toM(r-1.25),toM(r+(off?1:0)),c,NY,pmat(x,0,0),26);
   }
 }
}
function pMagazine(b,id){
 const accent=colorsByModel[id];
 if(id==='m4'){
   pWrap(b,0,-180,-64,34.9,73,17.9,0x9f956e,H+.136,.055,2.2,true);
   pWrap(b,0,-185,-64,35.9,73.8,4.2,0x5d5946,H+.136,.055,1.15,true);
   pWrap(b,0,-176,-64,36,73.95,3.4,accent,H+.136,.055,1.1);
   for(const s of BOTH)pPlate(b,16.7,-139,-56,35,13,s,accent);
 }else if(family.has(id)){
   const short=id==='svd',flat=short||id==='saiga';
   const y=flat?(short?-77:-103):-149,z=flat?-70:-87,rot=flat?.067:.422;
   const w=short?41:id==='saiga'?53:36,d=flat?(short?80:91):75;
   pWrap(b,0,y,z,w,d,17,0x655e4f,H+rot,-.06,2.25,true);
   pWrap(b,0,y+3.2,z+rot*3.2,w+1,d+1,5.3,accent,H+rot,-.06,1.8,true);
   pWrap(b,0,y-4,z-rot*4,w+1.2,d+1.2,2.32,0xd2c5a6,H+rot,-.06,1.05);
 }else if(id==='pkm'){
   for(const s of BOTH){
     pPanel(b,38+s*30,-82,-3,1.3,12,121,0x766f57,NY,0,0,0,.3,true);
     pLine(b,38+s*30.71,-82,-3,4,118,accent,s*H);
   }
 }
}
function pSlide(b){
 for(const s of BOTH){
   for(let j=0;j<8;j++){
     const z=-111+j*3.15;
     pPanel(b,s*14.82,15,z,.71,15.2,1.63,0x272d33,OX,-.21,0,0,.14);
     pPanel(b,s*15.12,15,z+.57,.4,15.3,.56,0x92928a,BR,-.21,0,0,0);
   }
   pLine(b,s*14.98,8,-100,1,26,0xba965a,s*H);
   pLine(b,s*14.94,22.9,-63,1.3,51,0xbdb493,s*H);
   for(let j=0;j<4;j++)pLine(b,9.9*s,16.4+j*2.6,58.45,.63,5.5,0xb9b9a9);
 }
}
// Localising a world-pattern to a moving magazine preserves the original
// reload centres, collision probes, arm anchors and sight coordinates.
function addPolar(root,b,vm,offset){
 if(!root)return;
 for(const [key] of b.parts){
   let extra=b.geometry(key);
   if(offset)extra.translate(-offset.x,-offset.y,-offset.z);
   const host=root.children.find(m=>m.isMesh&&m.material===vm[key]&&
      !m.geometry.index&&!m.geometry.morphAttributes.position&&m.position.lengthSq()===0);
   if(host){
     const data=host.geometry.userData;
     const combined=joinPolar([host.geometry,extra]);
     combined.userData=data;
     combined.computeBoundingSphere();
     host.geometry=combined;
   }else{
     const m=new THREE.Mesh(extra,vm[key]);
     m.castShadow=false;m.name='winter trim';root.add(m);
   }
 }
}
export function polarDress(m,id,vm){
 const body=new Builder();
 pReceiver(body,id);
 pSight(body,id);
 addPolar(m.g,body,vm);
 if(m.slide){
   const b=new Builder();pSlide(b);addPolar(m.slide,b,vm);
 }
 if(m.mag){
   const b=new Builder();pMagazine(b,id);
   addPolar(m.mag,b,vm,m.mag.position);
   if(m.rl?.clone && id!=='pistol'){
     // The original and carried copies can still share the exact same mesh.
     const twin=m.rl.clone;
     for(const obj of m.mag.children){
       const peer=twin.children.find(other=>other.isMesh&&other.material===obj.material);
       if(peer)peer.geometry=obj.geometry;
       else twin.add(obj.clone());
     }
   }
 }
 preparePolarMotion(m,id,vm);
}

// Pack one small shared addition per base model, matching the field loader's
// existing palette. At standing distance only broad tape survives. At the
// farthest distance no indices are added, and every LOD remains one draw.
export function polarField(id){
 if(fieldExtras.has(id))return fieldExtras.get(id);
 const b=new Builder();b.polarLo=true;
 pReceiver(b,id);pMagazine(b,id);if(id==='pistol')pSlide(b);
 pSight(b,id,true);
 // Bind each quantized point once, even when multiple variants use the
 // same folded cloth or tab. Preserve breaks in normal and pigment.
 const rows=[],indices=[],mid=[],seen=new Map(),tint=new THREE.Color();
 for(const [key,list] of b.parts)for(const g of list){
   const a=g.attributes,p=a.position,v=a.normal,kind=key===BR?3:key===NY?1:0;
   for(let j=0;j<p.count;j++){
     tint.fromBufferAttribute(a.color,j).convertLinearToSRGB();
     const row=[Math.round(p.getX(j)*30000),Math.round(p.getY(j)*30000),Math.round(p.getZ(j)*30000),
       Math.round(v.getX(j)*127),Math.round(v.getY(j)*127),Math.round(v.getZ(j)*127),
       Math.round(tint.r*255),Math.round(tint.g*255),Math.round(tint.b*255),kind];
     const k=row.join(',');
     let i=seen.get(k);
     if(i===undefined){i=rows.length;rows.push(row);seen.set(k,i);}
     indices.push(i);
     if(g.userData.polarMid)mid.push(i);
   }
 }
 const n=rows.length;
 if(!n){fieldExtras.set(id,null);return null;}
 const p=new Int16Array(n*3),normal=new Int8Array(n*3),color=new Uint8Array(n*3);
 const type=new Uint8Array(n),uv=new Uint16Array(2*n);
 for(let i=0;i<n;i++){
   const r=rows[i];type[i]=r[9];
   for(let j=0;j<3;j++){
     p[i+j*n]=r[j];normal[i+j*n]=r[j+3];color[i+j*n]=r[j+6];
   }
 }
 const piece={key:id+'/trim',n,p,normal,color,type,uv,indices:new Uint16Array([...indices,...mid]),ranges:[indices.length,mid.length,0]};
 fieldExtras.set(id,piece);return piece;
}
