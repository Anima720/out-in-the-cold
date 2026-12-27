// Cold-weather road vehicles. Each variant has a shared static shell, with
// a private steering wheel, hinged doors, tailboard and rolling wheel set.
import { THREE as T, V3, clamp, damp, angDiff } from './core.js';
import { lorryKit,scoutKit } from './road-detail.js';
import { shadeFleet } from './fleet-shade.js';
import { H, TAU, sides, Panels, pivot, contact, seat, dashboard, fitWheels, runWheels } from './motor-kit.js';

const ink=0x222729,rubber=0x1c2021,steel=0x8b9594,gray=0x596160,ice=0xe1ecf2;
const military={main:0x697853,mid:0x505d42,trim:0x3a4335,rim:0x637152};
const field={main:0x515d68,mid:0x39434c,trim:0x252d34,rim:0x909793};
const mine={main:0xc1823d,mid:0x9e6531,trim:0x575033,rim:0x7f8176};
const lorry={x:-.566,y:1.976,z:-2.618,r:.185,w:2.156};
const light={x:-.421,y:1.147,z:-.594,r:.162,w:1.816};
const truckAxles={radius:.551,width:.392,tread:1.087,axles:[-3,.7,2.3],color:military.rim};
const suvAxles={radius:.385,width:.278,tread:.858,axles:[-1.55,1.51],color:field.rim};
const bank=new Map();

// A shadowed frame, drop axles, shafts, differential housings, brake
// canisters and leaf springs occupy the open space below the cargo floor.
function frame(b,layout,z0,z1) {
  const {radius:r,tread,axles}=layout, light=r<.45, y=light ? .431 : .836;
  for(const a of sides){
    b.block(a*tread*.623,y,(z0+z1)/2,.145,light ? .131 : .212,z1-z0,ink);
    for(const z of axles) {
      const x=a*tread*.724;
      for(let k=0;k<3;k++)b.block(x,r+.086+k*.025,z,.099,.023,r*(1.94-.225*k),k?gray:ink);
      for(const q of sides)b.link([x,r+.094,z+q*r*.72],[x,y+.059,z+q*r*.79],.033,ink);
      b.link([x-.19*a,y+.101,z+.173],[x,r,z],.043,steel);
      b.rod(x,r,z,r*.329,.147,ink,0,H,12);
    }
  }
  for(const z of axles) {
    b.rod(0,r,z,.081,2*tread,ink,0,H);
    b.rod(0,r,z,r*.339,.286,gray,H,0,12);
    b.rod(0,r,z+.146,r*.262,.057,ink,H);
    b.block(0,y,z+.21,tread*1.288,.107,.167,gray);
  }
  const d=axles.at(-1)-axles[0];
  b.rod(0,r+.012,axles[0]+d*.5,.053,d,steel,H);
  b.rod(-.318,r+.016,z1-.54,.112,.683,gray,H);
  b.rod(-.318,r+.014,z1-.061,.052,.326,steel,H);
  b.rod(-.318,r+.014,z1+.107,.042,.017,ink,H);
}

function lamps(b,x,y,z,scale,lit) {
  const r=.131*scale;
  b.rod(x,y,z,r*1.222,.12,ink,H,0,18);
  b.hoop(x,y,z-.066,r,.017*scale,steel,0,0,18);
  b.rod(x,y,z-.069,r*.945,.027,lit?0xffe4ad:0xb9bdab,H,0,18,1,lit?'light':'shell');
  b.rod(x,y,z-.086,r*.492,.02,lit?0xfff8cd:0xc6d3d2,H,0,14,1,lit?'light':'shell');
  for(let j=-1;j<=1;j++)b.block(x,y+j*r*.58,z-.112,r*2.174,.012,.016,ink);
}
function tail(b,x,y,z,lit) {
  b.block(x,y,z,.322,.174,.1,ink,0,0,0,.017);
  for(const s of sides)b.block(x+.072*s,y,z+.058,.121,.097,.035,
    s<0?0xbe2421:0xcf7125,0,0,0,0,lit?'light':'shell');
  for(let i=0;i<3;i++)b.block(x,y+.044*(i-1),z+.079,.282,.011,.017,ink);
}
function windshield(b,width,y,z,h,a,paint) {
  b.window(0,y,z,width*2,h,a);
  const dz=h*Math.sin(a)*.5,dy=h*Math.cos(a)*.5;
  for(const s of sides){
    b.block(s*width,y,z,.094,h+.105,.098,paint,a,0,0,.016);
    b.block(s*(width-.05),y,z,.028,h+.022,.065,rubber,a);
    b.block(0,y+s*dy,z+s*dz,2*width,.061,.103,rubber,a);
    // Each wiper has a pivot, a light arm and a separate rubber blade.
    const x=(s-.521)*width*.492;
    b.rod(x,y-dy,z-dz-.079,.031,.077,gray,H);
    b.link([x,y-dy,z-dz-.121],[x+.359*width,y-dy+.153,z-dz-.05],.012,ink);
    b.link([x+.098*width,y-dy+.083,z-dz-.071],[x+.657*width,y-dy+.22,z-dz+.015],.017,rubber);
    b.block(s*width*.498,y+dy-.051,z+dz+.105,width*.713,.142,.051,ink,.09);
  }
  b.link([0,y+dy-.005,z+dz+.051],[0,y+dy-.146,z+dz+.132],.017,ironGray);
  b.block(0,y+dy-.142,z+dz+.137,.279,.088,.041,ink,0,0,0,.009);
  b.block(0,y+dy-.142,z+dz+.159,.252,.061,.011,steel);
}
const ironGray=0x475054;
function door(group,s,address,x,z,l,floor,waist,top,paint,mirror=false) {
  const parent=pivot(group,'door '+address,x*s,0,z),t=l*.5,b=new Panels();
  const inner=waist-floor,h=top-waist,middle=(waist+top)/2;
  b.block(0,floor+inner*.5,t,.095,inner,l-.014,paint.main,0,0,0,.021);
  b.block(s*.051,floor+.236,t,.027,.206,l*.743,paint.mid,0,0,0,.006);
  b.block(s*.06,floor+.144,t,.022,.036,l-.048,ink);
  b.block(0,waist-.019,t,.124,.062,l,paint.mid,0,0,0,.009);
  b.block(0,waist+.014,t,.088,.033,l-.018,rubber);
  b.block(0,top-.026,t,.065,.061,l,paint.mid);
  for(const j of sides){
    b.block(0,middle,t+(t-.032)*j,.066,h,.066,paint.main);
    b.block(0,middle,t+(t-.068)*j,.043,h-.055,.015,rubber);
  }
  b.window(0,middle,t,l-.103,h-.043,0,s*H);
  b.block(s*.061,waist-.153,l-.231,.044,.077,.232,paint.trim,0,0,0,.011);
  b.block(s*.09,waist-.147,l-.223,.034,.029,.181,steel);
  b.rod(s*.084,waist-.228,l-.151,.018,.02,steel,0,H);
  b.block(s*-.062,floor+inner*.521,t,.078,inner-.091,l-.092,ink,0,0,0,.017);
  b.block(s*-.131,waist-.295,t,.091,.058,l*.65,gray,0,0,0,.013);
  b.block(s*-.117,waist-.117,t-.082,.047,.053,.209,steel);
  b.rod(s*-.109,floor+.164,.169,.091,.041,rubber,0,H,14);
  for(let j=-2;j<=2;j++)b.block(s*-.135,floor+.164+j*.023,.169,.015,.011,.116,gray);
  if(mirror){
    for(const yy of [waist-.048,waist+.119])
      b.link([s*.051,yy,.078],[s*.228,waist+.145,-.064],.021,ink);
    b.block(s*.251,waist+.21,-.062,.149,h*.456,.083,ink,0,-s*.262,0,.017);
    b.block(s*.238,waist+.209,-.014,.123,h*.394,.018,steel,0,-s*.262);
  }
  b.build(parent,'door '+address);
}

function truckCab(group,b,p,lit) {
  // A bonnet short enough for a clear driver's view over the nose.
  b.block(0,1.151,-2.227,2.281,.143,1.625,p.trim,0,0,0,.019);
  b.block(0,1.581,-1.513,2.303,.865,.096,p.main);
  b.block(0,2.572,-1.513,2.303,.191,.096,p.main);
  b.window(0,2.252,-1.513,1.439,.466);
  for(const s of sides) {
    b.block(s*.911,2.245,-1.513,.472,.496,.095,p.main);
    b.block(s*1.121,1.924,-1.597,.093,1.462,.214,p.mid);
    b.block(s*1.119,1.673,-2.992,.095,.863,.284,p.main);
    b.block(s*1.138,1.205,-2.335,.167,.143,1.352,p.trim);
    for(let j=0;j<2;j++){
      const sx=(1.202-.062*j)*s,sy=.656+j*.28;
      b.block(sx,sy,-2.082,.346,.063,.721,ink);
      for(let k=0;k<7;k++)b.block(sx,sy+.036,-2.38+k*.102,.313,.015,.051,steel);
    }
    for(const z of [-2.372,-1.768])b.block(s*.99,.949,z,.063,.642,.074,ink);
    b.block(s*.996,1.016,-2.385,.507,.522,.069,rubber,-.104);
    door(group,s,s<0?0:1,1.126,-2.858,1.168,1.226,2.019,2.636,p,true);
    seat(b,s*.566,1.71,-2.124,.646);
    // Fixed quarter light between the windscreen pillar and the hinge.
    b.quad([s*1.102,2.014,-3.141],[s*1.102,2.013,-2.823],
      [s*1.102,2.646,-2.824],[s*1.102,2.646,-3.005],0xbcd7dd,'glass');
  }
  lorryKit(b,p);dashboard(b,group,lorry);
  windshield(b,1.106,2.329,-3.074,.634,.205,p.main);
  b.block(0,2.652,-2.319,2.362,.127,1.746,p.main,0,0,0,.021);
  b.block(0,2.728,-2.319,2.219,.041,1.629,ice,0,0,0,.01);
  b.block(0,2.646,-3.164,2.398,.064,.134,p.mid);
  for(let i=-1;i<=1;i++)b.block(i*.292,2.727,-3.059,.103,.057,.104,0xd6943d,0,0,0,0,lit?'light':'shell');
  b.block(0,1.428,-3.531,1.708,.747,1.313,p.mid,0,0,0,.028);
  b.block(0,1.649,-3.058,2.25,.82,.207,p.main,0,0,0,.026);
  b.block(0,1.895,-3.637,1.77,.113,1.182,p.main,-.133,0,0,.025);
  b.block(0,1.968,-3.611,.973,.039,.921,p.mid,-.133,0,0,.007);
  b.block(0,1.417,-4.206,1.467,.768,.103,p.main,0,0,0,.022);
  b.block(0,1.412,-4.266,1.334,.634,.029,ink);
  for(let i=-7;i<=7;i++)b.block(i*.086,1.413,-4.305,.029,.619,.062,p.mid);
  for(let i=-1;i<=1;i++)b.block(0,1.4+i*.19,-4.319,1.338,.035,.032,p.main);
  b.block(0,1.531,-4.346,.194,.127,.047,steel,0,0,0,.01);
  b.block(0,.929,-4.229,2.466,.214,.179,p.trim,0,0,0,.026);
  b.block(0,.773,-4.106,1.477,.183,.177,ink,-.417);
  b.sign(0,0,.921,-4.329,.567,.142,Math.PI);
  for(const s of sides) {
    b.block(s*1.064,1.262,-3.428,.429,.172,1.928,p.main,0,0,0,.026);
    b.block(s*1.064,1.177,-4.097,.411,.235,.389,p.mid,0,0,0,.018);
    b.block(s*.977,1.474,-4.156,.482,.384,.117,p.main,0,0,0,.019);
    b.block(s*1.116,1.713,-4.122,.121,.077,.104,0xbf6e29);
    b.block(s*1.105,1.313,-3.423,.319,.073,1.665,p.mid,0,0,0,.016);
    b.block(s*.879,1.549,-3.622,.065,.344,.736,ink);
    for(let i=0;i<9;i++)b.block(s*.922,1.56,-3.923+i*.077,.043,.294,.036,p.main,-.186);
    b.block(s*.953,.923,-4.334,.182,.21,.145,ink);
    b.hoop(s*.722,.909,-4.36,.082,.023,steel,0,H);
    lamps(b,s*.969,1.509,-4.22,.946,lit);
  }
}

const canvas=(i,j)=>{
  // Creases are deeper between the sewn bows. The lower hem is cinched
  // into the tie-downs, while the centre carries a little snow.
  const z=-1.06+4.612*i/24,sag=Math.sin(Math.PI*i/6)**2;
  const u=Math.abs(j),s=Math.sign(j);
  const flap=Math.sin(i*2.672+j*.83)*.019+Math.sin(i*.616-j*1.23)*.012;
  const x=u<5?(j*.285):u===5?s*1.196:s*(1.253+sag*.023+flap);
  const y=u<5?3.525-.016*u*u-.054*sag:3.159-(u-5)*.245-.045*sag+.92*flap;
  return [x,y,z];
};
function troopBed(group,b,p) {
  b.block(0,1.516,1.231,2.423,.291,4.62,p.mid,0,0,0,.025);
  for(let i=-6;i<=6;i++)b.block(i*.18,1.679,1.235,.172,.04,4.608,i%2?0x786443:0x655539);
  for(const z of [-.881,.189,1.252,2.318,3.389])b.block(0,1.321,z,2.458,.199,.147,ink);
  b.block(0,1.991,-1.054,2.461,.618,.077,p.main);
  for(let j=-9;j<9;j++){
    const a=canvas(0,j),c=canvas(0,j+1);
    b.quad(a,c,[0,2.246,-1.064],[0,2.246,-1.064],0xe4dfba,'cloth');
  }
  const ridge=i=>{
    const z=-1.06+4.612*i/24,sag=Math.sin(Math.PI*i/6)**2;
    const span=Math.min(1,Math.sqrt(Math.min(i,24-i)/4.4));
    const row=[];
    for(let k=-4;k<=4;k++){
      const x=k/4*span*(.779+.09*Math.sin(i*.879+k*.415)+.039*Math.cos(i*2.349+k));
      row.push([x,3.552-.016*(x/.285)**2-.054*sag-.019*(k/4)**4,z]);
    }
    return row;
  };
  let prev=ridge(1);
  for(let i=2;i<24;i++){
    const next=ridge(i);
    for(let k=0;k<8;k++)b.quad(prev[k],next[k],next[k+1],prev[k+1],k===7||k===0?0xb3c4cb:ice);
    prev=next;
  }
  for(let i=0;i<24;i++)for(let j=-9;j<9;j++){
    const hue=(i%6===0||j===-6||j===5)?0xd3cda5:0xf5f1c1;
    const a=canvas(i,j),c=canvas(i+1,j),d=canvas(i+1,j+1),e=canvas(i,j+1);
    b.quad(a,c,d,e,hue,'cloth');
  }
  for(let i=0;i<=24;i+=6)for(let j=-9;j<9;j++){
    const a=canvas(i,j),c=canvas(i,j+1);
    for(const v of [a,c]){v[1]-=.026;v[0]*=.951;}
    b.link(a,c,.027,gray);
  }
  for(const s of sides){
    b.block(s*1.19,1.982,1.251,.106,.581,4.592,p.trim);
    for(let j=0;j<3;j++)b.block(s*1.241,1.785+j*.19,1.251,.061,.159,4.591,p.main,0,0,0,.008);
    b.block(s*1.216,2.264,1.251,.124,.077,4.577,p.mid);
    for(let i=0;i<=8;i++){
      const z=-.989+i*.555;
      if(i%2===0)b.block(s*1.284,1.99,z,.042,.699,.093,p.mid);
      b.rod(s*1.306,2.023,z,.023,.03,steel,0,H,6);
      b.hoop(s*1.294,2.19,z,.038,.011,ink,0,H,10);
      b.link([s*1.284,2.19,z],[s*1.276,2.412,z+.122],.013,0x9c9872);
      b.link([s*1.284,2.19,z],[s*1.261,2.421,z-.112],.012,0x9c9872);
    }
    for(let i=0;i<3;i++)b.block(s*(.79+i*.145),2.084,1.134,.137,.073,4.181,i===1?0x836343:0x6f583b,0,0,0,.011);
    for(const z of [-.719,.568,1.651,2.883]){
      b.block(s*.892,1.909,z,.086,.371,.103,ink);
      b.block(s*.929,2.026,z,.429,.066,.105,gray);
    }
    for(let j=0;j<2;j++)b.block(s*1.104,2.342+j*.171,1.214,.05,.139,4.133,0x715c40);
    b.block(s*1.106,1.151,3.131,.449,.593,.047,rubber,-.097);
    for(const z of [.28,1.592,2.714])b.block(s*1.039,1.222,z,.474,.124,1.278,p.mid);
    b.block(s*1.016,.884,-.652,.419,.579,1.234,gray,0,0,0,.025);
    for(const z of [-1.084,-.265])b.block(s*1.029,.89,z,.453,.618,.089,ink);
    b.rod(s*1.147,1.189,-.715,.059,.094,steel);
    b.block(s*.966,1.293,3.452,.487,.268,.138,p.trim);
    tail(b,.966*s,1.316,3.566,true);
    b.rod(s*.811,.936,3.445,.05,.379,gray);
    b.hoop(s*.811,.812,3.477,.083,.021,steel,0,H);
  }
  b.rod(0,3.352,3.534,.095,2.222,0xf0e4bd,0,H,15,1,'cloth');
  for(let i=-1;i<=1;i++)b.rod(i*.727,3.352,3.534,.107,.085,ink,0,H,12);
  b.block(0,1.288,3.543,.661,.194,.073,ink);
  b.sign(0,0,1.283,3.589,.536,.134);
  b.rod(-1.021,1.822,-1.304,.084,2.262,gray);
  b.rod(-1.021,2.896,-1.304,.079,.303,ink);
  b.rod(-1.021,3.076,-1.371,.075,.204,ink,-.571);
  const gate=pivot(group,'tailgate',0,1.687,3.528),q=new Panels();
  q.block(0,.288,.028,2.416,.577,.077,p.mid);
  for(let j=0;j<3;j++)q.block(0,.104+j*.181,.072,2.357,.149,.043,p.main,0,0,0,.01);
  for(const s of sides) {
    q.rod(s*.827,.018,.038,.052,.366,steel,0,H,12);
    q.block(s*1.035,.29,.107,.087,.612,.057,p.trim);
    q.block(s*1.037,.464,.153,.153,.094,.063,steel);
    q.block(s*1.038,.413,.196,.049,.141,.053,ink);
  }
  q.sign(7,0,.314,.098,.816,.204);q.build(gate,'tailgate');
}

function cargo(b,p) {
  // Parked box body, closed workshop doors and a ladder to the roof.
  b.block(0,2.239,1.211,2.477,2.251,4.657,p.main,0,0,0,.025);
  b.block(0,3.385,1.213,2.549,.092,4.716,p.mid);
  b.block(0,3.47,1.196,2.542,.111,4.723,ice,0,0,0,.019);
  for(const s of sides){
    b.block(s*1.067,.963,-.636,.312,.524,1.16,gray,0,0,0,.021);
    b.block(s*1.108,.925,3.123,.433,.771,.063,rubber,-.11);
    for(let j=0;j<9;j++)b.block(s*1.251,2.215,-1.067+j*.564,.047,2.228,.052,p.mid);
    for(const y of [1.178,1.393,3.149])b.block(s*1.264,y,1.204,.059,.072,4.634,p.trim);
    b.block(s*1.267,2.039,1.182,.063,.261,4.616,0xdbc899);
    b.sign(6,s*1.315,2.035,1.291,.889,.222,s*H);
    b.block(.593*s,2.259,3.561,1.153,2.067,.069,p.mid);
    b.block(.593*s,2.259,3.608,1.048,1.955,.037,p.main);
    b.rod(.144*s,2.246,3.647,.033,2.137,steel);
    for(const y of [1.38,2.191,3.035])b.block(s*1.122,y,3.64,.171,.075,.082,ink);
    b.block(s*.283,2.041,3.707,.303,.056,.054,ink);
    tail(b,.986*s,1.042,3.51,false);
  }
  for(let j=0;j<7;j++)b.block(-.789,1.351+.312*j,3.733,.478,.038,.074,steel);
  for(const s of sides)b.rod(-.789+s*.221,2.28,3.693,.028,2.339,gray);
  b.sign(3,.622,1.521,3.637,.612,.153);
}

function lorryBody(parked) {
  const group=new T.Group(),b=new Panels(),p=parked?mine:military;
  contact(group,2.731,7.831,-.313,truckAxles);frame(b,truckAxles,-3.98,3.403);
  truckCab(group,b,p,!parked);
  if(parked)cargo(b,p);else troopBed(group,b,p);
  b.build(group);
  return group;
}

function suvBody() {
  const group=new T.Group(),b=new Panels(),p=field;
  contact(group,2.063,4.89,-.091,suvAxles);frame(b,suvAxles,-2.284,2.119);
  b.block(0,.348,-.014,1.802,.112,4.377,p.trim);
  b.block(0,.436,.142,1.781,.048,3.788,ink);
  b.block(0,1.831,.821,1.942,.096,2.87,p.main,0,0,0,.021);
  b.block(0,1.897,.855,1.678,.051,2.751,ice,0,0,0,.012);
  b.block(0,.697,-1.695,1.406,.738,1.449,p.mid,0,0,0,.023);
  b.block(0,.971,-1.68,1.937,.331,1.457,p.main,-.059,0,0,.027);
  b.block(0,1.143,-1.686,1.433,.052,1.353,p.mid,-.059,0,0,.012);
  b.block(0,.801,-.984,1.818,.729,.179,p.main);
  b.block(0,.81,2.143,1.828,.789,.123,p.main);
  b.block(0,.557,1.771,1.389,.439,.779,p.trim);
  b.block(0,1.136,1.683,1.793,.044,.967,ink);
  b.window(0,1.495,2.159,1.759,.677,-.084);
  b.block(0,1.742,2.227,1.859,.069,.171,p.mid);
  b.block(0,.566,2.218,2.012,.221,.19,rubber,0,0,0,.028);
  b.block(0,.499,-2.406,2.024,.253,.193,rubber,0,0,0,.028);
  b.block(0,.348,-2.31,1.162,.148,.141,steel,-.273);
  b.block(0,.852,-2.411,1.299,.404,.097,ink,0,0,0,.016);
  for(let j=-2;j<=2;j++)b.block(0,.845+.071*j,-2.471,1.122,.029,.041,gray);
  b.block(0,.852,-2.495,.117,.083,.03,steel,0,0,.596);
  b.sign(1,0,.489,-2.513,.443,.111,Math.PI);
  dashboard(b,group,light);windshield(b,.919,1.494,-.862,.735,.522,p.main);
  for(const s of sides){
    for(const z of [-1.55,1.51]){
      // Form the wheel opening from tangential fender facets instead of
      // pushing a tire through a full rectangular fender.
      for(let j=-5;j<=5;j++){
        const angle=j*.296;
        const y=.391+.461*Math.cos(angle),wz=z+.461*Math.sin(angle);
        b.block(s*.842,y,wz,.323,.104,.161,p.main,angle);
        b.block(s*.994,y-.015,wz,.059,.091,.153,rubber,angle);
      }
      b.block(.856*s,.463,z+.464,.347,.603,.074,ink,-.104);
    }
    for(const z of [-2.227,-.925,2.001])b.block(s*.828,.645,z,.249,.462,.289,p.main);
    b.block(s*.923,.393,.19,.146,.137,1.937,p.mid);
    b.block(s*.989,.335,.19,.199,.077,1.788,ink);
    b.block(s*.904,.789,-.806,.123,.73,.403,p.main,0,0,0,.023);
    b.quad([s*.919,1.18,-1.039],[s*.919,1.177,-.591],[s*.919,1.812,-.589],
      [s*.919,1.814,-.688],0x8eabbe,'glass');
    b.block(s*.913,.962,1.724,.119,.447,.991,p.main);
    b.window(s*.924,1.486,1.698,.931,.636,0,s*H);
    for(const z of [.379,1.241,2.161])b.block(s*.929,1.427,z,.107,.739,.098,p.mid);
    b.block(s*.929,.877,.381,.091,.896,.066,p.mid);
    b.block(s*.896,1.886,.841,.058,.125,2.548,rubber);
    b.block(s*.896,1.961,.842,.061,.045,2.525,gray);
    for(const z of [-.344,.84,2.041])b.block(s*.891,1.925,z,.124,.137,.093,p.mid);
    b.block(s*.737,.875,-2.399,.375,.262,.117,ink,0,0,0,.017);
    lamps(b,s*.692,.889,-2.437,.716,true);
    b.block(s*.889,.879,-2.463,.09,.16,.067,0xd87729,0,0,0,0,'light');
    b.block(s*.775,.501,-2.514,.196,.124,.058,p.mid);
    b.rod(s*.774,.504,-2.558,.045,.046,0xc9bb91,H,0,14);
    b.hoop(s*.575,.369,-2.494,.058,.018,steel,0,H,12);
    b.block(s*.846,.946,2.229,.191,.466,.121,rubber,0,0,0,.021);
    for(let j=0;j<3;j++)b.block(s*.846,.796+.139*j,2.302,.148,.119,.046,j===1?0xb96a26:0xac2219,0,0,0,0,'light');
    for(const y of [.739,1.161,1.616])b.block(s*.745,y,2.247,.09,.061,.069,gray);
    door(group,s,s<0?0:1,.938,-.608,.963,.427,1.169,1.808,p,true);
    door(group,s,s<0?2:3,.938,.408,.787,.427,1.169,1.808,p);
    for(const z of [-.08,.86])seat(b,s*.421,.878,z,.551);
  }
  b.link([-.814,1.954,-.146],[.814,1.954,-.146],.027,gray);
  b.link([-.814,1.954,1.623],[.814,1.954,1.623],.027,gray);
  b.block(0,1.824,2.259,.531,.054,.035,0xbc2519,0,0,0,0,'light');
  b.link([-.53,1.209,2.279],[.355,1.357,2.215],.019,rubber);
  scoutKit(b,p);
  // Spare and clamp on the rear door.
  b.rod(.091,.973,2.349,.36,.224,rubber,H,0,28);
  b.rod(.091,.973,2.463,.341,.044,0x434c4e,H,0,26);
  b.rod(.091,.973,2.494,.179,.061,gray,H,0,20);
  b.rod(.091,.973,2.527,.079,.074,ink,H);
  for(let j=0;j<23;j++){
    const a=j*TAU/23;
    b.block(.091+.349*Math.sin(a),.973+.349*Math.cos(a),2.347,.056,.054,.216,0x2f3131,0,.162,-a);
  }
  b.sign(1,-.532,.882,2.213,.367,.092);
  b.block(-.566,1.051,2.249,.162,.046,.053,ink);
  b.build(group);return group;
}

export function roadRig(kind) {
  const suv=kind==='suv'||kind==='jeep',parked=kind==='mine';
  if(!bank.has(kind))bank.set(kind,suv?suvBody():lorryBody(parked));
  const group=bank.get(kind).clone();
  group.name=kind;
  if(kind==='jeep') {
    group.traverse(o=>{if(o.material?.name==='vehicle light')o.visible=false;});
  }
  const layout=suv?suvAxles:parked?{...truckAxles,color:mine.rim}:truckAxles;
  const doors=[];
  for(let i=0;i<(suv?4:2);i++)doors.push({
    g:group.getObjectByName('door '+i),sx:i%2?1:-1,t0:Infinity,snd:false,
  });
  const rig={group,layout,cab:suv?light:lorry,doors,gate:group.getObjectByName('tailgate'),
    wheel:group.getObjectByName('steering'),wheels:fitWheels(group,layout),
    suspension:new Float32Array(2*layout.axles.length),steer:0};
  runWheels(rig,0,0);
  shadeFleet(group,suv?'suv':parked?'mine':'truck');
  return rig;
}

const ahead=V3(),behind=V3();
export function rideRoad(v,dt,ground) {
  const rig=v.rig,layout=rig.layout,c=Math.cos(v.yaw),s=Math.sin(v.yaw);
  const span=layout.axles.at(-1)-layout.axles[0];
  let target=0;
  if(v.skid)target=v.skid.wheel;
  else if(v.L-v.s>1){
    const u=Math.min(1,(v.s+span*.915)/v.L);
    const t=v.curve.getUtoTmapping(u);
    v.curve.getPoint(Math.min(1,t+.0002),ahead);
    v.curve.getPoint(Math.max(0,t-.0002),behind);ahead.sub(behind);
    target=clamp(angDiff(v.yaw,Math.atan2(-ahead.x,-ahead.z)),-.43,.43);
  }
  rig.steer=dt&&!v.skid?damp(rig.steer,target,5,dt):target;
  const k=Math.min(1,v.v/4),jounce=k*.012*Math.sin(v.s*1.85);
  v.pos.y+=jounce;
  const tilt=rig.steer*.063*k+(rig.list||0)+.022*(v.faults?.shudder||0)*Math.sin(v.s*4.8);
  let i=0;
  for(const z of layout.axles)for(const a of sides) {
    const x=layout.tread*a,y=ground(v.pos.x+x*c+z*s,v.pos.z+z*c-x*s);
    rig.suspension[i++]=clamp(y-v.pos.y+v.pitch*z-(v.roll+tilt)*x,-.136,.106);
  }
  rig.tilt=tilt;
  runWheels(rig,v.s,rig.steer);
}

// Both northern relief teams use the same cab. Their wheelbases and
// rear compartments differ, and the short one has no tandem rear axle.
export function rescueChassis(group,b,short) {
  const length=short?5.78:7.69,k=short ? .759 : 1;
  const layout={radius:short ? .571 : .604,width:.479,tread:1.28,
    axles:short?[-4.856,-1.073]:[-6.225,-2.41,-.95],color:0x53695a};
  const cab=pivot(group,'rescue cab',0,0,-3.306*k),panels=new Panels();
  cab.scale.set(1.107,1,k);
  truckCab(cab,panels,{main:0x597568,mid:0x456052,trim:0x374844},false);
  panels.build(cab);
  contact(group,3.04,length,-length*.5,layout);
  frame(b,layout,-length+.32,-.187);
  const wheels=fitWheels(group,layout);
  runWheels({wheels,layout,wheel:cab.getObjectByName('steering')},.23,-.093);
  return layout;
}
