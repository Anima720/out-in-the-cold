
// Stamped, milled and railed actions share pivots and hand locations. The
// visible covers, furniture, muzzle profiles and magazines vary by model.
import { THREE } from './core.js';
import { Builder, mat4 } from './geom.js';
import { coated } from './optic-shop.js';
import { H, finish as F, plate, side, screw, turned, band, ribs, assembly, mergeInto } from './armory.js';
import { rail } from './carbine.js';
import { A,C,G,L, blue,darkBlue,plum,brass, box,block,tube,slot, workshop,stamp,crown,stud,
  notch,tangent,post,slottedTip,rifleGrip,commonGrip } from './model-kit.js';

const ash=0xc48b51, olive=0x555b49, charcoal=0x414344;
const signs=[-1,1];

function action(b,o){
  const col=o.svd?0x5d6265:o.rail?0x4f5354:blue;
  // Lower receiver, mag catch and deeply set pin lands.
  side(b,[[-.145,.014],[.174,.014],[.177,-.019],[.166,-.033],[.116,-.033],
    [.096,-.032],[.014,-.032],[-.022,-.037],[-.111,-.037],[-.136,-.027]],.04,0,col,A,.0014);
  side(b,[[.011,-.031],[.021,-.035],[.024,-.05],[.014,-.052],[.006,-.043],[-.004,-.041],
    [-.007,-.034]],.019,0,F.iron,A,.00075);
  side(b,[[.008,-.036],[.016,-.036],[.013,-.056],[.003,-.064],[-.004,-.064],[.006,-.053]],
    .008,0,F.parker,A,.0006);
  // Carrier channel. The moving assembly runs behind the rear shoulder.
  box(b,0,.022,.034,.037,.022,.274,F.black);
  box(b,-.01955,.021,.036,.0043,.021,.266,F.iron);
  box(b,.02084,.022,.128,.006,.022,.081,col);
  const hinge=o.smg?-.116:-.123;
  box(b,.0201,.021,hinge+.015,.007,.019,.031,F.iron);
  box(b,.0204,.013,.001,.004,.0032,.18,F.black);
  for(const s of signs){
    const sx=.0215*s;
    box(b,sx,.0112,.024,.0028,.0024,.27,F.graphite);
    box(b,s*.02258,.0125,.006,.00094,.00035,.119,F.lip,C);
    box(b,sx,-.0317,-.061,.003,.004,.114,F.iron);
    side(b,[[-.083,-.026],[-.075,-.017],[-.038,-.017],[-.027,-.024],[-.034,-.028],[-.071,-.028]],
      .00155,sx,F.iron,A,.00071);
    side(b,slot(-.056,-.023,.043,.0047),.0011,.0232*s,F.dark,A,.00025);
    for(const [z,y,r] of [[-.114,-.024,.0034],[-.109,.001,.0047],[-.137,-.008,.0032],
      [.037,-.011,.0032],[.067,-.019,.0031],[.155,-.022,.0037],[.16,.002,.0038]])
      stud(b,sx,y,z,r,s);
    stud(b,.011*s,-.041,.017,.0027,s);
  }
  // Dovetail shoes on the port wall remain visible when the optic is removed.
  if(!o.rail){
    side(b,[[.005,.003],[.016,.008],[.121,.008],[.134,-.004],[.133,-.014],
      [.059,-.014],[.053,-.009],[.026,-.009],[.019,-.015],[.005,-.015]],.004,-.0238,F.graphite,A,.0008);
    for(const y of [-.012,.005])box(b,-.0263,y,.065,.0037,.004,.115,F.receiver);
    for(const z of [.017,.072,.123])stud(b,-.0261,-.003,z,.0036);
  }else{
    box(b,-.0222,-.003,.098,.003,.017,.055,F.iron);
    screw(b,-.0242,-.004,.089,.006,-1,.27,false);
    box(b,-.0258,-.009,.102,.007,.007,.026,darkBlue,A,.32);
  }
  // Starboard selector paddle and the witness arc.
  stud(b,.0225,-.004,.103,.0084,1,blue);
  side(b,[[-.057,-.012],[.039,-.008],[.094,.001],[.107,.002],[.109,-.008],[.084,-.01],
    [.023,-.011],[-.046,-.019],[-.058,-.018]],.0022,.0255,F.receiver,A,.00052);
  box(b,.0287,-.017,-.043,.0083,.0037,.029,F.parker,A,-.045);
  for(let j=0;j<6;j++)box(b,.029,-.0149,-.053+j*.0039,.0065,.00087,.0014,F.iron);
  screw(b,.0282,-.004,.103,.0055,1,.96,false);
  stamp(b,6,.02172,.004,-.025,.054,.007, H);
  stamp(b,o.id,-.02172,.004,-.064,.082,.0105);
  stamp(b,o.saiga?10:o.svd?9:8,-.02173,-.0076,-.064,.069,.0085);
  stamp(b,11,-.02175,-.022,.104,.056,.0077);
  // Block reinforcing the front of the action, visible beneath the gas lock.
  if(!o.smg){
    side(b,[[-.201,-.014],[-.188,-.025],[-.12,-.029],[-.109,-.019],[-.109,.03],
      [-.132,.042],[-.173,.04],[-.196,.025]],.0365,0,F.graphite,A,.00173);
    for(const s of signs){
      box(b,s*.0191,.012,-.161,.004,.02,.052,F.receiver);
      screw(b,s*.02145,.012,-.148,.0045,s,.38,false);
      stud(b,s*.0199,-.01,-.18,.0038,s);
    }
    box(b,.02,.034,-.182,.0059,.0076,.029,F.iron,A,-.35);
    stud(b,.0226,.029,-.166,.0044,1);
  }
  rifleGrip(b,o.furniture,o.svd?L:G);
}

function lid(b,o){
  const stations=[[-.109,.0155,.013],[-.104,.0205,.016,F.parker],[-.098,.0205,.0163]];
  // Smooth service cover, shallow rolled ribs, or a milled carrier for the
  // railed model. The narrow bright edge catches the key light while aiming.
  const grooves=o.rail||o.svd?[]:o.smg?[-.075,-.032,.015,.105]:o.saiga?[-.035,.11]:[-.074,-.012,.054,.116];
  for(const z of grooves)stations.push([z-.006,.0205,.0165],[z-.0042,.0213,.0176,F.parker],
    [z-.0023,.02155,.0179],[z+.0023,.02155,.0179],[z+.0046,.0207,.0169,F.graphite],[z+.006,.0205,.0165]);
  stations.push([.142,.0205,.0163],[.153,.0205,.0159],[.165,.018,.013],[.172,.016,.0108]);
  crown(b,.031,stations,o.svd?blue:F.receiver,A,22);
  for(const s of signs){
    box(b,.01945*s,.0308,.033,.0039,.0054,.271,F.iron);
    box(b,.02152*s,.0302,.011,.00063,.00056,.104,F.parker,C);
    if(o.svd || o.rail)box(b,.0172*s,.0392,.024,.0031,.0046,.226,F.graphite,A,0,0,-.8*s);
  }
  box(b,0,.024,.168,.036,.024,.019,F.receiver);
  box(b,0,.034,.173,.023,.013,.007,F.dark);
  box(b,0,.034,.178,.0147,.01,.009,F.parker);
  for(let i=-1;i<=1;i++)box(b,0,.034+i*.0025,.1826,.012,.00083,.00055,F.graphite);
  if(o.rail){
    box(b,0,.0488,.026,.015,.0067,.255,F.graphite);
    rail(b,-.102,.151,.0613);
    for(const s of signs){
      box(b,.0103*s,.049,-.084,.006,.011,.017,F.iron);
      screw(b,.0135*s,.049,-.084,.0035,s);
    }
  }else if(!o.svd){
    stamp(b,12,0,.04776,-.042,.027,.0077,0,-H,0,0xafa897,[.0205,.0165]);
  }
}

function carrier(R,g,knob){
  const [bolt,b]=assembly(),z=knob.z,y=knob.y;
  box(b,.0191,.021,z+.015,.006,.016,.088,0x747777,C);
  box(b,.0215,.019,z+.015,.002,.003,.085,F.dark);
  box(b,.0225,.025,z+.015,.0017,.0065,.079,F.parker,C);
  for(let j=0;j<4;j++)box(b,.0234,.025,z+.015+j*.004,.0006,.005,.0016,F.iron);
  box(b,.0255,y,z,.01,.012,.014,F.iron,A,0,.12);
  // Swept handle grows from the carrier and stays attached over the full stroke.
  plate(b,[[.023,-.006],[.031,-.006],[.038,-.004],[.046,.0003],[.05,.0062],[.047,.009],
    [.04,.0053],[.034,.004],[.023,.006]],.0086,mat4(0,y,z,H),F.parker,C,.001);
  box(b,.0472,y,z+.002,.009,.012,.015,F.receiver,A,0,.55);
  for(let i=-1;i<=1;i++)box(b,.048,y+i*.0031,z+.007,.009,.001,.003,F.grey,C,0,.55);
  mergeInto(b,R,bolt);g.add(bolt);return bolt;
}

function stock(b,o){
  const pad=o.smg?.434:.447;
  box(b,0,0,.184,.034,.044,.023,F.graphite);
  b.cyl(-.014,0,.184,.0075,.0075,.051,A,F.receiver,0,0,0,14);
  for(const y of [-.017,.017])b.cyl(-.014,y,.184,.008,.008,.011,C,F.parker,0,0,0,14);
  for(const s of signs)screw(b,s*.0189,.002,.184,.0052,s,.51,false);
  if(o.svd){
    // Joined wrist and thumb-hole stock with leather cheek support.
    side(b,[[.133,-.037],[.18,.016],[.409,.021],[.432,.006],[.432,-.104],[.391,-.095],
      [.29,-.092],[.159,-.13],[.141,-.121],[.149,-.101],[.163,-.091],[.178,-.057]],.029,0,ash,L,.0045,
      [[[.196,-.051],[.209,-.017],[.366,-.015],[.385,-.049],[.378,-.068],[.29,-.069],[.193,-.096]]]);
    box(b,0,.026,.325,.038,.023,.138,0x764930,G,-.025,0,0,.006);
    for(const z of [.278,.368]){
      box(b,0,.013,z,.041,.029,.012,F.iron);
      screw(b,-.021,.007,z,.0034,-1,.47,false);
    }
  }else if(o.smg){
    side(b,[[.181,.014],[.427,.001],[.427,-.088],[.41,-.088],[.182,-.026]],.011,0,F.iron,A,.0019,
      [[[.211,.001],[.414,-.01],[.414,-.075],[.211,-.019]]]);
    box(b,0,.007,.309,.019,.01,.224,darkBlue,A,.05);
    box(b,0,-.054,.308,.016,.009,.229,F.receiver,A,.26);
    box(b,0,-.044,.428,.028,.105,.012,F.iron);
    stud(b,-.0143,-.06,.428,.0033);
  }else if(o.rail){
    b.cyl(0,0,.288,.015,.015,.212,A,F.iron,H,0,0,18);
    box(b,0,-.015,.273,.011,.009,.149,darkBlue);
    for(let i=0;i<3;i++)band(b,.206+.007*i,.003,.014,.016,F.parker,C,null,14);
    side(b,[[.254,.015],[.412,.017],[.436,.003],[.436,-.086],[.413,-.082],
      [.348,-.035],[.269,-.025],[.251,-.014]],.035,0,F.pad,G,.0027,
      [[[.373,-.025],[.417,-.025],[.417,-.065],[.374,-.035]]]);
    box(b,0,.024,.331,.038,.02,.135,0x575755,G,0,0,0,.005);
    box(b,0,-.033,.318,.027,.012,.073,F.graphite,A,.103);
    for(const s of signs)screw(b,s*.0204,-.003,.285,.0042,s,.34);
  }else{
    side(b,[[.188,.016],[.419,.01],[.434,-.002],[.434,-.095],[.392,-.089],
      [.344,-.065],[.243,-.046],[.195,-.029]],.034,0,o.furniture,G,.0049);
    for(const s of signs){
      side(b,[[.222,-.015],[.39,-.018],[.414,-.022],[.41,-.051],[.38,-.046],[.235,-.032]],
        .0018,.0212*s,F.dark,G,.00064);
      box(b,s*.0223,-.027,.299,.0014,.008,.135,o.furniture,G,.07);
      screw(b,s*.0224,-.01,.213,.0041,s,.74,false);
      screw(b,s*.0225,-.066,.411,.0032,s,.98,false);
    }
    side(b,slot(.382,-.036,.03,.017),.004,-.024,F.parker,A,.0006,[slot(.382,-.036,.021,.01)]);
  }
  const height=o.smg?.097:.128;
  box(b,0,-.041,pad,o.smg?.03:.047,height,o.smg?.007:.024,F.shadow,G,0,0,0,.004);
  for(let i=1;i<9;i++)box(b,0,-.041+height*(i/10-.5),pad+(o.smg?.004:.012),o.smg?.025:.042,.005,.004,F.pad,G);
}

function forend(b,o){
  const z0=o.smg?-.279:o.svd?-.466:o.saiga?-.408:-.394, z1=o.smg?-.132:-.19;
  const len=z1-z0,zc=(z1+z0)*.5,front=o.smg?-.322:o.svd?-.511:o.saiga?-.441:-.433;
  const col=o.furniture,key=o.svd?L:G;
  b.cyl(0,.004,(z0+z1)*.5,.013,.013,len+.044,A,F.graphite,H,0,0,16);
  b.cyl(0,.034,(front+z1)*.5,.0107,.0107,z1-front+.028,A,F.graphite,H,0,0,18);
  const upper=[[-.018,.024],[-.016,.042],[-.01,.047],[.01,.047],[.016,.042],[.018,.024]];
  const lower=[[-.026,.014],[-.027,-.006],[-.023,-.019],[-.016,-.026],[-.009,-.029],
    [.009,-.029],[.016,-.026],[.023,-.019],[.027,-.006],[.026,.014]];
  if(o.svd){
    // A split, perforated laminated handguard around the long gas tube.
    const vents=[];
    for(let j=0;j<7;j++)vents.push(slot(z0+.032+j*.035,.018,.024,.013,.003));
    for(const s of signs){
      side(b,[[z0+.004,-.005],[z0+.023,-.018],[z1-.029,-.021],[z1-.005,-.013],
        [z1-.005,.031],[z1-.021,.036],[z0+.017,.034],[z0+.004,.028]],.006,s*.0206,col,key,.0014,vents);
      box(b,s*.0249,-.004,zc,.0015,.0022,len-.034,0x8b4c32,L);
    }
    plate(b,[[-.02,-.006],[-.02,-.017],[-.012,-.025],[.012,-.025],[.02,-.017],[.02,-.006]],len-.014,
      mat4(0,0,zc),col,key,.002);
    plate(b,[[-.02,.032],[-.011,.043],[.011,.043],[.02,.032]],len-.03,mat4(0,0,zc),col,key,.002);
    box(b,0,.043,zc,.005,.004,len-.027,0x8c5330,L);
  }else{
    plate(b,lower,len-.013,mat4(0,0,zc),col,key,.00192);
    plate(b,upper,len-.031,mat4(0,0,zc),col,key,.0025);
    crown(b,.041,[[z0+.015,.013,.006],[z0+.024,.015,.009],[z1-.026,.015,.009],[z1-.015,.013,.006]],col,key,12);
    const count=o.smg?3:o.saiga?6:5;
    for(const s of signs){
      for(let j=0;j<=count;j++){
        const z=z0+.015+(len-.03)*j/count;
        side(b,[[z-.009,.012],[z-.006,.024],[z+.006,.024],[z+.009,.012]],
          .0078,s*.0184,col,key,.0008);
        if(!o.rail)box(b,.027*s,-.002,z,.005,.032,.0113,col,key,.14);
      }
      if(!o.rail){
        box(b,.0281*s,.0104,zc,.0038,.006,len-.022,col,key);
        box(b,.025*s,-.016,zc,.0032,.005,len-.025,col,key,0,0,-.41*s);
        for(let j=0;j<count*2;j++){
          const z=z0+.021+(len-.042)*j/(count*2-1);
          box(b,.0186*s,.035,z,.003,.016,.0076,col,key,.12,0,.15*s);
        }
      }
    }
    if(o.rail){
      // Offset rails over a vented aluminium shroud and insulated finger grooves.
      rail(b,z0+.01,z1-.009,.0613);
      side(b,[[z1-.003,.032],[-.102,.032],[-.102,.05],[z1+.006,.05]],.022,0,F.iron,A,.00074,
        [slot(-.15,.043,.05,.005,.002)]);
      box(b,0,.05,z1+.037,.016,.007,.091,F.iron);
      rail(b,z1-.012,-.103,.0613);
      for(const s of signs){
        rail(b,z0+.009,z0+.089,.034,.013,s*H,.99);
        box(b,.0278*s,-.003,z1-.055,.005,.029,.09,F.graphite,G);
        for(let j=0;j<8;j++)box(b,s*.031,-.003,z1-.091+j*.0102,.0049,.028,.0051,F.iron,G,.24);
        screw(b,.0303*s,.012,z1-.018,.0029,s);
      }
    }else if(o.saiga){
      box(b,0,.0501,zc,.011,.004,len-.009,F.iron);
      for(let j=0;j<13;j++)box(b,0,.0522,z0+.014+j*.0155,.011,.0008,.002,F.grey,C);
    }
  }
  // Capped ends have a relieved waist, exposing the actual gap between halves.
  for(const z of [z0+.004,z1-.004]){
    plate(b,lower,.008,mat4(0,0,z),F.iron,A,.00265);
    plate(b,upper,.0095,mat4(0,0,z+(z<zc?.008:-.008)),F.receiver,A,.0028);
    for(const s of signs){
      box(b,.0178*s,.019,z,.006,.014,.011,F.receiver);
      stud(b,s*.0288,-.002,z,.0028,s);
    }
    band(b,z,.007,.0106,.0142,F.parker,A,mat4(0,.034,0),16);
  }
  if(o.smg){
    box(b,0,.026,-.124,.031,.037,.033,F.receiver);
    b.cyl(0,.037,-.111,.005,.005,.044,C,F.parker,0,0,H,12);
  }else{
    // Gas valve, short tube and rear-facing step of the front support.
    const z=front;
    side(b,[[z-.019,-.01],[z+.016,-.01],[z+.012,.023],[z+.022,.039],
      [z+.014,.046],[z-.012,.046],[z-.018,.014]],.0186,0,F.receiver,A,.0014);
    band(b,z,.034,o.br-.001,o.br+.0056,F.iron,A,mat4(0,.004,0),20);
    band(b,z,.03,.01,.0133,F.receiver,A,mat4(0,.034,0),18);
    b.cyl(0,.034,z-.016,.0098,.0098,.005,C,F.parker,H,0,0,14);
    for(const s of signs)stud(b,s*.01075,.023,z-.004,.00335,s);
    for(let j=0;j<3;j++){
      const zz=z+.021+j*.0066;
      band(b,zz,.002,.0106,.0119,j===0?F.grey:F.receiver,A,mat4(0,.034,0),14);
    }
  }
}

function muzzle(b,o){
  const z=o.smg?-.322:-.556-o.ext,end=o.smg?-.439:-.68-o.ext;
  const Y=.004,m=mat4(0,Y,0),r=o.br;
  b.cyl(0,Y,(-.194+end+.065)*.5,r,r,(-.194-end-.065),A,blue,H,0,0,22);
  if(!o.smg){
    b.cyl(0,-.011,(z-.34)/2,.0023,.0023,-z-.331,C,F.parker,H,0,0,8);
    band(b,z,.029,r-.0004,r+.0049,F.iron,A,m,20);
    band(b,z+.017,.004,r-.0004,r+.003,F.parker,C,m,18);
    box(b,0,-.012,z,.009,.009,.019,F.graphite);
    post(b,z,o.sy,Y+r-.003,o.svd);
  }else{
    box(b,0,.018,z,.024,.051,.031,F.iron,A,0,0,0,.0048);
    band(b,z,.034,.009,.0158,F.receiver,A,m,18);
    band(b,z+.01,.022,.0098,.0133,F.iron,A,mat4(0,.034,0),18);
    post(b,z,o.sy,.031);
  }
  if(o.svd){
    slottedTip(b,Y,end,.0124,.073,5);
  }else if(o.smg){
    turned(b,[[end,.0108],[end,.013,F.parker],[end+.015,.0198],[end+.024,.0198],
      [end+.027,.0187],[end+.074,.0187],[end+.079,.0181],[end+.08,.0166],
      [end+.093,.0166],[end+.099,.013],[end+.099,.01],[end+.045,.009,F.dark],[end,.0108,F.shadow]],
      F.receiver,A,m,26);
    ribs(b,mat4(0,Y,end+.083),.0165,.0013,.009,18,F.parker,A,.0011);
    band(b,end+.034,.002,.0183,.0195,F.grey,C,m,20);
  }else{
    const outer=o.saiga?.0215:o.rail?.018:.016, inner=o.saiga?.0115:.0063;
    // Two open baffles with a dark internal cone and interrupted side walls.
    turned(b,[[end,inner],[end,outer*.91],[end+.0013,outer,F.grey],[end+.009,outer],[end+.011,outer*.85],
      [end+.011,inner],[end,inner,F.dark]],F.receiver,A,m,22);
    const baffle=o.saiga?.045:.029;
    band(b,end+baffle,.005,inner,outer,F.iron,A,m,20);
    const t=outer*.77;
    for(const s of signs){
      box(b,0,Y+s*t,end+.031,outer*1.09,outer*.39,.044,F.iron,A,0,0,0,.0018);
      if(o.rail||o.saiga)box(b,t*s,Y,end+.041,.005,.008,.023,F.graphite);
    }
    turned(b,[[end+.05,inner],[end+.05,outer*.9],[end+.051,outer],[end+.064,outer],[end+.065,outer*.96],
      [end+.066,outer*.9],[end+.078,outer*.9],[end+.081,r],[end+.085,r]],F.receiver,A,m,22);
    band(b,end+.069,.003,r,outer*.98,F.parker,C,m,18);
    for(let j=0;j<3;j++)b.cyl(0,Y+outer*.975,end+.053+j*.0041,.00135,.00135,.00098,A,F.black,0,0,0,8);
  }
}

function sights(R,g,b,o){
  if(!o.smg&&!o.rail){
    tangent(b,o.rz,o.sy);
    return null;
  }
  const [rs,s]=assembly(),z=o.rz,base=o.rail?.061:.046,v=o.sy-base;
  box(s,0,.003,0,.029,.007,.019,F.graphite);
  s.cyl(0,.005,0,.0044,.0044,.035,C,F.parker,0,0,H,16);
  for(const sign of signs){
    screw(s,.0176*sign,.005,0,.00385,sign,.4,false);
    box(s,sign*.011,.004,-.006,.0045,.009,.017,F.iron,A,-.28);
  }
  if(o.rail){
    box(s,0,.009,0,.018,.008,.01,blue);
    for(const sign of signs)box(s,sign*.0103,.013,0,.005,.017,.012,F.iron,A,0,0,.28*sign);
    band(s,0,.006,.0056,.0094,F.receiver,A,mat4(0,v,0),30);
    band(s,.0032,.0011,.00562,.0082,F.shadow,G,mat4(0,v,0),30);
  }else{
    side(s,[[-.009,.001],[-.007,.016],[.003,.018],[.007,.007]],.018,0,F.graphite,A,.00071);
    notch(s,0,v,.012,.0032,.0057,.006);
    for(const sign of signs)box(s,.0105*sign,.011,.001,.004,.01,.012,F.receiver);
    stamp(s,30,0,.009,.0071,.013,.0042,0);
  }
  mergeInto(s,R,rs);rs.position.set(0,base,z);g.add(rs);
  return rs;
}

function magazine(R,g,o){
  const [mag,b]=assembly(),prims=[];
  if(o.svd||o.saiga){
    const long=o.saiga,h=long?.159:.116, w=long?.041:.032, m=long?.042:.036;
    const z=-.066,front=z-m,back=z+m,key=long?G:A,col=long?0x484947:F.iron;
    const shape=[[front,-.021],[back,-.021],[back-.007,-h],[front-.007,-h+.009]];
    side(b,shape,w,0,col,key,.002);
    box(b,0,-h+.003,z-.007,w+.008,.011,m*2+.011,F.graphite,G,.103);
    for(const s of signs){
      const x=(w*.5+.0024)*s;
      const emboss=points=>side(b,points,.0019,x,long?0x343535:blue,key,.00047);
      if(long){
        for(let i=0;i<5;i++){
          const f=front+.008+i*.015;
          emboss([[f,-.049],[f+.009,-.049],[f+.004,-h+.016],[f-.005,-h+.016]]);
        }
        for(const y of [-.057,-.086,-.115])
          box(b,x+s*.0011,y,z-.005,.0023,.005,.075,F.graphite,G,.08);
      }else{
        // Crossed pressings and perimeter beads are part of the short magazine.
        for(const y of [-.045,-.094])box(b,x,y,z-.004,.0028,.0054,.065,blue,A,.064);
        for(const t of signs){
          const q=front+.004+(t===1?0:.052),p=front+(t===1?.05:.001);
          emboss([[q,-.046],[q+.006,-.046],[p+.007,-.095],[p,-.095]]);
          box(b,x,-.069,z-.004+t*.029,.003,.056,.0045,blue,A,-.042);
        }
      }
    }
    prims.push(block(0,-h/2-.012,z-.004,w+.005,h-.021,m*2,-.05));
  }else{
    const key=G,col=o.smg?0x8e4a32:o.rail?0x484b49:0x513e3e;
    // A single arc drives the body, reinforcement grooves, floor plate and
    // hand contact shapes. The lower end cannot drift away from the tip.
    const sweep=.55,rad=.192/sweep;
    const at=(t,d=0)=>{
      const a=.052+t*sweep, z=-.06+rad*(Math.cos(a)-Math.cos(.052));
      return [z+d*Math.cos(a),-.002-rad*(Math.sin(a)-Math.sin(.052))-d*Math.sin(a)];
    };
    const strip=(l,r,a=0,c=1,n=8)=>{
      const edge=[];
      for(let i=0;i<=n;i++)edge.push(at(a+(c-a)*i/n,l));
      for(let i=n;i>=0;i--)edge.push(at(a+(c-a)*i/n,r));
      return edge;
    };
    side(b,strip(-.0345,.0345,0,1,14),.0265,0,col,key,.0021);
    for(const s of signs){
      const x=s*.01542;
      const stripRib=(a,c,l,r,n=6)=>side(b,strip(l,r,a,c,n),.00149,x,col,key,.0005);
      stripRib(.025,.137,-.0345,.0345,3);
      for(const d of [-.0315,.0262])stripRib(.135,.975,d,d+.0056,9);
      if(o.rail){
        for(const d of [-.014,.009])stripRib(.165,.96,d,d+.0052);
        for(let j=0;j<6;j++)stripRib(.174+j*.129,.211+j*.129,-.026,.026,1);
      }else{
        for(let j=0;j<4;j++)stripRib(.33+j*.112,.365+j*.112,-.022,.022,1);
        box(b,s*.0167,-.02,-.059,.002,.008,.057,F.iron,A,.11);
      }
      const [cz,cy]=at(.801);
      stamp(b,30,s*.0155,cy,cz,.025,.008,s*H,0,-s*.493,0xbfaf91);
    }
    const [end,foot]=at(1);
    box(b,0,foot,end,.0358,.012,.077,F.graphite,A,.602);
    box(b,0,foot-.004,end-.003,.0367,.004,.075,F.parker,C,.602);
    for(let j=0;j<5;j++){
      const t=(j+.5)/5,[cz,cy]=at(t);
      prims.push(block(0,cy,cz,.0318,.043,.072,.052+t*sweep));
    }
    mag.position.y=-.02;
  }
  mergeInto(b,R,mag);g.add(mag);mag.userData.prims=prims;return mag;
}

function sideMount(R,g,o){
  // Stays on the rifle for the dedicated scope, detachable for other optics.
  const [mount,b]=assembly(),forward=o.svd?-.132:-.036,rear=o.svd?.077:.117;
  const y=o.svd?.082:.074;
  side(b,[[.006,-.009],[.013,.009],[.03,.015],[.02,y-.01],[.012,y],[.107,y],[.1,.01],[.122,.005],
      [.128,-.009]],.006,-.0313,0x5a605f,A,.0011,[[[.04,.011],[.089,.011],[.089,y-.012],[.036,y-.012]]]);
  box(b,-.0307,.002,.068,.012,.013,.123,F.iron);
  box(b,-.0361,.004,.078,.004,.008,.068,blue,A,-.11);
  b.cyl(-.037,.005,.047,.008,.008,.011,A,F.graphite,0,0,H,14);
  screw(b,-.043,.005,.047,.0054,-1,.16,false);
  for(const z of [.04,.086])screw(b,-.0358,y-.006,z,.0035,-1,.34);
  const mid=(rear+forward)/2,len=rear-forward;
  if(o.svd){
    box(b,-.011,y-.005,mid,.046,.0098,len,F.receiver);
    box(b,-.022,y-.002,mid,.004,.005,len,F.iron);
    for(const s of signs)box(b,.009*s,y-.004,mid,.004,.01,len,F.parker,A,0,0,.13*s);
  }else{
    box(b,-.016,y-.0086,mid,.0345,.007,len,F.receiver);
    box(b,-.019,y-.0048,mid,.0038,.0024,len-.008,F.iron);
    for(const z of [forward+.014,rear-.018]){
      b.cyl(-.024,y-.0049,z,.0036,.0036,.0016,A,F.parker,0,0,0,14);
      b.cyl(-.024,y-.004,z,.00186,.00186,.0003,A,F.black,0,0,0,6);
    }
    rail(b,forward,rear,y-.00024,.0117,0,1.07);
  }
  mergeInto(b,R,mount);mount.visible=!!o.svd;g.add(mount);return mount;
}

function telescope(b,g){
  const y=.115,m=mat4(0,y,0),body=0x626866;
  // Recessed objective, stepped collars, etched drums and a soft eyecup.
  turned(b,[[-.24,.0205],[-.24,.023],[-.238,.024],[-.221,.024],[-.22,.0229],
    [-.179,.0229],[-.176,.0218],[-.151,.015],[-.112,.015],[-.11,.0166],
    [-.03,.0166],[-.028,.0152],[.012,.0152],[.024,.019],[.04,.019],[.042,.0207],
    [.06,.0207],[.06,.016],[.056,.016],[.053,.0127,F.shadow],[-.146,.0127,F.black],
    [-.19,.0197,F.shadow],[-.24,.0205,F.iron]],body,A,m,34);
  for(const [z,r] of [[-.225,.0244],[-.17,.0221],[-.14,.0164],[.015,.0177],[.035,.0199]]){
    band(b,z,.004,r-.002,r,F.iron,A,m,24);
  }
  for(const z of [-.116,-.018]){
    band(b,z,.016,.0148,.0188,F.iron,A,m,24);
    box(b,0,y-.022,z,.026,.025,.017,F.receiver);
    box(b,0,.085,z,.03,.007,.022,F.graphite);
    for(const s of signs)screw(b,s*.014,y-.02,z,.0035,s,.26);
  }
  box(b,0,y,-.073,.034,.034,.063,body,A,0,0,0,.005);
  box(b,0,.093,-.072,.026,.022,.054,F.iron);
  box(b,0,y+.0174,-.073,.025,.006,.031,F.receiver);
  for(const k of [0,-1]){
    const base=mat4(.016*k,y+(k?0:.018),-.073,k?0:-H,k*H);
    turned(b,[[0,.015],[.005,.015],[.006,.0137],[.012,.0137],[.012,.0151],
      [.017,.0151],[.018,.0139,F.parker],[.018,.0108,F.receiver],[.0177,0]],F.graphite,A,base,24);
    ribs(b,base.clone().multiply(mat4(0,0,.0146)),.0151,.00127,.0047,24,blue,A,.00076);
    for(let i=0;i<24;i++){
      const a=Math.PI*i/12;
      b.add(new THREE.BoxGeometry(.00075,.00036,i%3?.0024:.0043),G,i===0?0xd9893d:0xd5c9a5,
        base.clone().multiply(mat4(-.0137*Math.sin(a),.0137*Math.cos(a),.009,0,0,a)));
    }
  }
  stamp(b,15,-.03423,y,-.073,.025,.0055);
  box(b,-.0208,.092,-.071,.014,.018,.046,body);
  stamp(b,13,-.0281,.093,-.071,.035,.0064);
  b.cyl(-.023,.102,-.04,.0063,.0063,.024,A,F.iron,H,0,0,16);
  box(b,-.023,.107,-.039,.004,.005,.013,brass,C,.13);
  turned(b,[[.049,.0206],[.051,.0223],[.062,.0223],[.064,.0216],[.067,.0232],[.07,.0232],
    [.073,.0218],[.084,.0252],[.089,.0252],[.091,.0243],[.091,.0214],[.089,.0207],
    [.083,.0207],[.077,.019],[.066,.0172],[.063,.0166],[.056,.0166]],F.dark,G,m,40);
  for(const z of [.053,.058,.084])band(b,z,.0019,z>.08?.0245:.0219,z>.08?.0257:.0229,F.iron,G,m,32);
  band(b,.067,.002,.0159,.0176,F.parker,C,m,32);
  const lens=new THREE.Group();
  lens.position.y=y;g.add(lens);
  coated(lens,new THREE.CircleGeometry(.0164,40),0,0,.0655,true);
}

export function kalashnikov(VM,g,args){
  const R=workshop(VM);
  const o={
    svd:!!args.scope, smg:!!args.smg, rail:!!args.rail, saiga:args.mag==='box',
    br:args.barrel||.0105, ext:args.ext||0, sy:args.rail?.08:.07,
    rz:args.rail?.127:args.smg?.072:-.12
  };
  o.id=o.rail?1:o.smg?2:o.svd?3:o.saiga?4:0;
  o.furniture=o.smg?plum:o.svd?ash:o.saiga?olive:o.rail?0x474b48:charcoal;
  const b=new Builder();
  action(b,o);lid(b,o);stock(b,o);forend(b,o);muzzle(b,o);
  const knob=new THREE.Vector3(.036,.022,o.smg?0:-.035);
  const boltG=carrier(R,g,knob),mag=magazine(R,g,o),rs=sights(R,g,b,o);
  const bracket=o.rail?null:sideMount(R,g,o);
  if(o.svd)telescope(b,g);
  mergeInto(b,R,g);
  const handZ=o.smg?-.18:o.svd?-.308:-.27;
  const start=o.smg?-.28:o.svd?-.465:-.395,end=o.smg?-.13:-.19;
  const grip=[...commonGrip(),tube(0,-.001,(start+end)*.5,o.svd?.0266:.0289,end-start),
    block(0,.034,(start+end)*.5,.036,.029,end-start-.02)];
  return {boltG,knob,mag,rs,bracket:o.svd?null:bracket,handZ,grip,sightY:o.svd?.115:o.sy,rearZ:o.svd?.09:o.rz,
    mount:o.svd?null:o.rail?{y:.0616,cy:.105,z:.031}:{y:.074,cy:.109,z:o.smg?0:.03}};
}
