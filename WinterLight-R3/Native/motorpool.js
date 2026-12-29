// Serviceable fittings on the 6x6, survey vehicle and open patrol conversion.
// All dimensions are in the parent object's existing local metres.
import { activateLevels,fitting,isolated,sides,TAU } from './motor-metal.js';

const ink=0x22292b,black=0x323836,iron=0x53615e,washed=0x83918b,steel=0xc5c5b2;
const glass=0xd8e6ea,ice=0xd5e3e8,amber=0xe09940,oxide=0xa16841,white=0xffffff;
const army={coat:0x687653,edge:0x88936c,dark:0x424d3b};
const works={coat:0xba7c3b,edge:0xd69c5e,dark:0x755231};
const patrol={coat:0x65717a,edge:0x8d9a9e,dark:0x414e54};

function hub(b,layout,heavy){
  const r=layout.radius,e=layout.width*.55;
  const point=(a,d,x)=>[e+x,r*d*Math.cos(a),r*d*Math.sin(a)];
  b.ring('x',e+.031,0,0,r*.503,.0125,0xb0b4a3,24,4);
  b.ring('x',e+.077,0,0,r*.3,.008,0x898774,16,4);
  b.link([e+.11,0,0],[e+.127,0,0],r*.113,0x778079,10);
  b.stud('x',1,e+.128,0,0,r*.081,black);
  for(let j=0;j<8;j++){
    const a=TAU*j/8,y=r*.247*Math.cos(a),z=r*.247*Math.sin(a);
    b.stud('x',1,e+.101,y,z,r*.035,j===1?amber:steel);
    b.stud('x',1,e+.102,y,z,r*.015,iron);
  }
  if(!heavy){
    b.ring('x',e+.006,0,0,r*.767,.006,0x535858,20,4);return;
  }
  // A continuous side chain, tension hooks and ten alternating cross straps.
  // Every vertex is in the rotating +X-outboard convention of running tires.
  const n=20;
  b.ring('x',e+.011,0,0,r*.753,.011,0x898a82,n,4);
  for(let j=0;j<n;j++){
    const a=TAU*j/n;
    if(j%2===0){
      b.tube([point(a-.16,.75,.011),point(a,.891,.009),point(a+.16,.75,.011)],.011,0xaaa692,4);
      b.tube([point(a,.85,.008),point(a+.015,.97,-.014),point(a-.025,.989,-.152),point(a,.977,-.35)],.012,0x8c8b83,4);
    }else{
      const [x,y,z]=point(a,.753,.024);
      b.stud('x',1,x,y,z,.018,j%4===1?0xb48a47:iron);
    }
  }
}

function mirror(b,s,y,heavy){
  const x=s*.252,h=heavy?.282:.251;
  // The steel brace is fixed to the swinging door, not to the body pillar.
  const lower=y-.23;
  b.tube([[s*.055,lower,.106],[s*.136,lower+.005,.071],[s*.251,y-.049,-.055],[s*.251,y+.19,-.066]],.0145,washed,6);
  b.box(s*.068,lower,.102,.036,.094,.087,iron);
  b.stud('x',s,s*.089,lower,.102,.021,steel);
  b.box(x,y,-.074,.158,h+.014,.08,ink,0,-s*.262);
  b.box(x,y+.022,-.117,.131,h*.65,.016,iron,0,-s*.262);
  b.box(x,y-.061,-.126,.106,.029,.018,0xe28c34,0,-s*.262);
  b.box(x,y+.027,-.007,.14,h*.719,.019,black,0,-s*.262);
  const p=(dx,dy)=>[x+dx*.966,y+dy,.005+dx*.259*s];
  b.quad(p(-.061,-h*.216),p(.061,-h*.216),p(.061,h*.399),p(-.061,h*.399),glass,'mirror');
  b.drift('x',x,y+h*.5+.005,-.075,.155,.099,.013,5);
  if(heavy){
    b.tube([[s*.054,y+.307,.074],[s*.165,y+.286,.018],[s*.251,y+.17,-.064]],.013,iron,6);
    b.box(x,y-.114,-.012,.144,.072,.025,ink,0,-s*.262);
    b.quad(p(-.059,-.14),p(.059,-.14),p(.059,-.086),p(-.059,-.086),0xaabdcd,'mirror');
    b.link([s*.233,y-.15,-.061],[s*.263,y-.15,-.061],.028,washed);
  }
}
function door(b,s,heavy,front,l,p){
  const w=heavy?2.019:1.169,y=heavy?1.226:.427;
  const cut=l*.47;
  b.side(s,s*.049,w-.214,cut,l*.68,.286,p.coat,'rolled');
  b.box(s*.058,w-.214,cut,.023,.249,l*.645,p.dark);
  b.side(s,s*.071,w-.213,cut,l*.632,.218,p.edge,'rolled');
  if(front){
    const k=heavy?'unit':'patrol';
    b.side(s,s*.073,w-.214,cut,.354,.183,white,k);
    mirror(b,s,w+.209,heavy);
  }else{
    b.side(s,s*.073,w-.223,cut,.246,.115,0xbbbfb6,'service');
  }
  b.box(s*.074,y+.231,l*.48,.021,.116,l*.687,p.dark);
  b.side(s,s*.086,y+.232,l*.48,l*.64,.086,p.edge,'rolled');
  b.box(s*.071,w-.037,l*.502,.021,.036,l-.073,washed);
  for(const yy of [w-.129,y+.17]){
    b.box(s*.069,yy,.062,.047,.077,.151,iron);
    b.link([s*.09,yy-.065,.012],[s*.09,yy+.067,.012],.023,washed);
    b.stud('x',s,s*.094,yy,.114,.013,steel);
  }
  for(const z of [.176,l-.19])b.stud('x',s,s*.089,y+.234,z,.012,washed);
  b.box(s*.087,w-.17,l-.212,.031,.03,.158,steel);
  b.side(s,s*.075,y+.087,.188,.209,.041,0xcec6af,'reflector');
  b.side(-s,-s*.104,y+.261,cut,l*.47,.197,0x917e71,'leather');
  if(heavy){
    for(const z of [.047,l-.047])b.box(s*.039,2.32,z,.024,.58,.031,iron);
    b.box(s*.046,2.574,l*.5,.04,.027,l-.054,0x556455);
    b.box(s*.05,2.327,.167,.018,.548,.02,iron);
    b.drift('z',s*.051,2.038,l*.65,.565,.059,.022,10);
  }
}

function screen(b,w,y,z,h,angle,p,heavy){
  const sn=Math.sin(angle),cs=Math.cos(angle),l=h*.5;
  const P=(x,v,d)=>[x,y+v*cs+sn*d,z+v*sn-cs*d];
  // Inset rubber, retaining strip and a narrow, uneven unwiped margin.
  for(const s of sides){
    const rim=s*(w-.073);
    b.link(P(rim,-l+.048,.023),P(rim,l-.045,.023),.012,iron);
    b.link(P(rim-s*.014,-l+.043,.011),P(rim-s*.014,l-.039,.011),.007,0x849697);
    const x=s*(w-.09),clip=heavy?.27:.188;
    let last;
    for(let i=0;i<=11;i++){
      const k=i/11,dx=k*clip,inner=.007+(.16*(1-k)**3+.018*b.r())*(1-k);
      const edge=P(x-dx*s,-l+.03,.022),top=P(x-dx*s,-l+.03+inner,.022);
      if(last){
        if(s>0)b.quad(last[0],edge,top,last[1],0xc2d3d6,'snow',.79,.63);
        else b.quad(edge,last[0],last[1],top,0xc2d3d6,'snow',.79,.63);
      }
      last=[edge,top];
    }
    const pivot=(s-.521)*w*.492;
    b.link(P(pivot,-l,.092),P(pivot,-l,.137),.023,washed,8);
    b.tube([P(pivot,-l,.132),P(pivot+.036,-l+.061,.109),P(pivot+.372*w,-l+.142,.044)],.008,washed,5);
    b.box(s*w*.503,y+l*cs-.036,z+l*sn-.049,w*.847,.015,.038,p.edge,angle);
  }
}

function hood(b,p,heavy){
  const z=heavy?-3.637:-1.686,y=heavy?1.989:1.171,slope=heavy?.134:.059;
  const length=heavy?1.01:1.17,width=heavy?.463:.61;
  b.top(0,y+.005,z,width*1.94,length,0xa2a794,'rolled',slope);
  b.box(0,y+.025,z,.056,.029,length*1.013,iron,-Math.atan(slope));
  for(const s of sides){
    const sx=s*width;
    b.box(sx,y+.011,z,.029,.036,length,p.dark,-Math.atan(slope));
    b.drift('z',sx*.876,y+.008,z+.032,length*.86,.128,.027,12,slope);
    for(const d of [-.384,.367])b.stud('y',1,sx,y+d*slope+.031,z+d,.016,steel);
  }
}

function lorryFront(b,p){
  screen(b,1.106,2.329,-3.074,.634,.205,p,true);hood(b,p,true);
  const z=-4.354;
  b.box(0,1.79,-4.248,1.512,.057,.206,p.dark);
  b.box(0,1.822,-4.282,1.493,.014,.148,washed);
  b.drift('x',-.204,1.83,-4.274,1.04,.14,.028,11);
  b.box(0,1.058,z,1.436,.059,.093,iron);
  b.end(-1,0,1.535,-4.374,.189,.111,white,'unit');
  b.box(0,2.329,-3.112,.045,.594,.069,p.dark,.205);
  b.box(0,2.329,-3.149,.014,.545,.012,washed,.205);
  b.box(0,2.628,-3.212,2.297,.044,.089,iron);
  b.drift('x',-.238,2.718,-3.168,1.43,.172,.058,20);
  b.drift('x',.815,2.733,-3.142,.535,.187,.033);
  for(const s of sides){
    const x=s*.969;
    b.box(s*.695,1.399,-4.318,.067,.705,.092,p.dark);
    for(const y of [1.129,1.399,1.68])b.stud('z',-1,s*.695,y,-4.368,.017,steel);
    b.ring('z',x,1.509,-4.318,.146,.012,washed,18,5);
    b.tube([[s*.764,1.16,-4.344],[s*.771,1.67,-4.35],[s*.832,1.73,-4.35],[s*1.132,1.73,-4.334],[s*1.212,1.663,-4.307],[s*1.216,1.268,-4.27]],.022,iron);
    b.box(s*1.064,1.166,-4.315,.296,.104,.047,black);
    b.end(-1,s*1.064,1.166,-4.341,.267,.078,white,'hazard');
    b.stud('z',-1,s*.953,.923,-4.41,.043,washed);
    b.tube([[s*.796,.937,-4.358],[s*.772,.834,-4.411],[s*.734,.796,-4.439],[s*.652,.814,-4.422],[s*.644,.911,-4.371]],.021,oxide);
    b.box(s*1.278,1.274,-3.549,.038,.126,1.491,p.dark);
    b.side(s,s*1.299,1.276,-3.549,1.46,.096,p.edge,'rolled');
    b.side(s,s*1.301,1.265,-4.117,.212,.057,white,'reflector');
    b.box(s*1.22,1.346,-3.543,.048,.033,1.472,iron);
    b.drift('z',s*1.103,1.369,-3.576,1.267,.281,.05,16);
    for(const zz of [-4.228,-3.663,-3.277,-2.897])b.stud('x',s,s*1.303,1.276,zz,.017,steel);
    b.tube([[s*1.228,1.206,-4.021],[s*1.257,1.314,-3.973],[s*1.255,1.432,-3.932],[s*1.251,1.459,-3.85],[s*1.232,1.459,-3.375],[s*1.228,1.395,-3.294],[s*1.214,1.351,-3.27]],.0155,washed);
    b.side(s,s*.949,1.536,-3.624,.756,.253,0xa0ad94,'vent');
    for(const y of [1.459,1.536,1.612])b.box(s*.959,y,-3.624,.018,.018,.747,iron);
    b.box(s*.953,1.687,-3.624,.021,.037,.793,p.dark);
    b.tube([[s*1.083,1.393,-3.069],[s*1.161,1.426,-3.045],[s*1.188,1.826,-3.036],[s*1.148,1.944,-3.036],[s*1.095,1.971,-3.048]],.016,washed);
    b.side(s,s*1.169,1.641,-2.991,.175,.115,white,'caution');
    b.drift('z',s*1.108,2.744,-2.323,1.374,.113,.039);
    b.box(s*1.15,2.667,-2.292,.099,.048,1.614,iron);
    for(let j=0;j<2;j++){
      const xx=s*(1.202-.062*j),yy=.656+j*.28;
      b.top(xx,yy+.047,-2.082,.31,.651,0xb7bdb4,'tread');
      b.side(s,xx+s*.175,yy,-2.082,.41,.049,0xe6ddc2,'hazard');
    }
  }
  // Braided recovery cable sags between the two front shackles.
  b.sag([-.717,.868,-4.427],[.717,.868,-4.427],.199,.019,0x8e8e7f,10);
  b.sag([-.739,.873,-4.435],[.711,.838,-4.432],.156,.011,0x585e57,10);
  for(const s of sides)b.link([s*.585,.812,-4.432],[s*.483,.768,-4.432],.028,amber);
}

function lorryBody(b,p,mine){
  lorryFront(b,p);
  for(const s of sides){
    if(mine){
      for(let j=0;j<4;j++){
        const z=-.512+1.13*j;
        b.side(s,s*1.243,1.574,z,.997,.537,p.edge,'rolled');
        b.side(s,s*1.247,1.205,z,.92,.082,white,'reflector');
        b.box(s*1.265,1.827,z-.514,.059,1.237,.057,p.dark);
      }
      continue;
    }
    b.side(s,s*1.229,.879,-.653,1.126,.455,0xa3a58f,'rolled');
    for(const z of [-1.084,-.265]){
      b.box(s*1.254,.887,z,.032,.601,.058,washed);
      for(const y of [.668,1.073])b.stud('x',s,s*1.274,y,z,.021,steel);
    }
    b.side(s,s*1.233,.862,-.746,.309,.159,white,'caution');
    b.link([s*1.199,1.017,-.483],[s*1.268,1.017,-.483],.074,black,10);
    b.stud('x',s,s*1.271,1.017,-.483,.042,washed);
    b.box(s*1.279,1.53,1.238,.035,.124,4.523,p.dark);
    for(let j=0;j<4;j++){
      const z=-.434+j*1.11,x=s*1.278;
      for(let row=0;row<3;row++){
        const tint=[p.coat,p.edge,p.coat][row];
        b.side(s,x,1.784+row*.19,z,.974,.147,tint,'rolled');
      }
      b.box(x+s*.033,1.594,z,.035,.079,1.009,iron);
      b.side(s,x+s*.055,1.594,z,.258,.064,white,'reflector');
      b.drift('z',s*1.247,2.302,z+.059,.747,.132,.031,8);
      if(j!==1){
        const a=[s*1.322,2.154,z-.555],c=[s*1.322,2.154,z+.555];
        b.sag(a,c,.307+.054*b.r(),.014,0xa18c67,8);
        if(j===0)b.sag(a,c,.205+.058*b.r(),.009,0x76664f,8);
      }
    }
    for(let j=0;j<=4;j++){
      const z=-.989+j*1.11;
      b.box(s*1.306,1.928,z,.038,.516,.063,p.edge);
      b.link([s*1.296,2.186,z],[s*1.334,2.148,z],.018,washed);
      b.box(s*1.322,1.725,z,.041,.115,.14,iron);
      for(const y of [1.725,1.91,2.056])b.stud('x',s,s*1.345,y,z,.019,steel);
    }
    for(const z of [.051,1.586,2.999])b.drift('z',s*1.202,1.287,z,.841,.197,.033,9);
    b.box(s*1.115,.787,3.186,.462,.617,.035,black,-.09);
    b.end(1,s*1.115,.729,3.22,.424,.46,white,'mud');
    b.box(s*1.116,.509,3.216,.449,.043,.039,washed);
    b.end(1,s*.957,1.147,3.522,.289,.069,white,'reflector');
  }
  b.tube([[-1.139,1.52,-1.296],[-1.182,1.563,-1.293],[-1.182,2.552,-1.296],[-1.139,2.594,-1.296]],.022,steel);
  b.link([-1.021,1.629,-1.304],[-1.021,2.76,-1.304],.112,iron,12);
  b.side(-1,-1.137,2.163,-1.304,.141,.814,0x928978,'stack');
  for(const y of [1.67,2.165,2.701])b.ring('y',-1.021,y,-1.304,.112,.013,washed,10,4);
}

function tailgate(b){
  for(const s of sides){
    b.end(1,s*.726,.319,.103,.471,.227,0x819066,'rolled');
    b.end(1,s*.764,.142,.106,.395,.073,white,'reflector');
    b.tube([[s*.524,.223,.112],[s*.524,.207,.169],[s*.813,.207,.169],[s*.813,.223,.112]],.018,iron);
    b.box(s*1.025,.122,.153,.141,.072,.03,washed);
    b.stud('z',1,s*1.025,.122,.171,.021,steel);
  }
  b.drift('x',-.412,.587,.055,1.237,.133,.035);
}

function scout(b){
  screen(b,.919,1.494,-.862,.735,.522,patrol,false);hood(b,patrol,false);
  // The rear roof and windows are removed by the ice patrol conversion.
  // Keep all fixed pieces below the cut or forward of the windscreen.
  b.box(0,.647,-2.498,1.411,.063,.084,black);
  b.box(0,1.053,-2.452,1.396,.051,.091,iron);
  b.drift('x',.248,1.081,-2.436,.726,.083,.026,10);
  b.box(0,.727,-2.577,.491,.127,.159,iron);
  b.end(-1,0,.724,-2.659,.417,.074,0x8d938c,'vent');
  b.link([-.134,.723,-2.671],[.134,.723,-2.671],.021,washed,8);
  b.link([-.035,.723,-2.691],[.035,.723,-2.691],.025,0x9d7048,8);
  b.tube([[-.397,.49,-2.481],[-.455,.535,-2.579],[-.455,.958,-2.593],[-.411,1.014,-2.594],
    [.411,1.014,-2.594],[.455,.958,-2.593],[.455,.535,-2.579],[.397,.49,-2.481]],.027,washed,7);
  b.sag([-.569,.389,-2.554],[.569,.389,-2.554],.114,.014,0x867c68,9);
  for(const s of sides){
    b.box(s*.351,.668,-2.562,.081,.144,.143,ink);
    b.link([s*.428,.863,-2.588],[s*.872,.879,-2.571],.011,iron);
    b.ring('z',s*.692,.889,-2.519,.106,.012,washed,16,5);
    b.drift('z',s*.817,1.141,-1.698,1.202,.183,.039,11,.059);
    b.side(s,s*.968,.915,-.818,.214,.124,white,'caution');
    b.box(s*.969,1.095,-1.398,.029,.06,.942,patrol.dark,-.059);
    b.side(s,s*.987,1.109,-1.326,.269,.042,white,'reflector');
    b.tube([[s*.901,.335,-.646],[s*1.071,.335,-.628],[s*1.118,.335,-.512],
      [s*1.118,.335,.903],[s*1.071,.335,1.014],[s*.901,.335,1.029]],.035,iron,7);
    for(const z of [-.164,.617])b.top(s*1.011,.377,z,.159,.616,steel,'tread');
    for(const z of [-1.55,1.51]){
      const arc=[];
      for(let i=-5;i<=5;i++){
        const a=i*.257;
        arc.push([s*1.03,.387+.507*Math.cos(a),z+.511*Math.sin(a)]);
      }
      b.tube(arc,.028,0x484e4d,6);
      for(let i=1;i<10;i+=2)b.stud('x',s,s*1.061,arc[i][1],arc[i][2],.014,steel);
    }
    b.end(1,s*.787,.546,2.333,.274,.078,white,'hazard');
    b.tube([[s*.609,.493,2.273],[s*.641,.471,2.404],[s*.721,.463,2.419],[s*.784,.47,2.404],[s*.792,.493,2.271]],.018,washed);
    b.side(s,s*.968,.998,1.83,.443,.224,patrol.edge,'rolled');
    b.side(s,s*.973,1,1.83,.241,.131,white,'vent');
    // Stamped tail lamp guards. The original light colours remain visible.
    for(const dx of [-.083,.083])b.box(s*.846+dx,.941,2.322,.012,.434,.033,iron);
    for(let i=0;i<4;i++)b.box(s*.846,.735+i*.139,2.329,.186,.014,.022,washed);
    for(let i=0;i<3;i++)b.box(s*.846,.805+i*.139,2.331,.171,.009,.013,iron);
    b.drift('x',s*.845,1.18,2.234,.198,.14,.022,6);
    for(const dx of [-.041,.041])b.box(s*.889+dx,.877,-2.507,.014,.169,.02,black);
    b.box(s*.889,.876,-2.516,.092,.012,.018,iron);
  }
  b.ring('z',.091,.973,2.494,.275,.013,0x676e69,22,4);
  b.ring('z',.091,.973,2.534,.179,.013,washed,18,4);
  // Steel collar, two wings and a creased tab on the spare's central lock.
  b.ring('z',.091,.973,2.563,.069,.009,iron,15,4);
  b.link([.091,.973,2.559],[.091,.973,2.588],.033,0x9c9179,6);
  b.stud('z',1,.091,.973,2.589,.018,black);
  for(const s of sides){
    b.tube([[.091+s*.021,.973,2.573],[.091+s*.051,.973+s*.018,2.573],
      [.091+s*.066,.973+s*.034,2.592]],[.009,.011,.008],washed,5,true);
  }
  b.box(-.541,.965,2.251,.212,.038,.106,iron);
  b.box(-.541,.951,2.28,.159,.02,.038,0xbbb38b);
  b.drift('x',.091,1.338,2.346,.382,.211,.041,10);
  for(let i=0;i<6;i++){
    const a=TAU*i/6;
    b.stud('z',1,.091+.124*Math.sin(a),.973+.124*Math.cos(a),2.562,.017,steel);
  }
}

function deckHardware(b,s){
  // Keep the rail profile and its depression clearance. Hardware sits on
  // the two existing clamp joints and on the ends of the fixed deck cases.
  const x=s*1.255;
  for(const [z,h] of [[-.267,.226],[.468,.369],[1.412,.414],[2.145,.303]]){
    const y=3.6+h;
    b.box(x,3.664,z,.084,.069,.089,iron);
    b.stud('x',-s,x-s*.045,3.681,z,.016,steel);
    b.link([x,y-.121,z],[x,y-.094,z],.036,washed,7);
    b.link([x,y-.164,z],[x,y-.146,z],.032,0x8b775b,7);
    b.link([x-s*.039,y-.113,z],[x+s*.039,y-.113,z],.015,iron,6);
    b.stud('x',-s,x-s*.041,y-.113,z,.011,brassTone);
    b.drift('z',x,3.659,z+.085,.288,.096,.02,7);
  }
  const foot=[x,3.826,-.267],turn=[x,3.969,.468],rear=[x,4.014,1.412];
  b.sag([x,foot[1]-.113,foot[2]],[x,turn[1]-.113,turn[2]],.064,.011,0x887659,8);
  b.sag([x,turn[1]-.113,turn[2]],[x,rear[1]-.113,rear[2]],.078,.011,0x887659,8);
  for(const [a,c] of [[foot,turn],[turn,rear]]){
    const point=t=>[x,a[1]+(c[1]-a[1])*t,a[2]+(c[2]-a[2])*t];
    for(const k of [.16,.76]){
      b.link(point(k-.07),point(k+.065),.033,0x807456,8);
      b.link(point(k-.047),point(k-.033),.034,0xb8b69c,8);
      b.link(point(k+.034),point(k+.046),.034,0x3c4942,8);
    }
    b.drift('z',x,(a[1]+c[1])*.5+.03,(a[2]+c[2])*.5,(c[2]-a[2])*.36,.047,.016,7,(c[1]-a[1])/(c[2]-a[2]));
  }
  // Face labels on the stowage cases, below the existing lids.
  for(const [cx,z,y] of [[s*.912,.062,3.8],[s*.917,2.218,3.858]]){
    for(const sign of sides){
      const zz=z+sign*.36;
      b.end(sign,cx-.127,3.71,zz,.083,.062,0xfff1d3,'crate');
      for(const off of [-.185,.183]){
        b.box(cx+off,y-.043,zz-sign*.023,.031,.106,.016,washed);
        b.stud('z',sign,cx+off,y-.053,zz-sign*.013,.009,steel);
      }
    }
    b.top(cx,y+.051,z,.064,.096,0xecdcae,'crate');
    b.box(cx-.181,y+.036,z-.181,.048,.029,.054,washed);
    b.box(cx+.181,y+.036,z-.181,.048,.029,.054,washed);
  }
}
const brassTone=0xb09560;
function riverKit(b){
  // Winter load carried by the cab roof rails, well below the line of fire.
  // Pinched cross-sections at the two tie straps give the canvas a soft edge.
  const z=-2.057,y=2.883;
  const xs=[-.915,-.883,-.815,-.677,-.612,-.565,-.532,-.489,-.32,0,.31,.487,.531,.566,.611,.682,.81,.881,.92];
  const radii=xs.map(x=>.141-.026*Math.exp(-((Math.abs(x)-.565)**2)*521)-.028*Math.pow(Math.abs(x/.92),12));
  b.tube(xs.map(x=>[x,y+.008*Math.cos(x*14),z]),radii,0x978361,13,true);
  b.drift('x',-.081,3.021,z,1.189,.179,.029);
  for(const s of sides){
    deckHardware(b,s);
    b.ring('x',s*.566,y,z,.125,.024,0x55513c,14,5);
    b.ring('x',s*.921,y,z,.077,.012,0x665d50,14,4);
    b.link([s*.566,2.79,z-.179],[s*.566,y+.061,z-.13],.022,0x8f7548);
    b.box(s*.566,y+.008,z-.157,.096,.079,.033,washed);
    b.box(s*.566,y+.008,z-.176,.059,.045,.012,black);
    b.tube([[s*.866,2.765,-2.263],[s*.866,2.796,-2.314],[s*1.041,2.806,-2.321]],.021,steel);
    b.box(s*1.366,3.468,1.225,.042,.036,4.477,iron);
    for(const [i,zz] of [-.961,.124,2.313,3.398].entries()){
      const end=zz+(i<2?.443:-.443);
      b.tube([[s*1.343,3.422,zz],[s*1.382,3.349,zz],[s*1.382,2.459,zz],[s*1.365,2.297,zz]],.021,0x998565,5);
      b.box(s*1.388,2.479,zz,.037,.143,.097,washed);
      b.box(s*1.41,2.491,zz,.022,.081,.061,0x766145);
      b.stud('x',s,s*1.423,2.448,zz,.012,steel);
      b.sag([s*1.374,3.184,zz],[s*1.368,3.433,end],.132,.012,0x99927b);
      b.drift('z',s*1.307,3.564,.5*(zz+end),.626,.081,.037,8);
    }
    for(const zz of [-.43,2.849]){
      const left=zz<0?-.961:2.313,right=zz<0?.124:3.398;
      b.sag([s*1.382,3.237,left],[s*1.382,3.236,right],.363+.109*b.r(),.014,0xa48d63,10);
      b.sag([s*1.382,3.327,left],[s*1.382,3.336,right],.173+.101*b.r(),.01,0x85836b,9);
      for(const t of [left,right])b.link([s*1.382,3.209,t],[s*1.382,3.347,t],.026,0x5f604e);
    }
    b.side(s,s*1.513,2.418,1.064,.176,.084,0xe2dabb,'caution');
    b.side(s,s*1.513,2.415,.617,.178,.09,0xc7c4ac,'crate');
    b.tube([[s*1.284,1.853,.409],[s*1.455,1.949,.409],[s*1.483,1.951,1.252],[s*1.284,1.853,1.252]],.019,washed);
    b.sag([s*1.151,3.332,3.596],[s*1.131,2.278,3.628],.104,.016,0xa89d7f);
    b.box(s*1.119,1.474,3.551,.148,.087,.041,iron);
    b.end(1,s*1.114,1.474,3.574,.139,.068,white,'reflector');
    b.drift('z',s*1.17,3.611,-.681,.562,.117,.029,8);
    b.top(s*1.16,3.614,.905,.152,.443,washed,'tread');
  }
  b.box(0,3.224,3.554,2.19,.059,.079,0x77634b);
  b.sag([-.98,3.213,3.613],[.065,3.219,3.617],.338,.014,0x968569);
}

export function roadFinish(rig,kind){
  isolated(()=>{
    const heavy=kind==='truck'||kind==='mine',mine=kind==='mine';
    const key=heavy?mine?'quarry':'lorry':'patrol';
    const p=heavy?mine?works:army:patrol;
    activateLevels(rig.group);
    fitting(rig.group,key+' chassis',heavy?36:30,b=>heavy?lorryBody(b,p,mine):scout(b));
    for(let i=0;i<rig.doors.length;i++){
      const {g,sx}=rig.doors[i],l=heavy?1.168:i<2?.963:.787;
      fitting(g,key+' latch '+i,heavy?30:24,b=>door(b,sx,heavy,i<2,l,p));
    }
    if(rig.gate)fitting(rig.gate,'tailboard',28,tailgate);
    fitting(rig.wheels,key+' hubs',23,b=>hub(b,rig.layout,heavy),rig.wheels);
  });
}
export function riverFinish(body){
  isolated(()=>fitting(body,'ice conversion',35,riverKit));
}

// Three crossed, edge-feathered sections in the same draw. On a sideways
// tracking shot the old hollow cone had a hard, uniformly bright silhouette.
export function beam(s,u,v){
  const i=Math.round(v*38),a=Math.floor(i/13)*Math.PI/3;
  const k=(i%13)/6-1,w=.151+u*1.492,h=.151+u*.765;
  const x=s*(.969+.701*u)+w*k*Math.cos(a);
  const y=1.509-u*1.457+h*k*Math.sin(a);
  return [x,y,-4.342-u*10.08,.074*(1-u)**3*(1-k*k)**2.4];
}
