// Service pistol. The dust cover, beavertail, barrel and grips stay on the
// frame. Everything on the upper, including the sights, rides with the slide.
import { Builder, mat4 } from './geom.js';
import { H, finish as F, plate, side, screw, turned, band, assembly, mergeInto } from './armory.js';
import { A,C,G,L, blue,darkBlue, box,block,slot, workshop,stamp,crown,stud } from './model-kit.js';

const blued=0x464e5a,steel=0x83888a,check=0x693924,walnut=0xa66138;
const sights=.046;

function frame(b){
  // Sculpted front strap, safety tail and flared well.
  side(b,[[-.106,.003],[.051,.003],[.064,-.005],[.071,-.003],[.078,.002],[.082,.001],[.079,-.007],
    [.069,-.014],[.056,-.016],[.05,-.025],[.071,-.104],[.074,-.122],[.068,-.127],
    [.026,-.132],[.019,-.121],[-.001,-.043],[.002,-.035],[-.001,-.015],[-.035,-.011],
    [-.045,-.008],[-.097,-.008],[-.106,-.004]],.022,0,blued,A,.0017);
  box(b,0,.0017,-.029,.027,.0067,.162,F.iron);
  b.cyl(0,.004,-.085,.0086,.0086,.066,A,F.receiver,H,0,0,18);
  band(b,-.114,.005,.0068,.0091,blue,A,mat4(0,.004,0),20);
  b.cyl(0,.004,-.122,.005,.005,.018,C,F.grey,H,0,0,16);
  // Fixed barrel becomes visible beneath the moving front bushing.
  const bore=mat4(0,.0212,0);
  turned(b,[[-.134,.0057],[-.134,.0073,F.lip],[-.133,.0081],[-.053,.0081],
    [-.048,.0091],[-.006,.0091],[-.006,.0057],[-.134,.0057,F.black]],steel,C,bore,24);
  b.cyl(0,.0212,-.12,.00573,.00573,.001,A,F.black,H,0,0,18);
  // Barrel hood occupies only the forward portion of the ejection cutout.
  box(b,0,.021,-.028,.0239,.014,.034,steel,C);
  crown(b,.026,[[-.046,.0117,.006],[-.043,.0117,.008],[-.01,.0117,.008],[-.008,.0117,.006]],steel,C,14);
  for(let j=0;j<2;j++)box(b,.01199,.02,-.039+j*.003,.0008,.009,.0012,F.iron);
  // Guard, perforated trigger pad, spring housing and the toe of the safety.
  side(b,[[-.063,-.006],[-.06,-.025],[-.052,-.035],[-.044,-.038],[-.001,-.038],
    [.007,-.047],[.014,-.032],[.002,-.031],[-.043,-.033],[-.051,-.031],[-.056,-.024],
    [-.057,-.008]],.011,0,blued,A,.00107);
  side(b,[[-.0165,-.009],[-.013,-.017],[-.014,-.023],[-.019,-.03],[-.008,-.031],[-.003,-.024],
    [-.003,-.01]],.0067,0,F.parker,C,.0005,[slot(-.0084,-.018,.004,.009,.0017)]);
  box(b,0,-.085,.063,.021,.075,.015,F.iron,A,-.278,0,0,.0033);
  for(let j=-3;j<=3;j++)box(b,j*.0027,-.088,.0717,.0014,.059,.0014,darkBlue,A,-.277);
  box(b,0,-.033,.052,.014,.035,.009,F.receiver,A,-.12);
  // Cocked spur and exposed pivot, modelled to leave a visible hole through it.
  side(b,[[.039,-.004],[.054,.01],[.065,.011],[.076,.021],[.083,.021],[.088,.016],
    [.083,.006],[.068,.002],[.055,-.006]],.006,0,blue,A,.00068,
    [slot(.079,.0138,.009,.008,.003)]);
  for(let j=0;j<6;j++)box(b,0,.0213-j*.0004,.076+j*.00177,.007,.0012,.0009,F.parker,C,.16);
  for(const s of [-1,1]){
    stud(b,.0129*s,-.004,.043,.0037,s);
    screw(b,.0129*s,-.013,.032,.0022,s,.42,false);
    stud(b,.01288*s,-.018,.012,.0026,s);
    stud(b,.0129*s,-.122,.062,.0026,s);
    box(b,s*.0127,.0029,-.016,.0018,.0016,.124,F.grey,C);
  }
  // Serrated slide stop, safety ledge and plunger.
  b.cyl(-.0137,-.004,.009,.0021,.0021,.041,C,F.parker,H,0,0,10);
  side(b,[[-.04,.001],[-.033,.004],[-.017,.002],[-.01,.006],[-.001,.005],[-.004,-.002],
    [-.034,-.006],[-.04,-.004]],.0031,-.0143,F.receiver,A,.00048);
  stud(b,-.0162,-.001,-.035,.0036);
  box(b,-.016,-.001,-.011,.005,.005,.016,F.graphite);
  box(b,-.0161,-.003,.035,.006,.006,.022,F.parker);
  for(let i=0;i<4;i++){
    box(b,-.0186,-.001,-.016+i*.003,.001,.004,.0011,blue);
    box(b,-.0192,-.002,.029+i*.003,.001,.004,.0012,F.graphite);
  }
  b.cyl(-.0137,-.025,.003,.004,.004,.0048,A,F.iron,0,0,H,16);
  for(let j=-1;j<=1;j++)box(b,-.0162,-.025+j*.0016,.003,.001,.00078,.005,F.grey);
  stamp(b,18,.01304,-.003,-.016,.04,.0056,H);
}

function panels(b){
  for(const s of [-1,1]){
    // Oiled stock panels with two plain diamonds around the screws.
    side(b,[[.003,-.034],[.01,-.024],[.037,-.021],[.044,-.03],[.065,-.115],
      [.061,-.123],[.029,-.127],[.024,-.119]],.0029,.0141*s,walnut,L,.00149);
    for(let j=0;j<14;j++){
      const y=-.044-.0047*j,z=.027+.00114*j;
      for(const a of [-1,1])box(b,.01711*s,y,z,.00036,.00082,.022,check,L,a*.58-.23);
    }
    for(const [y,z] of [[-.039,.023],[-.108,.041]]){
      side(b,[[z-.0075,y],[z-.0018,y+.0108],[z+.0075,y],[z+.0018,y-.0108]],.0006,.01733*s,walnut,L,.00021);
      b.cyl(.01765*s,y,z,.0049,.0049,.0007,A,F.dark,0,0,H,16);
      screw(b,.01808*s,y,z,.0034,s,.73,false);
    }
  }
}

function upper(b){
  // Round slide broken around the chamber. The left bridge and the relieved
  // right wall leave a real recess when the slide is held back.
  side(b,[[-.13,.005],[.054,.005],[.059,.009],[.059,.021],[0,.021],
    [-.004,.013],[-.041,.013],[-.045,.021],[-.13,.021]],.027,0,blue,A,.0011);
  crown(b,.02,[[-.13,.0136,.0138,F.parker],[-.128,.0147,.015],[-.046,.0147,.015],
    [-.044,.0145,.0141]],blue,A,20);
  crown(b,.02,[[-.002,.0146,.0144],[-.001,.0147,.015],[.053,.0147,.015],
    [.057,.0143,.0141],[.059,.0134,.0123]],blue,A,20);
  side(b,[[-.051,.011],[.003,.011],[.003,.022],[-.003,.03],[-.04,.03],[-.048,.026]],
    .0022,-.01295,blue,A,.00057);
  box(b,.011,.013,-.021,.005,.0039,.039,F.black);
  box(b,.0147,.02,.006,.0028,.007,.019,F.graphite);
  stud(b,.01609,.02,.011,.0022,1);
  for(const s of [-1,1]){
    box(b,.0144*s,.0059,-.036,.0014,.002,.182,F.graphite);
    box(b,.01452*s,.0068,-.049,.00061,.00034,.112,F.lip,C);
    for(let i=0;i<9;i++){
      const z=.023+i*.00338;
      box(b,.01475*s,.015,z,.00174,.016,.00159,blued,A,.216);
      box(b,.0156*s,.015,z+.00049,.00042,.015,.00031,F.parker,C,.216);
    }
    for(let i=0;i<5;i++)
      box(b,.01461*s,.015,-.117+i*.0037,.0014,.015,.00168,F.iron,A,.216);
  }
  // Rear face has a pinned extractor, firing pin stop and machining grooves.
  plate(b,slot(0,.019,.017,.025,.004),.001,mat4(0,0,.0596),F.graphite,A,.00059);
  plate(b,slot(0,.019,.012,.019,.0028),.0008,mat4(0,0,.0607),F.receiver,A,.00032);
  stud(b,0,.019,.06154,.0033,0,F.lip);
  stud(b,.0105,.019,.0592,.0023,0);
  for(const s of [-1,1])for(let j=0;j<5;j++)
    box(b,.0097*s,.009+j*.002,.0593,.0053,.00073,.00036,F.dark);
  band(b,-.1308,.0038,.00813,.0103,F.parker,C,mat4(0,.0212,0),24);
  band(b,-.1296,.004,.0048,.0069,F.receiver,A,mat4(0,.0076,0),18);
  // Broken anti-glare rib and shallow draw-file lines on its edges.
  for(const [z,len] of [[-.086,.072],[.022,.035]]){
    box(b,0,.03482,z,.0108,.0014,len,blued);
    for(let j=-2;j<=2;j++)box(b,j*.00171,.03556,z,.00062,.00021,len-.001,j?F.graphite:F.iron);
  }
  stamp(b,16,-.01485,.018,-.065,.053,.0082);
  stamp(b,17,-.01485,.0105,-.066,.061,.0056);
}

function dovetails(b){
  // Open low-profile notch. The amber dot on the forward blade meets the two
  // pale dots at the rear without obscuring the target above the sight line.
  const z=.052;
  box(b,0,.0356,.047,.022,.005,.018,F.iron);
  side(b,[[.031,.034],[.042,.039],[.051,.04],[.057,.037],[.057,.033]],.016,0,F.receiver,A,.00058);
  plate(b,[[-.0114,-.0095],[-.0114,-.003],[-.0087,0],[-.003,0],[-.00256,-.0057],
    [.00256,-.0057],[.003,0],[.0087,0],[.0114,-.003],[.0114,-.0095]],.0067,
    mat4(0,sights,z),F.iron,A,.00038);
  for(const s of [-1,1]){
    const x=.0064*s;
    b.cyl(x,sights-.00265,z+.00391,.0022,.0022,.00045,A,F.black,H,0,0,16);
    b.cyl(x,sights-.00265,z+.00422,.00132,.00132,.00027,G,0xe9ebcb,H,0,0,14);
    box(b,x,.04638,z,.005,.00013,.005,F.grey,C);
    for(let j=0;j<3;j++)
      box(b,x,.0404-j*.00145,z+.00383,.00663,.00054,.00031,F.dark);
    screw(b,.01183*s,.0409,z,.00165,s,.34,false);
  }
  box(b,0,.0358,-.119,.009,.0029,.013,F.iron);
  side(b,[[-.126,.035],[-.12,sights-.00035],[-.115,sights-.00035],[-.115,.035]],
    .00365,0,F.graphite,A,.00035);
  b.cyl(0,sights-.0029,-.11454,.00164,.00164,.0004,G,0xffbf6a,H,0,0,14);
}

function pistolMag(R,full){
  const [mag,b]=assembly();
  box(b,0,-.13,.049,.0318,.013,.053,F.graphite,G,-.25);
  box(b,0,-.137,.051,.0319,.004,.052,F.receiver,A,-.25);
  if(full){
    box(b,0,-.077,.036,.0194,.106,.033,steel,C,-.25,0,0,.0033);
    for(const s of [-1,1]){
      for(let j=0;j<6;j++)b.cyl(.00972*s,-.045-j*.012,.032+j*.00305,.002,.002,.00056,A,F.black,0,0,H,10);
      box(b,.0098*s,-.075,.028,.0012,.084,.0024,F.lip,C,-.25);
    }
    mag.userData.prims=[block(0,-.077,.036,.02,.106,.033,-.25),block(0,-.13,.049,.032,.014,.053,-.25)];
  }
  return mergeInto(b,R,mag);
}

export function servicePistol(VM,g){
  const R=workshop(VM),base=new Builder(),[slide,b]=assembly();
  frame(base);panels(base);mergeInto(base,R,g);
  upper(b);dovetails(b);mergeInto(b,R,slide);
  const mag=pistolMag(R,false),pm=pistolMag(R,true);
  g.add(slide,mag);
  const grip=[
    block(0,-.072,.035,.033,.115,.052,-.25),block(0,.02,-.035,.03,.034,.19),
    block(0,-.003,-.023,.026,.014,.145),block(0,-.035,-.027,.011,.005,.055),
    block(0,-.021,-.057,.011,.024,.006),block(0,-.005,.059,.024,.017,.031)
  ];
  return {slide,mag,pm,grip};
}
