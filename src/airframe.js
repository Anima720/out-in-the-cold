// Round-nosed transport and the civil search-and-rescue derivative.
// Openings in the cabin and flight deck are holes in the shell. The wall
// behind the moving door, both rope exits and the pilots' footwells are real.
import { THREE } from './core.js';
import { jackRing,intake,exhaust,gunshipBay } from './flight-hardware.js';
import { canvasTex } from './geom.js';
import { Skin,finishes,mount,X,Y,Z,LR,TAU,add,mid,sub,times,unit,ink,seal,rim,nickel,amber } from './airframe-kit.js';

const polar={coat:0xc6d5d5,light:0xf0f2eb,shade:0x90a9b0,sash:0xe55724,trim:0xffb955,bottom:0x344e5e,nose:0x233c4b};
const field={coat:0x626e4d,light:0x879268,shade:0x566044,sash:0x48523b,trim:0x323f2f,bottom:0x939e9b,nose:0x34402c};
const gunship={coat:0x626b49,light:0x837f57,shade:0x46513e,sash:0x847552,trim:0x323d34,bottom:0x889aa0,nose:0x292e28};
const fore=-2.94,aft=3.26,width=1.23;

function markings(rescue) {
  const m=finishes(rescue);
  if(m.id)return;
  const map=canvasTex(1024,256,(c,w,h,rnd)=>{
    const line=(str,x,y,font,fill)=>{
      c.font=font;c.textAlign='center';c.textBaseline='middle';c.fillStyle=fill;c.fillText(str,x,y);
    };
    const navy=rescue?'#fff1ce':'#f3eada';
    // A fictional arctic dispatch service. White-on-orange fuselage ID,
    // a compass rose, two-line tail stencil, escape handle arrows.
    c.save();c.translate(127,128);
    c.fillStyle=rescue?'#193e54':'#384238';c.beginPath();c.arc(0,0,120,0,TAU);c.fill();
    c.strokeStyle='#dae3da';c.lineWidth=7;c.beginPath();c.arc(0,0,102,0,TAU);c.stroke();
    for(let i=0;i<8;i++){
      c.fillStyle=i%2?'#97bbbc':'#f2e3cf';
      c.beginPath();c.moveTo(-15,0);c.lineTo(0,i%2?-64:-99);c.lineTo(19,0);c.fill();
      c.rotate(TAU/8);
    }
    c.fillStyle='#ed531d';c.beginPath();c.arc(0,0,23,0,TAU);c.fill();c.restore();
    line(rescue?'17':'48',422,135,'900 233px Impact,Arial',rescue?'#fff9ea':'#f7f0d5');
    line(rescue?'СЕВЕР':'БОРТ 48',802,78,'900 98px Arial',navy);
    line(rescue?'СЛУЖБА СПАСЕНИЯ':'НЕ НАСТУПАТЬ',799,175,'bold 42px Arial',navy);
    for(let i=0;i<3100;i++)c.clearRect(rnd()*w,rnd()*h,1.6,rnd()*4);
  },{repeat:false});
  m.id=new THREE.MeshStandardMaterial({map,roughness:.71,alphaTest:.47,emissiveMap:map,
    emissive:rescue?0x364861:0x000000,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-1});
}
const labelRect=[[0,.25],[.25,.5625],[.5625,1]];
function label(b,p,u,v,i) {
  const [a,d]=labelRect[i];
  b.card(p,u,v,0xffffff,'id',[[a,0],[d,0],[d,1],[a,1]]);
}
function frame(b,v,out,c,scale=.872) {
  const center=mid(mid(v[0],v[1]),mid(v[2],v[3]));
  const inner=v.map(p=>add(mid(center,p,scale),out,.007));
  const ridge=v.map(p=>add(mid(center,p,(1+scale)*.5),out,.019));
  const reveal=v.map(p=>add(mid(center,p,scale-.016),out,-.033));
  for(let i=0;i<4;i++){
    const j=(i+1)%4;
    b.quad(v[i],v[j],ridge[j],ridge[i],c,'coat',out);
    b.quad(ridge[i],ridge[j],inner[j],inner[i],ink,'metal',out);
    b.quad(inner[i],inner[j],reveal[j],reveal[i],0x243335,'cabin',sub(center,mid(inner[i],inner[j])));
    b.quad(reveal[i],reveal[j],v[j],v[i],0x334646,'cabin',times(out,-1));
  }
  b.patch(inner,0xffffff,'pane',out,[[0,0],[1,0],[1,1],[0,1]]);
}

// y, half beam, bow, start of straight side. The shoulders terminate at
// the pressure bulkhead; the overhead glazing lays back into the nacelles.
const hull=[
  [-1.30,.26,-4.30,-3.75],[-1.22,.72,-4.98,-4.30],[-1.08,1.03,-5.31,-4.49],
  [-.93,width,-5.54,-4.52],[-.786,width,-5.68,-4.53],[-.36,width,-5.83,-4.50],
  [-.155,width,-5.86,-4.47],[.84,width,-5.14,-4.21],
  [1.08,1.01,-4.86,-4.13],[1.237,.63,-4.55,-3.98],[1.28,.27,-4.29,-3.78]
];
function bow(s,i,j) {
  const [y,r,front,side]=hull[i];
  if(j>=4)return [s*r,y,side+(fore-side)*(j-4)/2];
  const a=j*Math.PI/8;
  return [s*r*Math.sin(a),y,side+(front-side)*Math.cos(a)];
}
function bowNormal(s,i,j){
  const t=Math.min(4,j)*Math.PI/8;
  const a=i<4?-1.14+.28*i:(i===4?-.27:i===5?-.07:i===6?.20:i===7?.51:i===8?.87:i===9?1.23:1.52);
  const A=a*(j>=4&&i>=3&&i<=7?0:1);
  return [s*Math.sin(t)*Math.cos(A),Math.sin(A),-Math.cos(t)*Math.cos(A)];
}
function nose(b,p) {
  for(const s of LR){
    const side=times(X,s),v=(i,j)=>bow(s,i,j),N=(i,j)=>bowNormal(s,i,j);
    for(let i=0;i<hull.length-1;i++)for(let j=0;j<6;j++){
      const patch=[v(i,j),v(i,j+1),v(i+1,j+1),v(i+1,j)];
      const n=[N(i,j),N(i,j+1),N(i+1,j+1),N(i+1,j)];
      const out=unit(add(n[0],n[2]));
      const chin=i===4&&j>=1&&j<4;
      const overhead=i===7&&j<4&&j>0;
      if(i===6||chin||overhead)frame(b,patch,out,chin?p.nose:p.shade,i===6?.931:.843);
      else {
        const c=i<3?p.bottom:i===5?p.nose:i===4?p.sash:i===3?p.shade:i===7?p.shade:p.coat;
        b.patch(patch,c,'coat',n);
        if(i>=4)b.patch(patch,i>=7?0x243737:0x465957,'cabin',times(out,-1));
      }
    }
    // The centre mullion, wiper blades, their pivots and the folding
    // handholds outside each sliding cockpit window.
    const point=(u,t)=>mid(mid(v(6,0),v(7,0),t),mid(v(6,1),v(7,1),t),u);
    const arm=add(point(.25,.06),Z,-.048),tip=add(point(.58,.39),Z,-.042);
    b.tube(arm,tip,.012,seal,'metal',6);
    b.tube(add(point(.51,.13),Z,-.044),add(point(.70,.69),Z,-.048),.014,ink,'metal',6);
    b.tube(arm,add(arm,Z,.082),.03,rim,'metal');
    for(const z of [-3.09,-3.49,-4.17]){
      b.pipe([[1.22*s,-.34,z],[1.29*s,-.30,z],[1.29*s,-.02,z],[1.22*s,.012,z]],.015,nickel,'metal');
    }
    b.tube([s*1.258,-.195,-4.52],[s*1.258,-.195,-2.98],.026,rim,'metal');
    b.tube([s*1.22,.82,-4.23],[s*1.25,.82,-2.98],.022,rim,'metal');
    b.tube([s*1.238,-.915,-3.74],[s*1.238,.82,-3.74],.012,seal,'metal');
    b.tube([s*1.211,-.135,-4.465],[s*1.211,.821,-4.23],.023,rim,'cabin');
    b.pipe([[1.191*s,.761,-3.73],[1.119*s,.741,-3.73],[1.119*s,.505,-3.73],[1.191*s,.494,-3.73]],.014,nickel,'cabin');
    b.box([s*1.25,-.48,-3.51],[.061,.065,.202],seal,'metal');
    b.box([s*1.287,-.47,-3.51],[.03,.031,.157],nickel,'metal');
    b.pipe([[s*1.202,-.91,-4.36],[s*1.53,-1.14,-4.36],[s*1.53,-1.14,-3.32],[s*1.20,-.91,-3.32]],.03,p.shade);
    b.box([s*1.51,-1.12,-3.84],[.184,.039,.97],p.nose);
    // Pitot stalks and small inspection plate with the insignia.
    b.pipe([[1.06*s,-.307,-5.13],[1.23*s,-.29,-5.41],[1.23*s,-.29,-5.92]],.019,rim,'metal');
    b.tube([1.23*s,-.29,-5.79],[1.23*s,-.29,-5.956],.012,nickel,'metal');
    label(b,[1.235*s,-.57,-4.03],times(Z,-.39*s),times(Y,.39),0);
    if(b.rescue) for(let j=0;j<=15;j++){
      const z=-4.4+j*.093;
      b.tube([1.224*s,-.835,z],[1.239*s,-.835,z],.009,rim,'metal',5);
    }
  }
  for(const i of [0,10]){
    const c=i===0?p.bottom:p.coat;
    for(let j=0;j<6;j++){
      const va=bow(-1,i,j),vb=bow(1,i,j),vc=bow(1,i,j+1),vd=bow(-1,i,j+1);
      if(j)b.quad(va,vb,vc,vd,c,'coat',[0,i===0?-1:1,0]);
      else b.patch([va,vc,vd],c,'coat',[0,i===0?-1:1,0]);
    }
  }
  b.tube([0,-.17,-5.86],[0,.86,-5.14],.036,p.shade);
  b.tube([0,-.145,-5.823],[0,.866,-5.077],.032,0x455552,'cabin');
  b.ball([0,-.62,-5.52],[.529,.415,.39],p.nose,'coat',16,9);
  b.tube([0,-.64,-5.848],[0,-.64,-5.958],.217,seal,'metal',12,.194);
  b.tube([0,-.64,-5.96],[0,-.64,-5.97],.154,ink,'metal',12);
  b.box([0,-.897,-5.704],[.18,.08,.115],p.shade);
  for (const s of LR)b.pipe([[.16*s,-.86,-5.61],[.24*s,-1.12,-5.90],[.25*s,-1.20,-6.05]],.018,seal,'metal');
}

function cabinShell(b,p) {
  // The level curves meet the flight deck exactly on the fore bulkhead.
  const pt=(s,i,z)=>[s*hull[i][1],hull[i][0],z];
  for(const s of LR){
    for(const i of [0,1,2,7,8,9]){
      const c=i<3?p.bottom:i===7?p.shade:p.coat;
      const n=bowNormal(s,i===7?8:i,4),m=bowNormal(s,i+1,4);
      const v=[pt(s,i,fore),pt(s,i,aft),pt(s,i+1,aft),pt(s,i+1,fore)];
      b.patch(v,c,'coat',[n,n,m,m]);
      b.patch(v,0x596867,'cabin',times(n,-1));
    }
    for(const z of [-2.92,-1.29,.06,1.4,2.77]){
      b.pipe([[1.198*s,.737,z],[1.06*s,.975,z],[.574*s,1.178,z],[0,1.202,z]],.051,0x536564,'cabin');
      b.tube([1.203*s,.838,z],[1.203*s,-.99,z],.03,0x3b484b,'cabin');
    }
  }
  for(const i of [0,10])
    b.quad(pt(1,i,fore),pt(-1,i,fore),pt(-1,i,aft),pt(1,i,aft),i?p.coat:p.bottom,'coat',[0,i?1:-1,0]);
  b.box([0,-1.006,.23],[2.365,.117,6.46],p.bottom);
  b.box([0,-.951,.21],[2.31,.017,6.43],0x374545,'cabin');
  b.box([0,1.14,.14],[1.42,.088,6.1],0x566259,'cabin');
  for(const s of LR){
    b.box([s*.69,-.93,.19],[.062,.022,6.45],0x98a4a5,'cabin');
    b.box([s*.36,1.086,.14],[.124,.046,5.54],0x293032,'cabin');
    for(const z of [-2.06,.0,2.06])
      b.box([s*.36,1.046,z],[.067,.032,.564],b.rescue?0xffad64:0x713928,'lit');
  }
  // Cockpit partition with a passage between the crew seats.
  for (const s of LR) {
    b.box([s*.744,.01,fore],[.915,1.998,.066],0x506965,'cabin');
    b.box([s*.29,-.014,fore],[.073,1.985,.097],0x283b39,'cabin');
    b.box([s*.73,.54,fore+.044],[.686,.37,.044],0x334643,'cabin');
  }
  b.box([0,.985,fore],[1.61,.306,.085],0x3f514f,'cabin');
}

function exterior(b,s,x,y0,y1,z0,z1,c) {
  const v=[[x*s,y0,z0],[x*s,y1,z0],[x*s,y1,z1],[x*s,y0,z1]];
  b.patch(v,c,'coat',times(X,s));b.patch(v,0x485959,'cabin',[-s,0,0]);
}
// A rectangular panel around a round port, with an actual return, rubber
// seal, glazing and an interior reveal. The corner angles stay on the rim.
function port(b,p,s,x,z0,z1,y0,y1,r=.231) {
  const z=(z0+z1)*.5,y=(y0+y1)*.5,h=(y1-y0)*.5,d=(z1-z0)*.5;
  const side=times(X,s),center=[s*x,y,z],n=b.rescue?24:16;
  let last,prev;
  for(let j=0;j<=n;j++){
    const a=TAU*(j/n+.125),u=Math.cos(a),v=Math.sin(a),k=1/Math.max(Math.abs(u),Math.abs(v));
    const edge=[x*s,y+v*h*k,z+u*d*k],ring=[x*s,y+v*r,z+u*r];
    if(j){
      b.quad(prev,edge,ring,last,p.coat,'coat',side);
      b.quad(prev,edge,ring,last,0x59706b,'cabin',times(side,-1));
    }
    prev=edge;last=ring;
  }
  b.lathe(center,side,[[-.047,r+.014],[-.049,r-.015],[.038,r-.017],[.039,r+.005],[.006,r+.028],[-.006,r+.028]],
    [rim,seal,ink,p.shade,p.light],'coat',n);
  const origin=add(center,side,-.018),uv=t=>[.5+.488*Math.cos(t),.5+.488*Math.sin(t)];
  const q=t=>[origin[0],origin[1]+Math.sin(t)*(r-.012),origin[2]+Math.cos(t)*(r-.012)];
  for(let j=0;j<n;j++){
    const a=TAU*j/n,c=TAU*(j+1)/n;
    b.patch([origin,q(a),q(c)],0xffffff,'pane',side,[[.5,.5],uv(a),uv(c)]);
  }
  for(let i=0;i<8;i++){
    const a=i*TAU/8,at=[(x+.031)*s,y+Math.sin(a)*(r+.009),z+Math.cos(a)*(r+.009)];
    b.tube(at,add(at,side,.006),.009,nickel,'metal',5);
  }
}

function wall(b,p,s,x,z0,z1,view=true) {
  if(view)port(b,p,s,x,z0,z1,-.058,.84);
  else exterior(b,s,x,-.058,.84,z0,z1,p.coat);
  exterior(b,s,x,-.138,-.058,z0,z1,p.trim);
  exterior(b,s,x,-.636,-.138,z0,z1,p.sash);
  exterior(b,s,x,-.93,-.636,z0,z1,p.bottom);
  b.box([(x+.006)*s,-.054,z1],[.017,1.759,.013],p.shade);
}

function cabinSides(b,p,group) {
  const doorSide=b.rescue?-1:1;
  const d=mount(group,'sliding door',[0,0,0]),door=new Skin(b.rescue);
  const left=-2.80,right=-1.40;
  for(const s of LR){
    wall(b,p,s,width,fore,left,false);
    if(s!==doorSide)wall(b,p,s,width,left,right);
    else {
      wall(door,p,s,1.302,left-.024,right+.024);
      for(const z of [left,right]) {
        door.box([1.318*s,-.034,z],[.07,1.81,.061],p.shade);
        door.box([1.28*s,.881,z],[.052,.12,.055],seal,'metal');
        b.box([width*s,-.039,z],[.136,1.826,.075],p.shade);
        b.box([1.248*s,-.033,z+.038*(z===left?1:-1)],[.064,1.803,.021],ink,'metal');
      }
      door.box([1.361*s,-.357,-2.597],[.068,.26,.087],p.nose);
      door.pipe([[1.34*s,-.474,-2.59],[1.424*s,-.461,-2.59],[1.424*s,-.284,-2.59],[1.34*s,-.251,-2.59]],.02,nickel,'metal');
      label(door,[1.31*s,-.378,-2.09],times(Z,-.675*s),times(Y,.418),1);
      for (const y of [-.93,.89]) {
        b.box([1.292*s,y,-1.267],[.145,.087,3.25],p.shade);
        b.box([1.36*s,y,-1.267],[.024,.037,3.201],seal,'metal');
      }
      b.box([s*1.308,-.96,-2.1],[.311,.072,1.49],rim,'metal');
      for(let i=0;i<8;i++)b.box([s*1.464,-.96,-2.702+i*.168],[.014,.056,.085],amber,'coat',[.38,0,0]);
      b.box([s*1.178,.806,-2.1],[.074,.034,1.113],b.rescue?0xffc874:0xa54f26,'lit');
      if(!b.rescue){
        b.tube([s*1.04,1.03,-2.1],[s*1.57,.971,-2.1],.059,rim,'metal',8);
        b.ring([s*1.544,.918,-2.1],Z,.06,.02,amber,'metal',10);
      }
    }
    for(let i=0;i<4;i++)wall(b,p,s,width,right+i*1.023,right+(i+1)*1.023);
    wall(b,p,s,width,2.692,aft,false);
    label(b,[(width+.018)*s,-.214,1.579],times(Z,-1.024*s),times(Y,.159),2);
    b.box([(width+.009)*s,.389,2.974],[.022,.432,.466],p.sash);
    label(b,[(width+.024)*s,.389,2.974],times(Z,-.437*s),times(Y,.39),1);
    b.box([1.245*s,.81,.96],[.052,.065,4.52],p.shade);
    for(let i=0;i<46;i++){
      const z=-1.28+i*.099;
      b.tube([1.224*s,.737,z],[1.239*s,.737,z],.009,rim,'metal',5);
    }
  }
  door.build(d);d.position.z=b.rescue?0:1.54;
  return d;
}

function stern(b,p){
  // Back of the cabin. The rescue helicopter has shut clam doors. During
  // insertion the leaves are held clear of the second fast-rope sill.
  for(const s of LR){
    const axis=times(X,s);
    const side=(i,z=aft)=>[hull[i][1]*s,hull[i][0],z];
    for(const i of [0,1,2,7,8,9]){
      const a=side(i),c=side(i+1);
      const low=i<3,y=low?-.93:.84;
      b.quad(a,c,[0,y,aft],[0,low?-1.30:1.28,aft],low?p.bottom:p.shade,'coat',Z);
    }
    b.box([1.16*s,-.057,aft],[.159,1.863,.127],p.shade);
    b.box([1.22*s,-.07,aft-.082],[.068,1.871,.101],p.nose);
    b.pipe([[1.221*s,-.90,aft],[1.073*s,-1.12,aft+.17],[.38*s,-1.26,aft+.31],[.219*s,-1.05,aft+.31]],.049,rim,'metal');
    for(const y of [-.648,.583])b.tube([1.245*s,y-.097,aft],[1.245*s,y+.097,aft],.061,rim,'metal');
    if(b.rescue){
      const a=[s*1.16,-.98,aft],c=[s*1.16,.833,aft],q=[s*.047,.628,4.22],r=[s*.047,-.774,4.07];
      b.quad(a,c,q,r,p.coat,'coat',[s,0,1]);
      b.quad(a,c,q,r,0x54605d,'cabin',[-s,0,-1]);
      b.quad(a,[0,-1.24,aft],[0,-.774,4.07],r,p.bottom,'coat',[0,-1,1]);
      b.quad(c,[0,1.04,aft],[0,.628,4.22],q,p.shade,'coat',[0,1,1]);
      const offset=[.005*s,0,.006];
      b.quad(add(mid(a,c,.18),offset),add(mid(a,c,.445),offset),add(mid(r,q,.445),offset),add(mid(r,q,.18),offset),p.sash,'coat',[s,0,1]);
      b.tube(q,r,.057,p.shade);
      b.tube(a,r,.036,p.bottom);
      for(const u of [.24,.72]){
        const at=mid(q,r,u);b.box(at,[.111,.078,.128],seal,'metal');
      }
    }else{
      const a=[s*1.171,-.98,aft],c=[s*1.171,.839,aft],q=[s*1.816,.679,4.437],r=[s*1.816,-.827,4.437];
      b.quad(a,c,q,r,p.shade,'coat',axis);
      b.quad(a,c,q,r,0x667053,'cabin',times(axis,-1));
      b.pipe([a,c,q,r,a],.059,p.coat);
      for(const t of [.15,.5,.82])b.tube(mid(a,c,t),mid(r,q,t),.024,p.light);
      b.tube([s*.68,1.04,3.26],[s*1.52,.811,3.87],.025,seal,'metal');
    }
  }
  b.box([0,-1.036,3.441],[2.248,.109,.768],p.bottom);
  b.box([0,-.989,3.823],[2.198,.047,.057],amber);
  b.box([0,.866,3.304],[2.105,.217,.173],p.shade);
  if(!b.rescue)b.ring([0,-1.043,3.857],Y,.084,.022,amber,'metal',10);
}

// The boom is lofted through elliptical stations to carry a high tail
// gearbox without an abrupt kink in the roof. Shorter on the gunship.
function boom(b,p,hind){
  const zEnd=hind?8.63:11.68,n=b.rescue?16:12;
  const start=hind?2.24:2.80;
  const pt=(t,a)=>{
    const k=Math.max(0,1-t),radius=(hind?.233:.257)+(hind?.51:.625)*k**1.59;
    return [Math.sin(a)*radius,(hind?.54:.91)+t*(hind?.322:.303)+Math.cos(a)*radius*(.675+t*.278),start+(zEnd-start)*t];
  };
  const stations=[0,.087,.20,.33,.488,.644,.76,.81,.845,.876,.94,1];
  const normal=a=>unit([Math.sin(a),Math.cos(a),.065]);
  for(let i=1;i<stations.length;i++){
    const h=stations[i-1],t=stations[i];
    for(let j=0;j<n;j++){
      const a=TAU*j/n,d=TAU*(j+1)/n,L=normal(a),R=normal(d);
      const side=Math.cos((a+d)*.5);
      let col=side<-.44?p.bottom:side<-.22?p.sash:p.coat;
      if(hind&&side>=-.2&&Math.sin((i*.94+j*.45)*1.78)>.48)col=p.sash;
      if(i===8||i===10)col=b.rescue?p.sash:p.trim;
      if(i===9)col=p.light;
      b.quad(pt(h,a),pt(h,d),pt(t,d),pt(t,a),col,'coat',[L,R,R,L]);
      if(i===2||i===5||i===7||i===11){
        b.quad(add(pt(h,a),L,.009),add(pt(h,d),R,.009),add(pt(h+.005,d),R,.009),add(pt(h+.005,a),L,.009),p.shade,'coat',[L,R,R,L]);
      }
    }
  }
  const crest=t=>add(pt(t,0),Y,.039);
  b.pipe(stations.map(crest),.062,p.shade);
  for(const t of [.264,.383,.519,.671,.80,.924])b.box(crest(t),[.17,.131,.047],rim,'metal');
  const h=hind?.848:1.214,tip=hind?2.732:3.524;
  for(const s of LR){
    const a=[s*.163,h,zEnd-1.257],c=[s*.092,tip,zEnd+.006],d=[s*.089,tip,zEnd+.826],e=[s*.149,h-.142,zEnd+.496];
    b.quad(a,c,d,e,p.coat,'coat',times(X,s));
    const q=mid(a,c,.799),r=mid(e,d,.799),off=times(X,s*.006);
    b.quad(add(q,off),add(c,off),add(d,off),add(r,off),hind?0xa84b32:p.sash,'coat',times(X,s));
    b.tube(a,c,.055,p.shade);
    b.tube(c,d,.047,p.light);
    b.tube(d,e,.031,p.shade);
    const x=hind?1.46:1.86;
    const tl=[s*.165,h,zEnd-1.84],tr=[s*x,h+.07,zEnd-1.429];
    const bl=[s*.168,h,zEnd-.81],br=[s*x,h+.07,zEnd-.927];
    // Horizontal stabiliser with a rounded leading edge and a drooped tip.
    const under=[0,-.073,0];
    b.quad(tl,tr,br,bl,p.coat,'coat',Y);
    b.quad(add(tl,under),add(tr,under),add(br,under),add(bl,under),p.bottom,'coat',[0,-1,0]);
    b.quad(tl,add(tl,under),add(tr,under),tr,p.shade,'coat',[0,0,-1]);
    b.quad(bl,br,add(br,under),add(bl,under),p.bottom,'coat',Z);
    b.tube(tr,br,.059,p.sash);
    b.tube([0,h-.21,zEnd-.99],[x*s*.62,h-.014,zEnd-1.18],.021,rim,'metal',5);
    b.pipe([[s*.15,h-.07,zEnd-.56],[s*.08,h-.843,zEnd+.036],[s*.064,h-.839,zEnd+.307]],.023,seal,'metal',5);
  }
  b.box([0,tip-.018,zEnd+.409],[.193,.079,.842],hind?0xa84b32:p.sash);
  b.quad([-.163,h,zEnd-1.257],[.163,h,zEnd-1.257],[.092,tip,zEnd+.006],[-.092,tip,zEnd+.006],p.shade,'coat',[0,1,-1]);
  b.quad([-.149,h-.142,zEnd+.496],[.149,h-.142,zEnd+.496],[.089,tip,zEnd+.826],[-.089,tip,zEnd+.826],p.coat,'coat',Z);
  const rotor=[-.384,hind?2.059:2.496,zEnd+.137];
  b.tube([.224,rotor[1],rotor[2]],rotor,.221,p.shade,'coat',12,.129);
  b.ball([0,rotor[1],rotor[2]],[.289,.291,.323],p.shade,'coat',10,6);
  b.tube([0,h+.489,zEnd-.534],[0,h+.50,zEnd-.304],.26,p.shade,'coat',9);
  b.tube([0,h+.053,zEnd+.272],[0,h+.035,zEnd+.592],.131,p.bottom);
  return {rotor,white:[0,h+.037,zEnd+.602]};
}

function machinery(b,p,hind=false){
  const z=hind?-2.52:-3.78,y=hind?1.167:1.554,x=hind?.503:.562,R=hind?.426:.462;
  const hub=hind?[0,2.076,-.405]:[0,2.535,-.352];
  const top=hub[1];
  jackRing(b,hub);
  const yr=hind?1.06:1.351;
  b.box([0,yr+.032,-.265],[1.802,.435,3.578],p.shade);
  b.lathe([0,0,hub[2]],Y,[[yr,.81],[top-.71,.762],[top-.581,.606],[top-.519,.383],[top-.49,.281]],
    [p.coat,p.shade,p.bottom,rim],'coat',16);
  b.lathe([0,top,hub[2]],Y,[[-.571,.284],[-.432,.251],[-.423,.209],[-.255,.166],[-.252,.358],[-.206,.371],[-.173,.175],[0,.181]],
    [seal,rim,nickel,ink,rim,nickel,rim],'metal',12);
  for(let k=0;k<5;k++){
    const a=k*TAU/5;
    b.tube(add(hub,[Math.cos(a)*.406,-.511,Math.sin(a)*.406]),add(hub,[Math.cos(a)*.286,-.206,Math.sin(a)*.286]),.022,nickel,'metal',5);
  }
  for(const s of LR){
    const q=[x*s,y,z];
    const n=b.rescue?20:14;
    intake(b,q,R,s,p);
    // Twin intake cowls, recessed separators and the annular lip.
    b.lathe(q,Z,[[.303,.002],[.294,R*.749],[.022,R*.796],[-.027,R*.856],[0,R],[.261,R*1.029],[.346,R*.955],[1.03,R*.963],[1.163,R*.914],[1.38-z,R*.96],[1.828-z,R*.689],[1.957-z,.002]],
      [ink,seal,rim,p.shade,p.coat,p.sash,p.coat,p.shade,p.coat,p.shade,p.bottom],'coat',n);
    b.tube(add(q,Z,.107),add(q,Z,.32),.101,rim,'metal',8,.124);
    const count=b.rescue?13:8;
    for(let i=0;i<count;i++){
      const a=i*TAU/count,u=[Math.cos(a),Math.sin(a),0],v=[-Math.sin(a),Math.cos(a),0];
      const at=add(q,Z,.197);
      b.quad(add(at,u,.077),add(at,u,R*.822),add(add(add(at,u,R*.806),v,.038),Z,.052),add(add(at,u,.088),v,.037),rim,'metal',[0,0,-1]);
    }
    b.tube(add(q,Z,.051),add(q,Z,.119),.064,seal,'metal',8,.105);
    const outlet=[s*1.129,yr+.19,1.378],end=add(outlet,[.358*s,.087,.638]),axis=unit(sub(end,outlet));
    b.tube([.738*s,yr+.15,.927],outlet,.385,p.shade,'coat',n,.331);
    b.lathe(end,axis,[[-.758,.35],[-.544,.377],[-.499,.34],[-.17,.32],[-.158,.34],[-.12,.339],[-.103,.319],[.04,.31],[.046,.275],[-.389,.245],[-.39,.001]],
      [p.shade,rim,0x514d42,nickel,rim,seal,0x393735,0x928570,0x201e1e,ink],'metal',n);
    exhaust(b,end,axis,s);
    // Louvres and raised inspection catches.
    b.box([s*(x+R-.034),y,-.79],[.105,.463,1.258],p.shade);
    b.box([s*(x+R+.025),y,-.79],[.018,.357,1.123],ink,'metal');
    for(let j=0;j<9;j++)b.box([s*(x+R+.043),y,-1.247+j*.117],[.055,.343,.042],p.coat,'coat',[.15,0,0]);
    for(const z0 of [z+.638,z+1.27,.325,.727]){
      b.box([s*(x+R-.007),y-.121,z0],[.029,.136,.084],rim,'metal');
      b.box([s*(x+R+.015),y-.12,z0],[.023,.057,.054],p.light);
    }
  }
  const centers=[0,yr+.058,1.152];
  b.box(centers,[1.398,.444,1.349],p.shade);
  b.tube([0,yr+.21,1.621],[0,yr+.161,2.379],.349,p.coat,'coat',10,.204);
  b.tube([0,yr+.135,2.092],[0,yr+.458,2.092],.074,seal,'metal');
  b.tube([0,yr+.426,2.092],[0,yr+.486,2.092],.108,rim,'metal');
  if(!hind){
    b.pipe([[0,1.227,-4.18],[0,1.709,-4.024],[0,1.785,-3.927]],.031,p.nose,'metal',6);
    for(const s of LR)b.tube([s*.684,1.119,2.44],[s*.932,1.44,2.874],.022,rim,'metal',6);
  }
  return {hub,red:[0,yr+.548,2.092]};
}

function tyre(b,p,o,r,t,s){
  const axis=times(X,s),steps=b.rescue?18:12;
  const profile=[[-.91,.021],[-1,.41],[-1.049,.57],[-1,.776],[-.744,.956],[-.534,1],[.536,1],[.73,.965],[1,.816],[1.044,.62],[1.012,.506],[.747,.465],[.69,.014]];
  b.lathe(o,axis,profile.map(([x,y])=>[x*t,r*y]),
    [seal,ink,seal,0x252726,0x232624,0x191e1e,0x242722,seal,0x222526,ink,p.shade,p.bottom],'metal',steps);
  b.tube(o,add(o,axis,t*1.05),r*.361,p.shade,'coat',steps,r*.338);
  b.tube(add(o,axis,t),add(o,axis,t*1.13),r*.201,rim,'metal',8);
  if(b.rescue){
    b.ring(add(o,axis,t*1.02),axis,.499*r,.011,nickel,'metal',steps);
    for(let j=0;j<6;j++){
      const a=TAU*j/6,q=add(o,[t*1.052*s,r*.267*Math.sin(a),r*.267*Math.cos(a)]);
      b.tube(q,add(q,axis,.007),.017,seal,'metal',5);
    }
  }
}
function wheels(b,p,hind=false){
  for(const s of LR){
    const o=hind?[1.341*s,-1.38,.837]:[2.287*s,-1.815,1.357],r=hind?.313:.37;
    const leg=add(o,X,-s*.192);
    // The forward shock leg clears the moving door and the saddle tank.
    const upper=hind?[.945*s,-.313,.124]:[1.513*s,-.275,-.028];
    if(!hind){
      b.tube([s*1.168,-.232,-.028],upper,.086,p.shade);
      b.tube([s*1.226,.041,.39],upper,.043,p.shade);
      b.tube([s*1.211,-.686,.055],upper,.047,p.shade);
    }
    const joint=mid(upper,leg,.514),shaft=mid(upper,leg,.79);
    b.tube(upper,joint,.098,p.shade);
    b.tube(joint,shaft,.057,nickel,'metal');
    b.tube(shaft,leg,.082,p.shade);
    for(const t of [.43,.481,.795,.847]){
      b.tube(mid(upper,leg,t),mid(upper,leg,t+.03),.113,rim,'metal');
    }
    b.tube([s*(hind?.68:.94),hind?-.633:-1.116,hind?1.775:2.638],leg,.052,p.shade);
    b.tube([s*(hind?.72:.86),hind?-.744:-1.157,hind?.28:.61],leg,.042,p.shade);
    b.tube(leg,o,.122,rim,'metal',8);
    tyre(b,p,o,r,.145,s);
    const front=hind?[.162*s,-1.462,-3.851]:[.184*s,-1.937,-3.89];
    const axle=[0,front[1],front[2]];
    tyre(b,p,front,hind?.203:.237,.101,s);
    b.tube(front,axle,.076,rim,'metal');
    b.tube([s*.366,hind?-.57:-1.146,-3.327],mid(axle,[0,-.61,-4.19],.284),.032,p.shade);
    if(s<0)continue;
    b.tube(axle,add(axle,[0,.619,.102]),.058,nickel,'metal',10);
    b.tube(add(axle,[0,.376,.061]),[0,hind?-.62:-1.144,-3.745],.102,p.shade);
    b.tube(add(axle,[0,.321,.053]),add(axle,[0,.372,.061]),.105,rim,'metal');
  }
}
// Thin raised panel lips cast real highlights when the hull banks. Small
// stamped fasteners and drain lines stay in the two existing hull batches.
function servicePanels(b,p){
  for(const s of LR){
    const face=times(X,s);
    for(const [z,y,w,h] of [[-.84,-.4,.68,.32],[.147,-.45,.49,.29],[2.17,-.405,.57,.274]]){
      if(s>0&&z<.2)continue;
      const a=1.241*s;
      b.box([a,y,z],[.018,h+.026,w+.025],seal,'metal');
      b.box([a+.009*s,y,z],[.016,h,w],p.shade);
      for(const i of LR)for(const j of LR) {
        const v=[a+.013*s,y+i*(h*.5-.046),z+j*(w*.5-.046)];
        b.tube(v,add(v,face,.011),.014,nickel,'metal',6);
      }
      for(const d of LR)b.box([a+.023*s,y+.5*h,z+d*w*.255],[.044,.035,.107],rim,'metal');
      b.box([a+.021*s,y-.23*h,z],[.04,.048,.15],p.nose);
      b.tube([a+.053*s,y-.23*h,z-.06],[a+.053*s,y-.23*h,z+.06],.011,nickel,'metal',6);
    }
    // Round service cap, inspection steps and the supply line leading
    // out of the tank. Terminate both ends in brackets, clear of the door.
    for(const z of [1.32,2.76]){
      const centre=[1.621*s,-.236,z];
      b.lathe(centre,Y,[[-.037,.119],[.001,.115],[.018,.085],[.021,.009]],[p.trim,rim,p.sash],'metal',10);
      b.box(add(centre,Y,.028),[.109,.023,.032],nickel,'metal');
    }
    b.pipe([[1.62*s,-.33,2.38],[1.56*s,-.165,2.38],[1.39*s,-.151,2.29],
      [1.354*s,-.107,2.033],[1.221*s,-.056,2.02]],.03,seal,'metal',7);
    for(const y of [-.88,-.6]) {
      b.pipe([[1.22*s,y,-3.68],[1.41*s,y-.037,-3.66],
        [1.41*s,y-.037,-3.279],[1.22*s,y,-3.26]],.019,rim,'metal',6);
      for(let i=0;i<4;i++)b.box([1.41*s,y-.033,-3.61+.093*i],[.049,.043,.029],p.trim);
    }
    // Ventilation outlet above the rear service bay.
    b.box([1.239*s,-.344,2.993],[.03,.315,.41],ink,'metal');
    for(let i=0;i<5;i++)b.box([1.265*s,-.473+i*.061,2.993],[.064,.029,.389],p.coat,'coat',[0,0,-s*.35]);
  }
}

function tanks(b,p){
  for(const s of LR){
    const o=[s*1.621,-.653,1.802];
    b.lathe(o,Z,[[-1.30,.014],[-1.246,.19],[-1.16,.294],[-1.014,.373],[-.914,.397],[1.513,.397],[1.725,.338],[1.86,.225],[1.916,.009]],
      [p.shade,p.coat,p.coat,p.shade,p.coat,p.coat,p.shade,p.bottom],'coat',16,0,TAU,true);
    for(const z of [-.85,.29,1.465]){
      const a=add(o,Z,z);
      b.tube(add(a,Z,-.045),add(a,Z,.045),.413,p.nose,'coat',14,.413,false);
      b.box(add(a,[.405*s,0,0]),[.043,.137,.071],rim,'metal');
    }
    b.tube(add(o,Z,-1.27),add(o,Z,-1.318),.116,seal,'metal',12);
    b.tube([s*1.942,-.493,2.69],[s*2.014,-.464,2.69],.089,p.nose,'metal',10);
    for(const z of [.811,1.99,3.104]){
      b.tube([s*1.216,-.313,z],[s*1.53,-.385,z],.054,rim,'metal');
      b.tube([s*1.211,-.873,z],[s*1.51,-.942,z],.045,seal,'metal');
    }
  }
}

export function transportHull(b,g){
  const p=b.rescue?polar:field;
  markings(b.rescue);
  nose(b,p);cabinShell(b,p);stern(b,p);tanks(b,p);wheels(b,p);
  const door=cabinSides(b,p,g);
  if(!b.rescue)servicePanels(b,p);
  return {door,...boom(b,p,false),...machinery(b,p)};
}

// Tandem assault airframe. The two stepped canopies are separate shells
// above the armoured sill, leaving space for the lower observer's station.
const bodyStations=[
  // z, beam, keel, sill, upper edge
  [-5.433,.184,-.392,-.118,-.024],[-5.221,.461,-.549,-.096,.052],
  [-4.956,.643,-.673,-.064,.094],[-4.248,.725,-.721,-.061,.121],
  [-3.781,.775,-.795,-.031,.204],[-3.502,.795,-.866,.043,.369],
  [-3.053,.826,-.949,.074,.455],[-2.471,.89,-1.016,.094,.532],
  [-1.912,.988,-1.064,.1,.746],[-1.153,.988,-1.064,.1,.746],
  [-.393,.988,-1.064,.1,.746],[.367,.988,-1.064,.1,.746],
  [1.127,.988,-1.064,.1,.746],[1.887,.988,-1.064,.1,.746],
  [2.49,.94,-.929,.062,.843],[2.966,.77,-.687,.071,.946],
  [3.455,.563,-.352,.181,.964],[3.944,.445,-.053,.248,.911]
];

function assaultShell(b,p) {
  const vertex=(s,i,j)=>{
    const [z,x,h,low,high]=bodyStations[i];
    return [[0,h,z],[x*.543*s,h+.024,z],[x*.834*s,h+.141,z],
      [x*s,low-.14,z],[x*s,low,z],[x*s,high,z],[x*.756*s,high+.058,z],[0,high+.073,z]][j];
  };
  for(const s of LR){
    const v=(i,j)=>vertex(s,i,j),out=times(X,s);
    for(let i=0;i<bodyStations.length-1;i++){
      const window=i>=8&&i<=12;
      for(let j=0;j<7;j++){
        const q=[v(i,j),v(i,j+1),v(i+1,j+1),v(i+1,j)];
        const n=j<2?[.31*s,-1,0]:j<5?out:[.38*s,1,0];
        if(window&&j===4&&i!==12){
          frame(b,q,out,p.coat,.802);
          b.tube(v(i,j),v(i,j+1),.022,p.shade,'coat',6);
          continue;
        }
        const col=i<8&&j>4?0x213130:j<2?p.bottom:j===2?p.shade:j===3?p.nose:j===5?p.shade:p.coat;
        b.patch(q,col,'coat',n);
      }
    }
    for(const i of [0,17]){
      for(let j=0;j<6;j++)b.patch([v(i,0),v(i,j+1),v(i,j+2)],p.nose,'coat',[0,0,i?1:-1]);
    }
    // Hinged armour plates alongside the lower observer's compartment.
    for(let j=2;j<=6;j++){
      const q=[v(j,2),v(j,4),v(j+1,4),v(j+1,2)].map(pt=>add(pt,out,.017));
      q[0]=mid(q[0],q[1],.113);q[3]=mid(q[3],q[2],.113);
      b.patch(q,j===4?p.sash:p.coat,'coat',out);
      b.tube(q[0],q[3],.013,p.nose,'metal',5);
    }
    for(const z of [-1.918,-1.153,-.393,.367,1.127,1.887]){
      b.box([.994*s,-.352,z],[.024,.858,.022],p.trim);
      b.box([s*1.012,.026,z+.101],[.039,.059,.169],p.light);
      b.box([s*1.031,.027,z+.116],[.031,.021,.12],seal,'metal');
    }
    b.box([.991*s,.777,-.469],[.047,.087,3.287],p.shade);
    b.box([1.006*s,-.043,-1.529],[.032,.094,.471],ink,'metal');
    b.box([1.006*s,.41,1.51],[.033,.656,.756],p.trim);
    label(b,[1.03*s,.411,1.501],times(Z,-s*.627),times(Y,.476),1);
    b.pipe([[.922*s,-.626,1.01],[1.007*s,-.791,1.035],[1.007*s,-.791,1.823],[.915*s,-.614,1.844]],.018,rim,'metal');
    // Axial air scoops and structural fairings beneath the combat engine bay.
    b.lathe([s*.904,.789,1.126],Z,[[-.695,.081],[-.423,.155],[.774,.163],[1.225,.075],[1.44,.017]],
      [p.shade,p.coat,p.shade,p.nose],'coat',9);
    b.pipe([[s*.614,-.202,-3.72],[s*.827,-.294,-3.989],[s*.827,-.342,-4.787]],.022,rim,'metal',6);
  }
  b.box([0,.041,-.539],[1.764,.057,2.97],0x1f2c29,'cabin');
  b.box([0,.374,1.154],[1.917,.701,.07],0x374639,'cabin');
  b.box([0,.374,-1.932],[1.914,.701,.07],0x35423b,'cabin');
  for(const s of LR){
    b.box([s*.705,.151,-.286],[.274,.237,2.317],0x435339,'cabin');
    for(let i=0;i<4;i++)b.tube([.826*s,.142,-1.326+.691*i],[.826*s,.724,-1.326+.691*i],.021,rim,'cabin',6);
  }
}

function bubble(b,p,back) {
  // z, lower corners, base, crest. The first station is the windscreen
  // foot, the last the armour bulkhead between the two seats.
  const rows=back?[
    [-3.721,.544,.362,.53],[-3.482,.611,.44,1.075],[-3.266,.632,.492,1.318],
    [-2.967,.644,.533,1.461],[-2.59,.631,.561,1.419],[-2.364,.579,.612,1.186],[-2.203,.501,.681,.969]
  ]:[
    [-5.19,.323,.063,.145],[-4.938,.489,.113,.637],[-4.722,.552,.132,.852],
    [-4.365,.612,.169,.974],[-4.053,.612,.207,.947],[-3.835,.578,.25,.836],[-3.635,.54,.319,.584]
  ];
  for(const s of LR){
    const pt=(i,j)=>{
      const [z,w,base,top]=rows[i],k=j*Math.PI/8;
      return [s*w*Math.cos(k),base+(top-base)*Math.sin(k),z];
    };
    const normal=(i,j)=>{
      const k=j*Math.PI/8,tilt=[-2.3,-1.024,-.679,-.197,.19,.731,1.69][i];
      return unit([s*Math.cos(k),Math.sin(k),tilt*Math.sin(k)]);
    };
    for(let i=0;i<rows.length-1;i++)for(let j=0;j<4;j++){
      const quad=[pt(i,j),pt(i,j+1),pt(i+1,j+1),pt(i+1,j)];
      const N=[normal(i,j),normal(i,j+1),normal(i+1,j+1),normal(i+1,j)];
      const opaque=i===5||(i>2&&j===0)||(i===4&&j===3);
      if(opaque)b.patch(quad,j===0?p.shade:p.coat,'coat',N);
      else {
        const a=i/5,c=(i+1)/5,u=j/4,v=(j+1)/4;
        b.patch(quad,0xffffff,'pane',N,[[a,u],[a,v],[c,v],[c,u]]);
      }
    }
    for(let i=0;i<rows.length-1;i++){
      const a=pt(i,0),c=pt(i+1,0),o=times(X,s);
      b.quad(a,add(a,Y,-.129),add(c,Y,-.129),c,p.nose,'coat',o);
      b.tube(a,c,.035,p.shade,'coat',6);
    }
    for(const i of [0,2,4,5,6]){
      const line=Array.from({length:5},(_,k)=>pt(i,k));
      b.pipe(line,i===2?.023:.034,i===4?p.nose:p.shade,'coat',6);
    }
    b.pipe([pt(0,1),pt(1,1),pt(2,1),pt(3,1),pt(4,1)],.022,p.nose,'coat',6);
    b.pipe([pt(3,1),pt(3,2),pt(3,3)],.014,rim,'metal',5);
    if(s<0){
      b.pipe(rows.map((_,i)=>pt(i,4)),.021,seal,'metal',6);
      b.pipe([pt(0,2),add(pt(1,3),Z,-.031),add(pt(2,3),Z,-.037)],.013,ink,'metal',5);
    }
    for(const i of [0,6]){
      for(let j=0;j<4;j++)b.patch([[0,rows[i][2],rows[i][0]],pt(i,j),pt(i,j+1)],p.nose,'coat',[0,0,i?1:-1]);
    }
  }
}

function racks(b,p){
  for(const s of LR){
    const surf=(x,z)=>[x*s,.074-(x-.87)*.114,z];
    const a=surf(.887,-1.565),c=surf(3.421,-.793),d=surf(3.421,.142),e=surf(.887,.361);
    const under=[0,-.135,0],o=times(X,s);
    b.quad(a,c,d,e,p.coat,'coat',Y);
    b.quad(add(a,under),add(c,under),add(d,under),add(e,under),p.bottom,'coat',[0,-1,0]);
    b.quad(a,c,add(c,under),add(a,under),p.shade,'coat',[0,0,-1]);
    b.quad(e,d,add(d,under),add(e,under),p.shade,'coat',Z);
    b.quad(c,d,add(d,under),add(c,under),p.shade,'coat',o);
    b.tube(a,c,.036,p.trim);
    b.tube(e,d,.028,p.shade);
    // Outboard fence and the paired narrow tubes beneath it.
    b.box([3.418*s,-.203,-.299],[.119,.569,.917],p.shade,'coat',[.12,0,0]);
    for(const i of LR){
      const x=3.412*s+i*.092;
      b.tube([x,-.489,-1.211],[x,-.489,.528],.076,0x343a2b,'coat',8);
      b.tube([x,-.489,-1.293],[x,-.489,-1.12],.041,p.shade,'coat',8,.079);
      b.tube([x,-.489,-.95],[x,-.489,-.879],.079,0xc4b06c,'coat',8);
      b.box([x,-.489,.391],[.042,.312,.227],p.trim);
    }
    b.ball([s*3.493,-.063,-.638],.051,s<0?0xf52b18:0x4fc66c,'lit',6,4);
    for(const x0 of [1.55,2.55]){
      const x=x0*s;
      const top=surf(x0,0)[1]-.066;
      b.box([x,(top-.39)*.5,-.473],[.159,top+.39,.619],p.shade);
      b.box([x,-.339,-.453],[.291,.085,.787],p.trim);
      b.lathe([x,-.6,-.483],Z,[[-.808,.009],[-.808,.221],[-.796,.259],[-.68,.265],[-.647,.259],
        [.581,.261],[.625,.266],[.701,.243],[.788,.211],[.791,.012]],
        [0x373b35,rim,p.nose,p.shade,0x383f31,rim,p.nose,p.shade,ink],'coat',12);
      for(const z of [-.909,-.077])b.tube([x,-.6,z],[x,-.6,z+.052],.271,p.shade,'coat',12,.271,false);
      for(let k=0;k<13;k++){
        const r=k===12?0:.164,t=k*TAU/12;
        const at=[x+r*Math.cos(t),-.6+r*Math.sin(t),-1.296];
        b.tube(at,add(at,Z,.008),.032,0x111717,'metal',5);
      }
    }
  }
}

function gunshipChin(b,p){
  b.ball([0,-.252,-5.212],[.405,.29,.374],p.nose,'coat',12,7);
  b.tube([0,-.296,-5.449],[0,-.296,-5.586],.184,ink,'metal',10,.137);
  b.tube([0,-.296,-5.583],[0,-.296,-5.604],.075,0x27414b,'metal',10);
  for(const s of LR) {
    b.ball([.416*s,-.349,-4.972],[.131,.148,.229],p.shade);
    b.tube([.413*s,-.357,-5.119],[.413*s,-.357,-5.21],.087,seal,'metal');
    b.tube([.413*s,-.357,-5.205],[.413*s,-.357,-5.221],.056,0x72848c,'metal');
  }
  b.ball([0,-.647,-4.916],[.316,.316,.295],0x353b35,'metal',12,7);
  b.tube([0,-.751,-4.907],[0,-.751,-5.222],.127,seal,'metal',10,.091);
  for(const x of LR)for(const y of LR)b.tube([x*.029,-.75+y*.029,-5.187],[x*.029,-.75+y*.029,-5.594],.019,0x202525,'metal',6);
  for(const z of [-5.244,-5.491])b.tube([0,-.75,z],[0,-.75,z-.044],.073,rim,'metal');
}

export function assaultHull(b) {
  markings(false);
  const p=gunship;
  assaultShell(b,p);bubble(b,p,false);bubble(b,p,true);
  wheels(b,p,true);racks(b,p);gunshipChin(b,p);gunshipBay(b,p);
  return {...boom(b,p,true),...machinery(b,p,true)};
}
