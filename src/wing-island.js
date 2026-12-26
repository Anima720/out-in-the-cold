import { THREE as T, mulberry32 } from './core.js';
import { LR, X, Y, Z, add, mid, ink, seal, rim, nickel } from './airframe-kit.js';
import { billboards } from './wing-fx.js';
import { stencil27 } from './wing-kit.js';
import { frame, escorts, hullDetails, cabinLights } from './wing-hull.js';

const steel=0x718795,gray=0x9aadb2,light=0xc8d2d1,amber=0xffad5b,ice=0x83eaff;
const cool=0x53849b,warm=0xce975c;

// Wind screens are recessed behind a projecting catwalk. Unlit mullions
// split the strips of warm cabin light and the blue intake louvers.
function lookout(b,rnd,lamps){
  function rail(a,d){
    for(let j=0;j<=10;j++){
      const p=mid(a,d,j/10);
      b.tube(p,add(p,Y,.867),.028,gray,'metal',4);
    }
    for(const y of [.48,.864])b.tube(add(a,Y,y),add(d,Y,y),.025,light,'metal',5);
  }
  for(const [y,w,d,off] of [[6.2,11.5,33,-.7],[9.47,12.31,28,-1.3],[14.02,12.1,24.1,-3.89],[17.11,9.4,15.1,-6.2]]){
    const span=w/2,len=d/2,z=32+off;
    const floor=y-.066;
    b.box([22,floor-.103,z],[w+2.14,.198,d+1.92],steel);
    for(const s of LR){
      const x=22+s*span;
      rail([x+s,floor,z-len-.946],[x+s,floor,z+len+.946]);
      rail([21-span,floor,z+(len+.946)*s],[23+span,floor,z+(len+.946)*s]);
      for(let j=0;j<10;j++){
        const a=z-len+(j+.5)*d/10;
        const c=rnd()<.3?0x153342:rnd()<.43?cool:warm;
        b.box([x+s*.019,y+.914,a],[.047,1.042,d/10-.196],c,'bridge');
        b.box([x+s*.051,y+.913,a],[.051,1.04,.081],seal);
        b.box([x+s*.081,y+1.431,a],[.121,.089,d/10-.174],rim);
        if(!(j%2)){
          b.tube([x+s*.948,floor-.147,a],[x-s*.59,floor-1.046,a],.086,steel,'coat',5);
          b.box([x+s*.858,y-.24,a],[.31,.156,.66],seal);
          b.box([x+s*.995,y-.242,a],[.035,.095,.57],j%4?0xaceaff:0xffc27d,'lit');
        }
      }
      for(let j=0;j<5;j++){
        const p=[22-span+(j+.5)*w/5,y+.928,z+(len+.041)*s];
        b.box(p,[w/5-.173,1.021,.08],rnd()<.28?cool:warm,'bridge');
        b.box(add(p,Z,.089*s),[.072,1.034,.131],seal);
      }
      if(y>8){
        const p=[x+s*1.08,y+.33,z-len-.98];
        b.tube(add(p,Y,-.487),p,.106,rim,'metal');
        b.pad(p,[.73,.614,.591],.067,steel);
        for(const side of LR)b.box(add(p,[.174*side,0,-.331]),[.289,.462,.087],0xffefcd,'lit');
        lamps.push([add(p,Z,-.436),4.91,0xffc37d,.719]);
      }
    }
  }
  // Service vents, fire reels and coded lockers at the island's base.
  for(const z of [21.192,29.166,37.172,44.411]){
    b.box([17.092,1.422,z],[.372,2.67,1.661],0x344a57);
    for(let i=0;i<12;i++)b.box([16.899,.264+.207*i,z],[.107,.071,1.51],rim,'coat',[0,0,.342]);
    b.box([16.859,1.182,z+1.229],[.631,1.957,.721],0xa53f27);
    b.ring([16.536,1.331,z+1.24],X,.252,.041,light,'coat',12);
    for(const d of LR)b.box([16.489,1.331,z+1.24],[.046,.051,.582],nickel,'metal',[.754*d,0,0]);
  }
  for(const z of [19.116,31.672,41.388])lamps.push([[16.725,2.645,z],2.93,0xffbd69,.677]);
  for(const y of [2.975,5.724]){
    b.tube([17.348,y,6.443],[17.348,y+1.647,16.032],.032,gray,'metal',5);
    b.box([17.348,y+.372,6.41],[.113,.132,.137],amber,'lit');
  }
  for(const s of LR){
    for(let i=0;i<6;i++){
      const z=20.648+i*3.376;
      b.box([21.71+s*4.676,12.376,z],[.136,1.324,2.338],0x344856);
      for(let j=0;j<5;j++)b.box([21.71+s*4.747,11.923+j*.216,z],[.119,.062,2.241],steel);
    }
    b.tube([21.71+s*4.888,13.326,19.6],[21.71+s*4.888,13.326,38.75],.081,light);
    for(const z of [22.63,29.394,36.055]){
      b.tube([21.71+s*4.827,11.293,z],[21.71+s*4.827,13.763,z],.089,gray);
    }
  }
  for(let j=0;j<7;j++){
    const h=21.084+.736*j,w=2.82-.193*j;
    b.tube([22-w,h,33.798],[22+w,h,33.798],.061,rim,'metal',5);
    for(const s of LR)b.tube([22+s*w,h,33.794],[22+s*(w-.193),h+.739,33.794],.084,steel,'coat',6);
  }
  for(const s of LR){
    b.tube([22,35.723,34],[22+6.744*s,18.012,28.17],.028,seal,'metal',4);
    b.tube([22,35.094,34],[22+4.417*s,17.291,42.936],.024,steel,'metal',4);
    b.box([22+2.224*s,21.89,31.31],[2.681,3.18,.32],seal,'coat',[-.149,.196*s,0]);
    b.box([22+2.224*s,21.886,31.104],[2.445,2.949,.137],0x596975,'coat',[-.149,.196*s,0]);
    b.ball([22+s*2.817,24.06,33.371],[.597,.852,.597],light);
    b.tube([22+2.814*s,21.944,33.37],[22+2.814*s,23.924,33.37],.143,steel);
    b.tube([22+s*1.26,16.7,25],[22+s*2.628,32.131,23.09],.06,light,'metal',5,.021);
  }
}

function safety(b,outline,lamps){
  for(let i=1;i<outline.length;i++){
    const a=outline[i-1],d=outline[i];
    for(const s of LR){
      const x=s<0?1:2,n=Math.ceil((d[0]-a[0])/6);
      const point=(u,h,dist)=>[a[x]+(d[x]-a[x])*u+s*dist,h,a[0]+(d[0]-a[0])*u];
      const yaw=Math.atan2(d[x]-a[x],d[0]-a[0]);
      for(let j=0;j<n;j++){
        const u=(j+.5)/n,p=point(u,-1.379,.054);
        b.box(p,[.233,.671,2.856],0x202f3c,'coat',[0,yaw,0]);
        b.box(add(p,X,s*.143),[.128,.314,2.29],j%3?0x5b8597:0xd0a064,'bridge',[0,yaw,0]);
        const root=frame(a,d,s,u,-4.759);
        b.tube(point(u,-1.944,-.71),root,.129,steel,'coat',6);
        b.tube(point(u,-1.944,-2.48),root,.085,rim,'coat',5);
        const q=point(j/n,.044,.627);
        lamps.push([q,2.527,j%3?ice:amber,.791]);
        if(j%2===0)lamps.push([add(p,X,s*.264),5.69,j%3?ice:amber,.463]);
      }
      for(const y of [-.827,-1.886])b.tube(point(0,y,.061),point(1,y,.061),.071,railColor(y),'coat',6);
    }
  }
  stencil27(b,[0,-1.333,-104.112],[-1,0,0],Y,1.193,light);
  for(const s of LR){
    for(let j=0;j<12;j++){
      const x=1.453+j*.971;
      b.box([s*x,-.373,-104.133],[.433,.183,.272],j%3?0x8df7ff:0xff6f3a,'lit');
      if(j%2===0)lamps.push([[s*x,-.371,-104.354],4.231,j%3?ice:amber,.921]);
    }
    for(let j=0;j<25;j++){
      const z=-7.9-j*3.95;
      lamps.push([[s*.829,.076,z],1.496,j%4?ice:amber,.491]);
    }
  }
  for(const [x,z,k] of escorts){
    const p=(a,y,c)=>[x+a*k,-16+y*k,z+c*k];
    for(const s of LR){
      b.box(p(s*5.333,12.067,-13),[.16,.574,14.63],warm,'bridge');
      b.box(p(s*3.916,24.45,-7),[.133,.282,.25],s<0?0xff4343:0x43ff86,'lit');
      for(let j=0;j<5;j++)b.box(p(s*5.482,12.067,-19+j*3),[.122,.623,.23],seal);
      b.tube(p(0,24,-7),p(s*5,5.291,24),.042,rim,'coat',5);
      lamps.push([p(s*4.2,24.43,-7),5.48,s<0?0xff4121:0x38ff78,.973]);
    }
    b.ball(p(0,6.808,-34),[2.87,1.74,3.26],gray);
    b.tube(p(0,7.03,-35),p(0,8.766,-42.8),.196,steel,'coat',8,.115);
    lamps.push([p(0,13.82,-17),10.28,amber,.78]);
  }
}
function railColor(y){return y<-1?0x313d45:0x91a4b1;}

export function island(kit,group,camera,b,outline){
  const lamps=[],q=new T.Vector3();
  kit.mats.bridge=cabinLights(kit);
  hullDetails(b,outline,lamps);
  lookout(b,mulberry32(2821),lamps);
  safety(b,outline,lamps);
  const lit=billboards(kit,group,camera,lamps.length+16,true);
  const beacons=[[22,35.87,34],[23,28.09,42],[21,23.084,24],[-9.486,1.489,10.992],[13.974,1.489,11.324]];
  return t=>{
    lit.begin();
    for(const [p,size,c,a] of lamps)lit.add(q.fromArray(p),size,a,c);
    const flash=Math.pow(.5+.5*Math.sin(t*5.99),11);
    for(const [i,p] of beacons.entries()){
      lit.add(q.fromArray(p),i<3?7.783:1.946,.167+.812*flash,i<3?0xff3315:0xff961f);
    }
    lit.end();
  };
}
