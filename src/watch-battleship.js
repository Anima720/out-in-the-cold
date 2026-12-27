// Hull 27. The waterline is y=0, bow -Z and starboard +X, in metres.
// Weather, sea motion and muzzle effects belong to the director. This rig
// owns only ship-relative movement so it can also be posed at a still time.
import {THREE as T,V3,mulberry32,smooth} from './core.js';
import {Skin,mount,LR,TAU,X,Y,Z,mid,add,sub,unit,ink,seal,rim,nickel} from './airframe-kit.js';
import {stencil27} from './wing-kit.js';

const grey=0x8495a0,steel=0x586977,pale=0xb3bfc4,edge=0x9caeb6,slate=0x384b59;
const lead=0x24323e,black=0x111922,ochre=0xd1af72;
const forward=[0,0,-1],deck=7.7;
const line=(b,p,q,r=.04,c=edge)=>b.tube(p,q,r,c,'coat',5,r,false);
function mast(b,x,z,y,h,r,c=grey,R=r,n=12){
  b.tube([x,y,z],[x,y+h,z],r,c,'coat',n,R);
}

// Painted plate and salt-bleached, staggered teak strips. Generate these
// locally to keep the cutaway independent of the station's texture cache.
function finishes(kit){
  const n=256,rnd=mulberry32(9337);
  function map(decking){
    const data=new Uint8Array(n*n*4);
    const marks=Array.from({length:n},()=>rnd());
    for(let y=0,k=0;y<n;y++)for(let x=0;x<n;x++,k+=4){
      const row=x>>3,joint=(y+Math.floor(85*marks[row]))%128;
      const seam=(x%8===0?.73:joint===0?.69:1);
      const stain=Math.max(0,marks[x]-.69)*Math.pow(.5+.5*Math.cos(.02454*y+marks[x]*22),3);
      const v=decking?(179+marks[row]*42+marks[x]*13+rnd()*19)*seam:
        218+Math.sin(x*.1718)*Math.cos(y*.1227)*6+rnd()*28;
      const rust=decking?0:stain*228;
      data[k]=Math.min(255,v-.21*rust);data[k+1]=Math.min(255,v-.7*rust);
      data[k+2]=Math.min(255,v-rust);data[k+3]=255;
    }
    const tex=kit.own(new T.DataTexture(data,n,n));
    tex.wrapS=tex.wrapT=T.RepeatWrapping;
    tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;
    tex.magFilter=T.LinearFilter;tex.anisotropy=4;tex.needsUpdate=true;
    return tex;
  }
  const material=opts=>kit.own(new T.MeshStandardMaterial({vertexColors:true,...opts}));
  kit.mats.planking=material({map:map(true),roughness:.69,metalness:.07});
  kit.mats.strake=material({map:map(false),roughness:.58,metalness:.32});
  kit.mats.wheelhouse=kit.own(new T.MeshBasicMaterial({vertexColors:true}));
  kit.mats.contact=kit.own(new T.MeshBasicMaterial({
    map:kit.glow,color:0x101820,transparent:true,depthWrite:false,
    opacity:.94,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
  }));
}

function railing(b,a,c,spacing=2.55,h=1.03){
  const count=Math.ceil(Math.hypot(...sub(c,a))/spacing);
  for(const y of [h*.49,h])line(b,add(a,Y,y),add(c,Y,y),.026,edge);
  for(let i=0;i<count;i++){
    const p=mid(a,c,i/count);
    line(b,p,add(p,Y,h+.024),.038,grey);
  }
}
function ladder(b,x,y,z,h){
  for(const d of LR)line(b,[x,y,z+d*.326],[x,y+h+.34,z+d*.326],.042,pale);
  for(let j=.23;j<h;j+=.334)line(b,[x,y+j,z-.327],[x,y+j,z+.327],.032,edge);
}
// Convex armour belts. The independent lower and upper outlines give
// turret faces their oblique glacis and let the tower narrow in steps.
function belt(b,lower,upper,paint=grey,roof=steel){
  const center=pts=>pts.reduce((p,q)=>add(p,q,1/pts.length),[0,0,0]);
  const base=center(lower),cap=center(upper);
  for(let i=0;i<lower.length;i++){
    const j=(i+1)%lower.length;
    b.quad(lower[i],lower[j],upper[j],upper[i],Array.isArray(paint)?paint[i]:paint,'coat',sub(mid(lower[i],lower[j]),base));
    b.patch([cap,upper[i],upper[j]],roof,'coat',Y);
    b.patch([base,lower[j],lower[i]],slate,'coat',[0,-1,0]);
  }
}
function outline(x,y,z,w,d,ch){
  return [[-w+ch,-d],[w-ch,-d],[w,-d+ch],[w,d-ch],[w-ch,d],[-w+ch,d],[-w,d-ch],[-w,-d+ch]]
    .map(([u,v])=>[x+u,y,z+v]);
}
function casing(b,x,y,z,w,d,h,ch,c=grey,roof=steel,taper=0){
  belt(b,outline(x,y,z,w,d,ch),outline(x,y+h,z,w-taper,d-taper,ch),c,roof);
}
function deckRail(b,x,y,z,w,d,ch){
  const loop=outline(x,y,z,w,d,ch);
  loop.forEach((p,i)=>railing(b,p,loop[(i+1)%loop.length]));
}

// [longitudinal station, deck half-beam, waterline half-beam, sheer].
// The stem rakes aft below the forecastle. The stern terminates in a
// transom, with the bottom of the counter curling under it.
const frames=[
  [-122,.14,.05,10.65],[-117,2.45,1.36,10.22],[-111,4.91,3.29,9.72],
  [-103,7.63,5.84,9.18],[-94,10.12,8.25,8.63],[-84,12.55,10.82,8.12],
  [-73,14.37,13.44,7.74],[-58,15.93,15.29,deck],[-40,16.89,16.47,deck],
  [-19,17.3,17.05,deck],[25,17.3,17.05,deck],[47,16.93,16.7,deck],
  [66,15.89,15.84,deck],[82,14.49,14.27,7.58],[98,12.35,11.49,7.43],
  [109,10.49,9.36,7.39],[117,8.3,7.26,7.38],[121,5.54,4.58,7.37],[122,3.68,3.36,7.37]
];
function station(z){
  let i=1;
  while(i<frames.length-1&&frames[i][0]<z)i++;
  const a=frames[i-1],c=frames[i],k=(z-a[0])/(c[0]-a[0]);
  return a.map((v,j)=>v+(c[j]-v)*k);
}
const top=z=>station(z)[3];
function frame([z,w,wl,y],s){
  const bow=smooth((-z-91)/31),stern=smooth((z-91)/31);
  const p=(d,h,k)=>[d*s,h,z+(4.56*bow-1.82*stern)*k];
  return [p(w,y,0),p(w-.035,y-.33,.05),p(.49*w+.51*wl,4.31,.61),
    p(wl,.95,.91),p(wl,-.86,1.02),p(wl*.96,-4.82,1.47),
    p(wl*.74,-8.16,2.1),p(wl*.47,-9.34,2.39),p(0,-9.6,2.42)];
}
function hull(b){
  const palette=[slate,grey,0x697f8f,0x202931,0x823b34,0x69342f,0x4d302d,0x372d2d];
  for(const s of LR){
    const outward=[s,0,0];
    for(let i=1;i<frames.length;i++){
      const a=frame(frames[i-1],s),c=frame(frames[i],s);
      const da=[0,a[0][1],a[0][2]],dc=[0,c[0][1],c[0][2]];
      b.quad(da,dc,c[0],a[0],0xb2a18a,'planking',Y,[da,dc,c[0],a[0]].map(p=>[p[0]/6.4,p[2]/13]));
      for(let j=0;j<palette.length;j++){
        const pts=[a[j],c[j],c[j+1],a[j+1]];
        b.patch(pts,palette[j],'strake',outward,pts.map(p=>[p[2]/8,p[1]/6]));
        if(i===1||i===frames.length-1){
          const e=i===1?a:c;
          b.quad([0,e[j][1],e[j][2]],e[j],e[j+1],[0,e[j+1][1],e[j+1][2]],palette[j],'coat',i===1?forward:Z);
        }
      }
      const p=a[0],q=c[0],len=q[2]-p[2],yaw=Math.atan2(q[0]-p[0],len);
      line(b,p,q,.107,steel);line(b,a[2],c[2],.047,slate);
      railing(b,p,q);
      const count=Math.ceil(len/4.8);
      for(let k=0;k<count;k++){
        const u=(k+.48)/count;
        const edge=mid(p,q,u),below=mid(a[2],c[2],u);
        const hole=add(mid(edge,below,.281),outward,.048);
        b.box(hole,[.16,.28,.68],lead,'coat',[0,yaw,0]);
        b.box(add(hole,Y,.19),[.226,.077,.88],nickel,'coat',[0,yaw,0]);
        if(i>5&&i<15){
          const v=add(mid(edge,below,.573),outward,.063);
          b.tube(v,add(v,outward,.097),.219,ink,'coat',10);
          b.ring(add(v,outward,.09),X,.218,.032,rim,'metal',10);
        }
      }
      for(let j=1;j<=2;j++){
        line(b,add(a[j],outward,.014),add(a[j+1],outward,.014),.025,steel);
      }
    }
    // Bow numbers lie along the actual sloping plating, clear of the hawse.
    const a=frame(frames[4],s),c=frame(frames[5],s);
    const along=unit(sub(c[2],a[2])),up=unit(sub(mid(a[0],c[0]),mid(a[2],c[2])));
    stencil27(b,add(mid(mid(a[0],c[0]),mid(a[2],c[2]),.73),outward,.17),
      along.map(v=>-s*v),up,3.19,0xe2e5dd);
    const hawse=[s*6.76,6.29,-105.2];
    b.tube(add(hawse,X,-s*.89),hawse,.94,lead,'coat',14);
    b.ring(hawse,X,.94,.142,steel,'metal',16);
    line(b,hawse,add(hawse,[.38*s,-2.64,.23]),.224,ink);
    for(const d of LR){
      const foot=add(hawse,[.38*s,-2.64,.23]);
      b.tube(foot,add(foot,[.39*s,.41,d*1.26]),.245,ink,'metal',6);
      b.tube(add(foot,[.39*s,.41,d*1.26]),add(foot,[.32*s,1.55,d*1.48]),.413,slate,'metal',5,.046);
    }
  }
  for(const z of [-122,122]){
    const [,w,,y]=station(z);
    railing(b,[-w,y,z],[w,y,z]);
  }
}

function forecastle(b){
  for(const s of LR){
    // Chocks, bitts and twin mooring capstans. Each alternating oval
    // is in a different plane so that the chain reads in a low fly-by.
    for(const z of [-111,-99,-87,-78,84,97,111,118]){
      const [,w,,y]=station(z),x=s*(w-1.29);
      b.box([x,y+.146,z],[1.34,.31,2.44],slate);
      for(const d of LR){
        mast(b,x,z+d*.59,y+.24,.72,.32,lead);
        mast(b,x,z+d*.59,y+.94,.123,.42,steel);
      }
    }
    for(const z of [-96,-83,104]){
      const x=s*3.51,y=top(z);
      for(const [dy,r,h,c] of [[0,1.41,.22,slate],[.22,1.09,.36,steel],[.58,.84,.65,lead],[1.21,1.04,.156,grey],[1.366,.42,.113,rim]])
        mast(b,x,z,y+dy,h,r,c,r,20);
    }
    for(let i=0;i<65;i++){
      const z=-108.85+i*.389,x=s*(2.87+i*.022),y=top(z)+.192;
      const row=[];
      for(let k=0;k<=8;k++){
        const a=TAU*k/8,d=.154*Math.cos(a);
        row.push([x+(i%2?d:0),y+(i%2?0:d),z+.299*Math.sin(a)]);
      }
      b.pipe(row,.064,i%2?lead:slate,'metal',5);
      if(i%11===0)b.box([x,y-.108,z],[.554,.197,.344],steel);
    }
    for(const z of [-82,-73,-55,54,75,87,99]){
      const [,w,,y]=station(z),x=s*(w-3.27);
      b.box([x,y+.226,z],[1.97,.45,2.45],steel);
      b.box([x,y+.495,z],[2.06,.139,2.57],grey);
      for(const d of LR)b.box([x+d*.66,y+.593,z],[.123,.074,2.04],edge);
    }
  }
  for(const z of [-119,120]){
    const y=top(z);
    mast(b,0,z,y,6.33,.093,grey,.059,7);
    b.ball([0,y+6.34,z],.108,0xffdf92,'lit');
    for(const s of LR)line(b,[0,y+4.91,z],[s*1.59,y,z+(z>0?-2:2)],.016,lead);
  }
}

// All three turrets share the machined barrel packet. The blast bag and
// trunnion rotate in elevation but stay put as the gun slides into recoil.
const length=18.8;
function battery(kit,root,b){
  const yaw=mount(root,'A • 406 mm',[0,11.8,-65]);
  const shell=new Skin();
  mast(shell,0,0,-2.55,.49,6.43,lead,6.43,40);
  belt(shell,outline(0,-2.25,.72,7.54,7.66,1.27),outline(0,2.77,1.43,6.89,6.76,1.31),
    [steel,grey,grey,grey,steel,grey,grey,grey],steel);
  casing(shell,0,2.77,1.43,6.96,6.82,.17,1.31,edge,grey);
  for(const s of LR){
    // Flush service panel and steps on the inclined outer armour.
    const face=(y,z,d=.034)=>[s*(7.54-(y+2.25)*.12948+d),y,z];
    const side=[0,0,.12876*s];
    shell.box(face(.167,-.924,.027),[.082,2.263,1.66],slate,'coat',side);
    shell.box(face(.167,-.924,.094),[.123,2.117,1.531],grey,'coat',side);
    for(const y of [-.753,.146,1.037]){
      shell.box(face(y,-1.711,.161),[.083,.117,.441],steel,'metal',side);
      line(shell,face(y-.151,-1.713,.205),face(y+.151,-1.713,.205),.068,edge);
    }
    for(let i=0;i<4;i++)
      shell.box(face(.496+i*.132,-.857,.171),[.117,.073,1.083],steel,'coat',side);
    shell.ring(face(-.217,-.39,.227),[s,0,0],.185,.038,pale,'metal',12);
    shell.tube(face(-.217,-.39,.093),face(-.217,-.39,.239),.062,steel,'metal',8);
    for(const y of [-1.82,2.379]){
      for(let j=0;j<10;j++){
        const z=-3.21+j*.861;
        shell.tube(face(y,z),face(y,z,.107),.069,j%3?steel:edge,'metal',6);
      }
    }
    // A short armoured drip shield with an amber inspection slit.
    shell.box(face(1.761,-.95,.067),[.22,.319,1.084],slate,'coat',side);
    shell.box(face(1.792,-.95,.182),[.085,.109,.79],0xffb462,'lit',side);
    shell.box(face(1.987,-.95,.219),[.62,.134,1.267],edge,'coat',side);
    const x=s*6.9;
    // Rangefinder end boxes, armoured shutters and recessed glass.
    casing(shell,x,.17,3.61,1.61,1.32,1.95,.36,grey,steel,.17);
    shell.box([x+s*.89,1.2,2.314],[1.06,.58,.24],lead);
    shell.box([x+s*.89,1.22,2.154],[.68,.24,.11],0x406073,'metal');
    shell.box([x+s*.89,1.53,2.105],[1.12,.118,.57],edge);
    for(const z of [-2.8,1.37,5.87]){
      line(shell,[s*7.55,-2.24,z],[s*6.9,2.75,z],.055,steel);
    }
    for(const z of [1.13,1.97]){
      line(shell,[s*7.63,-1.58,z],[s*7.04,2.46,z],.057,steel);
    }
    for(let k=0;k<10;k++)mast(shell,s*6.14,k*1.19-4,2.94,.094,.094,steel,.094,6);
    railing(shell,[s*6.53,2.94,.63],[s*6.53,2.94,6.88],1.8,.8);
    mast(shell,s*4.18,4.82,2.94,.24,.85,lead,.85,16);
    mast(shell,s*4.18,4.82,3.16,.17,.88,grey,.71,16);
    shell.pipe([[s*4.18,3.3,4.51],[s*4.18,3.48,4.51],[s*4.18,3.48,5.07],[s*4.18,3.3,5.07]],.052,steel);
    for(const z of [-3.5,-2.3,-1.1])shell.box([s*5.12,2.965,z],[1.08,.084,.94],steel);
    for(const y of [-1.51,-.95,-.39,.17,.73,1.29,1.85,2.41]){
      const a=s*(7.65-.128*(y+2.25));
      line(shell,[a,y,1.13],[a,y,1.97],.056,pale);
    }
  }
  casing(shell,0,2.94,3.56,1.42,1.06,.74,.28,grey,edge,.17);
  shell.box([0,3.37,2.536],[1.51,.31,.14],black);
  railing(shell,[-5.5,2.94,7.92],[5.5,2.94,7.92],2,.8);
  const boots=new Skin(),barrel=new Skin(),guns=[];
  boots.lathe([0,0,0],forward,[[.24,1.34],[2,1.28],[2.18,1.11],[2.41,1.18],[2.6,.95],[2.81,1.03],[3.06,.81],[3.28,.84],[3.37,.67]],
    [lead,seal,slate,seal,slate,lead,slate,rim],'rubber',20);
  barrel.lathe([0,0,0],forward,[[.2,.71],[3.59,.71],[3.74,.631],[7.66,.6],[7.79,.534],
    [11.45,.5],[11.65,.46],[17.92,.348],[18.04,.371],[18.71,.371],[length,.354],[length,.203],[18.49,.203],[16.77,.203],[16.77,0]],
    [steel,edge,slate,rim,steel,edge,grey,slate,lead,rim,pale,slate,black,ink],'metal',24);
  for(const x of [-3.18,0,3.18]){
    // Gun ports follow the rake of the frontal armour.
    shell.box([x,.25,-6.174],[2.82,4.15,.18],black,'coat',[.3104,0,0]);
    shell.box([x,2.36,-5.62],[2.96,.17,.59],edge);
    for(const s of LR){
      const p=[x+1.42*s,2.31,-5.599];
      line(shell,p,add(p,[0,-4.04,-1.296]),.064,rim);
    }
    const pitch=mount(yaw,'Trunnion',[x,0,-4.62]);
    if(guns.length){
      for(const child of guns[0].pitch.children)pitch.add(child.clone());
    }else{
      kit.finish(boots,pitch,true);
      kit.finish(barrel,mount(pitch,'Recoil'),true);
    }
    pitch.rotation.x=.205;
    guns.push({pitch,slide:pitch.getObjectByName('Recoil')});
  }
  kit.finish(shell,yaw,true);
  for(const [name,y,z,angle] of [['A',11.8,-65,-1.145],['B',15.4,-40,-1.108],['X',11.8,65,-1.853]]){
    const node=name==='A'?yaw:yaw.clone();
    if(node!==yaw)root.add(node);
    node.position.set(0,y,z);node.rotation.y=angle;node.name=name+' • 406 mm';
    const h=y-deck-2.42;
    mast(b,0,z,deck-.21,h+.21,6.81,steel,6.81,40);
    mast(b,0,z,deck+h-.37,.27,6.98,edge,6.98,40);
    mast(b,0,z,deck,.34,7.24,slate,6.97,40);
    for(let i=0;i<24;i++){
      const a=i*TAU/24,x=Math.sin(a),u=Math.cos(a);
      line(b,[x*6.81,deck,z+u*6.81],[x*6.81,deck+h-.35,z+u*6.81],.058,slate);
      mast(b,x*7.16,z+u*7.16,deck+.07,.24,.106,steel,.106,6);
    }
    // Broken safety circle follows the sheer of the deck. Paint only
    // the exposed sectors, keeping the maintenance access lane open.
    for(let i=0;i<56;i++){
      const a=i*TAU/56;
      if(Math.abs(Math.sin(a))<.52)continue;
      const point=(r,t)=>{
        const q=z+Math.cos(t)*r;
        return [Math.sin(t)*r,top(q)+.034,q];
      };
      b.quad(point(8.28,a),point(8.28,a+.078),point(8.44,a+.078),point(8.44,a),
        i%4?0xc8a363:0x8c806a,'coat',Y);
    }
    if(name==='B'){
      mast(b,0,z,deck+2.43,.24,6.94,slate,6.94,40);
      mast(b,0,z,deck+2.67,.12,6.95,edge,6.95,40);
    }
    for(const s of LR)ladder(b,7.04*s,deck,z,h);
  }
  return t=>{
    const k=smooth(t/.86);
    yaw.rotation.y=-1.044-.101*k;
    guns.forEach(({pitch,slide},i)=>{
      const dt=t-(.95+.32*i);
      const kick=smooth(dt/.103)*(1-smooth((dt-.11)/.59));
      pitch.rotation.x=.15+.055*k+.009*kick;
      slide.position.z=1.14*kick;
    });
    root.updateWorldMatrix(true,true);
    return guns.map(({slide})=>({
      pos:V3(0,0,-length).applyMatrix4(slide.matrixWorld),
      dir:V3(0,0,-1).transformDirection(slide.matrixWorld)
    }));
  };
}

export function battleship(kit,scene){
  finishes(kit);
  const root=mount(scene,'27 • battleship');
  const fixed=new Skin();
  hull(fixed);forecastle(fixed);
  const salvo=battery(kit,root,fixed);
  bridge(fixed,kit,root);
  sideBattery(fixed);serviceDeck(fixed);contacts(fixed);
  const scan=radar(kit,root,fixed);
  kit.finish(fixed,root,true);
  return {root,pose(t){scan(t);return salvo(t);},dispose(){root.removeFromParent();}};
}

// Navigation deck and signal bridge. The frames follow angled bridge
// wings, with a handful of warm chart-room lights behind the windshields.
function wheelhouse(b,y,z,w,d,h,ch,lit){
  const eaves=outline(0,y+h-.25,z,w,d,ch);
  casing(b,0,y,z,w,d,h-1.4,ch,grey,steel);
  casing(b,0,y+h-1.4,z,w,d,1.15,ch,lead,slate);
  casing(b,0,y+h-.25,z,w+.52,d+.52,.25,ch,edge,steel);
  for(let i=0;i<8;i++){
    const p=eaves[i],q=eaves[(i+1)%8],v=sub(q,p),out=unit([v[2],0,-v[0]]);
    const count=Math.ceil(Math.hypot(...v)/1.34);
    for(let k=0;k<count;k++){
      const frame=f=>add(mid(p,q,(k+f)/count),out,.039);
      const u=frame(.065),a=frame(.935);
      const n=(i*7+k*3+lit)%13;
      const c=n<3?0x43606e:n<6?0x172d3a:n<8?0x97b4c1:n<11?0xb07b49:0xf7c582;
      b.quad(add(u,Y,-.112),add(a,Y,-.112),add(a,Y,-1.05),add(u,Y,-1.05),c,'wheelhouse',out);
      line(b,frame(0),add(frame(0),Y,-1.14),.067,grey);
    }
    line(b,add(p,Y,-1.18),add(q,Y,-1.18),.107,edge);
  }
}
function rangefinder(b,x,y,z,size=1){
  mast(b,x,z,y,.67*size,1.41*size,lead,1.41*size,18);
  casing(b,x,y+.62*size,z,1.86*size,1.54*size,1.85*size,.46*size,grey,edge,.14*size);
  line(b,[x-4.8*size,y+1.52*size,z],[x+4.8*size,y+1.52*size,z],.48*size,steel);
  for(const s of LR){
    const p=[x+s*4.32*size,y+1.52*size,z];
    b.box(p,[1.17*size,1.24*size,1.25*size],grey);
    b.box(add(p,Z,-.65*size),[.86*size,.43*size,.17*size],black);
  }
  const base=[x,y+2.41*size,z];
  line(b,base,add(base,Y,size*1.41),.21*size,lead);
  for(const v of [-1,0,1]){
    const p=add(base,Y,(1.39+v*.63)*size);
    line(b,add(p,X,-2.3*size),add(p,X,2.3*size),.073*size,steel);
  }
  for(let i=-4;i<=4;i++){
    const p=add(base,X,i*.55*size);
    line(b,add(p,Y,.71*size),add(p,Y,2.08*size),.061*size,slate);
  }
}
function deckhouse(b,z,y,w,d,h){
  casing(b,0,y,z,w,d,h,1.84,grey,steel);
  casing(b,0,y+h-.22,z,w+.26,d+.26,.26,1.84,edge,steel);
  for(const s of LR){
    const x=(w+.027)*s;
    for(let i=0;i<2*d-4.3;i+=3.3){
      const q=z-d+2.47+i;
      if(i%10<3.3){
        b.box([x,y+1.29,q],[.19,2.57,1.34],steel);
        b.box([x+.12*s,y+1.29,q],[.12,2.38,1.17],grey);
        b.ring([x+s*.23,y+1.19,q],X,.24,.057,lead,'coat',8);
        line(b,[x+.24*s,y+.97,q],[x+.24*s,y+1.41,q],.046,lead);
      }else{
        b.box([x,y+h*.57,q],[.16,1.12,2.37],lead);
        for(let k=-2;k<=2;k++)b.box([x+s*.094,y+h*.57+.209*k,q],[.15,.075,2.39],steel);
      }
    }
    ladder(b,x+.24*s,y,z-1.18,h+.9);
  }
}
function bridge(b,kit,root){
  deckhouse(b,8.75,deck,8.96,36.74,3.68);
  deckhouse(b,-11.26,11.42,7.15,13.52,3.38);
  deckhouse(b,28,11.42,6.66,13.4,3.38);
  // Forward conning station and its optical director.
  mast(b,0,-23.27,14.76,3.39,4.45,steel,4.22,24);
  mast(b,0,-23.27,17.81,.41,4.32,lead,4.32,24);
  mast(b,0,-23.27,18.22,.54,4.51,grey,4.09,24);
  rangefinder(b,0,18.76,-23.27,.97);
  // The armoured tower rises through the signal / pilot platforms.
  casing(b,0,14.8,-13.22,5.81,6.96,15.92,2.7,steel,grey,2.34);
  for(const [y,w,d,z] of [[18.45,8.53,6.72,-12.71],[22.37,9.98,6.36,-14.52],[26.54,7.41,5.93,-14.13],[30.29,5.08,5.43,-13.09]]){
    casing(b,0,y-.44,z,w,d,.44,2.12,grey,steel);
    deckRail(b,0,y,z,w,d,2.12);
    for(const s of LR){
      for(const off of [-2.61,0,2.61]){
        const p=[s*(w-.48),y-.4,z+off],q=[s*(w*.51),y-.4,z+off];
        const r=add(q,Y,-2.75);
        b.patch([p,q,r],steel,'coat');
        b.patch([q,p,r],grey,'coat');
        line(b,p,r,.092,edge);
      }
    }
  }
  wheelhouse(b,18.45,-13.79,6.65,5.94,3.48,1.8,3);
  wheelhouse(b,22.37,-15.11,6.27,5.07,3.48,1.78,6);
  wheelhouse(b,26.54,-14.3,4.66,4.97,3.3,1.61,5);
  mast(b,0,-15.1,30.29,2.3,3.15,grey,2.87,20);
  mast(b,0,-15.1,32.47,.48,3.32,steel,3.32,20);
  rangefinder(b,0,32.95,-15.76,1.38);
  for(const s of LR){
    rangefinder(b,6.08*s,14.82,-19.17,.69);
    rangefinder(b,6.21*s,14.82,32.7,.69);
    const p=[s*10.02,23.72,-17.45],nav=s===1?0x3ddda0:0xff3c27;
    line(b,add(p,Y,-1.46),p,.078,edge);
    b.ball(p,.22,nav,'lit',8,5);
    kit.halo(root,p,nav,3.47,.84);
    for(const [x,y,z] of [[8.29,22.38,-14.45],[6.24,26.54,-12.98],[5.7,14.81,19.44]]){
      const a=[s*x,y+1.31,z],u=[s*.53,0,-.848];
      line(b,add(a,Y,-1.39),a,.17,grey);
      b.tube(add(a,u,-.42),add(a,u,.42),.63,slate,'coat',12,.72);
      b.tube(add(a,u,.42),add(a,u,.481),.58,0xffe6bd,'wheelhouse',12);
    }
    for(const [x,y,z] of [[6.2,23.45,-18.77],[5,19.45,-19.42],[8.99,10.42,-23.1],[8.99,10.42,38.1]]){
      b.ball([x*s,y,z],.154,0xffbc64,'lit',8,5);
      kit.halo(root,[x*s,y,z],0xffb257,2.97,.5);
    }
  }
  casing(b,0,14.79,34.68,5.49,5.1,5.14,1.59,steel,grey,1.17);
  casing(b,0,19.67,34.68,6.41,5.88,.41,1.62,grey,steel);
  deckRail(b,0,20.08,34.68,6.41,5.88,1.62);
  wheelhouse(b,20.08,34.68,5.09,4.69,3.22,1.62,10);
  mast(b,0,36.77,23.3,2.75,2.89,grey,2.41,20);
  rangefinder(b,0,26,36.77,1.22);
}

function funnel(b,z,y,h){
  const axis=unit([0,1,.129]),o=[0,y,z],point=u=>add(o,axis,h*u);
  b.lathe(o,axis,[[0,4.06,5.46],[2.67,3.63,4.93],[h-3.92,3.33,4.53],[h-3.81,3.58,4.78],
    [h-3.49,3.58,4.78],[h-3.4,3.39,4.56],[h-.5,3.29,4.45],[h-.38,3.56,4.66],[h,3.51,4.64],
    [h,3.02,4.11],[h-1.47,3.02,4.11],[h-1.47,0]],
    [steel,grey,edge,slate,lead,lead,slate,lead,black,black,black],'coat',24);
  for(const s of LR){
    const foot=add(point(.06),X,s*3.68);
    b.tube(foot,add(point(.9),X,s*3.58),.231,steel,'coat',8);
    for(const k of [.2,.39,.58,.77])line(b,add(point(k),X,s*3.14),add(point(k),X,s*4),.084,lead);
  }
  for(let i=-3;i<=3;i++){
    const p=add(point(1),X,i*.82),u=unit([0,-.129,1]),d=4.44*Math.sqrt(1-(i*.82/3.37)**2);
    b.pipe([add(p,u,d),add(p,Y,.93),add(p,u,-d)],.104,slate,'coat',6);
  }
  for(const k of [.39,.66]){
    const p=point(k);
    b.lathe(p,axis,[[0,3.68,4.97],[.112,3.68,4.97],[.112,3.38,4.52]],steel,'coat',24);
  }
}
function lattice(b,z,y,h,r,aft){
  const foot=(s,x,k)=>[s*r*(1-.78*k),y+h*k,z+x*r*.81*(1-.78*k)];
  for(const s of LR)for(const x of LR){
    b.tube(foot(s,x,0),foot(s,x,1),.34,steel,'coat',8,.127);
    for(let i=0;i<5;i++){
      const p=foot(s,x,i/5);
      line(b,p,foot(-x,s,i/5),.107,grey);
      line(b,p,foot(-x,s,(i+1)/5),.101,slate);
      line(b,p,foot(x,-s,(i+1)/5),.101,slate);
    }
  }
  const peak=y+h;
  for(const [k,w] of [[.48,9.62],[.84,6.63]]){
    const yy=y+h*k;
    line(b,[-w,yy,z],[w,yy,z],.172,steel);
    for(const s of LR){
      line(b,[s*w,yy,z],[0,yy+2.36,z],.071,slate);
      line(b,[s*w,yy,z],[0,yy-1.46,z],.1,grey);
      line(b,[s*w,yy,z],[s*w,yy+2.56,z],.052,pale);
      for(let j=0;j<4;j++){
        const x=s*(w-1.42-j*1.34);
        line(b,[x,yy,z],[x*.69,aft?20.05:26.58,z],.026,lead);
      }
    }
  }
  mast(b,0,z,peak-.39,.56,1.46,steel,1.41,14);
  mast(b,0,z,peak,1.4,.54,lead);
  mast(b,0,z,peak,4.97,.101,steel,.065);
  b.ball([0,peak+5,z],.156,0xff4537,'lit',8,5);
}
function radar(kit,root,b){
  funnel(b,.93,11.38,17.1);
  funnel(b,20.52,14.75,12.43);
  lattice(b,-9.13,24.77,24.2,2.62,false);
  lattice(b,31.06,22.3,15.54,2.31,true);
  for(const s of LR){
    for(const a of [1,4,6]){
      const cable=[];
      for(let j=0;j<=8;j++){
        const p=mid([s*a,45.09,-9.13],[s*a,35.16,31.06],j/8);
        cable.push(add(p,Y,-1.6*Math.sin(Math.PI*j/8)));
      }
      b.pipe(cable,.037,lead,'coat',4);
    }
    for(const x of [12,9.5]){
      line(b,[s*1.35,43.7,-10.4],[s*x,deck,-30.6],.033,lead);
      line(b,[s*1.31,34.26,32.34],[s*x,deck,54],.033,lead);
    }
  }
  // A shallow parabolic array on a powered spindle, with open mesh the
  // sky shows through. The aft station shares the same geometry.
  const array=mount(root,'Foremast • search radar',[0,50.88,-9.13]),skin=new Skin();
  const face=(x,y)=>[x,y,-x*x*.055-.16*y];
  for(let i=-4;i<=4;i++){
    const row=[];
    for(let k=-9;k<=9;k++)row.push(face(k*.51,i*.42));
    skin.pipe(row,i%4?.049:.102,i%4?steel:edge,'coat',5);
  }
  for(let k=-9;k<=9;k++){
    const x=k*.51;
    line(skin,face(x,-1.68),face(x,1.68),.069,slate);
    if(k%3===0){
      line(skin,face(x,-1.64),[0,-1.35,.86],.081,steel);
      line(skin,face(x,1.64),[0,-1.35,.86],.081,steel);
    }
  }
  for(const s of LR)line(skin,face(s*3.27,0),[0,0,-2.64],.084,grey);
  line(skin,[-.82,0,-2.64],[.82,0,-2.64],.12,lead);
  kit.finish(skin,array,true);
  const aft=array.clone();
  aft.name='Mainmast • search radar';aft.position.set(0,39.31,31.06);
  aft.scale.setScalar(.76);root.add(aft);
  kit.halo(root,[0,54,-9.13],0xff3d25,2.27);
  return t=>{array.rotation.y=-.7-1.65*t;aft.rotation.y=t*1.22;};
}

function sideBattery(b){
  // Longitudinally staggered twin dual-purpose mounts and open AA tubs.
  for(const s of LR){
    for(const [z,h] of [[-24,1.2],[-10,2.05],[5,1.2],[22,2.05],[39,1.2]]){
      const x=s*12.54,y=deck+h;
      mast(b,x,z,deck-.05,h,2.66,steel,2.49,16);
      mast(b,x,z,y-.36,.28,2.68,lead,2.68,16);
      belt(b,outline(x,y,z,2.83,2.64,.63),outline(x-s*.32,y+3.45,z,2.18,2.35,.48),grey,steel);
      casing(b,x-.29*s,y+3.44,z,2.26,2.43,.12,.52,edge,grey);
      mast(b,x-s*1.02,z,y+3.56,.25,.67,slate);
      for(const d of LR){
        const p=[x+s*1.72,y+1.48,z+d*.94],u=unit([s,.28+h*.085,0]);
        b.tube(p,add(p,u,1.36),.49,lead,'coat',10,.32);
        b.tube(add(p,u,1.31),add(p,u,3.12),.254,slate,'coat',10,.215);
        b.tube(add(p,u,3.1),add(p,u,7.1),.176,grey,'metal',10,.124);
        b.tube(add(p,u,7.02),add(p,u,7.37),.157,black,'metal',10);
        b.box([x-s*1.23,y+2.14,z+d*2.487],[1.18,.78,.37],steel);
        b.box([x-s*1.23,y+2.14,z+d*2.709],[.74,.23,.13],lead);
      }
    }
    for(const [z,x] of [[-51.2,12.41],[-34.7,12.41],[50.2,12.41],[82.23,9.53],[96.43,7.71]]){
      const y=top(z),q=s*x;
      mast(b,q,z,y-.15,.58,1.75,steel,2.74,16);
      b.lathe([q,y+.42,z],Y,[[0,2.73],[1.15,2.73],[1.15,2.61],[0,2.61]],[grey,edge,steel],'coat',16);
      mast(b,q,z,y+.39,1.47,.62,slate,.41);
      const u=unit([s,.64,z<0?-.54:.42]);
      const side=unit([u[2],0,-u[0]]);
      for(const d of LR){
        const p=add([q,y+1.88,z],side,d*.375);
        b.tube(add(p,u,-1.02),add(p,u,.71),.352,slate,'coat',6);
        b.tube(add(p,u,.69),add(p,u,3.34),.128,lead,'metal',8,.076);
        b.tube(add(p,u,3.29),add(p,u,3.54),.089,rim,'metal',8,.15);
        b.box(add(p,side,d*.54),[.56,.92,.74],grey);
      }
    }
  }
}

function serviceDeck(b){
  for(const s of LR){
    // Carley floats at the aft rail, with two launches slung between
    // davits in the waist of the ship.
    const x=s*6.33,z=8.16,y=13.47;
    belt(b,outline(x,y,z,1.09,4.41,.67),outline(x,y+1.22,z,1.66,5.48,1.41),slate,ochre);
    casing(b,x,y+1.22,z,1.7,5.51,.23,1.41,edge,0x77624d);
    casing(b,x,y+1.41,z-.64,1.18,2.28,.88,.28,grey,lead);
    casing(b,x,y+2.27,z-.64,1.1,2.18,.57,.27,lead,pale);
    casing(b,x,y+2.84,z-.64,1.29,2.34,.19,.28,pale,grey);
    for(const d of LR){
      const q=z+3.33*d;
      b.pipe([[s*8.54,11.41,q],[s*8.54,15.94,q],[s*7.19,17.48,q],[x,17.48,q]],.19,grey,'coat',7);
      line(b,[x,17.48,q],[x,14.73,q],.059,lead);
      line(b,[s*8.54,14.6,q],[s*7.18,17.41,q],.107,steel);
    }
    for(const q of [46.94,50.12]){
      const x=s*5.94;
      b.box([x,deck+.78,q],[4.77,1.53,2.37],steel);
      for(const j of [-1.46,0,1.46])b.box([x+j,deck+.83,q],[.16,1.64,2.49],rim);
    }
    for(const q of [88,95,103])b.box([s*3.75,top(q)+.44,q],[1.61,.93,2.62],steel);
    // Lattice crane boom resting on its quarterdeck cradle.
    const foot=[0,12.88,108.57],peak=[0,19.9,108.57],tip=[0,14.15,84.16];
    const p=[s*.69,13.71,108.57],q=add(tip,X,s*.22);
    line(b,p,q,.163,grey);line(b,add(p,Y,-1.26),q,.176,steel);
    for(let j=0;j<11;j++){
      line(b,add(mid(p,q,j/11),Y,j%2?0:-1.26*(1-j/11)),
        add(mid(p,q,(j+1)/11),Y,j%2?-1.26*(1-(j+1)/11):0),.093,steel);
      line(b,mid(p,q,j/11),mid(add(p,X,-1.38*s),add(q,X,-.44*s),j/11),.079,slate);
    }
    line(b,peak,q,.061,lead);line(b,peak,add(foot,[s*1.98,0,1.88]),.084,lead);
    line(b,q,add(q,Y,-2.77),.057,lead);
    line(b,[s*1.63,top(87),87],[s*.41,14.1,87],.219,steel);
  }
  mast(b,0,108.57,7.31,4.72,2.66,steel,2.01);
  mast(b,0,108.57,11.73,.47,2.44,lead);
  mast(b,0,108.57,12.2,7.71,.53,grey,.21);
  casing(b,0,12.1,110.22,2.41,1.35,2.39,.44,grey,steel);
  b.box([0,13.73,111.57],[3.54,.72,.11],lead);
  b.ball([0,11.39,84.16],.34,ochre,'coat',8,5);
}

// Contact attenuation on the teak deck, independent of the game's
// shadow-map setting. Each patch follows the sheer at its four corners.
function contacts(b){
  function shade(x,z,w,d){
    const p=(s,t)=>[x+s*w,top(z+t*d)+.027,z+t*d];
    b.quad(p(-1,-1),p(1,-1),p(1,1),p(-1,1),black,'contact',Y,[[0,0],[1,0],[1,1],[0,1]]);
  }
  for(const z of [-65,-40,65])shade(0,z,14.66,14.1);
  for(const s of LR){
    for(const z of [-24,-10,5,22,39])shade(s*12.54,z,4.59,6.54);
    for(let i=0;i<7;i++)shade(s*8.52,-22+10.29*i,7.71,15.12);
  }
  for(const z of [-27.51,45.2])for(const x of [-6,0,6])shade(x,z,9,6.43);
}
