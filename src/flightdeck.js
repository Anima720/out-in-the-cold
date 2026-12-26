import { speechPose } from './articulation.js';
// Pressurised flight deck, transport cabin and tracked rescue crew.
// A seated pilot has a separate eye/camera anchor, an articulated headset
// hand, and a cyclic hand tied to the column. None enter the combat roster.
import { THREE,smooth,clamp } from './core.js';
import { canvasTex } from './geom.js';
import { workLayer } from './worker-face.js';
import { AV } from './avatars.js';
import { Skin,finishes,mount,LR,X,Y,Z,TAU,add,sub,times,mid,unit,ink,seal,rim,nickel,amber } from './airframe-kit.js';

const blue=0x224040, panel=0x467e7a, orange=0xcb5626, canvas=0x444c3d, nylon=0x33414a;
const front=[0,0,-1],red=0xf42612,green=0x63ffb6;
const vec=p=>new THREE.Vector3(...p);

// All the dial graduations and markings are drawn once into a single
// atlas, including the moving-map bezel and the attitude horizon.
function instruments(rescue){
  const m=finishes(rescue);
  if(m.gauges)return;
  const map=canvasTex(1024,512,(g,w,h,r)=>{
    const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
    const circle=(x,y,s,c)=>{g.beginPath();g.arc(x,y,s,0,TAU);g.fillStyle=c;g.fill();};
    function title(str,x,y,px,color='#e7e1bf'){
      g.font='bold '+px+'px Consolas,monospace';g.fillStyle=color;g.textAlign='center';g.textBaseline='middle';g.fillText(str,x,y);
    }
    rect(0,0,w,h,'#233732');
    for(let i=0;i<12000;i++)rect(r()*w,r()*h,1,1,r()>.55?'#b0a87334':'#00000049');
    for(let row=0;row<2;row++)for(let j=0;j<3;j++){
      const t=j+row*3,x=122+j*224,y=131+row*245;
      g.save();g.translate(x,y);
      circle(0,0,112,'#141a18');circle(0,0,99,'#565751');circle(0,0,95,'#060c0a');
      if(t===1){
        g.save();g.rotate(.148);
        circle(0,0,73,'#406674');g.beginPath();g.arc(0,0,73,0,Math.PI);g.fillStyle='#783f2b';g.fill();
        rect(-72,-1,144,3,'#ffe9a5');
        for(let i=-3;i<=3;i++)rect(-16,15*i,32,2,'#fff2cc');
        g.restore();
      }
      for(let k=0;k<50;k++){
        const big=k%5===0;
        g.save();g.rotate(TAU*k/50);
        rect(big?-2:-1,-89,big?4:2,big?14:8,k>38&&t>=3?'#ff8a4a':'#ffecc2');
        g.restore();
        if(big&&t!==1)title(String(k/5),Math.sin(TAU*k/50)*62,-Math.cos(TAU*k/50)*62,18,'#b3d6ba');
      }
      if(t!==1){
        title(['РВ','АГ','СКОР','КУРС','ДАВЛ','ВАР'][t],0,23,13);
        g.rotate(t*1.72-.44);rect(-2,-76,4,88,'#f5edce');circle(0,0,8,'#84786a');
      }else{
        rect(-44,-2,29,5,'#ffbe54');rect(15,-2,29,5,'#ffbe54');
        circle(0,0,6,'#ffc745');
      }
      g.restore();
    }
    rect(687,14,321,483,'#141b1b');
    rect(709,30,273,262,'#071315');rect(717,39,256,243,'#0b2821');
    g.save();g.translate(845,156);g.strokeStyle='#428b5d';g.lineWidth=2;
    for(let i=0;i<4;i++){g.beginPath();g.arc(0,0,24*i+21,0,TAU);g.stroke();}
    for(let j=0;j<12;j++){g.rotate(Math.PI/6);rect(-1,0,2,106,'#4d8056');}
    g.restore();
    for(let i=0;i<13;i++)rect(778+r()*39,108+r()*12,4,3,'#bdff89');
    title('340°',932,54,19,'#9cf092');title('20',748,268,17,'#8df59d');
    rect(719,315,257,63,'#0b1010');title('121.500',843,349,45,'#fba24f');
    for(let i=0;i<5;i++){
      circle(750+i*48,426,13,i===2?'#ffa747':'#8ebd76');
      rect(738+i*48,456,24,7,'#878f8b');
    }
  },{repeat:false});
  m.gauges=new THREE.MeshBasicMaterial({map,color:new THREE.Color(1,.81,.61)});
}

function deck(b) {
  const rescue=b.rescue;
  if(rescue)instruments(true);
  b.box([0,-.944,-4.006],[1.98,.087,1.999],0x253338,'cabin');
  b.box([0,.976,-3.778],[1.778,.18,1.55],0x395153,'cabin');
  b.box([0,.874,-4.01],[.46,.093,1.471],0x1c2826,'cabin');
  b.box([0,-.486,-5.079],[1.679,.758,.341],blue,'cabin');
  b.box([0,-.328,-4.862],[1.924,.064,.224],seal,'cabin');
  b.box([0,-.026,-4.861],[.142,.395,.158],blue,'cabin');
  b.box([0,-.552,-4.174],[.35,.618,1.146],panel,'cabin');
  b.box([0,-.226,-4.195],[.307,.045,1.097],0x182320,'cabin');
  if(rescue)for(let j=0;j<7;j++){
    b.box([0,-.197,-4.594+j*.158],[.292,.019,.014],0x60716a,'cabin');
    b.box([0,-.184,-4.587+j*.158],[.057,.009,.011],j===1||j===5?amber:nickel,'cabin');
  }
  for(const s of LR) {
    const x=.528*s,p=[x,-.084,-4.811],U=X,V=[0,.973,-.231],N=[0,.231,.973];
    b.box(add(p,N,-.063),[.948,.486,.12],panel,'cabin',[-.233,0,0]);
    b.box(add(p,V,.252),[.963,.05,.328],ink,'cabin',[-.233,0,0]);
    b.tube([x-.47,.181,-4.711],[x+.47,.181,-4.711],.024,seal,'cabin',10);
    if(rescue) {
      b.card(add(p,N,.011),times(U,.883),times(V,.442),0xffffff,'gauges');
      for(let row=0;row<2;row++)for(let j=0;j<3;j++){
        const o=add(add(add(p,U,(122+j*224-512)*.883/1024),V,(256-131-row*245)*.442/512),N,.019);
        b.ring(o,N,.094,.009,0x101d21,'cabin',20);
        b.ring(add(o,N,.003),N,.085,.003,0x697767,'cabin',20,3);
        for(const sign of LR){
          const pin=add(add(o,U,.083*sign),V,-.083);
          b.tube(pin,add(pin,N,.004),.0074,rim,'cabin',6);
        }
      }
      for(let j=0;j<6;j++){
        const q=add(add(add(p,U,-.433+j*.173),V,.222),N,.022);
        b.tube(q,add(q,N,.015),.011,j===4?red:green,'lit',6);
      }
      b.box(add(add(p,U,.291),N,.024),[.219,.016,.015],0x354743,'cabin');
      for(const j of LR){
        const r=add(add(p,U,.289+j*.123),N,.018);
        b.box(r,[.012,.409,.018],0x294343,'cabin',[-.233,0,0]);
        for(const side of LR){
          const knob=add(add(r,V,side*.183),U,j*.004);
          b.tube(knob,add(knob,N,.016),.017,rim,'cabin',9);
          b.tube(add(knob,N,.014),add(knob,N,.036),.014,0x151e1d,'cabin',9);
        }
      }
    }else{
      for(let j=0;j<5;j++){
        const q=add(add(p,U,-.313+j*.158),N,.009);
        b.tube(q,add(q,N,.018),.06,ink,'cabin');
        b.tube(add(q,V,.115),add(add(q,V,.115),N,.012),.015,j===1?red:green,'lit',5);
      }
    }
    // Heating ducts, rudder pedals and headset sockets.
    b.tube([.958*s,-.13,-4.98],[.96*s,.038,-4.89],.086,0x1d2926,'cabin');
    for(const k of LR)b.box([x+.109*k,-.741,-4.786],[.108,.18,.048],0x192927,'cabin',[-.34,0,0]);
    if(rescue)for(let j=0;j<9;j++){
      const z=-4.631+j*.116;
      b.box([s*.083,-.203,z],[.065,.018,.067],0x334642,'cabin');
      const k=[s*.085,-.196,z],l=[s*.085,-.156,z+(j%3===1?-.011:.016)];
      b.tube(k,l,.0063,nickel,'cabin',7);
      b.tube(mid(k,l,.56),l,.0092,j%4===0?orange:nickel,'cabin',7);
      b.tube(add(k,X,-s*.039),add(k,[-s*.039,.011,0]),.008,j%3===1?green:amber,j%3===1?'lit':'cabin',7);
      b.box([s*.088,.822,z],[.106,.029,.078],panel,'cabin');
      b.box([s*.084,.799,z],[.04,.021,.045],j===4?amber:0x345949,j===4?'lit':'cabin');
      b.tube([s*.16,.826,z],[s*.16,.779,z-.022],.011,j%3===0?orange:nickel,'cabin',5);
    }
    b.box([s*.412,.865,-4.44],[.177,.028,.079],rescue?0xffb366:0xa75228,'lit');
    b.tube([s*.298,.809,-3.89],[s*.298,.808,-4.432],.018,ink,'cabin');
  }
}

function seat(b,x,z,h){
  const p=(a,d,f)=>[x+a,h+d,z+f];
  b.box(p(0,b.rescue?-.262:-.215,.038),[.366,b.rescue?.514:.426,.355],0x25363a,'cabin');
  b.box(p(0,-.051,0),[.499,.081,.531],0x516664,'cabin');
  if(b.rescue){
    b.pad(p(0,.382,.211),[.461,.795,.11],.072,0x364846,'cabin');
    b.pad(p(0,.744,.223),[.34,.278,.139],.062,0x233031,'cabin');
    b.pad(p(0,.74,.293),[.244,.164,.014],.032,0x384846,'cabin');
    b.pad(p(0,.651,.294),[.136,.038,.025],.01,0x233130,'cabin');
    for(const s of LR){
      b.tube(p(.18*s,.066,.279),p(.164*s,.696,.262),.017,0x4d6259,'cabin');
      b.box(p(.175*s,.433,.268),[.042,.075,.028],0x65746a,'cabin');
      b.box(p(.123*s,.743,.305),[.023,.084,.011],0x3c514f,'cabin');
    }
  }else b.box(p(0,.393,.205),[.459,.874,.083],0x304342,'cabin',[-.119,0,0]);
  b.box(p(0,.024,-.019),[.451,.093,.492],0x433e30,'cabin');
  for(const s of LR){
    b.pipe([p(.229*s,.055,.114),p(.227*s,.682,.215),p(.187*s,.747,.221),p(.139*s,.757,.211)],.021,0x63716b,'cabin');
    b.tube(p(.243*s,.015,.095),p(.243*s,.209,.095),.018,rim,'cabin');
    b.box(p(.243*s,.217,-.009),[.053,.043,.224],0x2d3537,'cabin');
  }
}

// Only the face region of the existing, licensed civilian topology is
// reused. No skinned actors, live avatar slots or gameplay hands are added.
function crewFace(group,other) {
  const model=AV.models[other?'mm03':'mm01'];
  if(!model)return null;
  const source=workLayer({g:model.g,name:model.name},false),a=source.attributes;
  const remap=new Int32Array(a.position.count).fill(-1),pos=[],uv=[],color=[],normals=[],idx=[],blink=[],jaw=[],round=[],wide=[];
  const p=a.position,n=a.normal,[lips,talk,,purse,spread]=source.morphAttributes.position;
  for(let i=0;i<p.count;i++) {
    if(a.region.getX(i)<2||p.getY(i)>1.725)continue;
    remap[i]=pos.length/3;
    const y=p.getY(i)-1.601,z=p.getZ(i);
    pos.push(-p.getX(i)*(other?.95:1.03),y,-z);
    uv.push(a.uv.getX(i),a.uv.getY(i));
    normals.push(-n.getX(i),n.getY(i),-n.getZ(i));
    const warm=Math.max(0,-.48*n.getX(i)+.47*n.getY(i)+.44*n.getZ(i));
    const cold=Math.max(0,.36*n.getX(i)-.57*n.getY(i)+.72*n.getZ(i));
    const shade=.24+.76*smooth((y+.078)/.066)*smooth((.157-y)/.056)*smooth((z+.011)/.108);
    color.push(shade*(.28+warm*1.24+.24*cold),shade*(.3+warm*.68+1.13*cold),shade*(.32+warm*.5+1.25*cold));
    blink.push(0,lips.getY(i),-lips.getZ(i));jaw.push(0,talk.getY(i),-talk.getZ(i));
    round.push(-purse.getX(i),purse.getY(i),-purse.getZ(i));
    wide.push(-spread.getX(i),spread.getY(i),-spread.getZ(i));
  }
  const ii=source.index.array;
  for(let i=0;i<ii.length;i+=3){
    const a=remap[ii[i]],b=remap[ii[i+1]],c=remap[ii[i+2]];
    if(a>=0&&b>=0&&c>=0)idx.push(a,b,c);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(color,3));g.setIndex(idx);
  g.morphTargetsRelative=true;
  g.morphAttributes.position=[blink,jaw,round,wide].map(a=>new THREE.Float32BufferAttribute(a,3));
  g.computeBoundingSphere();
  const face=new THREE.Mesh(g,new THREE.MeshBasicMaterial({map:model.tex.map,vertexColors:true}));
  face.name='flight crew';group.add(face);return face;
}

function helmet(b,p,c,detail=false,face=false){
  const o=(x,y,z)=>add(p,[x,y,z]);
  if(!face){
    b.ball(o(0,.07,-.006),[.098,.139,.114],0x855e4a,'cloth',8,5);
    b.ball(o(0,.084,-.074),[.106,.055,.065],0x182827,'cloth',8,5);
  }
  const steps=detail?26:10;
  // Cut-back sides leave the eyes, nose and jaw clear of the shell.
  b.lathe(p,Y,[[.102,.135,.138],[.151,.131,.141],[.185,.113,.124],[.209,.078,.084],[.224,.019,.022],[.225,0]],
    [c,c,c,c,c],'cloth',steps,0,TAU,true);
  b.lathe(p,Y,[[-.001,.119,.115],[.012,.133,.124],[.077,.139,.142],[.112,.134,.14]],[seal,c,c],'cloth',steps,-.408,Math.PI+.816,true);
  b.lathe(p,Y,[[.102,.139,.149],[.112,.143,.155],[.151,.143,.155],[.171,.122,.133],[.172,.114,.125]],
    [ink,0x283a43,0x486071,0x27353b],'cloth',steps,Math.PI+.195,Math.PI-.39,true);
  if(detail){
    b.lathe(p,Y,[[.145,.145,.157],[.15,.144,.157]],0xa8b4ae,'cloth',12,Math.PI+.623,.806);
    const strip=[[.172,-.137],[.187,-.125],[.211,-.086],[.225,-.023],[.225,.023],[.211,.086],[.187,.125],[.155,.147],[.103,.144]];
    for(let i=1;i<strip.length;i++){
      const [y,z]=strip[i-1],[h,w]=strip[i];
      b.quad(o(-.012,y,z),o(-.012,h,w),o(.012,h,w),o(.012,y,z),0xa59b81,'cloth');
    }
    b.tube(o(-.039,.136,-.149),o(.039,.136,-.149),.006,seal,'cloth',6);
  }
  for (const s of LR){
    const v=times(X,s);
    b.tube(o(.079*s,.057,0),o(.13*s,.057,0),.072,ink,'cloth',steps,.069);
    b.tube(o(.123*s,.057,0),o(.152*s,.057,0),.059,c,'cloth',steps,.045);
    if(detail){
      b.tube(o(.148*s,.057,0),o(.157*s,.057,0),.029,seal,'cloth',10,.024);
      b.pipe([o(.127*s,.11,.034),o(.159*s,.095,.032),o(.16*s,.051,0),o(.134*s,.026,-.032)],.004,nickel,'cloth');
      b.tube(o(.153*s,.075,-.013),o(.159*s,.075,-.013),.006,amber,'cloth',8);
      b.tube(o(.153*s,.052,.022),o(.161*s,.052,.022),.004,nickel,'cloth',8);
      b.ring(o(.136*s,.057,0),v,.053,.006,rim,'cloth',12);
    }
  }
  b.pipe([o(-.146,.047,-.016),o(-.134,.006,-.068),o(-.091,.004,-.131),o(-.026,.011,-.142)],.005,rim,'cloth');
  b.ball(o(-.022,.011,-.142),[.026,.014,.014],ink,'cloth',8,4);
  b.pipe([o(.132,.044,.048),o(.141,-.022,.048),o(.103,-.067,.068)],.007,ink,'cloth');
}
function ribbon(b,points,width,c) {
  for(let i=1;i<points.length;i++){
    const a=points[i-1],d=points[i];
    b.quad(add(a,X,-width),add(a,X,width),add(d,X,width),add(d,X,-width),c,'cloth',front);
  }
}
function airSuit(b,p,detail,hoist=false){
  const at=(x,y,z)=>add(p,[x,y,z]);
  const fabric=hoist?orange:nylon,vest=hoist?nylon:detail?0xb15a21:canvas;
  b.lathe(p,Y,[[-.402,.13,.097],[-.333,.181,.135],[-.191,.159,.141],[.032,.203,.154],
    [.137,.211,.139],[.187,.157,.126],[.209,.068,.081]],fabric,'cloth',detail?14:9);
  b.tube(at(0,.165,0),at(0,.356,-.023),.079,0x354342,'cloth',14,.071);
  b.ring(at(0,.207,-.009),Y,.101,.039,0x303837,'cloth',detail?12:8);
  b.tube(at(0,-.26,0),at(0,-.194,0),.165,0x212921,'cloth',10);
  for(const s of LR) {
    b.ball(at(.113*s,.011,-.126),[.076,.185,.054],vest,'cloth',detail?10:7,detail?7:4);
    const route=[at(.114*s,.162,-.159),at(.131*s,.085,-.188),at(.106*s,-.063,-.191),at(.03*s,-.206,-.173)];
    ribbon(b,route,.027,0x5a6050);
    if(detail){
      b.pad(at(.128*s,.085,-.193),[.069,.055,.018],.011,0x9ba395,'cloth');
      b.box(at(.128*s,.085,-.205),[.041,.029,.009],0x313938,'cloth');
      b.box(at(.128*s,.085,-.21),[.054,.009,.012],0x979991,'cloth');
      for(const d of LR)b.pipe(route.map(p=>add(p,[.02*d,0,-.002])),.00125,0x827d67,'cloth',3);
    }else b.box(at(.123*s,.085,-.184),[.059,.042,.018],nickel,'cloth');
    if(detail){
      b.pad(at(.088*s,-.131,-.164),[.099,.109,.061],.017,0x57553e,'cloth');
      b.box(at(.088*s,-.095,-.196),[.098,.028,.02],0x6c7059,'cloth');
      b.box(at(.088*s,-.099,-.208),[.022,.033,.018],seal,'cloth');
      b.box(at(.118*s,.008,-.191),[.042,.058,.018],0x30352c,'cloth');
      b.box(at(.125*s,.127,-.178),[.056,.017,.018],0xc1b582,'cloth');
      b.pipe([at(.12*s,.153,-.129),at(.136*s,.189,-.064),at(.133*s,.195,-.011),at(.108*s,.146,.112)],.03,vest,'cloth',8);
    }
  }
  b.tube(at(0,-.205,-.125),at(0,-.205,-.175),.046,ink,'cloth',9);
  b.tube(at(0,-.205,-.176),at(0,-.205,-.183),.029,nickel,'cloth',9);
  b.pipe([at(.134,.158,.042),at(.176,.092,-.104),at(.19,.002,-.145),at(.155,-.098,-.161)],.009,ink,'cloth');
}
function sleeve(b,a,z,r,color,detail){
  if(detail){
    const axis=unit(sub(z,a)),d=Math.hypot(...sub(z,a));
    b.lathe(a,axis,[[0,r],[d*.146,r*.99],[d*.292,r*.968],[d*.331,r*.995],[d*.407,r*.934],
      [d*.607,r*.847],[d*.668,r*.87],[d*.715,r*.792],[d*.758,r*.843],[d*.883,r*.742],[d*.929,r*.764],[d,r*.676]],
      color,'cloth',9,0,TAU,true);
  }else b.tube(a,z,r,color,'cloth',7,r*.74);
  b.ball(a,r,color,'cloth',detail?12:6,detail?7:4);
}
function fist(b,o,s,detail=false){
  const p=(x,y,z)=>add(o,[x*s,y,z]);
  b.ball(o,[.047,.049,.061],0x262f32,'cloth',8,5);
  if(!detail)return;
  for(let i=0;i<4;i++){
    const y=.031-i*.019;
    b.pipe([p(.036,y,-.011),p(.025,y,-.051),p(-.018,y,-.055),p(-.03,y,-.027)],.01,0x4b514d,'cloth');
  }
  b.tube(p(-.039,.02,.021),p(-.029,.044,-.028),.016,0x51574e,'cloth',6);
}
function radioGlove(b) {
  // In the headset pose +X is inward, +Y points along the fingers.
  b.ball([0,-.012,.002],[.029,.048,.051],0x283537,'cloth',12,7);
  b.ball([-.015,-.021,-.009],[.021,.041,.034],0x394944,'cloth',10,6);
  b.tube([-.004,-.087,0],[0,-.031,.004],.039,0x333e3d,'cloth',11,.034);
  b.tube([-.004,-.064,0],[-.002,-.048,0],.042,0x162327,'cloth',12,.039);
  b.box([-.041,-.055,-.002],[.008,.014,.027],0x828679,'cloth');
  for(let j=0;j<4;j++){
    const z=-.034+j*.022,l=[.067,.079,.076,.059][j];
    const a=[-.009,.014,z],joint=[-.008,.014+l*.47,z*1.053],bend=[.009,.014+l*.795,z*1.119],tip=[.032,.013+l,z*1.144];
    b.pipe([a,joint,bend,tip],.0104,j<2?0x495854:0x40504c,'cloth',7);
    b.ball(tip,.0102,0x43504b,'cloth',7,4);
    b.ball(a,[.013,.015,.012],0x2d3b39,'cloth',8,5);
    b.tube(mid(joint,a,.16),joint,.0111,0x2f3b39,'cloth',7);
  }
  const tip=[.027,.012,-.058];
  b.pipe([[-.008,-.04,-.024],[-.012,-.017,-.048],[.004,-.006,-.065],tip],.0146,0x48524f,'cloth',8);
  b.ball(tip,.013,0x475451,'cloth',7,5);
}
function pilot(b,g,s,detail){
  const x=s*.562,z=-4.058,p=(u,y,v)=>[x+u,y,z+v];
  seat(b,x,z+.077,-.471);
  airSuit(b,p(0,0,0),detail);
  for(const j of LR) {
    const a=p(.101*j,-.344,0),k=p(.13*j,-.376,-.361),t=p(.105*j,-.76,-.542);
    b.tube(a,k,.099,nylon,'cloth',8,.086);
    b.ball(k,.089,nylon,'cloth',7,4);
    b.tube(k,t,.085,nylon,'cloth',7,.061);
    b.box(add(t,[0,-.029,-.062]),[.119,.137,.225],0x212326,'cloth',[-.27,0,0]);
  }
  const shoulder=p(.213,.138,0),elbow=p(.27,-.117,-.083),hand=p(.056,-.077,-.352);
  sleeve(b,shoulder,elbow,.084,nylon,detail);
  sleeve(b,elbow,hand,.075,nylon,detail);
  // Flight column is rooted on the deck; hand and grip share a datum.
  b.pipe([p(.064,-.892,-.479),p(.064,-.46,-.449),p(.064,-.262,-.353),hand],.021,rim,'cabin');
  b.tube(add(hand,Y,-.082),add(hand,Y,.079),.022,ink,'cabin');
  b.box(add(hand,[0,.068,-.018]),[.062,.048,.069],seal,'cabin');
  b.box(add(hand,[-.014,.097,-.008]),[.024,.016,.021],red,'cloth');
  fist(b,hand,1,detail);
  const a=p(-.214,.138,0),start=p(-.274,-.225,-.228),hinge=p(-.26,-.398,-.039);
  b.tube(hinge,add(start,Z,-.073),.019,seal,'cabin');
  b.tube(add(start,Z,-.076),add(start,Z,.075),.023,ink,'cabin');
  if(!detail){
    helmet(b,p(0,.296,-.026),canvas);
    const e=p(-.268,-.123,.018);
    sleeve(b,a,e,.079,nylon,false);sleeve(b,e,start,.07,nylon,false);fist(b,start,-1);
    return null;
  }
  const head=mount(g,s<0?'pilot helmet':'navigator helmet',p(0,.296,-.026));
  const eyes=mount(head,'eyes',[0,.083,-.106]);
  const face=crewFace(head,s>0);
  const h=new Skin(true,'cloth');
  h.ring([0,-.028,.008],Y,.091,.023,0x364140,'cloth',14,5);
  helmet(h,[0,0,0],s<0?0xc1c1ad:0xba8445,true,!!face);
  h.build(head);
  const makeArm=(name,r,len)=>{
    const group=mount(g,name),m=new Skin(true,'cloth');
    sleeve(m,[0,0,0],[0,len,0],r,nylon,true);
    if(name==='shoulder')m.box([-.079,.084,0],[.013,.048,.074],s<0?orange:amber);
    else m.tube([0,len-.049,0],[0,len,0],.06,seal,'cloth',10);
    m.build(group);return group;
  };
  const handNode=mount(g,'headset hand'),glove=new Skin(true,'cloth');
  radioGlove(glove);glove.build(handNode);
  return {head,eyes,face,s,start:vec(start),a:vec(a),upper:makeArm('shoulder',.084,.281),
    lower:makeArm('forearm',.074,.292),hand:handNode};
}

function cargo(b) {
  const rescue=b.rescue;
  for(const s of LR){
    const x=s*1.078;
    for(const z of [-.89,.13,1.18,2.232]){
      b.box([x,-.089,z],[.119,.794,.929],0x414b3b,'cabin');
      b.box([s*.88,-.48,z],[.483,.096,.956],0x55624d,'cabin');
      b.tube([s*.716,-.489,z],[s*.884,-.93,z],.023,rim,'cabin');
      b.tube([s*1.123,.665,z-.484],[s*1.123,-.603,z-.484],.028,nickel,'cabin');
      b.box([1.01*s,-.085,z],[.031,.734,.058],0x282b29,'cabin');
      b.box([.962*s,-.401,z],[.145,.045,.079],0xada884,'cabin');
    }
    // Lockers and emergency packs on the rear bulkhead.
    if(rescue){
      b.box([s*.887,-.08,2.945],[.485,1.588,.47],0x536663,'cabin');
      for(let j=0;j<4;j++){
        b.box([s*.891,-.667+j*.383,2.676],[.421,.352,.045],0x70807a,'cabin');
        b.box([s*.891,-.543+j*.383,2.637],[.17,.032,.031],seal,'cabin');
      }
    }
  }
  if(!rescue)return;
  b.box([.934,-.184,-2.089],[.48,1.459,1.329],0x354747,'cabin');
  b.box([.71,-.882,-2.079],[.504,.086,1.394],0x1d2829,'cabin');
  b.box([.728,.239,-2.079],[.48,.043,1.445],0x536764,'cabin');
  for(const z of [-2.49,-2.024,-1.612]){
    b.tube([.626,-.848,z],[.626,-.014,z],.144,0x829389,'cabin',14,.135);
    b.tube([.626,-.79,z],[.626,-.739,z],.15,rim,'cabin',14);
    b.tube([.626,-.259,z],[.626,-.129,z],.146,0x396273,'cabin',14);
    b.ball([.626,-.073,z],[.134,.151,.134],0xd9d1b6,'cabin',8,5);
    b.tube([.626,.006,z],[.626,.144,z],.045,seal,'cabin');
    b.tube([.626,-.334,z],[.626,-.421,z],.158,canvas,'cabin',14);
    b.box([.471,-.389,z],[.019,.081,.075],0x7c826b,'cabin');
    b.tube([.626,.104,z],[.518,.104,z],.028,orange,'cabin',8);
    b.pipe([[.626,.131,z],[.523,.194,z],[.528,.182,z-.11],[.707,.142,z-.123]],.015,ink,'cabin');
  }
  // Stretcher rails, the rolled insulating blanket and its cross straps.
  b.box([.179,-.512,-.268],[.723,.096,2.036],0x77796a,'cabin');
  b.lathe([.168,-.381,-.22],Z,[[-.915,.019,.018],[-.889,.236,.113],[-.82,.304,.134],[.747,.286,.154],[.931,.215,.072],[.959,0,0]],0xc9562c,'cabin',12);
  for(const s of LR){
    b.tube([.176+s*.374,-.494,-1.474],[.176+s*.374,-.494,.936],.024,nickel,'cabin');
    b.tube([.175+s*.256,-.483,-1.012],[.175+s*.256,-.928,.54],.021,rim,'cabin');
    b.tube([.175+s*.256,-.933,-1.012],[.175+s*.256,-.485,.54],.021,rim,'cabin');
  }
  for(const z of [-.743,.311])b.tube([.178,-.39,z],[.178,-.39,z+.089],.097,nylon,'cabin');
  for(const z of [-.743,.311])b.lathe([.168,-.385,z],Z,[[0,.311,.163],[.096,.311,.163]],nylon,'cabin',12);
  for(let i=0;i<3;i++){
    const z=-2.62+i*.49;
    b.box([.654,.383,z],[.224,.32,.42],0xe57831,'cabin');
    b.box([.523,.401,z],[.029,.346,.065],0x293327,'cabin');
    b.box([.519,.306,z],[.032,.025,.407],0xa7ab85,'cabin');
  }
  b.pipe([[-.57,.92,-2.772],[-.57,1.016,-2.732],[-.57,1.016,-1.396],[-.57,.948,-1.322]],.031,amber,'cabin');
}
function winchCrew(g) {
  // Left knee planted, shoulder clipped to a travelling restraint on the
  // rail. In local space the operator faces -Z just as the pilots do.
  const group=mount(g,'winch operator',[-.869,-.039,-1.804]);group.rotation.y=Math.PI*.5;
  const b=new Skin(true,'cloth');
  airSuit(b,[0,0,0],true,true);
  for(const s of LR){
    const k=s<0?[-.157,-.786,-.065]:[.162,-.409,-.359];
    const foot=s<0?[-.16,-.817,.289]:[.186,-.803,-.271];
    sleeve(b,[s*.106,-.339,0],k,.103,orange,true);
    sleeve(b,k,foot,.086,nylon,true);
    b.box(add(foot,[0,-.021,-.059]),[.134,.125,.25],ink,'cloth');
    b.ball(add(k,Z,-.048),[.102,.106,.068],0x3a4542,'cloth',8,5);
  }
  const elbow=[.352,.012,-.165],brace=[.445,.34,-.315];
  sleeve(b,[.207,.138,0],elbow,.088,orange,true);
  sleeve(b,elbow,brace,.074,orange,true);fist(b,brace,1,true);
  b.tube([.445,.286,-.314],[.445,.75,-.314],.023,nickel,'cabin');
  b.tube([.445,.285,-.314],[.445,.463,-.314],.027,nylon,'cloth');
  b.pipe([[.445,.74,-.314],[.445,.881,-.176],[.445,.912,.061]],.024,rim,'cabin');
  const controller=[-.22,-.198,-.29];
  sleeve(b,[-.207,.13,0],[-.311,-.121,-.047],.083,orange,true);
  sleeve(b,[-.311,-.121,-.047],controller,.076,orange,true);fist(b,controller,-1,true);
  b.pad([-.18,-.214,-.331],[.147,.192,.069],.019,amber,'cloth');
  b.pad([-.18,-.212,-.37],[.107,.151,.022],.015,ink,'cloth');
  b.tube([-.18,-.241,-.379],[-.18,-.24,-.397],.017,0x779389,'cloth');
  b.tube([-.176,-.208,-.38],[-.176,-.208,-.386],.009,green,'lit');
  b.tube([-.18,-.168,-.381],[-.18,-.168,-.413],.019,red,'lit');
  b.pipe([[-.155,-.308,-.343],[-.166,-.392,-.293],[-.261,-.355,-.139],[-.168,-.26,.016]],.009,ink,'cloth');
  b.pipe([[0,.085,.144],[.014,.462,.318],[.281,1.054,.32]],.017,amber,'cloth');
  b.build(group);
  const head=mount(group,'operator helmet',[0,.284,-.051]),h=new Skin(true,'cloth');
  helmet(h,[0,0,0],orange,true);
  h.box([0,.155,-.15],[.073,.05,.032],ink);
  h.box([0,.155,-.17],[.057,.026,.024],0xf0ce8d,'lit');
  h.build(head);
  return head;
}

export function flightDeck(b,g){
  deck(b);cargo(b);
  const crew=LR.map(s=>pilot(b,g,s,b.rescue));
  if(!b.rescue)return null;
  return {crew,pilot:crew[0].eyes,copilot:crew[1].eyes,operator:winchCrew(g),receiver:avionics(b,g)};
}

const rest=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),-Math.PI*.5);
const cup=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),.83),orient=new THREE.Quaternion();
const ey=new THREE.Vector3(0,1,0),reach=new THREE.Vector3(),dir=new THREE.Vector3(),pole=new THREE.Vector3(),
  elbow=new THREE.Vector3(),q=new THREE.Vector3(),toEar=new THREE.Vector3();
function armPart(o,a,b,length){
  q.subVectors(b,a);o.position.copy(a);o.scale.y=q.length()/length;
  o.quaternion.setFromUnitVectors(ey,q.normalize());
}
export function crewMotion(H,t,look,signal) {
  animateReceiver(H.receiver,t,signal);
  for(const {head,face,s,start,a,upper,lower,hand} of H.crew){
    const pilot=s<0,r=pilot?signal:0;
    const watch=pilot?look*.68:.21*Math.cos(t*.85)-.27;
    head.rotation.set(-.179+.064*Math.sin(1.81*t+s)-.146*r,
      watch+.074*Math.sin(1.2*t+s)+.113*r,.048*Math.sin(.95*t)+.067*r,'YXZ');
    if(face){
      const blink=Math.max(0,1-Math.abs((t+(pilot?.67:1.86))%3.46-1.672)/.112);
      const speech=pilot?speechPose(H):null;
      const a=face.morphTargetInfluences;
      a[0]=blink;a[1]=speech?.open||0;a[2]=speech?.round||0;a[3]=speech?.wide||0;
    }
    // Two links, with a consistent outward elbow pole through the lift.
    toEar.set(-.185,.029,-.054).applyQuaternion(head.quaternion).add(head.position);
    hand.position.copy(start);hand.position.y+=.046;hand.position.lerp(toEar,r);
    hand.position.z-=.176*Math.sin(r*Math.PI);hand.position.x-=.103*Math.sin(r*Math.PI);
    hand.quaternion.slerpQuaternions(rest,orient.copy(head.quaternion).multiply(cup),r);
    reach.set(-.004,-.061,0).applyQuaternion(hand.quaternion).add(hand.position);
    dir.subVectors(reach,a);
    const d=Math.max(1e-4,dir.length()),x=(.281**2-.292**2+d*d)/(2*d);
    dir.multiplyScalar(1/d);pole.set(-.92,-1,.49-1.388*r);
    pole.addScaledVector(dir,-pole.dot(dir)).normalize();
    elbow.copy(a).addScaledVector(dir,x).addScaledVector(pole,Math.sqrt(Math.max(0,.281**2-x*x)));
    armPart(upper,a,elbow,.281);armPart(lower,elbow,reach,.292);

  }
  H.operator.rotation.set(-.54-.37*signal+.128*Math.cos(1.9*t),.27*Math.sin(t*1.147),.074*Math.cos(t*1.31),'YXZ');
}

// The centre receiver is a real instrument in the cockpit. Its phosphor
// trace is a tiny dynamic strip. Atlas text and grid remain static.
function avionics(b,g){
  const m=finishes(true);
  if(!m.display){
    const map=canvasTex(512,256,(ctx,w,h)=>{
      ctx.fillStyle='#091e1c';ctx.fillRect(0,0,w,h);
      ctx.fillStyle='#195042';
      for(let x=24;x<w;x+=33)ctx.fillRect(x,54,1,157);
      for(let y=54;y<=211;y+=26)ctx.fillRect(24,y,464,1);
      ctx.fillStyle='#478767';ctx.fillRect(24,132,464,2);
      ctx.fillStyle='#b2df97';ctx.font='bold 27px Consolas,monospace';
      ctx.fillText('ADF',27,36);ctx.fillText('121.500 MHz',301,36);
      ctx.font='bold 19px Consolas,monospace';ctx.fillStyle='#71c3a3';
      for(let i=0;i<5;i++)ctx.fillText(String(30*(i-2)),17+i*110,237);
    },{repeat:false});
    m.display=new THREE.MeshBasicMaterial({map});
    m.trace=new THREE.MeshBasicMaterial({color:new THREE.Color(.24,2.12,1.08),side:THREE.DoubleSide,transparent:true,depthWrite:false});
    m.trace.forceSinglePass=true;
    const polar=canvasTex(128,128,(ctx,w,h)=>{
      const im=ctx.createImageData(w,h),d=im.data;
      for(let i=0,p=0;i<h;i++)for(let j=0;j<w;j++,p+=4){
        const x=j-64,y=i-64,a=Math.atan2(y,x);
        d[p]=58;d[p+1]=246;d[p+2]=162;
        d[p+3]=Math.hypot(x,y)<63&&a>.01&&a<.82?190*(1-a/.82):0;
      }
      ctx.putImageData(im,0,0);
    },{repeat:false});
    m.scan=new THREE.MeshBasicMaterial({map:polar,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});
  }
  b.pad([0,.041,-4.717],[.242,.163,.165],.021,0x1b2929,'cabin');
  b.pad([0,.041,-4.628],[.231,.152,.018],.016,rim,'cabin');
  b.pad([0,.041,-4.619],[.223,.144,.011],.014,0x152123,'cabin');
  b.card([0,.052,-4.612],[.186,0,0],[0,.093,0],0xffffff,'display');
  for(const s of LR){
    b.tube([s*.083,-.012,-4.618],[s*.083,-.012,-4.599],.013,seal,'cabin',10);
    b.tube([s*.083,-.012,-4.598],[s*.083,-.012,-4.596],.006,nickel,'cabin',8);
    b.box([s*.034,-.011,-4.609],[.014,.008,.005],s<0?green:amber,'lit');
  }
  const chart=new THREE.BufferGeometry(),n=85,idx=[];
  const coords=new THREE.BufferAttribute(new Float32Array(n*6),3);
  coords.setUsage(THREE.DynamicDrawUsage);
  for(let i=1;i<n;i++){const j=i*2;idx.push(j-2,j-1,j,j,j-1,j+1);}
  chart.setIndex(idx);chart.setAttribute('position',coords);chart.boundingSphere=new THREE.Sphere(new THREE.Vector3(),.107);
  const trace=new THREE.Mesh(chart,m.trace);trace.position.set(0,.05,-4.611);
  trace.name='direction finder';trace.frustumCulled=true;g.add(trace);
  const scan=LR.map(s=>{
    const screen=new THREE.Mesh(new THREE.PlaneGeometry(.174,.174),m.scan);
    screen.name='sweep';screen.geometry.computeBoundingSphere();
    screen.position.set(.528*s+.287,-.084+.1*.973+.018*.231,-4.811-.1*.231+.018*.973);g.add(screen);
    return screen;
  });
  return {trace,scan,coords,n};
}
function animateReceiver(R,t,signal){
  const {coords,n}=R;
  const gain=.004+.019*Math.max(signal,smooth((t-6.33)/.73)*.78);
  const centre=.117*Math.sin(t*1.91);
  for(let i=0;i<n;i++){
    const v=i/(n-1)*2-1,x=.084*v,d=(v-centre)*12.6;
    const y=.00135*(Math.sin(i*7.24+t*23.31)+Math.sin(i*4.78+t*15.26))
      +gain*(1-d*d)*Math.exp(-d*d*.69)*(.8+.2*Math.cos(t*17.75));
    coords.setXYZ(2*i,x,y-.00066,0);coords.setXYZ(2*i+1,x,y+.00066,0);
  }
  coords.needsUpdate=true;
  for(const o of R.scan)o.rotation.set(-.233,0,-.82*t);
}

export function tandemCrew(b) {
  for(const back of [false,true]){
    const y=back?.689:.222,z=back?-2.928:-4.246;
    const p=(x,u,v)=>[x,y+u,z+v];
    seat(b,0,z+.066,y-.417);airSuit(b,p(0,0,0),false);
    helmet(b,p(0,.294,-.022),back?0x6a724f:0x98915a);
    b.box(p(0,.049,-.436),[.667,.245,.118],0x293b39,'cabin',[-.19,0,0]);
    b.box(p(0,.196,-.438),[.722,.049,.255],ink,'cabin',[-.19,0,0]);
    for(let i=0;i<5;i++){
      const x=(i-2)*.122;
      b.tube(p(x,.067,-.386),p(x,.067,-.359),.048,ink,'cabin',7);
      b.tube(p(x,.134,-.373),p(x,.134,-.34),.011,i===3?amber:green,'lit',5);
    }
    for(const s of LR){
      const a=p(s*.204,.141,.042),e=p(s*.26,-.06,-.089),h=p(s*.123,.012,-.288);
      sleeve(b,a,e,.074,canvas,false);sleeve(b,e,h,.066,canvas,false);
      b.tube(p(s*.131,-.344,-.299),add(h,Y,.057),.019,ink,'cabin',6);
      fist(b,h,s);
    }
  }
}
