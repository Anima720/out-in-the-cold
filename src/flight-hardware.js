// Secondary mechanical detail is batched in the airframe's existing
// coat and metal layers. The rotating links belong to the shaft, while
// the inlet guards, control jacks and thermal shields stay on the body.
import { LR,X,Y,Z,TAU,add,mid,unit,ink,seal,rim,nickel } from './airframe-kit.js';
const bronze=0xa39472,anodised=0x4d5656,alloy=0x879493;

export function headLinkage(b,tail,blades){
  const axis=tail?X:Y;
  const k=tail?.36:1;
  const hub=[0,0,0];
  b.lathe(hub,axis,[[.134,.313],[.198,.311],[.224,.242],[.231,.216],[.244,.102],[.253,.092],[.255,0]].map(([y,r])=>[y*k,r*k]),
    [anodised,alloy,seal,anodised,bronze,nickel],'metal',tail?9:16);
  b.ring(add(hub,axis,.16*k),axis,.321*k,.018*k,nickel,'metal',tail?9:18);
  for(let j=0;j<blades;j++){
    const t=j*TAU/blades,s=Math.sin(t),c=Math.cos(t);
    const point=(r,h,l=0)=>tail?[k*h,k*(s*r+c*l),k*(c*r-s*l)]:[s*r+c*l,h,c*r-s*l];
    b.tube(point(.216,.186),point(.216,.243),.031*k,alloy,'metal',6);
    if(tail)continue;
    // Interleaved drag hinges and pitch change links. The silver piston
    // disappears into the dark cylinder at the blade grip.
    b.tube(point(.443,-.122),point(.443,.131),.115,anodised,'metal',9);
    b.tube(point(.443,.13),point(.443,.176),.082,alloy,'metal',7);
    b.tube(point(.443,.168),point(.443,.19),.048,bronze,'metal',6);
    b.tube(point(.632,0),point(.748,0),.138,seal,'metal',9);
    b.tube(point(.654,0),point(.677,0),.146,alloy,'metal',9);
    b.pipe([point(.231,.059,.067),point(.359,.093,.169),point(.517,.08,.17),point(.788,.054,.091),point(.841,0,.07)],.021,seal,'metal',5);
    b.tube(point(.442,-.067,.079),point(.348,-.196,.111),.019,bronze,'metal',6);
  }
}

export function jackRing(b,hub){
  for(let i=0;i<3;i++){
    const angle=TAU*(i+.27)/3,dir=[Math.cos(angle),0,Math.sin(angle)];
    const a=add(add(hub,dir,.528),Y,-.592);
    const z=add(add(hub,dir,.308),Y,-.234);
    b.tube(a,z,.021,nickel,'metal',7);
    b.tube(a,mid(a,z,.54),.051,anodised,'metal',8);
    b.tube(mid(a,z,.46),mid(a,z,.56),.054,bronze,'metal',8);
    b.ball(z,.043,alloy,'metal',7,4);
  }
}

export function intake(b,q,r,s,paint){
  // Lip fasteners are well inside the outer radius. No decal crosses
  // the actual separator blades visible further down the intake.
  for(let j=0;j<13;j++){
    const a=j*TAU/13,c=[r*.901*Math.cos(a),r*.901*Math.sin(a),-.009];
    const h=add(q,c);
    b.tube(add(h,Z,-.021),add(h,Z,.017),.014,anodised,'metal',5);
  }
  for(const d of [.278,1.092]){
    const k=d<1?r*1.008:r*.953;
    b.ring(add(q,Z,d),Z,k,.017,d<1?alloy:rim,'metal',16,4);
    for(const i of [-1,1]){
      const a=add(q,[s*k*.87,k*.504*i,d]);
      b.box(a,[.072,.064,.087],paint.nose,'coat');
      b.box(add(a,X,.038*s),[.019,.032,.058],bronze,'metal');
    }
  }
  const u=[s*r*.631,r*.719,0];
  // Inspection rail hugs the upper shoulder instead of floating over
  // the opaque housing. Ends disappear into the nacelle.
  b.pipe([[.54,.91],[.592,1.13],[.721,1.16],[1.008,1.12],[1.053,.916]]
    .map(([z,v])=>add(add(q,u,v),Z,z)),.017,alloy,'metal',6);
}

export function exhaust(b,end,axis,s){
  const right=unit([axis[2],0,-axis[0]]);
  const origin=add(end,axis,-.192);
  // Segmented, heat-stained shroud with dark gaps and a rolled lip.
  b.ring(add(end,axis,.038),axis,.313,.012,bronze,'metal',18,4);
  for(let i=0;i<10;i++){
    const a=i*TAU/10;
    const dir=add([0,Math.sin(a),0],right,Math.cos(a));
    const p=add(origin,dir,.327);
    b.tube(add(p,axis,-.203),add(p,axis,.023),.016,i%3?0x655f50:0x807569,'metal',5);
    b.tube(add(p,axis,.018),add(p,axis,.049),.02,bronze,'metal',5);
  }
  const v=add(end,right,s*.286);
  b.pipe([add(v,axis,-.56),add(add(v,axis,-.448),Y,.141),
    add(add(v,axis,-.307),Y,.161),add(add(v,axis,-.216),Y,.095)],.024,seal,'metal',6);
}
export function gunshipBay(b,p){
  for(const s of LR){
    // Fasteners on the frames and access step under each bay, clear of
    // the three windows, antenna and the wing-root pylons.
    for(const z of [-1.918,-1.153,-.393,.367,1.127]){
      for(const y of [-.596,-.365,-.134]){
        b.tube([.998*s,y,z],[1.019*s,y,z],.015,alloy,'metal',5);
      }
    }
    b.pipe([[.891*s,-.604,-1.781],[1.135*s,-.741,-1.716],[1.135*s,-.741,-1.32],[.929*s,-.607,-1.23]],.024,alloy,'metal',6);
    b.box([1.137*s,-.749,-1.506],[.077,.033,.334],seal,'metal');
    for(let i=0;i<5;i++)b.box([1.138*s,-.727,-1.638+.061*i],[.092,.013,.021],p.light,'coat');
    b.tube([s*.816,-.312,-4.11],[s*.816,-.326,-4.237],.038,bronze,'metal',6);
  }
}
