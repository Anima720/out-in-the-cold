// North bank. The truck brakes for ~20 m after the end trigger, leaving
// the fork, timber stairs and the washout ahead of the stationary camera.
import { THREE as T, lerp, smooth, mulberry32 } from './core.js';

const {abs,sin,cos,min,max,hypot}=Math;
const ramp=(a,b,x)=>smooth((x-a)/(b-a));
const start=2904,x0=-17.1,yaw=1.184,grade=.178;
const snow=0xe8eff1,steel=0x52616a,steelDark=0x303b41,rust=0x89442c;
const cream=0xf2e5ce,paint=0xc2371e,wood=0x69503c,cut=0xc39862,concrete=0x949994;
const safetyPaint=0xe4a339,slateTrack=0x97a3a7;
const warm=new T.Color(2.75,1.11,.22),red=new T.Color(4.35,.095,.019);

export function rampTrack(d,wander){
  const t=min(1,max(0,(d-2869)/(start-2869)));
  return wander*(1-t)+x0*t*t*(.41+.59*t);
}

export function bayDepth(d){
  return 18.8*ramp(2893,2905,d)*(1-ramp(2921,2940,d));
}

// A recess under the collapsed span, a level abutment on the opposite
// bank, and a shallower upper terrace following the footpath.
export function shoreHeight(d,edge,u,natural){
  const facing=min(1,ramp(2873,2886,d)*(1-ramp(2950,2961,d)));
  const bank=edge+u;
  const low=max(0,.383*(bank-19.75));
  const cove=5.06*ramp(0,5.7,u)+7.89*ramp(10.67,20.2,u);
  const upper=12.35+max(0,d-2920)*.176+min(0,bank-53)*.34;
  let h=lerp(low,cove,bayDepth(d)/18.8);
  const ledge=ramp(2898,2903,d)*(1-ramp(2910,2921,d))*ramp(46,53,bank);
  h=max(h,10.28*ledge);
  h=lerp(h,max(0,upper)*ramp(1,22,u),ramp(2921,2939,d));
  const k=facing*(1-ramp(57,77,bank));
  // The strip and the water are separate meshes. Pin their shared edge
  // to the waterline even where the bank bends sharply around the pier.
  return lerp(natural,(h+.064*sin(d*.74+u))*ramp(0,2.3,u),k);
}

// Shared enamel atlas slot. The arrow and walking figure stay legible
// from the cab without requiring the viewer to read the Cyrillic legend.
export function trailPlate(c){
  c.fillStyle='#136044';c.fillRect(13,13,486,102);
  c.fillStyle=c.strokeStyle='#fff4d5';c.lineWidth=13;
  c.beginPath();c.moveTo(31,64);c.lineTo(79,24);c.lineTo(79,52);c.lineTo(133,52);
  c.lineTo(133,76);c.lineTo(79,76);c.lineTo(79,104);c.closePath();c.fill();
  c.beginPath();c.arc(182,32,10,0,Math.PI*2);c.fill();
  c.lineCap='round';c.lineJoin='round';
  for(const line of [[[183,51],[179,78],[161,101]],[[178,72],[199,88],[199,102]],
    [[155,67],[167,51],[181,49],[203,67]]]){
    c.beginPath();c.moveTo(...line[0]);for(const p of line.slice(1))c.lineTo(...p);c.stroke();
  }
  c.font='bold 68px Arial';c.fillText('ТРОПА',354,68,241);
}

function beacon(b,x,y,z,tint=warm){
  b.rod(x,y+.083,z,.197,.17,steelDark,0,0,8);
  b.rod(x,y+.333,z,.158,.35,tint,0,0,9,.93,'light');
  b.rod(x,y+.525,z,.186,.052,steelDark,0,0,8);
  b.rod(x,y+.57,z,.151,.047,snow,0,0,8,.76);
}

function abutment(b,slab){
  // Coordinates are in bridge space. Distance s runs towards local -Z.
  const random=mulberry32(97341),height=s=>.062+grade*s;
  function deck(x,s,t,width,y,depth,color){
    const p=(s+t)*.5;
    b.block(x,height(p)+y,-p,width,depth,(t-s)*hypot(1,grade),color,Math.atan(grade));
  }
  for(const [s,t] of [[0,10.82],[21.36,32.17]]){
    deck(0,s,t,6.51,-.285,.43,wood);
    deck(0,s,t,6.46,-.045,.084,snow);
    for(const x of [-2.31,-.74,.74,2.31]){
      deck(x,s,t,.27,-.87,.81,steelDark);
      deck(x,s,t,.47,-1.28,.12,rust);
      if(abs(x)<2)deck(x*1.34,s,t,.39,-.002,.063,slateTrack);
    }
    for(const side of [-1,1]){
      const x=side*3.17;
      deck(x,s,t,.31,.062,.23,steel);
      deck(x,s,t,.33,.203,.062,snow);
      for(let i=0;i<=5;i++){
        const u=lerp(s,t,i*.2);
        b.block(x,height(u)+.64,-u,.17,1.33,.17,rust);
        b.block(x,height(u)+.71,-u,.19,.39,.19,cream);
      }
      deck(x,s,t,.16,.62,.13,rust);
      deck(x,s,t,.16,1.28,.157,paint);
      deck(x,s,t,.182,1.39,.084,snow);
    }
    for(let i=1;i<6;i++){
      const u=lerp(s,t,i/6);
      b.block(0,height(u)-.94,-u,6.5,.43,.25,rust);
    }
  }
  for(const s of [8.31,23.78]){
    const h=height(s);
    for(const side of [-1,1]){
      const x=side*2.3;
      b.block(x,h*.5-.85,-s,1.11,h+.73,1.46,concrete);
      b.block(x,.02,-s,1.71,.91,1.96,steel);
    }
    b.block(0,h-1.41,-s,7.12,.59,1.56,concrete);
  }
  b.block(0,2.01,-29.88,8.32,5.33,4.33,concrete);
  b.block(0,5.11,-31.5,8.55,.39,4.36,snow);
  // The far span meets a level loading apron before the drift closes in.
  b.block(0,5.019,-34.57,7.42,1.37,5.41,concrete);
  b.block(0,5.729,-34.74,7.45,.108,5.26,snow);
  // Ragged plank ends, severed stringers and twisted railings. The two
  // torn edges have independent silhouettes instead of parallel cut planes.
  for(const side of [-1,1]){
    const s=side<0?21.36:10.82;
    for(let i=0;i<17;i++){
      const x=(i-8)*.381,t=s+side*(.28+random()**1.28*2.18);
      const dy=-(.06+random()**2*1.08),h=height(t)+dy;
      b.beam([x,height(s)-.19,-s],[x,h-.14,-t],.335,i%3?wood:cut,.26);
      b.beam([x,height(s)-.003,-s],[x,h,-t],.313,snow,.059);
      if(i%3===1)b.link([x,height(s)-.46,-s],[x+.19,h-.48,-t-.49*side],.048,rust,5);
    }
    for(const a of [-1,1]){
      const x=a*3.17,tip=s+side*(a<0?3.02:2.17);
      b.beam([x,height(s)+1.25,-s],[x+a*.37,height(s)-.56,-tip],.15,paint);
      b.beam([x,height(s)+.59,-s],[x-a*.15,height(s)-.91,-tip+.37],.135,rust);
      b.beam([x*.72,height(s)-.94,-s],[x*.88,.31,-tip],.37,steelDark,.44);
    }
  }
  // One leaf is still pinned to its pier, the other has sunk into the lead.
  for(let i=0;i<8;i++){
    const s=14.86+i*.49;
    b.block(-1.34,.15+.19*sin(i*.61),-s,4.76,.24,.43,i%3?wood:cut,-.08,-.23,.093);
  }
  b.beam([-3.26,.36,-13.44],[1.36,-.45,-17.71],.34,rust,.43);
  b.beam([2.17,-.11,-14.22],[2.87,1.09,-19.61],.18,paint);
  for(let i=0;i<47;i++){
    const x=(i%2?1:-1)*(3.1+random()*3.74),s=8.4+random()*13;
    slab(b,x,-s,.48+random()*1.27,.37,random()*6.28,.18+random()*.49,0x9cbbc4);
  }
  for(const x of [-2.48,2.48]){
    for(const a of [-1,1])b.beam([x,.23,-1.65+a*.82],[x,1.56,-1.65-a*.1],.17,steelDark);
    beacon(b,x,1.54,-1.6,red);
  }
  b.block(0,1.14,-1.46,6.96,.71,.16,cream);
  for(let i=-4;i<=4;i++)b.block(.788*i,1.14,-1.365,.387,.616,.036,paint,0,0,-.43);
  b.block(0,1.53,-1.45,7.03,.093,.24,snow);
  b.plate(6,0,2.21,-1.41,3.98);
  for(const x of [-1.4,1.4])b.block(x,1.91,-1.57,.117,1.58,.14,steelDark);
  for(const x of [-3.17,3.17]){
    beacon(b,x,height(21.36)+1.43,-21.36,red);
    b.rod(x,7.36,-30.14,.11,5.23,steel);
    b.block(x,9.95,-30.14,.46,.31,.81,steelDark);
    b.light(x,9.83,-29.73,.39,.21,.23,warm);
  }
}

// A maintenance staircase skirts the washout and meets the south edge of
// the relay platform. Stations increase towards the local -Z axis.
function footpath(b,terrain,top){
  const path=[
    [-19.4,.19,2886.1],[-31.3,5.34,2891.45],[-33.6,5.96,2892.6],
    [-45.6,11.73,2898.55],[-53.2,11.87,2907],[-56.4,13.53,2923],
    [-52.8,16.30,2938],[-52.1,top+.32,2954.14],
  ];
  const roll=mulberry32(24639);
  let prev;
  for(let i=1;i<path.length;i++){
    const [ax,ay,ad]=path[i-1],[bx,by,bd]=path[i];
    const span=hypot(ax-bx,bd-ad),angle=Math.atan2(ax-bx,bd-ad);
    const point=(t,u=0,v=0)=>[lerp(ax,bx,t)+u*cos(angle),lerp(ay,by,t)+v,
      2920-lerp(ad,bd,t)-u*sin(angle)];
    const steps=Math.ceil(max((by-ay)/.199,span/.67)),run=span/steps;
    for(let j=0;j<steps;j++){
      const [x,y,z]=point((j+.5)/steps);
      b.block(x,y-.153,z,1.91,.247,run+.019,wood,0,angle);
      b.block(x,y-.012,z,1.74+.13*roll(),.069,run-.024,
        roll()>.19?snow:0xc9d9dc,0,angle);
    }
    const n=Math.ceil(span/2.74);
    for(const side of [-1,1]){
      const u=.89*side;
      b.beam(point(0,u,-.234),point(1,u,-.234),.235,wood);
      b.beam(point(0,u,1.08),point(1,u,1.08),.122,safetyPaint);
      b.beam(point(0,u,.5),point(1,u,.5),.071,steel);
      if(prev){
        b.beam(prev(1,u,1.08),point(0,u,1.08),.122,safetyPaint);
        b.beam(prev(1,u,-.15),point(0,u,-.15),.26,wood);
      }
      for(let j=0;j<=n;j++){
        const [x,y,z]=point(j/n,u);
        const base=min(y-.31,terrain.height(x,2920-z,.19)-.33);
        b.block(x,(y+1.23+base)*.5,z,.144,y+1.23-base,.144,wood,0,angle);
        if(j<n&&y-base>1.57)b.beam([x,base+.23,z],point((j+1)/n,u,-.26),.125,wood);
        if(j===0&&(i===1||side===1)&&i!==3)beacon(b,x,y+1.23,z);
        else b.block(x,y+1.23,z,.162,.081,.162,snow,0,angle);
      }
    }
    prev=point;
  }
}

export function departureSites(site,terrain,slab,top){
  site('Broken ice landing',start,x0,yaw,21,b=>abutment(b,slab));
  site('Lineman steps',2920,0,0,37,b=>footpath(b,terrain,top));
  site('Trailhead',2890,-17.47,.873,3,b=>{
    b.plate(7,0,2.12,0,4.54);
    b.block(0,2.79,0,4.73,.113,.29,snow);
    for(const x of [-1.7,1.7]){
      b.block(x,1.36,-.132,.18,2.97,.21,wood);
      b.block(x,.57,-.132,.2,.32,.23,safetyPaint);
    }
  });
}
