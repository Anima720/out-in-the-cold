// The old conveyor runs along x=-26 from -10 to -116. Both ends now
// terminate in enclosed transfer buildings. No columns, fences or collision
// volumes are placed in the central BTR lane or across infantry cover.
import { grabGantry } from './grab-gantry.js';
import { storageSheds } from './warehouse.js';
import { Fabrication,millSkin,brick,sheet,glazing,ice,lantern,cast } from './mill-skin.js';

const iron=0x485458,wall=0x879095,steel=0x637078,teal=0x42716f,rust=0x914332;
const coal=0x252c2e,red=0xb44a31,ore=0x955949,brass=0xe1a145,light=0xffb356;
const zinc=0xbabaad,snow=0xe7eff9,masonry=0x84827a,windowBlue=0x2b4046,pipe=0xb1ab8c;
const signs=[-1,1],pi=Math.PI;

function railing(b,x0,z0,x1,z1,y,h=.96,c=brass){
  const count=Math.max(1,Math.ceil(Math.hypot(x1-x0,z1-z0)/2.05));
  for(let j=0;j<=count;j++){
    const f=j/count;
    b.box(x0+(x1-x0)*f,y+h*.5,z0+(z1-z0)*f,.053,h,.053,c);
  }
  for(const a of [.47,1]){
    const top=y+h*a;
    b.box((x0+x1)*.5,top,(z0+z1)*.5,Math.abs(x1-x0)+.061,.051,Math.abs(z1-z0)+.061,c);
  }
}

function lamp(b,x,y,z,s=1){
  b.box(x,y,z+.21*s,.116,.109,.57,iron);
  b.box(x,y-.08,z+.407*s,.55,.105,.432,coal);
  b.box(x,y-.18,z+.407*s,.435,.109,.319,light,lantern);
  b.box(x,y+.015,z+.407*s,.589,.095,.442,snow,ice);
}

function ladder(b,x,base,top,z){
  for(const d of signs)b.box(x+d*.29,(base+top)*.5,z,.074,top-base,.059,brass);
  for(let u=base+.23;u<top;u+=.346)b.box(x,u,z,.58,.048,.05,zinc);
  for(let u=base+.7;u<top-.5;u+=2.12){
    for(const s of signs)b.box(x+s*.29,u,z-.149,.065,.074,.334,iron);
  }
}

function windows(b,x,z,w,h,depth,n,y,front=1){
  const dx=front===1?0:front===-1?0:Math.sign(front),dz=dx===0?front:0;
  const slab=(u,v,s,t,a,d,c,k)=>b.box(x+u*dz+dx*a,v,z-u*dx+dz*a,
    dx?d:s,t,dx?s:d,c,k);
  slab(0,y,w+.19,h+.19,depth,.215,coal);
  slab(0,y,w,h,depth+.119,.041,windowBlue,glazing);
  for(let j=0;j<=n;j++)slab((j/n-.5)*w,y,.067,h+.066,depth+.159,.082,steel);
  for(const q of [-.49,.132,.497])slab(0,y+h*q,w+.13,.076,depth+.17,.138,steel);
  slab(0,y-.5*h-.07,w+.289,.108,depth+.18,.392,masonry,cast);
  slab(0,y-.5*h+.019,w+.29,.078,depth+.213,.302,snow,ice);
}

function warehouse(b,x,z,w,d,h,lo,col,tag){
  const y=lo+h;
  b.box(x,lo+h*.5,z,w,h,d,col,tag);
  for(const side of signs){
    b.box(x+side*(w/2+.042),lo+.48,z,.109,1.26,d+.036,masonry,cast);
    b.box(x,lo+.48,z+side*(d/2+.043),w+.11,1.26,.106,masonry,cast);
    for(let i=0;i<=4;i++){
      b.box(x+side*(w/2+.045),lo+h*.5,z+(i-2)*d*.244,.339,h,.298,steel);
      b.box(x+(i-2)*w*.239,lo+h*.5,z+side*(d/2+.051),.272,h,.294,steel);
    }
    b.box(x+side*(w/2+.143),y-.391,z,.198,.17,d+.36,iron);
    b.box(x,y-.391,z+side*(d/2+.143),w+.32,.17,.198,iron);
  }
  b.box(x,y+.02,z,w+.589,.285,d+.589,iron);
  b.box(x,y+.213,z,w+.557,.137,d+.557,snow,ice);
}

function drum(b,x,z){
  // A common foundation supports all three bins. Rolled hoops follow
  // the radius, with expansion seams, cap vents and a real safety rail.
  const r=4.14;
  b.cylinder(x,10.414,z,r,r,12.584,wall,sheet,40);
  for(let i=0;i<28;i++){
    const a=i*pi/14;
    const X=x+(r-.019)*Math.sin(a),Z=z+(r-.019)*Math.cos(a);
    b.box(X,10.343,Z,.103,12.27,.102,i%4===0?iron:steel);
  }
  for(let i=0;i<7;i++){
    const y=4.38+i*2.015;
    b.cylinder(x,y,z,r+.116,r+.109,i===5?.374:.134,i>4?rust:iron,0,40);
    if(i%2===0)b.ring(x,y+.086,z,r+.078,.057,snow,40);
  }
  b.cylinder(x,16.841,z,4.356,4.225,.311,iron,0,40);
  b.cylinder(x,17.162,z,2.228,4.352,.488,snow,ice,40);
  for(const y of [17.51,17.988])b.ring(x,y,z,r,.036,brass,40);
  for(let j=0;j<20;j++){
    const a=j*.1*pi;
    b.box(x+r*Math.sin(a),17.47,z+r*Math.cos(a),.066,1.1,.066,brass);
  }
  b.cylinder(x,18.093,z,1.37,2.219,1.433,steel,sheet,20);
  b.cylinder(x+2.54,17.731,z,.461,.495,1.246,iron,0,18);
  b.cylinder(x+2.54,18.4,z,.656,.67,.214,zinc,0,18);
  b.cylinder(x+2.54,18.59,z,.086,.716,.211,snow,ice,18);
  for(const s of signs){
    b.rod([x+3.917,1.309,z+s*1.855],[x+3.917,15.79,z+s*1.855],.146,s===1?iron:rust);
    for(let i=0;i<5;i++)
      b.box(x+3.917,4.682+i*2.38,z+s*1.77,.38,.097,.446,steel);
  }
}

function loadingEnd(b,volume){
  warehouse(b,-30.8,-13.09,13.6,7.55,12.7,-.91,ore,brick);
  volume(-37.6,-1,-16.865,-24.0,11.79,-9.315,'concrete');
  warehouse(b,-32.591,-13.38,7.185,6.31,8.966,11.99,teal,sheet);
  volume(-36.18,11.79,-16.53,-29,21.12,-10.226);
  windows(b,-32.59,-13.38,5.94,2.15,3.16,7,18.655);
  windows(b,-32.59,-13.38,5.09,2.15,3.617,6,18.655,2);
  windows(b,-30.8,-13.09,9.926,1.83,3.808,12,9.37);
  windows(b,-30.8,-13.09,5.84,1.85,6.803,7,9.37,2);
  // Motor room over the conveyor, with a narrow outside walk. The
  // information panels project clear of the pilasters on both sides.
  b.box(-23.763,5.57,-13.09,.171,1.399,5.282,iron);
  b.box(-23.691,6.317,-13.09,.407,.172,5.437,snow,ice);
  b.box(-23.629,4.662,-13.09,.864,.171,6.433,iron);
  b.box(-23.602,4.772,-13.09,.858,.08,6.428,snow,ice);
  for(let j=0;j<4;j++){
    const Z=-10.32-j*1.838;
    b.beam([-24.011,3.741,Z],[-23.278,4.64,Z],.133,steel);
    b.box(-23.931,2.097,Z,.282,.972,1.371,coal);
    for(let i=-3;i<=3;i++)b.box(-23.76,2.097+i*.124,Z,.163,.059,1.247,steel);
  }
  b.rod([-23.534,3.152,-16.214],[-23.534,3.152,-9.996],.147,pipe);
  for(const Z of [-16.214,-9.996])
    b.rod([-24.031,3.152,Z],[-23.534,3.152,Z],.169,rust);
  const z=-9.12;
  for(const x of [-33.754,-28.07]){
    b.box(x,2.58,z,4.247,5.652,.194,iron);
    b.box(x,2.58,z+.131,3.981,5.352,.141,steel,sheet);
    for(let i=0;i<6;i++)b.box(x,.842+i*.747,z+.223,4.021,.071,.068,iron);
    lamp(b,x,5.991,z+.016);
  }
  for(const s of signs){
    const x=-30.8+s*6.666;
    b.box(x,4.11,z+.187,.146,9.721,.131,brass);
    railing(b,x,-16.73,x,-9.437,12.039);
  }
  railing(b,-37.466,-9.407,-24.134,-9.407,12.039);
  ladder(b,-25.44,1.05,12.97,-8.983);
  for(const x of [-35.83,-29.34])railing(b,x,-16.19,x,-10.317,21.243);
  railing(b,-35.83,-10.317,-29.34,-10.317,21.243);
  b.rod([-31,21,-13],[-31,26.79,-13],.083,iron);
  b.cylinder(-31,26.87,-13,.126,.126,.23,0xe23019,lantern,8);
  for(const u of [-1,1])b.rod([-31,25.83,-13],[-31+u*2,21.18,-13+u*2],.026,iron,5);
}

function hoppers(b,volume){
  const x=-34.46,z=-32.5;
  warehouse(b,x,z,9.526,28.99,5.1,-1.22,masonry,cast);
  volume(x-4.763,-1.22,z-14.495,x+4.763,4.13,z+14.495,'concrete');
  for(const dz of [-9.57,0,9.57]){
    drum(b,x,z+dz);
    // Above the solid foundation, fit the hit shape to the round bins.
    for(let i=-2;i<=2;i++){
      const w=Math.sqrt(4.143**2-(1.659*i)**2);
      volume(x-w,4.13,z+dz+1.658*i-.832,x+w,16.91,z+dz+1.658*i+.832);
    }
  }
  b.box(x,19.434,-30.656,2.67,1.571,28.876,teal,sheet);
  b.box(x,20.31,-30.656,2.793,.254,28.916,snow,ice);
  b.box(x,18.603,-30.656,3.887,.253,28.987,iron);
  volume(x-1.33,18.46,-45.13,x+1.33,20.42,-16.21);
  for(const side of signs){
    const X=x+side*1.899;
    railing(b,X,-44.972,X,-16.284,18.743);
    for(let i=0;i<12;i++)
      b.box(x+side*1.363,19.674,-17.647-i*2.37,.075,.569,1.17,windowBlue,glazing);
  }
  ladder(b,x+1.52,4.19,18.672,-18.61);
}

function farEnd(b,volume){
  warehouse(b,-29.542,-114.319,10.97,9.357,11.21,-1.11,teal,sheet);
  volume(-35.027,-1.11,-118.997,-24.057,10.332,-109.641);
  windows(b,-29.542,-114.319,7.991,1.5,5.481,9,8.35,2);
  windows(b,-29.542,-114.319,8.794,1.55,4.672,10,8.35);
  b.box(-23.961,2.469,-114.52,.26,5.682,4.85,iron);
  b.box(-23.79,2.474,-114.52,.119,5.439,4.529,wall,sheet);
  b.box(-23.702,5.472,-114.52,.817,.253,5.542,snow,ice);
  b.box(-23.425,5.221,-114.52,.17,.22,.692,light,lantern);
  railing(b,-24.357,-118.724,-24.357,-110.003,10.39);
  for(let j=0;j<3;j++){
    const x=-26.07-j*3.52;
    b.cylinder(x,10.862,-113.737,.446,.754,1.249,iron,0,12);
    b.cylinder(x,11.451,-113.737,.774,.734,.179,red,0,12);
    b.cylinder(x,11.681,-113.737,.135,.809,.294,snow,ice,12);
  }
}

// A pipe bridge from the boiler room to the existing ore gallery. The
// lower chord is over seven metres above the road, with open, braced bays.
function viaduct(b,volume){
  const x0=-24.21,x1=24.22,z=-48.41,span=x1-x0;
  for(const side of signs){
    const Z=z+side*1.12;
    for(const y of [7.48,9.79]){
      b.box(.005,y,Z,span,.227,.229,rust);
      b.box(.005,y+.165,Z,span,.115,.286,snow,ice);
      b.box(.005,y-.123,Z,span,.066,.316,iron);
    }
    for(let j=0;j<16;j++){
      const x=x0+span*j/16,next=x0+span*(j+1)/16;
      b.beam([x,j%2?9.76:7.503,Z],[next,j%2?7.503:9.76,Z],.149,rust,.137);
      b.box(x,8.673,Z,.118,2.184,.119,rust);
      if(side===1){
        b.box(x,7.491,Z+.132,.368,.362,.067,iron);
        for(const a of signs)b.box(x+.109*a,7.48,Z+.174,.063,.056,.039,zinc);
      }
    }
    volume(x0,7.371,Z-.122,x1,7.642,Z+.122);
    volume(x0,9.68,Z-.122,x1,9.951,Z+.122);
  }
  for(let j=0;j<=16;j++){
    const x=x0+span*j/16;
    b.box(x,7.473,z,.166,.177,2.36,iron);
    b.box(x,9.777,z,.176,.185,2.307,iron);
    if(j%2===0){
      b.rod([x-.086,8.377,z+.39],[x+.086,8.377,z+.39],.48,iron,0,18);
      b.rod([x-.034,8.377,z+.39],[x+.034,8.377,z+.39],.493,brass,0,18);
      b.box(x,7.72,z+.387,.24,.385,.52,iron);
      b.box(x,7.957,z-.386,.34,.812,.35,iron);
    }
  }
  for(const [y,dz,r,c] of [[8.377,.39,.392,pipe],[8.859,-.39,.328,red],[7.953,-.563,.161,steel]]){
    b.rod([x0,y,z+dz],[x1,y,z+dz],r,c,0,20);
    b.rod([x0,y+.788*r,z+dz],[x1,y+.788*r,z+dz],r*.476,snow,ice,9);
    volume(x0,y-r*.811,z+dz-r*.811,x1,y+r*.811,z+dz+r*.811);
  }
  for(const x of [-22.57,-14.979,-7.621,7.621,14.979,22.57]){
    lamp(b,x,7.377,z+.73);
    b.box(x,7.131,z+.744,.197,.569,.235,iron);
    b.box(x,6.814,z+.745,.69,.112,.411,iron);
    b.box(x,6.742,z+.745,.583,.134,.331,light,lantern);
  }
  for(const x of [-3.347,3.347]){
    b.rod([x,7.42,z-.922],[x,6.753,z-.922],.039,iron,0,7);
    b.rod([x,7.42,z+.982],[x,6.753,z+.982],.039,iron,0,7);
  }
  for(const side of signs){
    b.box(0,6.77,z+side*.958,6.842,.198,.139,brass);
    for(let i=0;i<23;i++)b.beam([i*.297-3.371,6.683,z+side*1.037],
      [i*.297-3.208,6.855,z+side*1.037],.122,coal,.036);
  }
}

function stove(b,volume){
  const x=31.27,z=-40.175;
  warehouse(b,x,z,14.2,25.74,10.11,-1.2,ore,brick);
  volume(24.17,-1.2,-53.045,38.37,9.08,-27.305,'concrete');
  const left=24.152;
  for(let i=0;i<3;i++){
    windows(b,x,z,10.34,1.74,12.867,10,1.906+i*2.517);
    windows(b,x,z,10.34,1.74,12.867,10,1.906+i*2.517,-1);
  }
  for(let i=0;i<4;i++){
    const Z=z+(i-1.5)*6.212;
    windows(b,x,Z,5.395,2.407,7.116,6,5.972,-2);
    windows(b,x,Z,5.395,1.249,7.116,6,2.82,-2);
    b.box(left-.111,1.079,Z,.236,.544,3.772,iron);
    for(let j=0;j<6;j++)b.box(left-.19,.9+j*.07,Z,.138,.046,3.581,steel);
  }
  b.box(24.011,8.259,-48.432,.627,3.623,3.509,iron);
  b.box(23.942,10.152,-48.432,.82,.2,3.639,snow,ice);
  b.box(-25.128,8.635,-48.41,2.273,2.482,3.884,rust,sheet);
  b.box(-25.128,9.973,-48.41,2.491,.324,4.134,snow,ice);
  b.box(-25.128,8.714,-46.43,1.79,.796,.096,iron);
  b.box(-25.128,8.757,-46.363,1.658,.606,.071,windowBlue,glazing);
  railing(b,24.388,-52.821,24.388,-27.58,9.198);
  railing(b,24.39,-27.56,38.27,-27.56,9.198);
  ladder(b,25.039,.961,10.118,-27.006);
  for(let j=0;j<4;j++){
    const Z=-29.424-j*5.715;
    b.box(27.8,9.51,Z,3.91,1.068,3.663,steel,sheet);
    b.cylinder(27.8,10.366,Z,1.17,1.18,.794,iron,0,18);
    b.cylinder(27.8,10.81,Z,1.282,1.289,.188,red,0,18);
    b.ring(27.8,10.929,Z,1.232,.084,snow,24);
  }
  const X=33.281,Z=-38.532;
  // The liner and access platforms taper with height. Adjacent courses
  // share a ring. There is no duplicate coplanar outer skin.
  const radius=y=>2.865-(y-9)*.0525;
  const course=[9.139,14.71,19.79,24.79,27.453,30.113,32.773];
  for(let j=1;j<course.length;j++){
    const a=course[j-1],h=course[j],r=radius(h);
    b.cylinder(X,(a+h)*.5,Z,r,radius(a),h-a,j<4?ore:j%2?zinc:red,j<4?brick:cast,36);
    if(j<4)b.ring(X,h,Z,r+.026,.078,iron,36);
  }
  volume(X-1.274,9,Z-1.274,X+1.274,32.98,Z+1.274,'concrete');
  for(const y of [14.99,24.681,31.591]){
    const r=radius(y)+.84;
    b.cylinder(X,y,Z,r,r,.183,iron,0,36);
    b.ring(X,y+.09,Z,r,.071,snow);
    for(const h of [.53,1.11])b.ring(X,y+h,Z,r-.07,.043,brass,24);
    for(let j=0;j<16;j++){
      const a=j*pi/8,dx=Math.sin(a),dz=Math.cos(a);
      b.box(X+(r-.07)*dx,y+.552,Z+(r-.07)*dz,.058,1.094,.058,brass);
      if(j%2===0)b.beam([X+dx*(r-.09),y-.071,Z+dz*(r-.09)],
        [X+dx*(r-.72),y-1.04,Z+dz*(r-.72)],.116,iron);
    }
    for(const s of signs)b.cylinder(X+s*(r-.09),y+1.227,Z,.098,.098,.242,0xff2e13,lantern,8);
  }
  for(const s of signs)
    b.beam([X+s*.278,9.239,Z+3.127],[X+s*.278,33.23,Z+radius(33.23)+.277],.074,brass);
  for(let j=0;j<64;j++){
    const y=9.587+j*.37;
    b.box(X,y,Z+radius(y)+.258,.562,.044,.054,zinc);
  }
  b.cylinder(X,32.827,Z,1.684,1.702,.222,coal,0,36);
  b.ring(X,32.949,Z,1.62,.085,iron,36);
  // Insulated return main bolted to the side of the brick hall.
  for(const dz of [-5.882,-.125,6.014,12.251]){
    b.box(23.71,3.898,z+dz,1.091,.176,.155,iron);
    b.beam([24.124,3.054,z+dz],[23.344,3.817,z+dz],.123,iron);
  }
  b.rod([23.562,4.214,z-7.23],[23.562,4.214,z+12.327],.232,pipe,0,16);
  b.rod([23.562,4.423,z-7.23],[23.562,4.423,z+12.327],.092,snow,ice);
  for(const dz of [-7.23,12.327])
    b.rod([23.562,4.214,z+dz],[24.196,4.214,z+dz],.239,rust);
}

export function oreYard(group,boxes,ground){
  const skin=millSkin(),volumes=[];
  const volume=(x,y,z,X,Y,Z,m='metal')=>{
    const bounds=[x,y,z,X,Y,Z,m];
    boxes.push(bounds);
    if(y<0||Y>10.4)volumes.push(bounds);
  };
  for(const [name,draw] of [['transfer',loadingEnd],['silos',hoppers],
    ['loadout',farEnd],['pipe bridge',viaduct],['boiler room',stove],['grab crane',grabGantry]]){
    const b=new Fabrication();
    draw(b,volume);
    b.finish(group,name,skin);
  }
  storageSheds(group,skin,ground);
  return volumes;
}
