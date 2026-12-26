// Belt-fed support gun. The hinged lid, carrier handle, box and individual
// links retain the pivots used by the reload and last-round animations.
import { THREE } from './core.js';
import { Builder, mat4 } from './geom.js';
import { H, finish as F, plate, side, screw, turned, band, ribs, assembly, mergeInto } from './armory.js';
import { A,C,G,L, blue,brass, box,block,tube,slot, workshop,stamp,stud,pinRow,
  tangent,post,slottedTip,rifleGrip,commonGrip } from './model-kit.js';

const sides=[-1,1],brown=0x9b5f39,olive=0x70774d,paint=0x5f6945;

function body(b){
  side(b,[[-.128,.022],[-.105,.029],[-.027,.029],[-.015,.022],[.066,.022],[.077,.03],
    [.177,.03],[.187,.017],[.184,-.03],[.14,-.036],[-.102,-.036],[-.128,-.024]],.045,0,blue,A,.0018);
  side(b,[[-.153,-.017],[-.116,-.032],[-.092,-.029],[-.092,.035],
    [-.117,.039],[-.151,.024]],.039,0,F.iron,A,.00175);
  box(b,0,.034,-.078,.032,.021,.097,F.receiver);
  box(b,0,.017,.147,.049,.033,.067,F.iron);
  for(const s of sides){
    box(b,s*.024,-.032,.034,.004,.008,.271,F.iron);
    box(b,s*.024,.006,.024,.0036,.005,.296,F.graphite);
    box(b,s*.0259,.008,.099,.0008,.00046,.138,F.parker,C);
    pinRow(b,.026*s,-.031,-.082,.146,6,.003);
    for(const [z,y,r] of [[-.113,.012,.0045],[-.106,-.012,.0039],[.135,-.014,.0042],[.165,.013,.0041]])
      stud(b,s*.0247,y,z,r,s);
    for(const z of [-.13,.111])screw(b,s*.0248,-.005,z,.0047,s,.78,false);
    box(b,s*.0249,.017,-.068,.004,.014,.076,F.receiver);
    screw(b,s*.0269,.018,-.041,.0044,s,.09,false);
  }
  // Ejection flap on the left. Deep channel and bolt stop on the right.
  box(b,-.0251,.016,.092,.004,.021,.064,F.black);
  side(b,slot(.092,.019,.061,.018),.002,-.0273,F.iron,A,.00082);
  b.cyl(-.028,.028,.091,.0023,.0023,.067,C,F.grey,H,0,0,12);
  box(b,-.029,.019,.091,.002,.007,.05,F.receiver);
  side(b,slot(-.02,-.012,.138,.0108),.002,.0248,F.black,G,.0004);
  for(const y of [-.019,-.005])box(b,.0255,y,-.02,.0025,.003,.133,F.receiver);
  box(b,.026,-.012,.052,.005,.019,.012,F.iron);
  screw(b,.029,-.012,.053,.0034,1,.37,false);
  box(b,.013,-.039,-.045,.038,.008,.087,F.graphite);
  stamp(b,5,-.02451,-.005,-.075,.072,.0089);
  stamp(b,9,-.02451,-.016,-.075,.076,.0084);
  stamp(b,14,-.02451,-.016,.069,.065,.0084);
  rifleGrip(b,brown,L);
}

function rearStock(b){
  // Single laminate web around a large through-cut and a smaller sling slot.
  side(b,[[.163,.015],[.178,.021],[.392,.016],[.426,.019],[.434,.01],[.434,-.103],
    [.413,-.109],[.19,-.11],[.181,-.1],[.179,-.063],[.174,-.026]],.031,0,brown,L,.0039,
    [[[.202,-.033],[.212,-.013],[.32,-.01],[.358,-.022],[.373,-.067],[.362,-.086],
      [.222,-.086],[.204,-.076]],slot(.397,-.058,.014,.055,.005)]);
  box(b,0,.013,.289,.04,.024,.204,brown,L,.019,0,0,.0064);
  box(b,0,-.044,.437,.044,.139,.014,F.iron);
  box(b,0,-.044,.446,.047,.139,.011,F.pad,G);
  for(let i=0;i<14;i++)box(b,0,-.105+.0094*i,.451,.043,.004,.0027,F.shadow,G);
  for(const s of sides){
    box(b,s*.019,.001,.182,.005,.039,.033,F.receiver);
    screw(b,s*.0219,0,.182,.0052,s,.05,false);
    screw(b,s*.0195,-.088,.193,.0034,s,.5,false);
    screw(b,s*.0196,.004,.401,.0041,s,-.23,false);
  }
}

function barrel(b,y){
  const m=mat4(0,.004,0),gas=mat4(0,-.021,0);
  turned(b,[[-.686,.01],[-.63,.011],[-.578,.0117],[-.55,.0122],[-.531,.0122],
    [-.516,.011],[-.288,.011],[-.271,.013],[-.158,.013],[-.149,.019],[-.125,.019]],
    blue,A,m,22);
  ribs(b,mat4(0,.004,-.403),.0112,.0045,.229,10,F.graphite,A,.0016);
  for(const z of [-.169,-.142]){
    band(b,z,.015,.0128,.0204,F.receiver,A,m,20);
    ribs(b,mat4(0,.004,z),.0205,.0031,.012,16,blue,A,.0012);
  }
  b.cyl(0,-.021,-.33,.0093,.0093,.382,A,F.iron,H,0,0,16);
  for(const z of [-.163,-.195,-.243,-.492])band(b,z,.012,.0088,.0122,F.receiver,A,gas,16);
  // A sprung retaining collar and offset wooden carrying handle.
  for(const z of [-.257,-.19]){
    band(b,z,.012,.013,.0174,F.receiver,A,m,18);
    plate(b,[[-.011,.002],[-.023,.002],[-.036,.011],[-.04,.016],[-.037,.022],
      [-.029,.022],[-.016,.013],[-.011,.011]],.006,mat4(0,0,z),F.receiver,A,.00089);
    screw(b,-.033,.017,z+.00398,.003,0,.21,false);
  }
  b.cyl(-.034,.017,-.224,.0043,.0043,.108,A,F.parker,H,0,0,12);
  turned(b,[[-.278,.0042],[-.277,.0092],[-.273,.011],[-.267,.0115],[-.254,.0096],
    [-.192,.0096],[-.18,.0115],[-.173,.0107],[-.17,.0085],[-.17,.004]],
    brown,L,mat4(-.034,.017,0),20);
  for(let j=0;j<7;j++)band(b,-.249+.0087*j,.0023,.0093,.0105,0x794025,L,mat4(-.034,.017,0),12);
  for(const z of [-.277,-.17])band(b,z,.0021,.0039,.0086,F.iron,A,mat4(-.034,.017,0),14);
  // Gas block, folded bipod with stamped feet and cross pins, front tower.
  side(b,[[-.541,.01],[-.536,-.028],[-.527,-.037],[-.507,-.037],[-.502,.014]],
    .023,0,F.iron,A,.0014);
  band(b,-.516,.03,.011,.0158,F.receiver,A,m,20);
  band(b,-.527,.03,.009,.0136,F.receiver,A,gas,16);
  b.cyl(0,-.021,-.54,.009,.009,.022,C,F.parker,H,0,0,12);
  for(const s of sides){
    const x=s*.0088;
    b.cyl(x,-.035,-.391,.0046,.0046,.262,A,F.receiver,H,0,0,10);
    box(b,x,-.036,-.386,.0044,.007,.145,F.parker);
    box(b,x,-.036,-.262,.012,.009,.026,F.iron);
    box(b,x,-.04,-.259,.014,.005,.018,F.graphite,A,.14);
    box(b,x,-.034,-.507,.011,.011,.026,F.iron);
    stud(b,s*.0146,-.033,-.514,.0038,s);
    screw(b,s*.013,-.012,-.521,.0042,s,.15,false);
  }
  band(b,-.645,.028,.01,.0165,F.receiver,A,m,18);
  band(b,-.625,.008,.01,.0133,F.grey,C,m,16);
  post(b,-.645,y);
  box(b,0,-.012,-.644,.009,.011,.02,F.graphite);
  slottedTip(b,.004,-.746,.0142,.084,6);
}

function tray(b){
  // The loaded belt rests on the feed tray. It has enough headroom under
  // the top sheet to keep the brass off the paint until the lid opens.
  box(b,0,.024,.024,.053,.006,.085,F.graphite);
  box(b,.001,.027,.025,.052,.0019,.079,F.parker,C);
  box(b,0,.029,.097,.045,.012,.058,F.graphite);
  box(b,0,.036,.1,.019,.004,.053,F.black,G);
  for(const x of [-.016,.016]){
    box(b,x,.037,.098,.0039,.004,.058,F.grey,C);
    box(b,x,.04,.09,.0026,.002,.034,blue);
  }
  box(b,0,.039,.095,.012,.006,.035,blue);
  for(let i=0;i<4;i++)box(b,0,.042,.083+i*.006,.009,.0009,.003,F.parker);
  for(const z of [-.014,.064])box(b,.001,.031,z,.05,.006,.004,F.iron);
  for(const x of [-.019,.011])box(b,x,.028,.028,.003,.002,.05,F.lip,C);
  b.cyl(0,.036,-.02,.0056,.0056,.06,A,F.iron,0,0,H,14);
  for(const s of sides){
    screw(b,.0303*s,.036,-.02,.0041,s,.67,false);
    box(b,s*.024,.034,-.021,.008,.01,.027,F.iron);
  }
}

function cover(R,g,CV,CL){
  const [pivot,b]=assembly();
  // Rolled side cheeks stop above the open feed slot on the right.
  const section=[[-.026,.008],[-.023,.015],[-.018,.017],[.019,.017],[.024,.015],[.026,.008]];
  plate(b,section,CL-.006,mat4(0,0,CL*.5),F.receiver,A,.00095);
  side(b,[[.006,.011],[.018,-.002],[.13,-.002],[.149,.004],[.149,.011]],.003,-.0242,F.iron,A,.00088);
  side(b,[[.081,.01],[.087,-.003],[.13,-.003],[.148,.004],[.148,.011]],.003,.0242,F.iron,A,.00085);
  box(b,0,.009,CL-.002,.041,.012,.009,F.graphite);
  box(b,0,.013,CL+.002,.024,.009,.009,F.parker);
  for(let j=0;j<7;j++)box(b,-.009+j*.003,.013,CL+.0067,.0015,.006,.0012,F.graphite);
  // Formed strengthening channels and the serial pad are deliberately
  // shallow enough to stay below the iron sights at all supported FOVs.
  for(const s of sides){
    side(b,[[.012,.017],[.023,.0198],[.117,.0198],[.136,.017]],.0057,s*.014,F.iron,A,.00049);
    box(b,.014*s,.02033,.064,.0036,.00018,.075,F.parker);
    box(b,.0171*s,.0179,.075,.00062,.0005,.094,F.dark);
    for(const z of [.022,.124]){
      b.cyl(s*.014,.0193,z,.00287,.00287,.0021,A,F.graphite,0,0,0,14);
      box(b,.014*s,.0206,z,.0035,.00073,.00071,F.grey,C,0,.35*s);
    }
  }
  box(b,0,.0179,.048,.01,.0018,.058,F.graphite);
  box(b,0,.0189,.046,.005,.00052,.041,blue);
  plate(b,slot(0,0,.020,.026,.003),.001,mat4(0,.0185,.102,-H),F.iron,A,.00031);
  stamp(b,14,0,.01947,.098,.017,.0046,0,-H,0,0xb3a98e);
  stamp(b,30,0,.01947,.105,.015,.0038,0,-H,0,0x9b957c);
  for(const s of sides){
    b.cyl(s*.008,.01948,.102,.0013,.0013,.00066,C,F.parker,0,0,0,10);
    box(b,s*.008,.01983,.102,.00157,.00021,.00044,F.dark,A,0,.63*s);
  }
  for(let j=0;j<3;j++)box(b,0,.0187,.121+j*.0033,.017,.0016,.0013,blue);
  // Pawl, guide fork and return spring are visible on the opened lid.
  box(b,.002,.006,.107,.035,.006,.051,F.graphite);
  box(b,-.006,.002,.108,.012,.006,.037,F.parker);
  box(b,.005,.001,.099,.006,.008,.043,blue,A,0,.16);
  for(const s of sides)box(b,.008*s,.0069,.045,.005,.0024,.055,F.grey,C);
  b.cyl(.014,.001,.111,.0031,.0031,.037,C,F.parker,H,0,0,10);
  for(let j=0;j<7;j++)b.cyl(.014,.001,.098+j*.004,.00363,.00363,.0013,A,F.iron,H,0,0,9);
  mergeInto(b,R,pivot);pivot.position.set(...CV);g.add(pivot);
  return pivot;
}

function linkedBelt(R,g){
  // One merged cartridge and its clip, shared by all visible rounds. Keep a
  // separate scene node per link so the last few can disappear individually.
  const [link,b]=assembly(),rim=0xdcb576;
  turned(b,[[-.041,0,0xd09252],[-.034,.0029,0xc48248],[-.026,.0036,0xaf6b39],
    [-.025,.004,brass],[-.019,.004,brass],[-.014,.00565,rim],[.024,.00605,brass],
    [.025,.00565],[.026,.00565],[.026,.00636],[.028,.00636,rim],[.028,0,brass]],brass,A,null,12);
  for(const z of [-.009,.009]){
    b.cyl(0,0,z,.0068,.0068,.007,A,F.graphite,H,0,0,12);
    box(b,.0072,0,z,.004,.003,.004,F.receiver);
  }
  box(b,0,.0057,0,.005,.0028,.022,F.iron);
  box(b,0,-.0057,.003,.005,.0028,.026,F.iron);
  b.cyl(0,0,.0281,.0024,.0024,.0007,A,0x967744,H,0,0,8);
  mergeInto(b,R,link);
  const belt=new THREE.Group(),bel=[];
  const path=[[-.009,.035],[.005,.035],[.019,.035],[.032,.031],[.04,.019],
    [.042,.005],[.042,-.009],[.04,-.023],[.036,-.037],[.032,-.051]];
  for(let i=0;i<path.length;i++){
    const [x,y]=path[i],r=i?link.clone():link,[x1,y1]=path[Math.max(i-1,0)];
    r.position.set(x,y,.029);
    r.rotation.z=Math.atan2(y-y1,x-x1);
    bel.push(r);belt.add(r);
  }
  g.add(belt);
  return {belt,bel};
}

function ammoBox(R,g){
  const [mag,b]=assembly(),x=.014;
  box(b,x,-.112,-.04,.055,.131,.121,paint,A,0,0,0,.0055);
  for(const [cy,h] of [[-.174,.007],[-.145,.004],[-.087,.004],[-.05,.009]]){
    box(b,x,cy,-.04,.0585,h,.124,olive,A,0,0,0,.00155);
  }
  box(b,x,-.043,-.04,.06,.006,.126,olive);
  box(b,x,-.054,-.04,.059,.0022,.124,F.graphite);
  for(const s of sides){
    const x0=x+.0279*s;
    for(const z of [-.082,-.062,-.018,.002])
      box(b,x0,-.115,z,.003,.098,.006,olive);
    for(const z of [-.069,-.01]){
      box(b,x0+s*.001,-.054,z,.006,.016,.024,F.receiver);
      screw(b,x0+s*.0044,-.055,z,.0027,s,.32,false);
    }
    stamp(b,29,x0+.00031*s,-.113,-.04,.044,.0095,s*H,0,0,0xe7d6a3);
    stamp(b,28,x0+.00031*s,-.13,-.04,.038,.0084,s*H,0,0,0xcabe90);
    box(b,x+.014*s,-.102,.0214,.006,.08,.0023,olive);
  }
  box(b,.014,-.08,.022,.008,.031,.0055,F.graphite);
  box(b,.014,-.094,.026,.012,.005,.0047,blue);
  mag.userData.prims=[block(x,-.112,-.04,.058,.132,.123),block(x,-.046,-.04,.06,.013,.126)];
  // Align the exit lip with the linked row, clear of the trigger guard.
  mag.position.set(.024,0,.037);
  mergeInto(b,R,mag);g.add(mag);return mag;
}

function chargingHandle(R,g){
  const [ch,b]=assembly();
  box(b,.027,-.012,-.068,.0055,.012,.028,F.iron);
  const m=mat4(.026,-.012,-.075,0,H);
  turned(b,[[0,.0048],[.012,.0048],[.014,.0066],[.023,.0066],[.024,.0055],[.024,0]],F.parker,C,m,16);
  ribs(b,m.clone().multiply(mat4(0,0,.018)),.00665,.0012,.0074,12,F.receiver,A,.0006);
  screw(b,.0503,-.012,-.075,.0033,1,.28,false);
  mergeInto(b,R,ch);g.add(ch);return ch;
}

export function machineGun(VM,g,CV,CL,sy){
  const b=new Builder(),R=workshop(VM);
  body(b);rearStock(b);barrel(b,sy);tray(b);tangent(b,-.085,sy);
  mergeInto(b,R,g);
  const grip=[...commonGrip(),tube(0,.004,-.335,.013,.36),tube(0,-.021,-.335,.0104,.35),
    block(0,-.035,-.39,.027,.01,.26)];
  return {grip,cover:cover(R,g,CV,CL),chG:chargingHandle(R,g),mag:ammoBox(R,g),...linkedBelt(R,g)};
}
