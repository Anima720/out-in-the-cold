import { clamp } from './core.js';
import { Skin, mount, LR, X, Y, Z } from './airframe-kit.js';
import { Builder } from './geom.js';
import { hand, gloveMats } from './hands.js';
import { TX } from './mats.js';
import { screw } from './sortie-cockpit-panel.js';

const grip=0x10181b,tread=0x243134,steel=0x778489,gunmetal=0x425159;
const yellow=0xe3ac45,safety=0xb5331f;
const curl=[[1.34,1.41,.72],[1.43,1.43,.73],[1.39,1.51,.694],[1.45,1.42,.61]];

// The game glove is a skinned anatomical hand. Solve against the physical
// grip and trigger only once. During flight the wrist and sleeve travel
// with the lever. The shared campaign glove materials remain campaign-owned.
function pilotHand(kit,node,params){
  const b=new Builder();
  hand(b,params);
  const mats=TX.camoUS?gloveMats():{default:kit.mats.rubber};
  for(const [i,m] of b.build(mats,node,{cast:false,receive:false}).entries()){
    m.name='pilot '+params.side+' '+i;
    kit.own(m.geometry);
  }
}

function controlStick(kit,parent,label){
  const base=mount(parent,'stick gimbal',[.063,-.409,-.415]);
  const handle=mount(base,'right grip',[0,.153,0]),b=new Skin(true);
  const pad=[0,0,0];
  b.lathe(pad,Y,[[-.153,.049],[-.122,.044],[-.092,.021],[-.072,.033],[-.059,.036],
    [-.053,.024],[.047,.022],[.062,.037],[.088,.036],[.102,.018]],
    [grip,tread,steel,tread,grip,grip,tread,grip,tread],'rubber',14);
  for(let i=0;i<8;i++)b.ring([0,-.052+i*.012,0],Y,.0231,.00173,tread,'rubber',14,4);
  // A chamfered hat switch, guarded pickle button, trim rocker and trigger.
  b.pad([-.006,.076,.009],[.099,.068,.063],.014,grip);
  b.pad([-.006,.076,.039],[.094,.064,.014],.011,gunmetal);
  b.pad([-.006,.076,.043],[.09,.06,.012],.011,tread);
  for(const s of LR)for(const t of LR)screw(b,-.006+s*.037,.076+t*.023,.05,.0023,s+t*.7);
  b.tube([.019,.082,.046],[.019,.082,.054],.016,grip,'rubber',14);
  b.tube([.019,.082,.052],[.019,.082,.061],.011,safety,'coat',12,.010);
  b.ring([.019,.082,.056],Z,.013,.00172,steel,'metal',14);
  b.tube([-.023,.078,.047],[-.023,.078,.061],.0161,grip,'coat',10);
  b.tube([-.023,.078,.058],[-.023,.078,.067],.013,gunmetal,'metal',8,.0104);
  b.box([-.023,.078,.067],[.022,.0046,.002],steel);
  b.box([-.023,.078,.067],[.0046,.022,.002],steel);
  b.pad([.016,.053,.051],[.03,.007,.008],.0018,grip);
  b.box([.015,.053,.056],[.013,.002,.002],yellow);
  b.pad([-.009,.028,-.027],[.028,.032,.019],.006,safety);
  b.pipe([[-.013,.051,-.031],[-.014,.018,-.053],[-.011,.005,-.038]],.0038,gunmetal);
  label(b,'TRIM',-.02,.055,.052,.021,.008);
  kit.finish(b,handle);
  pilotHand(kit,handle,{
    tag:'carrier cockpit right grip',side:'R',palm:[.023,.003,.012],
    fwd:[-.071,.164,-.981],up:[.994,.082,-.094],
    elbow:[.182,-.151,.281],curl,
    grip:[{cyl:[[0,0,0],.0232,.058,[0,0,0]]},{box:[[0,.074,.012],[.043,.031,.031],[0,0,0]]},
      {cyl:[[.019,.082,.055],.013,.006,[Math.PI/2,0,0]]},
      {cyl:[[-.023,.078,.057],.014,.01,[Math.PI/2,0,0]]}],
    thumb:{path:[[.028,.049,.069],[.011,.065,.073],[-.014,.078,.074]]},
    aim:{f:0,at:[-.001,.027,-.039]}
  });
  return base;
}

function throttleLever(kit,parent,label){
  const pedestal=mount(parent,'throttle quadrant',[-.483,-.35,-.292]),b=new Skin(true);
  b.pad([0,0,0],[.153,.161,.147],.021,0x182426);
  for(const s of LR){
    b.box([s*.038,.082,0],[.033,.012,.142],grip);
    b.box([s*.061,.083,0],[.008,.01,.145],steel);
    for(let j=0;j<11;j++)b.box([s*.055,.09,-.066+j*.013],[.014,.003,.004],
      j<3?yellow:steel,j===2?'lit':'coat');
  }
  kit.finish(b,pedestal);
  const gripNode=mount(pedestal,'left grip',[0,.106,0]),t=new Skin(true);
  for(const s of LR){
    const x=.036*s;
    t.tube([x,-.074,0],[x,.005,0],.012,gunmetal,'metal',9);
    t.tube([x-.034,0,0],[x+.034,0,0],.026,tread,'rubber',14);
    t.ring([x-.029,0,0],X,.026,.0026,steel,'metal',12);
    t.ring([x+.029,0,0],X,.026,.0026,steel,'metal',12);
    for(let j=0;j<8;j++)t.ring([x-.022+j*.0063,0,0],X,.0259,.0013,grip,'rubber',10);
  }
  t.pad([.078,-.007,0],[.023,.057,.072],.006,grip);
  t.box([.081,.008,.033],[.018,.012,.009],yellow);
  t.tube([.086,0,0],[.097,0,0],.013,gunmetal,'coat',8);
  label(t,'2',.064,-.005,.027,.01,.014);
  kit.finish(t,gripNode);
  pilotHand(kit,gripNode,{
    tag:'carrier cockpit throttles',side:'L',palm:[-.008,.023,.003],
    fwd:[.038,-.068,-.991],up:[-.128,.989,-.053],
    elbow:[.054,-.047,.276],curl,
    grip:[{cyl:[[0,0,0],.026,.07,[0,0,Math.PI*.5]]},
      {box:[[.078,-.007,0],[.011,.0285,.036],[0,0,0]]}],
    thumb:{path:[[.048,.031,.039],[.075,.036,.018],[.079,.026,-.014]]}
  });
  return gripNode;
}

export function controls(kit,parent,label){
  const stick=controlStick(kit,parent,label),throttle=throttleLever(kit,parent,label);
  let fired=-Infinity,lastRounds=Infinity;
  return d=>{
    if(d.gun<lastRounds&&lastRounds!==Infinity)fired=d.time;
    lastRounds=d.gun;
    const vibration=d.time-fired<.099?.014*Math.sin(79*d.time):0;
    stick.rotation.set(.244*clamp(d.stickY,-1,1)+vibration,-.042*d.stickX,-.271*clamp(d.stickX,-1,1),'YXZ');
    throttle.position.z=.041-.087*d.throttle;
    throttle.position.y=.111+.038*(1-d.throttle)-.011*(2*d.throttle-1)**2;
    throttle.rotation.x=.32*(.5-d.throttle);
  };
}
