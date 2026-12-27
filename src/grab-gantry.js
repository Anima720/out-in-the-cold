// Double-girder travelling crane on the east siding. The service track
// runs past the warehouses. Its west cantilever reaches over the loaders,
// leaving the road and the access strip along the sheds open.
import { sheet,glazing,cast,lantern,ice } from './mill-skin.js';

const z=-108.6,ends=[-1,1],rust=0x943b2d,oxide=0xc45b38,red=0xc63619;
const rail=0x575651,iron=0x3f4547,coal=0x222729,steel=0x949fa2;
const brass=0xe09635,ash=0xcdc4a4,powder=0xe6ebf1;

function runner(b,volume,x){
  // Low buried sleepers, flat rail tops and two driving trucks per leg.
  b.box(x,-.484,-103.1,.84,.918,46.5,0x827c6c,cast);
  volume(x-.42,-.943,-126.35,x+.42,-.025,-79.85,'concrete');
  b.box(x,.043,-103.1,.157,.148,46.38,rail);
  b.box(x,.141,-103.1,.201,.057,46.4,steel);
  for(let i=0;i<34;i++){
    const Z=-125.77+1.372*i;
    b.box(x,-.009,Z,.59,.059,.141,iron);
  }
  for(const side of ends){
    const end=-103.1+side*22.88;
    b.box(x,.372,end,.647,.886,.354,brass);
    b.beam([x,.684,end],[x,-.066,end-side*.93],.109,iron);
    volume(x-.323,-.068,end-.177,x+.323,.815,end+.177);
    const zz=z+side*4.143;
    b.box(x,.815,zz,1.066,.529,2.986,rust);
    b.box(x,1.122,zz,1.103,.109,3.055,iron);
    volume(x-.504,.233,zz-1.46,x+.504,1.21,zz+1.46);
    for(const s of ends){
      const wheel=zz+s*.906;
      b.rod([x-.365,.566,wheel],[x+.365,.566,wheel],.398,iron,0,16);
      b.rod([x-.58,.566,wheel],[x+.58,.566,wheel],.194,steel,0,12);
      b.box(x+s*.513,.886,zz,.093,.322,1.284,brass);
      for(let i=-1;i<=1;i++)
        b.beam([x+s*.573,.729,zz+i*.36-.133],[x+s*.573,1.041,zz+i*.36+.123],.091,coal,.135);
    }
    // Two vertical lower posts use tight physical hulls. Only the web
    // above the work area slopes inwards towards the bridge.
    const top=z+side*1.525;
    b.box(x,4.322,zz,.772,6.512,.816,oxide);
    volume(x-.386,1.07,zz-.408,x+.386,7.578,zz+.408);
    b.beam([x,7.368,zz],[x,14.603,top],.779,rust,.829);
    b.beam([x,3.93,zz],[x,8.714,z],.234,iron);
    b.beam([x,7.52,zz],[x,12.281,z],.207,oxide);
    b.beam([x,8.633,z],[x,14.49,top],.226,iron);
    for(const y of [1.395,3.947,7.36]){
      b.box(x,y,zz,.933,.265,.969,rust);
      b.box(x,y+.148,zz,.927,.059,.96,powder,ice);
    }
    for(let j=0;j<5;j++){
      b.box(x,1.632+j*.226,zz,.788,.222,.842,j%2?coal:brass);
    }
  }
  b.box(x,8.703,z,.48,.43,7.48,rust);
  b.box(x,12.287,z,.467,.419,4.82,oxide);
  b.box(x,14.338,z,1.46,.74,4.781,iron);
}

function bridge(b,volume){
  for(const side of ends){
    const Z=z+side*1.531;
    // Upper and lower chords have a clear open web. Each chord has
    // its own narrow solid so sightlines through the truss stay open.
    for(const y of [14.77,17.08]){
      b.box(26.65,y,Z,30.82,.473,.691,oxide);
      b.box(26.65,y+.246,Z,30.91,.083,.94,rust);
      b.box(26.65,y+.33,Z,30.878,.093,.892,powder,ice);
      volume(11.24,y-.236,Z-.343,42.06,y+.236,Z+.343);
    }
    b.box(26.65,17.485,Z,30.84,.186,.133,iron);
    b.box(26.65,14.639,Z+side*.739,30.822,.185,1.112,rail);
    for(let j=0;j<=14;j++){
      const x=11.25+j*2.2;
      b.box(x,15.923,Z,.203,2.322,.472,rust);
      b.box(x,15.247,Z+side*1.247,.072,1.182,.074,brass);
      b.box(x,15.915,Z+side*.286,.106,2.072,.079,ash);
      if(j<14){
        b.beam([x,j%2?15.036:16.875,Z],[x+2.2,j%2?16.875:15.036,Z],.21,oxide,.269);
        b.beam([x,14.632,Z+side*1.152],[x,14.012,Z],.099,iron);
      }
      if(j%7===0){
        b.cylinder(x,17.753,Z,.164,.18,.58,coal,0,8);
        b.cylinder(x,18.171,Z,.116,.142,.356,0xff3217,lantern,8);
      }
    }
    for(const y of [15.211,15.879])b.box(26.65,y,Z+side*1.25,30.919,.068,.074,brass);
    for(const x of [11.52,25,39,41.76]){
      b.box(x,14.306,Z,.92,.378,.742,iron);
      b.box(x,14.092,Z,.791,.083,.594,0xffc676,lantern);
    }
  }
  for(const x of [11.31,25,39,42]){
    b.box(x,16.937,z,.355,.275,3.482,rust);
    b.box(x,14.88,z,.317,.273,3.418,oxide);
  }
  // Access tower, rung ties and a rest landing at the change of angle.
  const x=25,Z=z+4.891;
  for(const s of ends)b.box(x+s*.31,8.013,Z,.079,14.052,.059,brass);
  for(let y=1.23;y<14.697;y+=.338)b.box(x,y,Z,.62,.044,.058,steel);
  for(let y=1.34;y<7.38;y+=1.447)b.box(x,y,Z-.187,.697,.069,.431,iron);
  for(const y of [7.5,14.525]){
    b.box(x,y,z+3.802,1.59,.181,2.078,iron);
    for(const s of ends)b.beam([x+s*.54,y,z+4.676],[x+s*.34,y-1.344,z+(y>8?1.884:3.959)],.116,rust);
  }
}

function festoon(b){
  // Closer carriages carry deeper loops: the length of each hanging
  // power cable stays approximately constant as the trolley travels.
  const start=19.381,Z=z+3.203,y=16.733;
  b.box(29.191,y+.104,Z,19.809,.18,.184,rail);
  for(const X of [start,24.5,29.5,34.5,39]){
    b.box(X,y+.123,z+2.319,.094,.096,1.923,iron);
    b.beam([X,16.194,z+1.54],[X,y+.066,Z],.064,rust);
  }
  let x=start;
  for(let i=0;i<=10;i++){
    b.box(x,y-.065,Z,.301,.248,.289,brass);
    if(i===10)break;
    const span=1.161+.178*i;
    const sag=Math.sqrt(Math.max(.1,3.78**2-span**2))*.456;
    const point=t=>[x+t*span,y-.11-4*sag*t*(1-t),Z+.038*Math.sin(Math.PI*t)];
    for(let j=0;j<7;j++)b.rod(point(j/7),point((j+1)/7),.046,coal,0,6);
    x+=span;
  }
  b.rod([start,18.135,z+1.612],[start,y,Z],.057,coal);
  b.rod([39,y,Z],[39,14.07,z+1.591],.085,iron);
  for(let j=0;j<67;j++){
    const X=11.32+(j+.195*Math.sin(j*2.31))*.449;
    const h=.081+.231*Math.sin(X*28)**8;
    b.cylinder(X,14.586-h*.5,z+2.743,.032,.004,h,0xb7d4df,ice,4);
  }
}

function trolley(b,volume){
  const x=17.83;
  b.box(x,18.289,z,4.218,.468,4.103,oxide);
  b.box(x,19.315,z,3.635,1.646,3.373,ash,sheet);
  b.box(x,20.149,z,3.893,.195,3.518,iron);
  b.box(x,20.297,z,3.91,.133,3.565,powder,ice);
  volume(x-1.82,18.11,z-1.69,x+1.82,20.35,z+1.69);
  for(const side of ends){
    const Y=z+side*1.531;
    for(const dir of ends){
      const X=x+dir*1.352;
      b.rod([X,17.934,Y-.183],[X,17.934,Y+.183],.368,iron,0,16);
      b.rod([X,17.934,Y-.23],[X,17.934,Y+.23],.141,steel);
      b.box(X,18.197,Y,.979,.39,.691,rust);
    }
    b.box(x,19.294,z+side*1.723,2.559,.799,.109,coal);
    for(let j=-2;j<=2;j++)b.box(x,19.298+.141*j,z+side*1.794,2.401,.065,.132,iron);
    b.rod([x-1.885,18.026,z+side*.624],[x+1.885,18.026,z+side*.624],.434,iron,0,16);
  }
  // The operator rides in a glazed cab hanging outboard of the rails.
  const X=21.82,Z=z+2.382;
  b.box(X,12.883,Z,2.392,2.531,2.413,brass,sheet);
  b.box(X,11.518,Z,2.599,.24,2.582,rust);
  b.box(X,14.203,Z,2.599,.239,2.604,iron);
  b.box(X,14.35,Z,2.614,.098,2.625,powder,ice);
  volume(X-1.201,11.427,Z-1.213,X+1.201,14.327,Z+1.213);
  for(const d of ends){
    b.box(X+1.193*d,13.094,Z,.079,1.615,2.167,0x213338,glazing);
    b.box(X,13.094,Z+1.199*d,2.093,1.615,.074,0x213338,glazing);
    for(const offset of [-1,0,1]){
      b.box(X+1.248*d,13.092,Z+offset*1.095,.089,1.7,.078,rust);
      b.box(X+offset*1.053,13.092,Z+1.247*d,.079,1.7,.087,rust);
    }
    for(const y of [12.27,13.595,13.89]){
      b.box(X+1.259*d,y,Z,.119,.078,2.271,rust);
      b.box(X,y,Z+1.26*d,2.155,.078,.111,rust);
    }
    b.box(X+d*.891,14.474,z+1.537,.193,.653,.404,oxide);
    b.box(X+d*.831,11.341,Z+1.101,.411,.166,.407,coal);
    b.box(X+d*.831,11.235,Z+1.101,.369,.072,.345,0xffcd71,lantern);
  }
  // Paired holding and closing cables, four articulated arms and two
  // half shells. Rollers sit between the ropes, not above the sheaves.
  b.box(x,10.287,z,1.92,.519,1.637,oxide);
  b.box(x,8.831,z,.66,.544,2.214,coal);
  b.rod([x,8.84,z-1.315],[x,8.84,z+1.315],.255,steel,0,16);
  for(const side of ends){
    for(const dir of ends){
      const r=z+dir*.578;
      const dx=x+.562*side;
      b.rod([dx,17.99,r],[x+side*.389,10.29,r],.036,coal,0,6);
      b.rod([dx+.304*side,17.99,r],[x+side*.741,10.29,r],.034,iron,0,6);
      b.rod([dx,10.302,r-.115],[dx,10.302,r+.115],.307,iron);
      b.beam([x+side*.313,10.317,z+dir*.793],[x+side*1.56,8.279,z+dir*.901],.173,brass,.176);
      b.beam([x,8.862,z+dir*1.081],[x+side*1.615,8.168,z+dir*1.081],.345,oxide,.182);
      b.beam([x+.185*side,7.286,z+dir*1.043],[x+side*1.462,8.054,z+dir*1.043],.535,rust,.216);
    }
    b.box(x+side*1.53,7.975,z,.276,.696,2.133,oxide);
    b.beam([x+.147*side,7.145,z],[x+side*1.617,7.771,z],.207,coal,2.112);
    for(let j=-3;j<=3;j++)b.box(x+side*.228,7.188,z+j*.299,.359,.217,.142,steel);
  }
  // Tight to the solid body, away from the open space around the rigging.
  volume(x-1.452,7.367,z-.998,x+1.452,8.257,z+.998);
}

export function grabGantry(b,volume){
  runner(b,volume,25);runner(b,volume,39);
  bridge(b,volume);trolley(b,volume);festoon(b);
  b.box(32,15.933,z+1.964,4.784,1.226,.101,coal);
  b.box(32,16.592,z+1.96,4.837,.106,.174,powder,ice);
}
