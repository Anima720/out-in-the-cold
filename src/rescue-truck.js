// Northern rescue box bodies. +Z opens toward the playable approach.
// The long truck retains the field camp's own blankets and hinged doors.
import { H, sides, Panels, pivot } from './motor-kit.js';
import { rescueChassis } from './motor-vehicles.js';

const green=0x587469,trim=0x40534a,slate=0x515e63,iron=0x242d31;
const enamel=0xf1ebdb,stripe=0xd96b31,chrome=0xaebdbf,red=0xaa3f32;

function firstAid(b,x,y,z) {
  b.block(x,y,z,.429,.42,.109,enamel,0,0,0,.022);
  for(const a of sides)b.block(x,y,z+.058,a>0 ? .285 : .084,a>0 ? .084 : .285,.016,red);
}

function equipment(b,len,short,floor) {
  // Roll-front cupboards, defibrillator, radio and first-aid cabinet.
  const bulk=-len+.238;
  b.block(0,1.622,bulk,2.553,1.562,.344,slate,0,0,0,.018);
  for(const a of sides){
    b.block(.785*a,1.429,bulk+.207,.811,.967,.106,0x7f948c,0,0,0,.013);
    for(let j=0;j<4;j++){
      b.block(.785*a,1.118+j*.211,bulk+.274,.74,.191,.039,0xa7b2a9);
      b.block(.785*a,1.158+j*.211,bulk+.319,.237,.038,.06,iron);
    }
    b.block(a*.783,2.141,bulk+.219,.854,.357,.106,trim);
    b.block(a*.783,2.14,bulk+.285,.81,.315,.023,0x889998);
    b.block(a*.783,2.054,bulk+.319,.171,.038,.041,iron);
    b.block(a*.589,1.924,bulk+.256,1.179,.072,.249,enamel);
  }
  b.block(0,1.459,bulk+.311,.646,.596,.239,iron,0,0,0,.025);
  b.block(-.077,1.506,bulk+.439,.368,.318,.047,0x1c4c45);
  for(let i=0;i<14;i++) {
    const beat=i=>i===6?.074:i===7?-.047:.012*Math.sin(i*1.8);
    b.link([-.234+i*.024,1.522+beat(i),bulk+.47],
      [-.21+i*.024,1.522+beat(i+1),bulk+.47],.005,0x69e5af,5,'light');
  }
  for(let i=0;i<3;i++)b.rod(.21,1.592-.102*i,bulk+.452,.029,.041,i===1?stripe:chrome,H);
  b.sign(4,0,1.249,bulk+.437,.487,.121);
  firstAid(b,0,2.142,bulk+.286);
  // Side-facing attendant seat with lap belt, wall grips and a soft roll.
  for(let j=0;j<(short?2:3);j++){
    const z=-1.012-j*.791;
    b.block(.94,1.136,z,.701,.51,.672,trim);
    b.block(.955,1.396,z,.68,.161,.687,0x607273,0,0,0,.027);
    b.block(1.24,1.702,z,.113,.584,.69,0x728785,0,0,-.155,.018);
    b.block(.93,1.479,z-.127,.671,.023,.059,iron);
    b.block(1.18,1.695,z-.127,.026,.487,.057,iron,0,0,-.155);
    b.block(.757,1.497,z-.127,.082,.033,.082,chrome);
    b.block(.757,1.519,z-.127,.037,.015,.055,red);
  }
  for(const s of sides) {
    b.rod(1.049*s,2.528,-len*.46,.023,len*.813,chrome,H);
    for(let j=0;j<3;j++) {
      const z=-.653-j*(len-.994)*.432;
      b.rod(1.049*s,2.404,z,.014,.244,slate);
      b.hoop(1.049*s,2.254,z,.069,.013,stripe,0,0,14);
    }
  }
  b.block(-.814,1.096,-len+.935,.973,.428,.793,slate);
  b.block(-.814,1.382,-len+.935,.912,.213,.756,0xa45c37,0,0,0,.023);
  for(const a of sides)b.block(-.814+a*.243,1.389,-len+.935,.061,.238,.78,iron);
  for(let i=0;i<3;i++){
    const z=-.372-i*(len-.896)*.5;
    b.block(0,2.622,z,.89,.067,.204,slate);
    b.block(0,2.581,z,.807,.028,.132,0xffd395,0,0,0,0,'light');
  }
  b.block(0,floor+.022,-len*.5,1.117,.023,len-.118,0x626f6e);
  for(let i=0;i<17;i++)b.block(0,floor+.037,-.132-(len-.28)*i/16,1.069,.016,.039,slate);
}

// The ambulance carries a lower deck than the supply truck. Enclose the
// tandem axles in sealed, flat-topped wheel wells below the attendant seats.
function arches(b,len,floor,layout) {
  const r=layout.radius,rr=r+.068,top=r+rr+.063,base=floor-.197;
  const side=(s,start,end,bottom=base)=>{
    const d=end-start;
    if(d>.008)b.block(1.242*s,(top+bottom)/2,(start+end)/2,.474,top-bottom,d+.002,green);
  };
  for(const s of sides) {
    let previous=-len;
    for(const z of layout.axles.slice(1)){
      side(s,previous,z-rr);
      previous=z+rr;
      b.block(s*1.017,1.128,z,.047,.397,2*rr+.082,slate);
      b.block(s*1.167,top-.006,z,.377,.046,2*rr+.076,slate);
      for(let j=-5;j<=5;j++) {
        const a=j*Math.PI/11, half=Math.PI/22;
        const y=r+rr*Math.cos(a), wz=z+rr*Math.sin(a);
        b.block(s*1.263,y,wz,.546,.082,.223,iron,a);
        b.block(s*1.521,y,wz,.146,.077,.214,slate,a);
        if(j%2===0)b.rod(s*1.597,y,wz,.018,.012,chrome,0,H,6);
        const z0=z+rr*Math.sin(a-half),z1=z+rr*Math.sin(a+half);
        side(s,z0,z1,r+rr*Math.cos(Math.max(0,Math.abs(a)-half))-.031);
      }
      b.block(1.26*s,.581,z+rr,.578,.536,.071,iron,-.084);
    }
    side(s,previous,0);
  }
  return top;
}

function walls(b,len,short,floor,layout) {
  const count=short?3:4, bay=len/count;
  const sill=arches(b,len,floor,layout);
  b.block(0,floor-.11,-len*.5,2.034,.226,len,green);
  b.block(0,1.809,-len,2.875,1.94,.087,green);
  b.block(0,2.702,-len*.5,3,.112,len+.066,slate);
  for(const s of sides){
    const x=s*1.412;
    b.block(x,(sill+1.859)/2,-len*.5,.131,1.859-sill,len,green);
    b.block(x,2.564,-len*.5,.131,.254,len,green);
    b.block(x+.069*s,1.652,-len*.5,.026,.209,len,enamel);
    b.block(x+.084*s,1.652,-len*.5,.021,.116,len,stripe);
    b.block(x+.071*s,2.667,-len*.5,.059,.112,len+.02,trim);
    b.block(x+.078*s,sill+.011,-len*.5,.063,.081,len,slate);
    for(let j=0;j<count;j++){
      const z=-bay*(j+.5);
      for(const k of sides) {
        b.block(x,2.148,z+k*(bay*.5-.066),.132,.645,.138,green);
        b.block(x,2.148+k*.291,z,.144,.048,bay-.189,iron);
        b.block(x,2.148,z+k*(bay*.5-.152),.144,.616,.037,iron);
      }
      b.window(x,2.148,z,bay-.266,.579,0,H*s);
      b.block(x+.086*s,2.476,z,.152,.046,bay-.106,slate);
      b.block(x+.071*s,1.45,z+bay*.5-.059,.075,.188,.062,slate);
      b.block(x+.114*s,1.476,z+bay*.5-.059,.018,.045,.045,chrome);
      b.block(x-.108*s,2.449,z,.113,.072,bay-.115,0xafb6b0);
      // Gathered canvas blind beside a transparent side window.
      for(let j=0;j<4;j++)b.block(x-.103*s,2.164,z-.256+j*.044,.061,.574,.044,j%2?0x647475:0x8d9a94);
    }
    b.block(x,1.789,.012,.159,1.885,.146,slate);
    b.sign(5,x+.099*s,1.456,-len+bay*.5,.71,.161,H*s);
    for(const z of [-.365,-len+.372])b.block(x+.091*s,2.651,z,.037,.063,.111,0xffb551,0,0,0,0,'light');
  }
}

function yardDoors(group,b,len) {
  b.block(0,2.823,-len*.5,3.077,.137,len+.15,0xd0e0e6,0,0,0,.027);
  b.block(0,.474,.028,3.084,.163,.334,slate);
  b.block(0,.658,.146,2.215,.153,.427,trim);
  b.block(0,.804,.036,2.215,.126,.183,slate);
  for(let i=0;i<3;i++){
    const y=.185+i*.17,z=1.34-i*.39;
    for(let k=0;k<5;k++)b.block(0,y+.007,z+k*.075-.152,2.155,.016,.043,iron);
    b.block(0,y+.007,z+.196,2.168,.016,.017,stripe);
  }
  b.block(0,2.677,.065,2.817,.233,.113,trim);
  b.sign(5,0,2.677,.135,.872,.218);
  for(const s of sides) {
    const door=pivot(group,'aid door '+s,1.338*s,.681,.014);
    door.rotation.y=.144*s;
    const d=new Panels();
    d.block(0,.536,.683,.127,1.051,1.341,green,0,0,0,.018);
    d.block(0,1.791,.683,.126,.183,1.341,green);
    d.block(0,1.361,.101,.127,.739,.151,green);
    d.block(0,1.361,1.268,.127,.739,.151,green);
    d.window(0,1.373,.681,1.132,.701,0,s*H);
    d.block(-s*.091,.559,.675,.058,.821,1.113,0x8e9f95);
    d.block(-s*.138,.559,.675,.033,.151,.572,red);
    d.block(-s*.138,.559,.675,.033,.587,.153,red);
    d.rod(-s*.156,.854,1.114,.018,.516,iron);
    for(const y of [.277,1.56])d.rod(0,y,.042,.055,.161,chrome);
    d.build(door,'rear doors');
    b.block(1.048*s,.743,.104,.217,.213,.128,iron);
    b.block(1.048*s,.743,.177,.17,.147,.028,0xe63423,0,0,0,0,'light');
    b.rod(.92*s,2.973,-.216,.149,.203,0x639bff,0,0,18,1,'light');
    b.rod(.92*s,2.894,-.216,.175,.066,iron,0,0,18);
  }
  for(const x of [-1.173,-.969]){
    b.rod(x,1.371,-.388,.099,.737,0x277c85);
    b.rod(x,1.77,-.388,.041,.117,chrome);
    b.rod(x,1.848,-.388,.061,.031,red);
    for(const y of [1.205,1.612])b.rod(x,y,-.388,.109,.037,iron);
  }
  b.block(-1.054,1.006,-.388,.541,.086,.328,slate);
  b.block(-.716,1.129,-1.515,.928,.332,1.396,slate);
  b.block(-.716,1.397,-1.515,.845,.209,1.21,0xa65936,0,0,0,.023);
  for(const a of sides)b.block(-.716,1.402,-1.515+a*.389,.859,.236,.076,iron);
}

export function rescueTruck(parent,x,z,short=false) {
  const group=pivot(parent,'rescue truck',x,0,z),b=new Panels();
  const len=short?3.64:4.806,floor=.964;
  const chassis=rescueChassis(group,b,short);
  walls(b,len,short,floor,chassis);
  const cabin=b.bucket('shell'),first=cabin.p.length;
  equipment(b,len,short,floor);
  // Bake in the strip lights' warm bounce, avoiding more point lights
  // casting on the yard, trees and camp workers.
  for(let i=first;i<cabin.p.length;i+=3){
    const x=cabin.p[i],y=cabin.p[i+1],z=cabin.p[i+2];
    const facing=-x*cabin.n[i]+(2.5-y)*cabin.n[i+1]+cabin.n[i+2]*.62;
    const gain=(short?1.81:.88)*Math.max(.18,Math.min(1.45,.71+facing*.55))*
      (1.54-.213*Math.abs(x)-.219*(2.5-y)-.027*Math.abs(z+len*.5));
    cabin.c[i]*=1+gain*1.61;cabin.c[i+1]*=1+gain*.877;cabin.c[i+2]*=1+gain*.489;
  }
  if(short)yardDoors(group,b,len);
  b.build(group,'rescue');
  return group;
}
