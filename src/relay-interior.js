// The control block is shared by the campaign and the long watch. All
// furniture stays inside the original hard-cover envelopes, with the
// original table, terminal, service and supply heights.
import { mulberry32 } from './core.js';
import { block,beam,cable } from './industry.js';
import { markings } from './relay-markings.js';

const half=Math.PI*.5,ink=0x272828,steel=0x686962,bronze=0xa77a46,cream=0xb5aa8c;
const sides=[-1,1];

// Fully supported map chest with drawers, an inset chart surface and
// field telephone. Preserve the separate radio pickup at 3.879 / 1.577.
function orders(b,print){
  const x=3.3,z=1.9;
  b.boxC(x,.913,z,2.22,.074,1.423,'wood',0xffffff,0,0,0,.015);
  block(b,x,.862,z,2.19,.041,1.417,'steel',steel);
  block(b,x,.514,2.311,2.12,.672,.494,'pBridge',0xffffff);
  block(b,x,.467,1.925,2.157,.649,.077,'pGreen',0xffffff);
  for(const a of sides){
    const px=x+a*.793;
    block(b,px,.499,z,.554,.679,1.346,'pGreen',0xffffff);
    block(b,px,.205,z,.487,.121,1.193,'dark',ink);
    for(let i=0;i<3;i++){
      const y=.341+i*.191;
      b.boxC(px,y,1.227,.543,.181,.039,'pBridge',0xffffff,0,0,0,.007);
      for(const d of sides)block(b,px+d*.076,y+.017,1.191,.021,.018,.052,'steel',steel);
      b.cyl(px,y+.017,1.169,.012,.012,.179,'steel',bronze,0,0,half,8);
      print(6,px,y-.046,1.205,.14,.045,Math.PI);
    }
    const side=x+a*1.064;
    for(const dz of sides){
      block(b,side,.501,z+.615*dz,.049,.706,.061,'steel',steel);
      block(b,side,.911,z+.65*dz,.109,.079,.13,'pRust',0xffffff);
    }
    for(const y of [.283,.544,.807]){
      block(b,side,y,z,.027,.027,1.184,'pBridge',0xffffff);
      block(b,px,y,2.58,.547,.023,.031,'steel',steel);
    }
  }
  block(b,3.052,.951,1.969,1.25,.003,.917,'pGreen',0xffffff,-.13);
  for(let i=0;i<3;i++){
    const x=3.284,y=.992,pz=1.255+i*.086;
    b.cyl(x,y,pz,.038,.038,.633-i*.038,'pWhite',0xffffff,0,0,half,10);
    b.cyl(x,y,pz,.04,.04,.049,'pRust',0xffffff,0,0,half,10);
  }
  print(1,4.071,1.057,2.274,.266,.327,0,-half,.26);
  // A compass with a raised brass bezel and a luminous hand.
  b.cyl(2.674,.982,1.943,.071,.068,.041,'steel',bronze,0,0,0,20);
  b.cyl(2.674,1.003,1.943,.059,.059,.006,'dark',ink,0,0,0,18);
  block(b,2.674,1.008,1.943,.009,.006,.1,'pWhite',0xffffff,.36);
  block(b,2.684,1.012,1.971,.011,.003,.04,'pRed',0xffffff,.36);
  // Field phone and cord at the edge of the map.
  b.boxC(2.446,1.019,1.348,.353,.137,.258,'pGreen',0xffffff,0,0,0,.023);
  for(const a of sides){
    block(b,2.448+a*.107,1.107,1.402,.041,.076,.077,'steel',steel);
    b.cyl(2.445+a*.133,1.146,1.402,.064,.074,.073,'dark',ink,0,0,0,13);
  }
  b.boxC(2.445,1.178,1.402,.309,.039,.076,'dark',ink,0,0,0,.019);
  for(let i=0;i<5;i++)block(b,2.329+i*.056,1.095,1.275,.035,.015,.036,i?'dark':'pRed',ink);
  cable(b,[[2.294,1.165,1.401],[2.227,1.038,1.499],[2.209,.964,1.643],[2.34,.959,1.662],[2.368,.983,1.454]],.009);
}

function freight(b,print,x,z,w,h,d){
  const bottom=.153,cy=bottom+h*.5;
  b.boxC(x,cy,z,w-.065,h-.067,d-.071,'crate',0xffffff,0,0,0,.016);
  for(const s of sides){
    const front=z+s*(d*.5-.026);
    for(const n of sides){
      const end=x+n*(w*.5-.051),y=cy+s*(h*.5-.044);
      block(b,end,cy,front,.103,h,.062,'wood',0xffffff);
      block(b,end,y,z,.092,.087,d-.048,'wood',0xffffff);
      block(b,x,cy+n*(h*.5-.043),front,w-.163,.084,.054,'wood',0xffffff);
      const sx=x+n*(w*.5-.202);
      block(b,sx,cy,front+s*.022,.043,h,.017,'steel',0x464747);
      block(b,sx,y+.04*s,z,.043,.011,d-.014,'steel',0x464747);
      for(const top of sides)b.cyl(end,cy+top*(h*.5-.049),front+s*.031,.014,.014,.014,'steel',steel,half,0,0,7);
    }
    beam(b,[x-w*.27,cy-.13*h,front],[x+w*.27,cy+.13*h,front],.039,.04,'wood',0xffffff);
    block(b,x,cy+.042,front+s*.019,.36,.204,.019,'steel',cream);
    print(6,x,cy+.042,front+s*.031,.324,.164,s===1?0:Math.PI);
  }
}

function dispatch(b,print){
  // Frames are recessed between the wall studs. The north observation
  // windows and both inward-swinging halves of the steel door stay clear.
  const board=(x,y,z,w,h,ry,id)=>{
    const sn=Math.sin(ry),cs=Math.cos(ry);
    const box=(u,v,d,a,c,f,key='wood',tint=ink)=>block(b,x+cs*u+sn*d,y+v,z-sn*u+cs*d,a,c,f,key,tint,ry);
    box(0,0,-.029,w+.048,h+.048,.124,'pBridge',cream);
    for(const s of sides){
      box(s*(w*.5+.01),0,.036,.031,h+.079,.064);
      box(0,s*(h*.5+.013),.036,w+.061,.035,.064);
      for(const k of sides)box(s*w*.463,k*h*.452,.044,.033,.026,.017,'steel',bronze);
    }
    print(id,x+sn*.034,y,z+cs*.034,w,h,ry);
  };
  board(-2.892,1.918,-4.641,1.021,1.162,0,5);
  board(-1.542,1.646,-4.648,.697,.827,0,1);
  board(2.886,1.716,-4.648,.835,1.011,0,12);
  board(7.658,2.357,-2.412,1.542,.78,-half,10);
  board(7.652,2.672,2.93,.624,.502,-half,2);
  board(7.658,1.862,1.728,1.139,1.073,-half,13);
  board(-2.847,1.709,4.652,1.147,.936,Math.PI,8);
  board(-4.591,2.656,4.653,1.22,.465,Math.PI,3);
  board(.018,2.778,4.648,1.59,.392,Math.PI,14);
  // Clipped operation notes, visible from both the chairs and the exit.
  for(const [id,x,y,tilt] of [[1,-1.439,2.397,-.08],[4,1.451,1.725,.049],
      [15,1.737,1.63,-.091],[11,1.662,2.016,.013],[4,-6.045,1.729,.088],
      [12,6.03,1.847,.025]]){
    const z=-4.696;
    print(id,x,y,z,.29,.366,0,0,tilt);
    block(b,x,y+.165,z+.004,.068,.019,.017,'steel',bronze);
  }
  for(const s of sides)block(b,2.32+s*.588,2.56,-4.601,.068,.274,.202,'steel',steel);
  block(b,2.32,2.56,-4.531,1.746,.489,.04,'pBridge',cream);
  // A band of paper documents around the scopes, below the sign.
  for(let i=0;i<4;i++){
    const z=-3.875+.819*i;
    print([8,11,0,1][i],-7.697,2.127,z,.731,.603,half);
    for(const s of sides)block(b,-7.688,2.406,z+s*.245,.022,.047,.097,'steel',bronze);
  }
  for(const z of [-1,-2.3,-3.6]){
    b.boxC(-6.619,1.089,z+.436,.253,.177,.127,'pBridge',0xffffff,0,0,0,.012);
    b.cyl(-6.479,1.08,z+.438,.046,.046,.047,'dark',ink,0,0,half,10);
    b.cyl(-6.455,1.08,z+.438,.028,.028,.009,'steel',bronze,0,0,half,10);
    for(let i=0;i<3;i++){
      block(b,-6.437,.995,z-.212+i*.201,.075,.026,.024,'pilot',0xffffff);
      block(b,-6.437,1.011,z-.178+i*.201,.077,.014,.018,'steel',bronze);
    }
    for(let i=0;i<5;i++)block(b,-7.218,1.628,z-.282+.087*i,.256,.019,.021,'dark',ink);
    print(8,-6.291,.371,z,.49,.187,half);
  }
  for(const z of [1.4,2.2,3.0]){
    b.boxC(-7.104,2.478,z,.529,.322,.654,'pBridge',0xffffff,0,0,0,.015);
    for(const d of sides){
      block(b,-6.837,2.48,z+.15*d,.019,.24,.258,'dark',ink);
      print(9,-6.824,2.48,z+.15*d,.229,.193,half);
    }
  }
  // Numbered signal leads and their heavy strain-relief boots.
  for(const i of [0,1,2,3,4,5]){
    const a=1.27+i*.341,z=a+(i%2?-.17:.22);
    cable(b,[[-6.764,2.109,a],[-6.571,2.131,z],[-6.624,1.673,a-.088],[-6.741,1.465,a-.078]],.012,
      i%3?'dark':'pRust',ink);
    b.cyl(-6.722,2.109,a,.023,.023,.069,'steel',bronze,0,0,half,9);
  }
}

function services(b,print){
  // Wrapped wool blankets, utility drawers, a first aid roll and the
  // folding stretcher on the wall behind the interactable medical case.
  for(const sign of sides){
    const x=6.45+sign*.496;
    for(let j=0;j<3;j++){
      const y=.373+j*.29;
      b.boxC(x,y,2.394,.951,.274,.051,'pGreen',0xffffff,0,0,0,.018);
      for(const k of sides)block(b,x+k*.109,y+.024,2.344,.024,.024,.073,'steel',steel);
      block(b,x,y+.024,2.306,.244,.022,.03,'steel',cream);
      print(6,x+.277,y+.012,2.366,.247,.117,Math.PI);
    }
    block(b,6.449,.426,3.496+sign*.483,2.076,.436,.834,'pBridge',0xffffff);
    for(let i=0;i<8;i++)block(b,5.386,.388+i*.078,3.494+sign*.461,.037,.031,.764,'dark',ink);
  }
  b.boxC(6.45,1.181,3.451,2.135,.069,2.107,'pBridge',0xffffff,0,0,0,.021);
  for(let j=0;j<3;j++){
    const x=6.856+.018*j;
    b.boxC(x,1.274+j*.109,3.756,.945,.122,.705,'burlap',0xffffff,0,.036*j,0,.047);
    for(const s of sides)block(b,x+s*.296,1.261+j*.109,3.756,.062,.118,.737,'pGreen',0xffffff);
  }
  print(13,6.899,1.555,3.741,.218,.269,0,-half,-.19);
  for(const s of sides){
    const y=2.496+s*.246;
    b.cyl(6.464,y,4.54,.034,.034,1.941,'steel',steel,0,0,half,10);
    for(const d of sides){
      const x=6.464+d*.851;
      b.cyl(x,y,4.54,.041,.041,.259,'dark',ink,0,0,half,12);
      block(b,x,y,4.63,.047,.089,.133,'steel',steel);
    }
  }
  block(b,6.464,2.496,4.535,1.455,.464,.044,'burlap',0xffffff);
  for(const s of sides)block(b,6.464+s*.461,2.495,4.515,.067,.557,.059,'pGreen',0xffffff);
  for(let i=0;i<3;i++){
    const x=5.63+.189*i;
    b.cyl(x,1.314,3.729,.087,.087,.682,'pWhite',0xffffff,half,0,0,10);
    b.cyl(x,1.314,3.73,.092,.092,.147,'pGreen',0xffffff,half,0,0,10);
    b.cyl(x,1.314,3.729,.04,.04,.69,'dark',ink,half,0,0,10);
  }
  // Brake housings, latches and the large insulated feed behind the
  // existing fuse box. No cover overlaps the maintenance indicators.
  block(b,7.627,1.34,-3.718,.141,1.608,.811,'pGreen',0xffffff);
  block(b,7.542,1.332,-3.719,.041,1.518,.767,'pBridge',0xffffff);
  print(7,7.518,1.557,-3.748,.473,.403,-half);
  for(let i=0;i<6;i++)block(b,7.502,.789+.053*i,-3.712,.032,.016,.517,'dark',ink);
  for(const s of sides){
    block(b,7.486,1.84,-3.628+s*.139,.078,.058,.129,s>0?'pilot':'screen',cream);
    b.cyl(7.618,2.861,-3.83+.141*s,.041,.041,1.522,'pGrey',0xffffff);
  }
  // Ammunition fittings below the window sill. Preserve sightlines.
  for(const x of [-4.273,-3.527]){
    block(b,x,.451,3.694,.058,.573,.041,'steel',bronze);
    block(b,x,.633,3.659,.089,.126,.047,'steel',steel);
    block(b,x,.823,4.085,.045,.025,.614,'steel',steel);
  }
  print(6,-3.951,.794,3.846,.354,.168,0,-half,-.16);
  // Glazed dial and clinometer at the entrance.
  for(const z of [-1.177,1.173]){
    b.cyl(7.642,2.617,z,.198,.198,.111,'pGreen',0xffffff,0,0,half,24);
    b.cyl(7.584,2.617,z,.167,.167,.009,'pWhite',0xffffff,0,0,half,24);
    for(let j=-4;j<=4;j++){
      const a=j*.44;
      beam(b,[7.575,2.617+.126*Math.cos(a),z+.126*Math.sin(a)],
        [7.575,2.617+.153*Math.cos(a),z+.153*Math.sin(a)],.012,.011,'dark',ink);
    }
    beam(b,[7.562,2.617,z],[7.562,2.706,z+.08*Math.sign(z)],.012,.015,'pRed',0xffffff);
    b.cyl(7.546,2.617,z,.023,.023,.026,'steel',bronze,0,0,half,7);
  }
}

function cablesOverhead(b){
  // Suspended runs have regular hangers into the original girders.
  for(const x of [-6.54,-2.15,2.15,6.54]){
    for(const z of [-2.567,-2.081,2.932]){
      b.cyl(x,3.646,z,.017,.017,.327,'steel',steel,0,0,0,7);
      block(b,x,3.536,z,.144,.067,.062,'steel',cream);
    }
    block(b,x,3.492,-2.31,.062,.048,.678,'pGrey',cream);
  }
  for(const z of [-2.542,-2.09])block(b,0,3.582,z,15.372,.126,.032,'pBridge',cream);
  for(let j=0;j<33;j++)block(b,-7.52+.47*j,3.534,-2.309,.041,.028,.438,'steel',steel);
  for(let j=0;j<5;j++)b.cyl(0,3.58,-2.473+.08*j,.035,.035,15.41,
    j===2?'pRust':j===4?'pGreen':'dark',ink,0,0,half,8);
  b.cyl(0,3.402,2.932,.176,.176,15.42,'pBridge',cream,0,0,half,15);
  for(let i=0;i<14;i++)b.cyl(-7.43+1.124*i,3.402,2.932,.193,.193,.047,'steel',steel,0,0,half,15);
  for(const x of [-4,0,4]){
    for(const s of sides){
      block(b,x,3.88,s*.136,.976,.06,.033,'steel',steel);
      block(b,x+s*.362,3.904,.197,.058,.092,.114,'pGrey',cream);
    }
    for(let j=0;j<8;j++)block(b,x-.399+j*.114,3.865,0,.012,.053,.291,'steel',cream);
    cable(b,[[x-.467,3.943,-.034],[x-.468,3.812,-.476],[x-.437,3.68,-1.447],[x-.44,3.57,-2.22]],.018);
  }
  for(const x of [-5.16,5.13]){
    block(b,x,3.327,2.933,1.19,.361,.431,'pGrey',cream);
    block(b,x,3.14,2.933,1.141,.036,.417,'steel',steel);
    block(b,x,3.119,2.933,1.113,.018,.347,'dark',ink);
    for(let i=0;i<18;i++)block(b,x-.506+.059*i,3.103,2.933,.034,.022,.328,'steel',steel);
  }
}

export function relayInterior(b,mats){
  const print=markings(b,mats),rng=mulberry32(7133);
  orders(b,print);dispatch(b,print);services(b,print);cablesOverhead(b);
  freight(b,print,-4.55,-4,1.3,.897,.8);
  freight(b,print,4.6,-3.95,1.4,.797,.9);
  freight(b,print,-6.25,3.95,1.3,.747,1.1);
  for(let i=0;i<11;i++){
    const x=i<6?-5.826+rng()*1.07:2.386+rng()*1.563;
    const z=i<6?-2.52+rng()*1.787:.63+rng()*.429;
    print([11,4,13,1][i%4],x,.15143+.00045*i,z,.208,.289,0,-half,rng()*5.7);
  }
  return print;
}
