// South-bank maintenance road. The broken line enters high from the left.
// Walkable ground, the skid marks and the snow mesh use the same profile.
import { THREE as T, mulberry32, smooth, clamp } from './core.js';
import { M } from './mats.js';
import { W } from './world.js';
import { Panels } from './motor-kit.js';
import { buildMachinery } from './south-machinery.js';
import { treeMeshes } from './trees.js';
import { addBox } from './physics.js';
import { roadLamp, pulseLamp, signalFace, softAmber } from './repair-lamp.js';

const H=Math.PI/2, coal=0x212c30, steel=0x495459, iron=0x566162, zinc=0x9aa5a7,
  red=0x8b412f, yellow=0xd79735, frost=0xdbe3e5, dark=0x171e21;
const vec=(x,y,z)=>new T.Vector3(x,y,z);
export const ROAD_NOTE=[4.95,31.3], ROAD_SWITCH=[7.6,-9.4], ROAD_TRUCK=[.1,-29.15];
export function southGround(x,z){
  const ramp=6*smooth((z-20)/37);
  const bank=Math.max(0,x-14), lip=smooth((-x-13)/11);
  return ramp*(1-lip)+lip*(-7.8+Math.min(0,(x+25)*.22))
    + Math.min(29,bank*(.85+.25*Math.sin(.21*z)))+
    Math.max(0,z-59)*.5+Math.max(0,-z-51)*.3;
}
function cabinet(b,x,y,z,w,h,d,c){
  b.block(x,y+h*.5,z,w,h,d,c);
  b.block(x,y+h+.032,z,w+.06,.064,d+.055,frost);
  for(let i=-1;i<=1;i+=2)b.block(x+i*(w*.5-.05),y+h*.5,z+d*.5+.012,.066,h,.04,steel);
}
function steelRig(b,x,y,z,w,h,n){
  for(const side of [-1,1]){
    b.block(x+side*w*.5,y+h*.5,z,.15,h,.29,iron);
    for(let i=0;i<n;i++)b.link([x+side*w*.5,y+i*h/n,z],[x-side*w*.5,y+(i+1)*h/n,z],.048,steel,5);
  }
}
function foldedSpan(b,x,y,z,a,len,angle){
  const half=2.54, height=5.65;
  const p=(u,v,w)=>[x+u*Math.cos(a)*Math.cos(angle)-v*Math.cos(a)*Math.sin(angle)+w*Math.sin(a),
    y+u*Math.sin(angle)+v*Math.cos(angle),
    z-u*Math.sin(a)*Math.cos(angle)+v*Math.sin(a)*Math.sin(angle)+w*Math.cos(a)];
  const along=(l0,l1,v,w,r,c)=>b.link(p(l0,v,w),p(l1,v,w),r,c,5);
  const n=Math.max(2,Math.round(len/4.5));
  for(const side of [-1,1]){
    const w=side*half;
    for(const [v,r,c] of [[-.5,.51,iron],[height,.26,steel],[height+.25,.085,frost],[.91,.05,yellow]])
      along(0,len,v,w,r,c);
    along(0,len,.26,.94*side,.115,steel);
    for(let i=0;i<=n;i++){
      const u=i*len/n;
      b.link(p(u,.05,w),p(u,height,w),.148,iron,5);
      if(i<n){
        b.link(p(u,i%2?0:height,w),p(u+len/n,i%2?height:0,w),.159,steel,5);
        b.link(p(u,height,w),p(u+len/n,height,-w),.062,iron);
      }
      if(side===1){
        b.link(p(u,height,w),p(u,height,-w),.166,iron,5);
        b.link(p(u,-.3,w),p(u,-.3,-w),.35,iron,5);
      }
    }
  }
  for(let u=.2;u<len;u+=.88)b.link(p(u,.025,2.1),p(u,.025,-2.1),.22,0x523f32,4);
}
function wreck(b,x,y,z,rz,len,loco){
  const c=Math.cos(rz),s=Math.sin(rz);
  const box=(u,v,w,dx,dy,dz,col)=>b.block(x+u*c-v*s,y+u*s+v*c,z+w,dx,dy,dz,col,0,0,rz);
  box(0,0,0,len,.55,3.13,coal);
  box(0,1.6,0,len-.31,2.83,2.98,loco?0x456757:red);
  box(0,3.08,0,len,.25,3.08,loco?steel:dark);
  for(const side of [-1,1]){
    if(loco){
      box(side*len*.36,2.25,1.508,2.1,1.01,.063,0x0e1c21);
      box(side*len*.36,2.25,1.56,.1,1,.061,iron);
      box(0,1.2,side*1.51,len-.31,.26,.09,0xd59758);
    }
    for(let j=0;j<3;j++){
      const u=side*(len*.5-1-j*1.31);
      b.rod(x+u*c+.77*s,y+u*s-.77*c,z,.51,2.7,coal,H,0,9);
    }
  }
  for(let u=-len*.49;u<len*.49;u+=loco?.34:1.48)
    if(!loco||Math.abs(u)<len*.23)box(u,1.7,1.52,loco?.15:.13,loco?1.6:2.63,.14,loco?coal:0x563d32);
}
function ravine(root,rng){
  const b=new Panels();
  for(const [x,z] of [[-113,12],[-83,17],[-53,22],[-19,27.7],[11.5,32.67]]){
    b.rod(x,3.6,z,2.4,36,0x627075,0,0,8,.77);
    b.block(x,21.05,z,4.2,1.4,8,0x787b72,0,-.165);
    b.block(x,21.8,z,4.4,.2,8.2,frost,0,-.165);
    for(let j=0;j<8;j++)b.rod(x,1.4+j*2.6,z,2.27-.032*j,.13,0x41484b,0,0,8);
  }
  addBox(9.12,-.1,30.3,13.94,25,35,'concrete');
  foldedSpan(b,-143,22.8,7,-.165,91.2,0);
  foldedSpan(b,-53,22.78,22,-.165,13.6,-1.21);
  foldedSpan(b,-19,22.8,27.7,-.165,44,0);
  foldedSpan(b,-37,-8.6,26,-.41,16,.36);
  for(let i=0;i<28;i++){
    const x=-20-rng()*14,z=21+rng()*9;
    b.link([x,-11,z],[x-3+rng()*6,-6+rng()*6,z+3],.095+rng()*.14,iron,5);
  }
  wreck(b,-30,-8.7,30.5,.24,16,true);
  wreck(b,-20,-.8,33.6,.76,11.5,false);
  wreck(b,-42,-7.93,29.7,-.31,12.2,false);
  for(let i=0;i<23;i++){
    const x=-29-rng()*50,z=-55+rng()*122;
    b.rod(x,-10.23,z,1+rng()*3.3,.32,0xb1c4c8,rng()*.2,rng()*.1,6);
  }
  b.build(root,'bridge');
}
function landscape(parent,rng){
  const geo=new T.PlaneGeometry(200,204,130,156);
  geo.rotateX(-H);geo.translate(-24,0,0);
  const p=geo.getAttribute('position'),uv=geo.getAttribute('uv');
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i);
    let y=southGround(x,z);
    if(x<-74)y+=Math.min(48,(-x-74)*1.65+4*Math.sin(z*.072));
    const ridges=smooth((Math.abs(x)-14)/12);
    const lumps=1.52*Math.sin(.31*x+.234*z)+.87*Math.sin(.44*z-.174*x)+rng()*.51;
    y+=ridges*lumps;
    if(x>12.8&&x<15&&z>-15.4&&z<-3.7)y=Math.min(0,y);
    p.setY(i,y-.015);
    uv.setXY(i,x/5.1,z/5.1);
  }
  geo.computeVertexNormals();
  const snow=new T.Mesh(geo,W.mat.snow);snow.receiveShadow=true;parent.add(snow);
  const ice=new T.Mesh(new T.PlaneGeometry(89,197).rotateX(-H),M.ice);
  const iu=ice.geometry.getAttribute('uv');
  for(let i=0;i<iu.count;i++)iu.setXY(i,iu.getX(i)*10,iu.getY(i)*22);
  ice.position.set(-64,-10.19,0);ice.receiveShadow=true;parent.add(ice);
  // Broad wheel ruts, the parallel dark lines and staggered chevrons share a single draw.
  const b=new Panels();
  for(let i=0;i<151;i++){
    const z=-45+i*.69, x=-.29+Math.max(0,z-8)*.082;
    const h=southGround(x,z),a=-Math.atan((southGround(x,z+.3)-southGround(x,z-.3))/.6);
    for(const s of [-1,1]){
      const u=x+s*1.09;
      b.block(u,h-.005,z,.318,.022,.731,0xbac6ce,a,.033,0);
      if(i%4!==0)b.block(u,h+.009,z,.286,.022,.092,0x9bafbb,a,s*.31,0);
    }
  }
  b.build(parent,'ruts');
  const trees=[[],[],[]];
  for(let i=0;i<158;i++){
    const z=rng()*146-73;
    const x=i%4===0?-93-rng()*22:i%4===1&&Math.abs(z)>47?(rng()*22-10):16+rng()*30;
    const y=southGround(x,z)+(x<-74?Math.min(48,(-x-74)*1.65+4*Math.sin(z*.072)):0);
    const s=.55+rng()*.89;
    trees[i%3].push(new T.Matrix4().makeRotationY(rng()*6.28).scale(vec(s,s,s)).setPosition(x,y-1.39,z));
  }
  const forest=treeMeshes(trees,{shadow:true});
  parent.add(forest);
  return forest;
}

// Thin banks of wind-packed snow sit against the *outside* of the solid
// cover. One surface for the whole yard, including all wall contact shading.
function snowAprons(root,cargo,blocks){
  const pos=[],uv=[],shade=[],idx=[];
  const rand=mulberry32(76135);
  function strip(x0,z0,x1,z1,depth,height){
    const dx=x1-x0,dz=z1-z0,L=Math.hypot(dx,dz),n=Math.ceil(L/.34);
    const nx=dz/L,nz=-dx/L,first=pos.length/3,phase=rand()*6.28;
    for(let i=0;i<=n;i++){
      const t=i/n,along=t*L;
      const envelope=smooth(Math.min(1,t*5,(1-t)*5));
      const width=depth*(.78+.16*Math.sin(along*2.4+phase)+.18*rand());
      const peak=height*(.73+.16*Math.cos(along*1.7+phase)+.2*rand())*envelope;
      for(let k=0;k<=4;k++){
        const u=k/4,reach=width*u-.036;
        const x=x0+dx*t+nx*reach,z=z0+dz*t+nz*reach;
        const drift=peak*[.92,1,.69,.29,0][k];
        const y=southGround(x,z)+drift-.029;
        pos.push(x,y,z);uv.push(x/5.1,z/5.1);
        const c=(.56+.44*smooth((u+.03)/.63))*(.97+.03*rand());
        shade.push(c*.98,c*.994,c);
        if(i&&k){
          const j=first+i*5+k;
          idx.push(j-6,j-1,j-5,j-5,j-1,j);
        }
      }
    }
  }
  function edge(x,z,w,d=1.3){
    for(const a of [-1,1]){
      const u=w*.53,v=d*.56;
      strip(x+a*u,z+a*d*.5,x-a*u,z+a*d*.5,a>0?.62:.49,a>0?.18:.134);
      strip(x+a*w*.5,z-a*v,x+a*w*.5,z+a*v,.46,.12);
    }
  }
  for(const [x,z,w,,d] of cargo)edge(x,z,w,d);
  for(const [x,z,w] of blocks)edge(x,z,w,1.02);
  for(const [x,z,d,side] of [[9.09,14.68,12.54,1],[-7.4,-6.65,11.38,-1],
    [-7.54,-33,18.2,-1],[8.04,-37.74,10.04,1],[5.08,-11.47,5,1]]){
    strip(x,z+side*d*.51,x,z-side*d*.51,1.32,.43);
  }
  for(const sign of [-1,1]){
    const x=sign>0?13.87:-12.93;
    for(let z=-46;z<51;z+=7.72){
      if(sign>0&&z>-21&&z<20)continue;
      strip(x,z+3.3+4.9*sign,x,z+3.3-4.9*sign,1.29+rand()*.46,.5+rand()*.21);
    }
    strip(sign*13.89,-21.71,sign*5.41,-21.71+sign*.001,.9,.31);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('color',new T.Float32BufferAttribute(shade,3));
  g.setIndex(idx);g.computeVertexNormals();
  const mat=M.snow.clone();mat.vertexColors=true;
  const o=new T.Mesh(g,mat);o.receiveShadow=true;
  o.name='Packed snow / service road';root.add(o);
  return mat;
}
function crate(b,x,z,w,h=1.04,d=1.3){
  const wood=0x756246,top=southGround(x,z)+h;
  b.block(x,top-h*.52,z,w,h*1.03,d,wood,0,0,0,0,'cloth');
  for(const side of [-1,1]){
    b.block(x+side*(w*.5-.15),top-h*.5,z,.085,h+.03,d+.05,0x474236);
    const face=z+side*(d*.5+.015);
    for(let j=1;j<5;j++)b.block(x,top-j*h/5,face,w-.08,.012,.015,0x473928);
    for(const a of [-1,1]){
      b.block(x+a*(w*.5-.164),top-h*.5,face,.069,h,.054,coal);
      b.block(x+a*(w*.5-.164),top-.25,face+side*.038,.107,.128,.058,iron);
      b.block(x+a*(w*.5-.271),top-.245,face,.057,.119,.029,0xdcc797);
    }
    for(const s of [-1,1]){
      b.block(x,top-h*.5+s*(h*.5-.085),z+side*d/2,w,.12,.095,0x99805a);
      b.link([x-s*(w*.5-.1),top-.14,z+side*(d/2+.016)],[x+s*(w*.5-.1),top-h+.11,z+side*(d/2+.016)],.051,0x8b7856,5);
    }
  }
  b.block(x+.02,top+.044,z,w-.06,.074,d+.02,frost);
  addBox(x-w/2,top-h-.23,z-d/2,x+w/2,top+.07,z+d/2,'wood');
}
function parapet(b,x,z,w){
  const y=southGround(x,z);
  b.block(x,y+.39,z,w,.92,.71,0x737671);
  b.block(x,y+.86,z,w+.06,.082,.77,frost);
  b.block(x,y+.19,z,w+.11,.34,1.06,0x555b5a);
  for(const s of [-1,1]){
    b.block(x+s*(w*.5-.21),y+.51,z+.37,.2,.56,.046,red);
    b.block(x+s*(w*.5-.21),y+.51,z+.406,.205,.16,.035,frost);
  }
  addBox(x-w/2,y-.21,z-.53,x+w/2,y+.9,z+.53,'concrete');
}
function substation(b,x,z,w,d,height,c){
  const y=southGround(x,z), front=z+d/2;
  cabinet(b,x,y-.35,z,w,height+.35,d,c);
  b.block(x,y+.26,z,w+.1,.72,d+.1,steel);
  b.block(x,y+height,z,w+.47,.27,d+.58,iron);
  b.block(x,y+height+.19,z,w+.61,.21,d+.64,frost);
  for(let i=.35;i<w-.05;i+=.31)b.block(x-w/2+i,y+height*.51,front,.034,height*.92,.051,c);
  for(const side of [-1,1]){
    const xw=x+side*(w/2+.001);
    for(let i=.23;i<d;i+=.31)b.block(xw,y+height*.5,z-d/2+i,.044,height-.1,.046,c);
    for(let j=1;j<d-1;j+=2.52){
      const z0=z-d/2+j;
      b.block(xw,y+2.68,z0,.16,1.51,1.86,coal);
      b.block(xw,y+2.68,z0,.17,1.27,1.65,0x3c4d50);
      for(let i=-1;i<=1;i++)b.block(xw,y+2.68,z0+i*.58,.19,1.22,.04,steel);
      b.block(xw,y+2.99,z0,.2,.071,1.71,steel);
      b.block(xw,y+1.91,z0,.39,.082,2.05,frost);
    }
    b.rod(xw,y+height*.49,front+.094,.105,height,iron);
  }
  b.block(x,y+1.31,front+.1,1.68,2.65,.11,coal);
  b.block(x,y+1.28,front+.173,1.41,2.52,.058,iron);
  b.block(x+.48,y+1.14,front+.24,.06,.41,.105,dark);
  for(let i=0;i<6;i++)b.block(x,y+1.69+i*.095,front+.23,.93,.045,.058,coal);
  b.block(x,y+2.75,front+.24,2.38,.14,1.1,zinc);
  addBox(x-w/2,y-1,z-d/2,x+w/2,y+height+.2,front+.14,'metal');
}
function highTension(b){
  for(const x of [-10,11]){
    for(let z=-50;z<=58;z+=18){
      const y=southGround(x,z);
      b.rod(x,y+3.55,z,.133,7.92,0x514339,0,0,8,.78);
      b.block(x,y+7.18,z,2.73,.119,.138,steel);
      b.block(x,y+7.28,z,2.76,.05,.152,frost);
      for(const side of [-1,1]){
        const px=x+side*1.013;
        b.rod(px,y+7.35,z,.085,.38,coal);
        if(z===58)continue;
        const end=southGround(x,z+18);
        const at=t=>[px,y+(end-y)*t+7.49-.86*4*t*(1-t),z+t*18];
        for(let j=0;j<7;j++)b.link(at(j/7),at((j+1)/7),.023,coal,4);
      }
      if(x<0||z>23)addBox(x-.12,y-.25,z-.12,x+.12,y+7.25,z+.12,'wood');
    }
  }
}
function noticeStand(b){
  const [x,z]=ROAD_NOTE,y=southGround(x,z);
  for(const s of [-1,1])b.block(x+s*.86,y+.86,z-.43,.12,2.9,.125,iron);
  b.block(x,y+1.45,z-.4,2.26,1.62,.14,0x80452e);
  b.block(x,y+1.44,z-.28,2.15,1.48,.14,0x444843);
  b.block(x,y+2.35,z-.32,2.64,.091,1.14,iron);
  b.block(x,y+2.419,z-.32,2.67,.1,1.19,frost);
  b.block(x+.39,y+1.15,z-.18,.73,.95,.022,0xffecb0,0,0,-.08);
  for(let i=0;i<16;i++)b.block(x+.39,y+.783+i*.045,z-.166,.48+(i*17%6)*.015,.013,.012,steel,0,0,-.08);
  b.block(x+.39,y+1.59,z-.15,.34,.078,.052,coal);
  b.block(x-.58,y+1.16,z-.15,.66,.91,.21,0x684422);
  for(let i=0;i<3;i++)b.rod(x-.79+i*.2,y+1.46,z-.023,.06,.049,0xffbb55,H,0,9,1,'light');
  for(let i=0;i<8;i++)b.block(x-.58,y+.82+i*.057,z-.03,.5,.034,.067,coal);
  addBox(x-1.16,y-.52,z-.54,x+1.16,y+2.42,z-.15,'metal');
}
// An open, traversable winch house. Only the western and southern walls
// have doorways so the lever is reachable even if the front is suppressed.
function winchHouse(b){
  const wall=(x,y,z,w,h,d,c)=>{
    b.block(x,y,z,w,h,d,c);
    addBox(x-w/2,y-h/2,z-d/2,x+w/2,y+h/2,z+d/2,'metal');
  };
  const base=0x58645f;
  wall(9.5,4.42,-9.5,9.46,.33,9.8,steel);
  b.block(9.5,4.65,-9.5,9.61,.16,9.9,frost);
  wall(9.5,2.2,-14,8.97,4.4,.2,base);
  wall(13.8,2.2,-9.5,.25,4.4,9,base);
  wall(5.2,2.2,-11.47,.23,4.4,5.14,base);
  wall(5.2,2.2,-5.38,.23,4.4,.86,base);
  wall(5.2,3.78,-6.98,.26,1.22,4.13,base);
  wall(11.94,2.2,-5,3.89,4.4,.24,base);
  wall(5.95,2.2,-5,1.63,4.4,.24,base);
  wall(8.37,3.78,-5,3.27,1.24,.26,base);
  for(const x of [5.41,6.69,10.08,13.65]){
    b.block(x,2.16,-4.83,.15,4.32,.15,coal);
    for(let i=0;i<5;i++)b.block(x,.23+i*.48,-4.737,.15,.22,.04,yellow);
  }
  for(const z of [-5.6,-9.5,-13.78])b.block(9.48,4.12,z,8.45,.25,.2,coal);
  addBox(6.51,-.1,-10.86,8.76,2.76,-9.9,'metal');
  addBox(9.88,-.1,-13.11,13.22,2.02,-10.5,'metal');
}

function liftGate(parent,b){
  const gate=new T.Group(),g=new Panels();
  gate.position.set(0,0,-22);parent.add(gate);
  for(const side of [-1,1]){
    const x=side*4.78;
    steelRig(b,x,0,-22,1.19,8.84,6);
    b.block(x,3.1,-22,.73,6.2,1.5,iron);
    b.rod(x,8.72,-22,.64,1.04,coal,H);
    b.rod(x,8.72,-21.47,.5,.08,yellow,H);
    b.rod(x,8.72,-21.405,.23,.104,dark,H);
    addBox(x-.77,-.2,-22.8,x+.77,9,-21.2,'metal');
    const wall=side*10;
    b.block(wall,2.72,-22,10.31,5.7,.46,0x58605b);
    addBox(wall-5.15,-.4,-22.24,wall+5.15,5.62,-21.75,'metal');
    for(let i=5;i<15;i+=.34)b.block(side*i,2.84,-22,.042,5.71,.57,steel);
    b.block(wall,5.67,-22,10.55,.17,.85,frost);
    b.block(wall,1.25,-21.706,10,.24,.047,0x9d572e);
  }
  b.block(0,7.64,-22,10.92,1.41,1.59,coal);
  b.block(0,8.39,-22,10.96,.18,1.69,frost);
  for(let i=0;i<3;i++)b.block(0,6.12+i*.46,-22,8.88,.32,.69,iron);
  g.block(0,2.98,-.373,8.45,6,.33,dark);
  g.block(0,3,.02,8.45,6,.39,0x40504d);
  for(let i=0;i<18;i++)g.block(0,i*.31+.25,.24,8.3,.052,.107,iron);
  for(const s of [-1,1])g.block(s*3.85,2.98,.29,.27,5.91,.15,steel);
  for(let i=0;i<17;i++)g.block(i*.478-3.826,.57,.36,.36,.83,.092,i%2?dark:yellow,0,0,-.46);
  g.build(gate,'south shutter');
  const blocker=addBox(-4.26,0,-22.31,4.26,6,-21.55,'metal');
  return u=>{
    gate.position.y=smooth(u)*5.97;
    blocker.min.y=gate.position.y;
    blocker.max.y=blocker.min.y+6;
  };
}
// The orange pin can be shot to drop a load across the blocking force.
function derrick(root,b){
  const drop=new T.Group(),g=new Panels();
  drop.position.set(-2.1,0,11);root.add(drop);
  for(const x of [-8.4,4.2]){
    steelRig(b,x,0,11,1.04,6.82,6);
    b.block(x,.6,11,1.32,1.26,1.31,0x565c59);
    addBox(x-.64,-.2,10.4,x+.64,6.88,11.6,'metal');
  }
  b.block(-2.1,6.6,11,14,.74,1.45,0xb07c39);
  b.block(-2.1,7.03,11,14.18,.15,1.55,frost);
  b.block(-2.1,6.03,11,1.84,.49,1.36,coal);
  for(const side of [-1,1]){
    b.link([-2.1,5.67,11],[-2.1+side*1.7,4.73,11],.057,coal);
    b.rod(-2.1+side*.4,6.13,11.71,.18,.2,steel,H);
  }
  const pin=new T.Group(),p=new Panels();root.add(pin);
  p.block(-2.1,5.48,11.02,1.04,.91,.83,0xe85b24);
  p.block(-2.1,5.48,11.45,.79,.63,.031,0xff7425,0,0,0,0,'light');
  for(const dx of [-1,1])p.block(-2.1+dx*.148,5.45,11.48,.111,.55,.043,0xffedb0,0,0,dx*.66);
  p.build(pin,'locking pin');
  const hit=addBox(-2.74,4.96,10.36,-1.46,6.04,11.56,'metal');
  for(let i=0;i<3;i++)for(let j=0;j<2;j++){
    const y=3.82+j*.548,z=(i-1)*.62;
    g.rod(0,y,z,.302,5.11,iron,0,H,12);
    for(const s of [-1,1])g.rod(s*2.561,y,z,.249,.023,dark,0,H,12);
  }
  for(const s of [-1,1])for(const d of [-1,1]){
    g.link([s*1.7,3.48,d*.97],[s*1.7,4.795,d*.97],.068,yellow);
    g.link([s*1.7,4.79,0],[s*1.7,4.79,d*.98],.068,yellow);
    g.link([s*1.7,3.48,0],[s*1.7,3.48,d*.98],.068,yellow);
  }
  g.build(drop,'pipe bundle');
  const solid=addBox(-4.71,3.42,10, .48,4.83,12,'metal');
  return {pin,hit,lower(fall){
    const d=3.43*fall;
    drop.position.y=-d;solid.min.y=3.43-d;solid.max.y=4.83-d;
  }};
}
function fuel(root,x,z){
  const g=new T.Group(),b=new Panels();root.add(g);
  const y=southGround(x,z);
  g.position.set(x,y,z);
  for(const s of [-1,1]){
    const px=s*.378;
    b.rod(px,.544,0,.366,1.113,0xb33321,0,0,14);
    for(const dy of [.035,.33,.86,1.091])b.rod(px,dy,0,.384,.052,coal,0,0,14);
    b.rod(px,.6,0,.369,.24,0xd88837,0,0,14);
    b.rod(px,1.125,0,.33,.045,frost,0,0,14);
    b.block(px,.625,.38,.212,.212,.018,dark,0,0,.785);
    b.block(px,.651,.399,.047,.143,.017,yellow);
  }
  b.build(g,'diesel');
  const body=addBox(x-.775,y,z-.395,x+.775,y+1.16,z+.395,'metal');
  return {group:g,body,pos:vec(x,y+.53,z)};
}

export function buildSouthBank(root){
  const b=new Panels(),rng=mulberry32(4625);
  const maps=[],glows=[],lamp=roadLamp(root),dot=softAmber();
  lamp.position.set(-1.74,southGround(-1.74,48.6)-.09,48.6);
  lamp.rotation.y=.11;
  const forest=landscape(root,rng);
  ravine(root,rng);highTension(b);
  const sign=(txt,x,y,z,w,h,c,ink,a=0)=>{
    const mat=signalFace(txt,c,ink,w/h);maps.push(mat.map,mat);
    const m=new T.Mesh(new T.PlaneGeometry(w,h),mat);
    m.position.set(x,y,z);m.rotation.y=a;root.add(m);
  };
  function practical(x,y,z,k=1,c=0xffb664){
    const m=new T.SpriteMaterial({color:c,map:dot,opacity:.52,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
    const halo=new T.Sprite(m);halo.position.set(x,y,z+.14);halo.scale.set(2.84*k,2.13*k,1);root.add(halo);
    glows.push(m);return m;
  }
  const fire=new T.PointLight(0xff6e2a,71,18,1.6);
  fire.position.set(-17.5,2.41,34.2);root.add(fire);
  const lampLight=new T.PointLight(0xffba77,19,9,1.6);
  lampLight.position.set(8.05,3.08,-9);root.add(lampLight);
  // Left-hand crash barriers with the winter road milestones.
  for(let z=-42;z<=57;z+=3.3){
    const y=southGround(-12.9,z);
    b.block(-12.89,y+.33,z,.13,1.53,.15,steel);
    b.link([-12.9,y+.81,z],[-12.9,southGround(-12.9,z+3.3)+.81,z+3.3],.092,iron);
    b.block(-12.87,y+1.02,z,.21,.33,.18,z%2<1?red:frost);
  }
  for(let i=0;i<13;i++){
    const z=-48+i*8.9,y=southGround(14.54,z);
    b.block(14.68,y+1.12,z,1.17,4.04,8.92,0x63655d);
    b.block(14.31,y+1.17,z,.81,4.31,.58,steel);
    b.block(14.29,y+3.16,z,1.24,.19,9.09,frost);
  }
  addBox(-15,-12,-53,-13.28,13,65,'rock','inv');
  addBox(13.98,-2,-53,17,16,65,'rock','inv');
  addBox(-15,1,59.4,17,20,68,'rock','inv');
  addBox(-15,-1,-51,17,9,-48,'rock','inv');
  noticeStand(b);
  const nY=southGround(...ROAD_NOTE);
  sign('14   /   ЮЖНЫЙ ПОСТ',4.95,nY+1.925,31.117,1.9,.35,'#2b3e3e','#ffcf85');
  practical(4.42,nY+1.46,31.295,.52);
  substation(b,11.46,14.68,4.73,12.54,4.92,0x59665e);
  substation(b,-10.12,-6.65,5.44,11.38,5.28,0x7f4a3b);
  substation(b,-10.36,-33,5.63,18.2,6.43,0x40545b);
  substation(b,10.87,-37.74,5.67,10.04,4.6,0x736750);
  winchHouse(b);
  sign('ЮГ   /   07',8.43,3.81,-4.783,2.65,.792,'#8b351f','#ffddaa');
  const machinery=buildMachinery(root,b,sign,practical);
  const cargo=[[-9,28,3.24,1.41,1.85],[-5.36,20.3,2.44],[6,16.1,2.24,1.45],[1.53,5.19,2.31,.88],[-4.65,1.02,1.56,1.39],[-8.41,4.83,1.94],[11.75,-2.84,2.65],[2.17,-14.76,2.14,1.48],[-8.92,-15.9,1.67],[-5.79,-26.5,1.9],[-5.28,-36.9,1.94],[5.51,-32.44,2.12,1.24]];
  for(const item of cargo)crate(b,...item);
  const blocks=[[.61,24.44,4.12],[8,21.81,2.53],[-10,16.5,2.22],[-2.71,7.18,3.11],[5.37,1.22,3.14],[-5.22,-5.88,2.48],[.2,-8.52,2.61],[-4.22,-17.36,2.48],[-.35,-26.94,2.46],[9.3,-29.66,3.13]];
  for(const item of blocks)parapet(b,...item);
  maps.push(snowAprons(root,cargo,blocks));
  const cable=derrick(root,b);
  let open=0;
  const move=liftGate(root,b);
  const raise=u=>{open=u;move(u);};
  sign('07   ·   ЗИМНИК',0,7.63,-21.13,5.8,1.12,'#3a494f','#ffd9a0');
  for(const s of [-1,1]){
    b.block(s*4.68,6.53,-21.16,.7,.42,.41,coal);
    b.block(s*4.68,6.52,-20.91,.53,.23,.13,0xffb258,0,0,0,0,'light');
    practical(s*4.68,6.54,-20.84,1.16);
    b.block(11.44+s*.45,4.02,21,.79,.86,.081,0xa98458,0,0,0,0,'light');
    for(let i=0;i<4;i++){
      b.block(-10.28+s*(i*.36+.18),3.83,-.899,.32,.81,.076,0x98805e,0,0,0,0,'light');
    }
  }
  // Off the ice, the road bends around a bank of rock.
  for(let i=0;i<17;i++){
    if(i>5&&i<11)continue;
    b.rod(-15+i*1.9,1.19,-52-rng()*7,3.74,2+rng()*5,0x646864,.21*rng(),-.19,7,.65);
  }
  b.build(root,'service yard');
  const tanks=[fuel(root,-5.51,15.59),fuel(root,7.88,2.16),fuel(root,-5.69,-13.89),fuel(root,4.55,-30.74)];
  return {raise,cable,tanks,refresh(player,t,leverPos){
    pulseLamp(t);
    fire.intensity=79+21*Math.sin(13*t)+9*Math.cos(18*t);
    forest.userData.refresh(player.x,player.z);
    machinery.update(t,leverPos,open);
  },dispose(){
    machinery.dispose();
    lamp.removeFromParent();forest.removeFromParent();
    forest.traverse(o=>{if(o.isInstancedMesh)o.dispose();});
    dot.dispose();for(const obj of [...maps,...glows])obj.dispose();
    root.traverse(o=>{if(o.isMesh)o.geometry.dispose();});
  }};
}
