// The carrier's longitudinal axis is -Z. Nothing fills the cabin volume:
// the glacis, floor, roof, engine bulkhead and angled sides are separate.
import { THREE as T, V3, clamp, damp } from './core.js';
import { carrierKit,turretKit } from './road-detail.js';
import { shadeFleet } from './fleet-shade.js';
import { H, TAU, sides, Panels, pivot, contact, seat, dashboard, fitWheels, runWheels, driveSeat } from './motor-kit.js';

const layout={radius:.55,width:.413,tread:1.258,axles:[-2.6,-1,1,2.6],color:0x83916b,steerAxles:2};
const cab={x:-.545,y:1.506,z:-2.642,r:.186,w:2.09};
const olive=0x88946d, dark=0x4d5a44, edge=0x637050, sand=0xb4b186;
const iron=0x303735, steel=0x939a8c, soot=0x202322, ice=0xc4d3d7;
const rear=3.52, deck=2.2, slope=.255;
const hullX=y=>1.412-(y-1.2)*slope;
let model;

function lower(b) {
  b.block(0,.636,-.05,1.92,.177,6.91,iron);
  b.block(0,.729,-.15,1.85,.045,6.51,0x50564b);
  for(let i=-6;i<=6;i++)b.block(i*.136,.755,-.22,.105,.011,6.16,0x626358);
  for(const z of layout.axles) {
    b.rod(0,.565,z,.093,2.52,iron,0,H);
    b.rod(0,.565,z,.166,.338,0x494d49,0,H);
    for(const s of sides){
      b.link([.75*s,.48,z],[1.15*s,.576,z],.053,steel);
      b.link([.95*s,.866,z+.205],[1.16*s,.569,z-.062],.038,iron);
    }
  }
  for(const s of sides) {
    b.block(s*.97,.922,.04,.079,.644,6.88,dark);
    b.block(s*1.216,1.178,.02,.542,.097,6.81,edge,0,0,0,.018);
    b.block(s*1.429,1.133,.02,.146,.034,6.8,iron);
    for(const z of [-3.242,-1.734,-.377,.377,1.753,3.255]) {
      b.block(s*1.258,1.022,z,.458,.242,.079,iron);
      b.block(s*1.258,.702,z,.419,z<0?.329:.492,.058,0x272926,-.16);
      b.block(s*1.258,1.053,z+.04,.429,.063,.026,steel);
    }
    for(const z of [-.292,.292])b.link([s*1.426,1.127,z],[s*1.315,.694,z],.024,edge);
    for(const y of [.713,.914])b.block(s*(1.32+(y-.7)*.23),y,0,.147,.046,.604,steel);
  }
  // Distinct swept prow, wave deflector, towing eyes and shielded lights.
  b.quad([-1.01,.52,-3.244],[-1.322,1.136,-4.132],[1.322,1.136,-4.132],[1.01,.52,-3.244],dark,'plate');
  b.quad([-1.322,1.136,-4.132],[-1.327,1.603,-3.118],[1.327,1.603,-3.118],[1.322,1.136,-4.132],olive,'plate');
  b.block(0,1.144,-4.118,2.655,.092,.09,edge,0,0,0,.018);
  b.block(0,1.009,-3.955,2.37,.082,.453,edge,.615,0,0,.018);
  b.block(0,1.097,-4.13,2.414,.101,.068,dark);
  b.block(0,1.46,-3.553,1.01,.043,.526,edge,-.437,0,0,.009);
  b.block(0,1.485,-3.564,.856,.021,.441,olive,-.437);
  for(const s of sides) {
    b.quad([s*.97,.562,-3.236],[s*1.318,1.136,-4.132],[s*1.326,1.603,-3.118],[s*.974,1.18,-2.83],edge,'plate');
    b.quad([s*1.32,1.14,-4.129],[s*1.481,1.162,-3.341],[s*1.407,1.229,-2.923],[s*1.326,1.604,-3.118],olive,'plate');
    b.block(s*.874,1.025,-3.988,.136,.371,.129,dark,.965);
    b.hoop(s*.874,1.012,-4.08,.089,.027,steel,0,H);
    const x=1.015*s;
    b.block(x,1.47,-3.603,.394,.113,.414,dark,-.431,0,0,.02);
    b.rod(x,1.581,-3.63,.134,.216,iron,H,0,16);
    b.rod(x,1.581,-3.754,.112,.048,0xdbc598,H,0,16);
    b.rod(x,1.581,-3.782,.094,.017,0xffde9b,H,0,16,1,'light');
    b.hoop(x,1.581,-3.793,.109,.015,steel);
    for(const a of sides) {
      b.link([x+a*.146,1.36,-3.78],[x+a*.146,1.739,-3.765],.015,edge);
      b.link([x+a*.146,1.739,-3.765],[x+a*.146,1.658,-3.366],.015,edge);
    }
    for(let i=0;i<3;i++)b.block(x,1.476+.122*i,-3.81,.308,.016,.017,edge);
    b.rod(s*1.274,1.431,-3.638,.06,.12,0xca6428,H);
    b.link([s*.519,1.231,-4.014],[s*.519,1.549,-3.371],.021,sand);
  }
  b.sign(2,0,1.137,-4.175,.476,.123,Math.PI);
}

function front(b) {
  b.block(0,1.564,-3.115,2.612,.15,.092,edge,.412);
  b.block(0,2.137,-2.871,2.32,.144,.186,edge,.412,0,0,.014);
  b.block(0,1.852,-3.002,.113,.651,.105,edge,.412);
  for(const s of sides) {
    const x=.548*s;
    b.window(x,1.853,-3.003,.986,.541,.413);
    b.block(s*1.062,1.856,-3,.118,.655,.125,edge,.412);
    b.quad([s*1.055,1.589,-3.119],[s*1.317,1.589,-3.119],[s*1.15,2.202,-2.844],[s*1.057,2.202,-2.844],olive,'plate');
    b.block(x,2.123,-3.261,1.06,.073,.626,olive,-.11,0,0,.014);
    b.block(x,2.161,-3.261,.995,.018,.494,ice,-.11);
    b.rod(x,2.159,-2.976,.047,.97,iron,0,H);
    for(const a of sides){
      b.rod(x+.365*a,2.16,-2.96,.061,.121,edge,0,H);
      b.link([x+.473*a,2.059,-3.468],[x+.473*a,1.874,-3.031],.015,steel);
      b.block(x+.468*a,1.85,-3.023,.026,.506,.023,iron,.414);
    }
    const w=x-.367*s;
    b.rod(w,1.636,-3.164,.034,.071,iron,H);
    b.link([w,1.638,-3.191],[x+.096*s,1.73,-3.119],.011,iron);
    b.link([x-.19*s,1.66,-3.151],[x+.324*s,1.796,-3.096],.015,soot);
    // Angled armour closes the triangular shoulder above the front wheels.
    b.quad([s*1.41,1.198,-3.39],[s*1.317,1.59,-3.122],[s*1.15,2.202,-2.845],[s*1.41,1.198,-2.846],edge,'plate');
    b.block(s*1.212,1.324,-3.248,.371,.223,.46,edge,-.295);
  }
}

function sidePanel(b,s,lo,hi,portY=0) {
  const strip=(y0,y1)=>b.quad([s*hullX(y0),y0,lo],[s*hullX(y0),y0,hi],
    [s*hullX(y1),y1,hi],[s*hullX(y1),y1,lo],olive,'plate');
  if(!portY){strip(1.198,deck);return;}
  strip(1.198,portY-.124);strip(portY+.124,deck);
  const z=(lo+hi)/2,x=s*hullX(portY);
  b.quad([s*hullX(portY-.125),portY-.125,lo],[s*hullX(portY-.125),portY-.125,hi],
    [s*hullX(portY+.125),portY+.125,hi],[s*hullX(portY+.125),portY+.125,lo],0xbedde2,'glass');
  for(const j of sides){
    const y=portY+j*.135;
    b.block(s*(hullX(y)+.014),y,z,.091,.042,hi-lo+.117,dark,0,0,s*.25);
    b.block(x,portY,z+j*(hi-lo)*.5,.093,.281,.074,edge,0,0,s*.25);
  }
  b.block(s*(hullX(portY+.17)+.064),portY+.17,z,.189,.037,hi-lo+.136,edge,0,0,s*.088);
}

function broadside(b,parent,s) {
  let last=-2.853;
  for(const [lo,hi] of [[-2.614,-1.97],[-1.447,-1.067],[.729,1.122],[1.543,1.932]]){
    if(last<0&&lo>0){
      sidePanel(b,s,last,-.427);sidePanel(b,s,.427,lo);
    } else sidePanel(b,s,last,lo);
    sidePanel(b,s,lo,hi,1.853);last=hi;
  }
  sidePanel(b,s,last,rear);
  b.block(s*1.169,2.167,.333,.117,.091,6.408,edge);
  b.block(s*1.42,1.221,.036,.126,.067,6.79,olive);
  for(let i=0;i<25;i++)b.rod(s*1.484,1.221,-3.16+i*.265,.021,.017,steel,0,H,6);
  for(const z of [-1.803,-.733,.52,1.309,2.205]){
    b.block(s*1.276,1.695,z,.071,.936,.045,edge,0,0,s*.249);
    b.link([1.128*s,2.158,z-.14],[1.194*s,2.315,z-.14],.018,edge);
    b.link([1.128*s,2.158,z+.14],[1.194*s,2.315,z+.14],.018,edge);
    b.rod(s*1.194,2.312,z,.021,.315,steel,H);
  }
  // Protective ring and plug on each firing port.
  for(const z of [-1.257,.903,1.717]){
    b.rod(s*1.377,1.459,z,.153,.088,dark,0,H,14);
    b.rod(s*1.431,1.459,z,.115,.05,iron,0,H,12);
    b.rod(s*1.456,1.459,z,.079,.045,edge,0,H);
    b.block(s*1.493,1.457,z,.025,.034,.135,steel);
  }
  b.block(s*1.422,1.47,-2.34,.189,.351,.963,edge,0,0,s*.245,.024);
  b.sign(7,s*1.549,1.464,-2.341,.677,.169,s*H);
  b.block(s*1.447,1.544,2.873,.273,.429,1.113,dark,0,0,0,.023);
  b.rod(s*1.559,1.578,2.864,.126,1.07,0x625e4e,H,0,12);
  b.rod(s*1.564,1.578,3.454,.077,.184,iron,H);
  b.rod(s*1.564,1.578,3.552,.058,.019,soot,H);
  for(const z of [2.446,3.225])b.rod(s*1.564,1.578,z,.146,.068,steel,H,0,12);
  for(let i=0;i<8;i++)b.block(s*1.274,1.951,2.421+i*.12,.088,.212,.046,dark,0,.17,s*.252);
  const door=pivot(parent,'side '+s,s*1.247,2.069,.421);
  const d=new Panels();
  d.block(s*.093,-.372,-.43,.093,.971,.87,dark,0,0,s*.245,.018);
  d.block(s*.137,-.372,-.43,.051,.852,.766,olive,0,0,s*.245,.01);
  d.block(s*.107,-.236,-.43,.087,.157,.403,iron,0,0,s*.245);
  d.block(s*.152,-.232,-.43,.015,.085,.307,0x6f8883,0,0,s*.245);
  for(const y of [-.1,-.612])d.rod(s*(-.255*y),y,0,.056,.202,steel,0,s*.247);
  d.link([s*.184,-.438,-.668],[s*.211,-.457,-.668],.019,steel);
  d.link([s*.211,-.455,-.668],[s*.211,-.455,-.441],.02,iron);
  d.build(door,'door');
}

function compartment(b) {
  for(const s of sides) {
    seat(b,.545*s,1.237,-2.141,.582);
    // Side-facing folding seats, individual harnesses and overhead rails.
    for(let i=0;i<3;i++) {
      const z=.302+i*.663;
      b.block(s*.748,.958,z,.451,.316,.093,edge);
      b.block(s*.784,1.143,z,.48,.122,.57,0x464937,0,0,0,.025);
      b.block(s*1.042,1.443,z,.119,.545,.574,0x565c48,0,0,-s*.114,.025);
      b.block(s*.976,1.443,z+.077,.027,.523,.055,iron,0,0,-s*.114);
      b.block(s*.741,1.214,z+.078,.508,.023,.047,iron);
      b.block(s*.579,1.232,z+.078,.089,.029,.072,steel);
      b.block(s*.579,1.25,z+.078,.033,.01,.048,0x962d25);
      b.rod(s*.72,2.029,z,.019,.179,steel);
      b.hoop(s*.72,1.888,z,.066,.012,0xa98447);
    }
    b.rod(s*.72,2.122,.678,.028,2.763,steel,H);
    b.block(s*.768,.806,.964,.53,.081,2.078,dark);
    b.rod(s*.887,1.369,-.882,.107,.571,0xae3e2a,0,0,14);
    b.rod(s*.887,1.686,-.882,.047,.109,steel);
    for(const y of [1.233,1.537])b.rod(s*.887,y,-.882,.116,.031,iron);
  }
  b.block(0,1.51,2.157,2.285,1.49,.097,0x687363);
  b.block(-.701,1.564,2.017,.467,.573,.243,0x484f44,0,0,0,.025);
  b.sign(4,-.701,1.699,1.892,.367,.092,Math.PI);
  for(let i=0;i<4;i++)for(let j=0;j<2;j++){
    b.rod(-.842+i*.091,1.552-.1*j,1.888,.024,.019,steel,H);
    b.rod(-.842+i*.091,1.552-.1*j,1.873,.016,.016,i===1?0xeb743c:0x85c993,H,0,8,1,'light');
  }
  b.block(.38,1.446,2.073,.854,.964,.107,dark);
  for(let i=0;i<8;i++)b.block(.38,1.23+i*.068,2.006,.714,.036,.061,iron,.14);
  b.rod(0,1.481,-.751,.163,1.394,edge,0,0,12);
  b.rod(0,1.949,-.751,.429,.239,dark,0,0,18,1.371);
  b.rod(0,1.065,-.751,.399,.106,iron,0,0,18);
  for(const z of [-1.504,1.888]) {
    b.block(0,2.14,z,.549,.08,.138,iron);
    b.block(0,2.089,z,.478,.023,.079,0xffd681,0,0,0,0,'light');
  }
}

function top(b) {
  b.block(0,2.188,-1.357,2.333,.073,3.037,olive);
  b.block(0,2.188,2.744,2.332,.073,1.601,olive);
  b.block(0,2.188,1.049,.236,.074,1.794,edge);
  for(const s of sides){
    b.block(s*1.048,2.188,1.049,.238,.074,1.794,olive);
    b.block(s*.531,2.188,1.056,.835,.074,.127,olive);
    for(const z of [.574,1.539]) {
      // Lids stay cracked open on their outer hinges so the compartment,
      // grab rails and equipment can be seen from the catwalks.
      b.block(s*.927,2.236,z,.063,.096,.768,dark);
      b.block(s*1.128,2.562,z,.775,.064,.825,edge,0,0,s*1.019,.015);
      b.block(s*1.155,2.545,z,.716,.025,.749,olive,0,0,s*1.019);
      for(const a of sides)b.rod(s*.932,2.255,z+.235*a,.054,.158,steel,H);
      b.rod(s*1.305,2.776,z,.017,.284,steel,H);
    }
    b.rod(s*.525,2.266,-2.183,.391,.092,edge,0,0,20);
    b.rod(s*.525,2.324,-2.183,.363,.04,olive,0,0,20);
    b.hoop(s*.525,2.343,-2.183,.315,.018,steel,H);
    b.block(s*.533,2.386,-2.128,.223,.038,.035,iron);
    b.block(s*.535,2.309,-2.614,.427,.159,.157,dark,0,0,0,.016);
    b.block(s*.535,2.312,-2.703,.328,.067,.034,0x537e80);
    b.block(s*.533,2.243,2.779,.93,.061,1.263,dark);
    for(let j=0;j<15;j++)b.block(s*.533,2.284,2.224+j*.08,.857,.031,.063,j%4?edge:0x909876,.375);
    b.block(s*1.042,2.265,2.711,.079,.087,1.436,ice);
    b.rod(s*1.025,2.36,3.329,.066,.219,iron);
    b.link([s*1.029,2.429,3.329],[s*1.11,3.777,3.645],.009,iron);
  }
  b.block(0,1.405,3.494,2.289,1.627,.134,edge);
  b.block(0,1.38,3.573,1.358,1.32,.063,olive);
  b.rod(0,.984,3.623,.366,.121,dark,H,0,22);
  b.rod(0,.984,3.698,.303,.044,iron,H,0,20);
  for(let i=-2;i<=2;i++)b.block(i*.111,.984,3.737,.044,.582-.051*Math.abs(i),.053,edge);
  for(const s of sides) {
    b.quad([s*1.154,2.199,3.554],[s*1.412,1.199,3.531],[s*.98,.56,3.552],[s*.99,1.524,3.532],edge,'plate');
    b.block(s*.96,1.48,3.589,.264,.179,.086,iron);
    b.block(s*.96,1.48,3.644,.199,.105,.042,0xe24324,0,0,0,0,'light');
    b.hoop(s*.88,.941,3.658,.111,.022,steel,0,H);
  }
  b.sign(2,0,1.721,3.612,.496,.124);
}

function turret(group) {
  const pivotYaw=pivot(group,'turret',0,2.281,-.78);
  const b=new Panels();
  b.rod(0,-.028,0,.812,.104,iron,0,0,28);
  b.rod(0,.058,0,.809,.104,dark,0,0,24);
  b.rod(0,.332,0,.805,.477,edge,0,0,16,.591);
  b.rod(0,.595,0,.476,.065,olive,0,0,16);
  b.rod(0,.651,.082,.342,.071,edge,0,0,16);
  b.rod(0,.694,.082,.282,.027,ice,0,0,16);
  for(let i=0;i<20;i++) {
    const a=i*TAU/20;
    b.rod(.774*Math.cos(a),.121,.774*Math.sin(a),.024,.039,steel,0,0,6);
  }
  for(const s of sides){
    b.block(s*.223,.338,-.635,.092,.341,.27,olive,-.49,0,0,.018);
    b.rod(s*.249,.361,-.665,.079,.079,iron,0,H,12);
    for(let i=0;i<3;i++){
      b.rod(s*.641,.332,-.124+.14*i,.066,.398,0x535d46,.25,-s*.55,10);
      b.rod(s*.741,.49,-.073+.14*i,.062,.025,iron,.25,-s*.55,10);
    }
    b.block(s*.278,.542,-.342,.192,.162,.128,dark,0,0,0,.014);
    b.block(s*.278,.542,-.419,.147,.081,.049,0x638183);
  }
  b.rod(.41,.553,-.51,.114,.211,iron,H,0,12);
  b.rod(.41,.553,-.625,.093,.027,0xbdceae,H,0,12);
  turretKit(b);b.build(pivotYaw,'turret');
  const pitch=pivot(pivotYaw,'barrel',0,.347,-.636);
  b.block(0,0,0,.37,.278,.261,iron,0,0,0,.026);
  b.rod(0,0,-.498,.067,.898,iron,H,0,14);
  b.rod(0,0,-1.126,.039,.718,soot,H,0,12);
  for(let i=0;i<5;i++)b.rod(0,0,-.197-i*.15,.078,.033,0x5a5c53,H,0,12);
  b.rod(0,0,-1.419,.058,.177,iron,H,0,12);
  b.rod(0,0,-1.511,.034,.014,0x080a0a,H);
  b.rod(.135,-.027,-.399,.029,.837,soot,H);
  b.build(pitch,'gun');
}

function impact(group) {
  const mark=pivot(group,'spall');mark.visible=false;
  const b=new Panels();
  const layer=(a,r,z)=>[r*Math.cos(a),r*Math.sin(a),z];
  const ring=[];
  for(let i=0;i<29;i++) {
    const a=TAU*i/29, sel=Math.sin(64.97*i)*.5+.5;
    ring.push([layer(a,.094+.034*sel,.018),layer(a,.138+.053*sel,.041+.063*(i%5)/5),
      layer(a,.197+.049*sel,.024),layer(a,.256+.1*sel,.004)]);
  }
  b.rod(0,0,.009,.136,.017,0x090805,H,0,17);
  for(let i=0;i<ring.length;i++){
    const a=ring[i],d=ring[(i+1)%ring.length];
    for(let j=0;j<3;j++) {
      const color=j===2?0x38352d:j===1?(i%4?0x4b4136:0x674634):i%3?0x231b14:0x924e2b;
      b.quad(a[j],a[j+1],d[j+1],d[j],color,'plate');
    }
  }
  b.build(mark,'spall');
}

function build() {
  const group=new T.Group(),b=new Panels();
  group.name='BTR';
  contact(group,3,7.5,0,layout);lower(b);front(b);
  for(const s of sides)broadside(b,group,s);
  dashboard(b,group,cab);compartment(b);top(b);carrierKit(b);b.build(group);
  turret(group);impact(group);
  return group;
}

// Preparing the complete rig keeps both LODs and the instanced wheel VAOs
// alive between the cage ride and the first sight of the carrier. Never
// return a rig that's already been driven, damaged or attached to a scene.
let reserved;
export function stageCarrier() { return reserved ??= carrier(); }
export function acquireCarrier() {
  const rig=stageCarrier();
  reserved=null;
  return rig;
}

export function carrier() {
  const group=(model??=build()).clone(),find=name=>group.getObjectByName(name);
  const wheels=fitWheels(group,layout);
  shadeFleet(group,'btr');
  return {group,layout,cab,wheel:find('steering'),wheels,
    turret:find('turret'),barrel:find('barrel'),impact:find('spall'),door:find('side 1'),
    suspension:new Float32Array(8),travel:0,steer:0};
}

const local=V3();
// Half-spaces for the lower hull, the wedge above the front wheels and
// the turret. A shot in the air above the glacis should clear the body.
const hull=[
  [1,0,0,1.456],[-1,0,0,1.456],[0,-1,0,-.338],[0,1,0,2.255],
  [0,0,-1,4.139],[0,0,1,3.596],[0,1,-.461,3.081],[0,1,-2.25,8.646],
  [1,.255,0,1.775],[-1,.255,0,1.775],
];
// The projecting bow joins the two visible plates at z=-4.132. Keep
// the void below its leading edge and above the sloping upper plate.
const prow=[[1,0,0,1.327],[-1,0,0,1.327],[0,0,-1,4.132],[0,0,1,-3.104],
  [0,1,-.461,3.041],[0,-1,-.694,1.732],[1,-.506,0,.747],[-1,-.506,0,.747]];
const tower=[[1,0,0,.785],[-1,0,0,.785],[0,-1,0,-2.245],[0,1,0,2.983],
  [0,0,-1,1.572],[0,0,1,.035],[1,.5,0,1.999],[-1,.5,0,1.999]];
function hitVolume(planes,o,d,max,n,pad) {
  let lo=0,hi=max,face=null;
  for(const q of planes){
    const dot=d.x*q[0]+d.y*q[1]+d.z*q[2],gap=q[3]-o.x*q[0]-o.y*q[1]-o.z*q[2]+pad*Math.hypot(q[0],q[1],q[2]);
    if(Math.abs(dot)<1e-8){if(gap<0)return Infinity;continue;}
    if(dot>0)hi=Math.min(hi,gap/dot);
    else if(gap/dot>=lo){lo=gap/dot;face=q;}
    if(lo>hi)return Infinity;
  }
  if (n) {
    if(face)n.set(face[0],face[1],face[2]).normalize();
    else n.copy(d).normalize().negate();
  }
  return lo;
}
export function carrierHit(o,d,max,n=null,pad=0) {
  let t=hitVolume(hull,o,d,max,n,pad);
  t=Math.min(t,hitVolume(prow,o,d,Math.min(t,max),n,pad));
  return Math.min(t,hitVolume(tower,o,d,Math.min(t,max),n,pad));
}
export function scar(rig,point) {
  const mark=rig.impact;
  mark.visible=true;
  if(point)rig.group.worldToLocal(local.copy(point));
  else local.set(-.457,1.32,-4.1);
  const x=clamp(local.x,-1.03,1.03),s=Math.sign(local.x)||1;
  if(local.z < -2.815) {
    mark.position.set(clamp(x,-.81,.81),1.348,-3.728);
    mark.rotation.set(-.433+H,Math.PI,0);
  } else if(local.z>3.36) {
    mark.position.set(x,1.49,3.651);
    mark.rotation.set(0,0,0);
  } else {
    const y=clamp(local.y,1.447,1.823);
    // Avoid floating the mark across an opening when a door swings free.
    const z=clamp(local.z,-2.626,1.995);
    mark.position.set((hullX(y)+.047)*s,y,Math.abs(z)<.67?(z>0?.713:-.713):z);
    mark.rotation.set(0,H*s,s*.249,'ZXY');
  }
}

export function runCarrier(v,dt,ground,turn,time) {
  const r=v.rig,g=r.group,body=v.pos,c=Math.cos(v.yaw),s=Math.sin(v.yaw);
  const at=(x,z)=>ground(body.x+x*c+z*s,body.z+z*c-x*s);
  const pitch=(at(0,-2.6)-at(0,2.6))/5.2+.004*Math.sin(r.travel*2.31);
  const roll=(at(1.25,0)-at(-1.25,0))/2.5+r.steer*.021+(r.list||0)+.018*(v.faults?.shudder||0)*Math.sin(time*21);
  g.position.copy(body);g.rotation.set(pitch,v.yaw,roll,'YXZ');
  let i=0;
  for(const z of layout.axles)for(const a of sides) {
    const x=layout.tread*a;
    r.suspension[i++]=clamp(at(x,z)-body.y+pitch*z-roll*x,-.055,.055);
  }
  r.travel+=v.v*dt;r.steer=damp(r.steer,clamp(turn*.89,-.47,.47),5,dt);
  runWheels(r,r.travel,r.steer);
  r.door.rotation.y=damp(r.door.rotation.y,v.impacts?-.36:0,3,dt);
  g.updateMatrixWorld(true);
  const h=v.cabDriver;
  driveSeat(r,h,cab.x,1.237,-2.141);
  h.pos.copy(h.sit.seat);h.pos.y-=.9;
  h.yaw=v.yaw;
  const look=v.yaw+r.steer*.6+.105*Math.sin(time*1.27)+.044*Math.cos(time*2.94);
  h.aim.set(-Math.sin(look),.014*Math.sin(time*2.29)-.042,-Math.cos(look)).normalize();
}
