// Rail stock uses track-space coordinates in each car's own inner frame.
// The train's separate running gear, coupler physics, cab controls and actors
// remain owned by the mission, including when a car leaves the track.
import { fitting,isolated,sides } from './motor-metal.js';

const white=0xffffff,steel=0xc1c4b9,washed=0x8e978f,iron=0x50605d,coal=0x222d2e;
const green=0x5f785a,dark=0x3a5243,pale=0x839076,rust=0x9e674d,brass=0xb79c61;
function engine(b){
  // The pilot remains within the existing buffer projection.
  b.box(0,1.656,-70.109,2.951,.054,.306,iron);
  b.box(0,1.275,-70.279,2.787,.072,.141,coal);
  b.box(0,1.298,-70.387,.436,.231,.218,iron);
  b.box(0,1.375,-70.479,.361,.103,.212,0x775641);
  b.box(0,1.412,-70.527,.17,.12,.149,0x303b3e);
  b.link([0,1.298,-70.511],[0,1.531,-70.511],.036,washed);
  // Jacket water radiator. Lamellae stand out from the wire mesh with a
  // real break around the projector. Nothing covers the three lit lenses.
  b.end(-1,0,2.6,-69.38,1.937,1.149,white,'matrix');
  for(let j=0;j<11;j++){
    const y=2.08+j*.106;
    if(y<2.779)b.box(0,y,-69.403,1.88,.026,.043,0x506258,-.264);
    else for(const s of sides)b.box(s*.579,y,-69.403,.724,.026,.043,0x506258,-.264);
  }
  for(const s of sides){
    b.box(s*.961,2.6,-69.396,.066,1.203,.116,dark);
    b.box(s*.463,2.596,-69.432,.034,1.103,.036,iron);
    for(const y of [2.109,2.611,3.064])b.stud('z',-1,s*.961,y,-69.457,.018,washed);
    b.box(s*.476,3.204,-69.409,.931,.042,.108,green);
    b.drift('x',s*.598,3.223,-69.41,.687,.113,.043,9);
    b.box(s*.434,3.41,-69.358,.028,.159,.028,washed);
    b.stud('z',-1,s*.421,3.408,-69.38,.017,steel);
    b.box(s*.682,1.847,-69.337,.538,.051,.069,green);
    b.link([s*.815,1.224,-70.347],[s*1.396,1.224,-70.347],.022,washed);
  }
  b.box(0,2.035,-69.419,1.9,.031,.082,0x65785e);
  b.box(0,1.801,-69.381,.619,.253,.069,dark);
  b.end(-1,0,1.805,-69.422,.523,.169,white,'vent');
  b.end(-1,0,3.412,-69.35,.729,.132,0xf6dec3,'stencil');
  b.box(0,3.185,-69.461,.451,.032,.209,iron,-.109);
  b.ring('z',0,3.0,-69.425,.188,.027,washed,18,5);
  b.drift('x',-.303,3.487,-68.821,1.007,.345,.067);
  for(const s of sides){
    b.end(-1,s*.949,1.461,-70.306,1.036,.263,white,'hazard');
    b.end(-1,s*.929,1.323,-70.36,1.05,.045,washed,'rolled');
    b.tube([[s*.55,1.374,-70.291],[s*.55,1.216,-70.421],[s*.395,.991,-70.442],[s*.259,.889,-70.422],[s*.162,.827,-70.292]],.03,coal);
    b.link([s*.562,1.277,-70.413],[s*.508,1.181,-70.43],.043,brass);
    b.tube([[s*1.379,1.482,-70.019],[s*1.379,2.382,-70.019],[s*1.333,2.462,-70.019],[s*.84,2.462,-70.019],[s*.787,2.423,-70.019],[s*.787,1.599,-70.019]],.028,steel);
    b.ring('z',s*.7,1.95,-69.406,.086,.019,iron,12,5);
    b.box(s*.814,1.726,-69.344,.219,.164,.12,dark);
    b.end(-1,s*.814,1.726,-69.41,.172,.109,white,'reflector');
    b.box(s*1.021,3.26,-62.741,.109,.111,13.055,dark);
    b.box(s*1.066,3.308,-62.741,.042,.032,13.122,washed);
    b.box(s*1.066,1.828,-62.732,.041,.032,13.116,brass);
    b.box(s*1.072,2.039,-62.732,.031,.028,13.104,0xad9980);
    b.box(s*1.119,1.527,-62.772,.116,.079,13,coal);
    // Raised radiator frames and deep horizontal shutters over the grille.
    for(let j=0;j<3;j++){
      const z=-68.395+j*.736;
      b.box(s*1.082,2.579,z,.047,1.209,.697,iron);
      b.side(s,s*1.11,2.581,z,.629,1.131,0x9fa797,'vent');
      for(const y of [2.013,2.585,3.163])b.box(s*1.128,y,z,.036,.026,.668,dark);
      b.drift('z',s*1.028,3.356,z,.731,.119,.057,10);
    }
    // Service hatches, catches and cooling slots; keep the original number plate.
    for(let j=0;j<4;j++){
      const z=-65.6+j*2.15;
      b.side(s,s*1.071,2.423,z,1.677,.69,0x788d6c,'rolled');
      for(const dir of sides){
        const edge=z+dir*.847;
        b.box(s*1.079,2.427,edge,.048,1.536,.046,dark);
        b.box(s*1.088,3.012,z+dir*.66,.045,.371,.028,washed);
        for(const y of [1.834,2.681,3.127])b.stud('x',s,s*1.106,y,edge,.023,steel);
      }
      for(const y of [2.031,2.678]){
        b.box(s*1.092,y,z-.819,.069,.135,.1,iron);
        b.link([s*1.129,y-.08,z-.838],[s*1.129,y+.08,z-.838],.022,washed);
      }
      b.box(s*1.079,2.754,z,.067,.038,1.38,iron);
      b.box(s*1.079,3.151,z,.067,.034,1.385,pale);
      b.side(s,s*1.088,2.958,z,1.226,.333,0xc8d2be,'vent');
      if(j!==1&&j!==2){
        b.side(s,s*1.097,2.32,z-.417,.338,.174,white,j===0?'caution':'stencil');
        b.tube([[s*1.09,2.364,z+.59],[s*1.144,2.389,z+.599],[s*1.144,2.514,z+.599],[s*1.09,2.534,z+.59]],.015,steel);
      }
      b.drift('z',s*.896,3.482,z+.1,1.584,.225,.067,14);
    }
    b.side(s,s*1.073,2.414,-56.866,.882,.59,pale,'rolled');
    b.side(s,s*1.084,2.474,-56.866,.416,.218,white,'caution');
    b.box(s*1.536,1.371,-60.959,.062,.044,17.961,washed);
    b.box(s*1.534,1.161,-60.959,.073,.062,17.92,iron);
    for(let j=0;j<6;j++){
      const z=-69+j*2.25;
      b.box(s*1.43,1.552,z,.107,.18,.115,dark);
      b.box(s*1.43,2.118,z,.059,.084,.072,washed);
      b.side(s,s*1.548,1.262,z,.423,.099,white,'reflector');
      b.top(s*1.262,1.461,z+.786,.33,1.476,0xafa895,'tread');
      if(j<5)b.link([s*1.43,2.112,z],[s*1.43,2.112,z+2.25],.016,0x8f9f95);
      b.drift('z',s*1.463,1.474,z+.79,.854,.069,.026,6);
    }
    for(const z of [-63.494,-62.423,-60.761,-59.698]){
      b.box(s*1.467,.931,z,.051,.455,.102,iron);
      b.stud('x',s,s*1.498,.871,z,.032,washed);
    }
    b.side(s,s*1.473,.939,-61.596,1.508,.19,0x998e6e,'rolled');
  }
  b.link([.35,3.582,-61.2],[.35,3.966,-61.2],.199,coal,13);
  b.ring('y',.35,3.912,-61.2,.197,.031,iron,14,5);
  b.ring('y',.35,3.979,-61.2,.17,.028,0x585653,14,5);
}


function cabOutside(b){
  for(const s of sides){
    const x=s*1.475;
    b.box(s*1.484,4.312,-54.101,.076,.058,4.251,dark);
    // Pivot and sprung return link on the existing wiper. The new arms
    // stay in the lower corner of each pane, outside the forward view.
    b.link([s*.813,3.064,-56.21],[s*.813,3.064,-56.29],.029,washed,8);
    b.box(s*.814,3.066,-56.192,.145,.066,.051,iron);
    b.stud('z',1,s*.813,3.064,-56.16,.02,steel);
    b.tube([[s*.813,3.064,-56.272],[s*.819,3.132,-56.26],[s*.691,3.302,-56.233],[s*.621,3.351,-56.224]],.01,0x616c67,5);
    b.tube([[s*.759,3.089,-56.223],[s*.728,3.174,-56.22],[s*.627,3.351,-56.218],[s*.481,3.602,-56.218]],.008,coal,5);
    b.link([s*.624,3.349,-56.245],[s*.624,3.349,-56.202],.019,iron,7);
    b.stud('z',1,s*.624,3.349,-56.201,.009,steel);
    b.box(s*1.515,4.356,-54.101,.051,.024,4.304,washed);
    b.box(s*1.496,2.187,-54.107,.028,.031,4.17,brass);
    b.box(s*1.491,1.914,-54.1,.032,.033,4.172,dark);
    for(const z of [-56.113,-53.887,-52.102]){
      b.box(s*1.494,3.208,z,.047,1.925,.067,dark);
      for(let i=0;i<6;i++)b.stud('x',s,s*1.524,2.352+.346*i,z,.017,washed);
    }
    b.side(s,s*1.485,2.552,-54.831,1.836,.657,0x788870,'rolled');
    b.box(s*1.495,2.355,-54.828,.051,.046,1.663,dark);
    b.side(s,s*1.529,2.607,-54.831,.554,.266,white,'stencil');
    b.box(s*1.493,2.687,-52.874,.048,.835,1.101,dark);
    b.side(s,s*1.521,2.687,-52.874,1.047,.785,pale,'rolled');
    b.side(s,s*1.526,2.7,-52.884,.831,.577,0xa9b195,'vent');
    for(let i=0;i<7;i++)b.box(s*1.54,2.937-.081*i,-52.884,.047,.02,.837,0x5f705c,0,0,-s*.25);
    b.side(s,s*1.487,3.654,-52.814,.388,.19,white,'caution');
    b.tube([[s*1.473,2.21,-52.274],[s*1.598,2.253,-52.275],
      [s*1.598,3.717,-52.275],[s*1.489,3.749,-52.275]],.025,washed);
    for(const z of [-55.671,-53.983]){
      b.box(x,3.449,z,.075,.976,.049,iron);
      for(const y of [3.067,3.452,3.842])b.stud('x',s,s*1.519,y,z,.013,steel);
    }
    b.box(s*1.524,3.92,-54.825,.163,.057,1.814,dark,0,0,-s*.143);
    b.box(s*1.598,3.918,-54.825,.038,.029,1.851,washed);
    b.drift('z',s*1.53,3.958,-54.792,1.676,.171,.062,15);
    b.drift('z',s*1.497,3.033,-54.524,1.023,.097,.024,10);
    b.drift('z',s*1.349,4.563,-53.583,2.366,.274,.072,16);
    // Side mirror and brace at the forward edge of the driver's window.
    b.tube([[s*1.497,3.719,-55.834],[s*1.783,3.688,-55.766],[s*1.81,3.643,-55.749],[s*1.81,3.247,-55.751],
      [s*1.785,3.219,-55.773],[s*1.494,3.205,-55.842]],.016,washed);
    b.box(s*1.708,3.452,-55.746,.201,.338,.061,coal,0,-s*.19);
    b.end(1,s*1.707,3.452,-55.692,.165,.298,0xc1d3de,'mirror');
    b.drift('x',s*1.705,3.624,-55.735,.182,.073,.023,7);
    b.box(s*1.417,1.548,-52.235,.222,.076,.674,iron);
    b.top(s*1.419,1.59,-52.233,.218,.654,washed,'tread');
    for(const y of [.866,1.097,1.353]){
      b.box(s*1.483,y,-52.463,.357,.058,.689,iron);
      b.top(s*1.49,y+.033,-52.463,.349,.662,0x9c9c89,'tread');
      b.side(s,s*1.667,y,-52.463,.459,.048,0xc99949,'hazard');
    }
    for(const z of [-52.771,-52.15])b.box(s*1.555,1.131,z,.059,.526,.05,dark);
    b.box(s*1.442,3.175,-51.976,.054,2.226,.063,dark);
    b.ring('z',s*1.297,4.125,-51.902,.091,.013,washed,12,4);
    for(const y of [2.407,2.562,3.391,3.574])b.stud('z',1,s*1.442,y,-51.938,.0128,steel);
    b.end(1,s*.989,1.381,-51.87,.388,.166,white,'hazard');
  }
  b.box(0,4.297,-51.96,2.942,.058,.068,dark);
  b.box(-.677,3.881,-51.933,1.183,.033,.107,iron);
  b.drift('x',-.69,3.904,-51.95,1.109,.115,.043,10);
  b.drift('x',-.461,4.563,-52.08,1.745,.188,.077,16);
  b.box(-.616,2.287,-51.953,1.438,.047,.071,iron);
  b.end(1,-.607,1.733,-51.993,1.495,.347,green,'rolled');
  b.end(1,-.953,1.747,-51.982,.423,.207,white,'caution');
  b.tube([[-1.31,2.261,-51.982],[-1.311,1.825,-51.935],[-1.283,1.752,-51.901],
    [-1.159,1.722,-51.901],[-1.139,1.411,-51.973]],.023,washed);
  b.tube([[-1.163,2.273,-51.978],[-1.167,2.111,-51.911],[-1.124,2.062,-51.897],
    [.168,2.062,-51.891],[.218,2.114,-51.902],[.218,2.257,-51.967]],.017,iron);
  b.box(.816,1.709,-51.954,.729,.133,.052,dark);
  b.end(1,.816,1.711,-51.924,.702,.104,0xe6d29b,'hazard');
  b.top(.821,1.927,-51.951,.684,.144,0x989f94,'tread');
  // A pair of roof horns, tied to the roof skin, outside the view through the front windows.
  for(let i=0;i<2;i++){
    const x=-.457+i*.226,z=-55.525+i*.173;
    b.box(x,4.605,z,.112,.181,.158,iron);
    b.tube([[x,4.683,z+.093],[x,4.683,z-.076],[x,4.683,z-.254],[x,4.683,z-.353]],[.066,.044,.059,.107],washed,10);
    b.ring('z',x,4.683,z-.351,.108,.011,steel,12,4);
    b.link([x,4.683,z-.254],[x,4.683,z-.258],.056,coal,10);
  }
}

function cabDoor(b){
  for(const s of sides){
    b.box(-.399,.602,s*.033,.559,.443,.032,dark);
    b.end(s,-.399,.605,s*.051,.517,.401,s===1?pale:0x9aab9b,'rolled');
    b.end(s,-.399,.613,s*.057,.272,.139,white,s===1?'caution':'stencil');
    for(const x of [-.636,-.163])for(const y of [.433,.765])b.stud('z',s,x,y,s*.055,.014,washed);
    b.box(-.399,1.812,s*.038,.648,.031,.053,iron);
    b.box(-.399,.334,s*.038,.678,.032,.054,iron);
    b.box(-.397,1.087,s*.038,.562,.029,.041,washed);
  }
  for(const y of [.318,1.532]){
    b.box(-.09,y,.052,.159,.06,.044,washed);
    b.stud('z',1,-.123,y,.078,.017,steel);
  }
  b.drift('x',-.385,1.829,.039,.598,.077,.032,7);
}

// Mounting rails and stamped legends sit on the inclined instrument faces.
// Gauge glass, needles, lever, brake sleeve and their travel remain untouched.
function desk(b){
  const cs=Math.cos(.6),sn=Math.sin(.6);
  const pt=(x,row,d)=>[x,(x<0?2.9:2.97)+row*cs+d*sn,(x<0?-55.98:-55.92)-row*sn+d*cs];
  const bezel=(x,y,d,r,wire,colour,n)=>{
    const arc=[];
    for(let j=0;j<=n;j++){
      const a=Math.PI*2*j/n;
      arc.push(pt(x+r*Math.cos(a),y+r*Math.sin(a),d));
    }
    b.tube(arc,wire,colour,4);
  };
  const labels=['main','air','amp','volts'];
  for(const [i,x] of [.422,.674,.927,1.179,-.712,-.494].entries()){
    const assist=i>=4,r=assist?.072:.088,row=assist?.011:-.013;
    bezel(x,row,.051,r,.0065,0xb19768,18);
    for(const sign of sides){
      const dx=x+sign*(r+.013);
      b.link(pt(dx,row,.029),pt(dx,row,.041),.007,washed,6);
    }
    if(!assist){
      const l=x-.088,h=x+.088;
      b.quad(pt(l,-.149,.034),pt(h,-.149,.034),pt(h,-.122,.034),pt(l,-.122,.034),white,labels[i]);
    }
  }
  for(const [mid,w,h] of [[.765,1.29,.353],[-.88,1.06,.294]]){
    for(const s of sides){
      b.box(...pt(mid,s*(h*.5-.006),.034),w-.014,.012,.012,washed,-.6);
      for(const dx of [-1,1]){
        const x=mid+dx*(w*.5-.032),y=s*(h*.5-.035);
        b.link(pt(x,y,.027),pt(x,y,.043),.01,steel,6);
        b.link(pt(x-.005,y-.003,.043),pt(x+.005,y+.003,.043),.0016,coal,4);
      }
    }
  }
  for(let i=0;i<6;i++)bezel(.32+i*.17,.123,.047,.027,.0037,0x8d9185,10);
  for(const x of [.569,.768,.966,1.165]){
    b.ring('y',x,2.85,-55.618,.032,.004,washed,10,4);
    for(const s of sides)b.stud('y',1,x+s*.033,2.848,-55.58,.006,steel);
    b.box(x,2.84,-55.702,.079,.014,.016,iron);
  }
  b.box(.256,2.951,-55.623,.013,.026,.312,washed);
  b.box(.424,2.951,-55.623,.013,.026,.312,washed);
  for(const z of [-55.749,-55.485]){
    b.stud('y',1,.271,2.965,z,.008,steel);b.stud('y',1,.409,2.965,z,.008,steel);
  }
  for(const dx of [-1,1]){
    const x=.766+dx*.631;
    b.stud('y',1,x,2.834,-55.47,.01,washed);
  }
}

function cabInside(b){
  desk(b);
  // The upper panel, six gauge faces, action levers and schedule stay clear.
  for(const s of sides){
    const x=s>0?.8:-.85,z=s>0?-54.85:-55.05;
    const desk=s>0?-55.5:-55.62,box=s>0?.627:-.825;
    b.box(box,2.336,desk+.009,.774,.624,.039,dark);
    b.end(1,box,2.336,desk+.031,.724,.573,0x778f81,'metal');
    b.end(1,box,2.228,desk+.034,.565,.204,0xbcc5af,'vent');
    b.box(box-.22,2.519,desk+.04,.141,.039,.041,washed);
    b.end(1,box+.172,2.519,desk+.036,.206,.104,white,s>0?'caution':'radio');
    for(const dx of [-.339,.339])for(const y of [2.09,2.574])b.stud('z',1,box+dx,y,desk+.038,.012,steel);
    b.top(x,1.907,z-.297,.587,.531,0x767971,'tread');
    b.tube([[x-.177,2.334,z+.047],[x-.177,2.282,z+.209],[x-.174,2.369,z+.305],
      [x-.174,2.864,z+.354],[x-.136,2.925,z+.36],[x+.139,2.925,z+.36],
      [x+.176,2.864,z+.354],[x+.176,2.369,z+.305],[x+.177,2.282,z+.209],[x+.177,2.334,z+.047]],.016,washed);
    b.quad([x-.203,2.504,z+.257],[x+.203,2.504,z+.257],[x+.203,3.005,z+.32],[x-.203,3.005,z+.32],white,'leather');
    b.box(x,2.597,z+.328,.378,.066,.022,iron,.12);
    for(const dx of [-.142,.142])b.stud('z',1,x+dx,2.598,z+.344,.013,steel);
    b.box(x,2.335,z,.424,.059,.334,coal);
    b.ring('y',x,1.947,z,.195,.009,iron,16,4);
    b.side(-s,s*1.386,2.612,-54.736,1.512,.366,0x8f9d94,'metal');
    b.box(s*1.379,2.866,-54.762,.093,.051,1.661,washed);
    for(let i=0;i<4;i++){
      const zz=-55.701+i*.863;
      b.box(s*1.289,4.23,zz,.068,.104,.039,brass);
      b.stud('x',-s,s*1.25,4.231,zz,.013,steel);
      b.stud('x',-s,s*1.32,2.868,zz,.013,steel);
    }
    b.tube([[s*1.278,4.203,-52.894],[s*1.279,4.203,-55.806],
      [s*1.265,4.154,-55.883],[s*1.214,4.011,-55.951],[s*.863,4.011,-55.95]],.016,iron);
    b.box(s*1.35,3.881,-54.841,.085,.04,1.69,iron);
    b.link([s*1.364,3.101,-55.184],[s*1.364,3.411,-55.184],.015,brass);
    b.end(1,s*.694,4.249,-56.007,.894,.046,0x8b927b,'rolled');
    b.box(s*.704,3.995,-55.97,1.11,.029,.042,iron);
    b.end(1,s*1.222,4.229,-55.937,.092,.054,white,'caution');
  }
  b.end(1,-1.05,2.861,-55.618,.313,.091,white,'radio');
  b.end(1,.763,2.731,-55.491,.652,.099,0xbdbdad,'radio');
  b.end(1,0,2.218,-55.927,.383,.347,0x9fa698,'vent');
  b.box(0,2.528,-55.937,.301,.031,.034,washed);
  for(const x of [.127,1.4,-1.389,-.356])b.box(x,x>0?2.941:2.881,-55.883,.021,.317,.042,washed,-.6);
  b.box(.779,2.806,-55.423,1.29,.028,.031,washed);
  b.box(-.88,2.759,-55.566,1.062,.029,.03,washed);
  b.end(1,-1.196,3.34,-52.895,.302,.144,white,'caution');
  b.side(1,-.978,2.161,-53.39,.581,.242,0xb7c7be,'fuses');
  for(const z of [-53.746,-53.065]){
    b.box(-.968,3.112,z,.018,.945,.029,washed);
    for(let j=0;j<4;j++)b.stud('x',1,-.954,2.734+.246*j,z,.011,steel);
  }
  b.ring('y',0,4.239,-54.1,.15,.012,washed,14,5);
  for(const s of sides)b.tube([[s*.068,4.253,-54.216],[s*.067,4.178,-54.16],[s*.065,4.178,-54.045],[s*.068,4.253,-53.986]],.007,iron,4);
  // Braided jumper under the desk. Its loops stay below the radio and switch bank.
  b.tube([[-1.241,2.699,-55.601],[-1.192,2.652,-55.561],[-1.162,2.474,-55.561],
    [-1.118,2.442,-55.564],[-1.062,2.482,-55.562],[-1.019,2.67,-55.569]],.011,coal,5);
  for(const x of [-.161,.161])b.tube([[x,2.029,-55.98],[x,1.957,-55.896],[x,1.948,-55.694],
    [x*1.5,1.949,-55.608],[x*2.2,1.941,-55.608]],.022,brass);
}

function underframe(b,c){
  const middle=(c.z0+c.z1)*.5,L=c.z1-c.z0;
  for(const s of sides){
    // Channel flanges and air line below the floor. Skip the walking surface.
    b.box(s*1.559,1.419,middle,.078,.036,L-.076,iron);
    b.box(s*1.543,1.153,middle,.104,.038,L-.112,0x383e39);
    b.link([s*1.329,1.082,c.z0+.283],[s*1.329,1.082,c.z1-.297],.022,0x8b765b);
    for(let i=0;i<8;i++){
      const z=c.z0+.8+i*1.6;
      b.box(s*1.584,1.289,z,.049,.221,.159,0x636c5e);
      b.stud('x',s,s*1.615,1.243,z,.025,0xb6b3a0);
      b.stud('x',s,s*1.615,1.334,z,.025,washed);
      if(i%2===0)b.side(s,s*1.577,1.294,z+.351,.379,.103,0xdbc9a8,'reflector');
    }
    for(const zc of [c.z0+2.3,c.z1-2.3]){
      b.box(s*1.214,.903,zc,.127,.274,1.036,0x333937);
      b.box(s*1.294,.872,zc,.047,.117,.752,iron);
      for(const d of sides){
        const z=zc+.95*d;
        b.stud('x',s,s*1.24,.794,z,.086,washed);
        b.stud('x',s,s*1.244,.794,z,.045,0x413f37);
        b.link([s*1.247,.863,zc+d*.405],[s*1.214,1.087,z],.033,0x675949);
        b.box(s*1.327,1.129,z,.111,.137,.083,iron);
      }
    }
    b.box(s*1.354,1.095,middle,.274,.126,1.787,0x484d48);
    b.side(s,s*1.495,1.098,middle,.513,.083,washed,'load');
  }
}

function hopperSides(b,c){
  for(const s of sides){
    // A pressed side sheet between each upright. Preserve the inventory plate
    // and the painted warning stripes on both sides of the central opening.
    for(let i=0;i<10;i++){
      const z=c.z0+.6+1.3*i,x=s*1.611;
      b.box(x,2.044,z,.026,1.094,.047,0x99624c);
      b.box(s*1.616,1.589,z,.051,.148,.162,0x624834);
      b.box(s*1.613,2.526,z,.047,.094,.116,0x785645);
      for(const y of [1.585,2.526])b.stud('x',s,s*1.646,y,z,.025,0xab9783);
      if(i<9){
        const zc=z+.65;
        if(i!==3)b.side(s,s*1.553,2.034,zc,1.071,.843,i%3?0x93614b:0x855844,'rolled');
        b.box(s*1.566,1.638,zc,.047,.043,1.137,0x513d32);
        b.box(s*1.556,2.473,zc,.042,.033,1.154,rust);
        b.box(s*1.405,2.316,zc,.043,.053,.916,0x86553a);
        if(i%2)b.drift('z',s*1.484,2.723,zc,.884,.182,.04,8);
        if(i===1||i===7)b.side(s,s*1.564,1.927,zc,.419,.22,white,i===1?'caution':'load');
      }
    }
    for(let i=0;i<5;i++){
      const y=1.546+.204*i;
      b.tube([[s*1.549,y,c.z0+.201],[s*1.751,y,c.z0+.201],[s*1.751,y,c.z0+.517],[s*1.549,y,c.z0+.517]],.019,i===0?brass:washed,5);
    }
  }
}
function gondola(b,c){
  for(const s of sides){
    for(const end of sides){
      const z=end>0?c.z1:c.z0,x=s*1.032;
      b.box(x,1.717,z+end*.021,.721,.068,.057,0x463f36);
      b.box(x,2.489,z+end*.018,.711,.053,.05,0x845941);
      for(const delta of sides){
        const dx=x+delta*.289;
        b.box(dx,2.101,z+end*.021,.061,.906,.052,0x85553c);
        for(const y of [1.788,2.403])b.stud('z',end,dx,y,z+end*.052,.019,washed);
      }
      if(s>0||end<0)b.end(end,x,2.216,z+end*.013,.486,.219,white,s>0?'caution':'load');
      b.tube([[x-.193,2.021,z],[x-.191,2.022,z+.092*end],[x+.191,2.022,z+.092*end],[x+.193,2.021,z]],.019,washed);
      b.end(end,x,1.864,z+.016*end,.395,.084,0xd4c3a3,'reflector');
      b.drift('x',x,2.705,z-.074*end,.768,.179,.062,12);
    }
  }
}

function freight(b,c){
  for(const s of sides){
    for(let i=0;i<8;i++){
      const z=c.z0+.8+i*1.6;
      b.box(s*1.51,1.598,z,.13,.071,.151,washed);
      b.box(s*1.505,1.855,z,.118,.051,.114,iron);
      b.stud('x',-s,s*1.436,1.855,z,.018,steel);
      b.stud('x',-s,s*1.439,1.601,z,.019,iron);
      b.end(1,s*1.5,1.946,z+.06,.089,.095,white,'hazard');
      if(i!==7){
        b.link([s*1.5,1.845,z+.043],[s*1.5,1.786,z+.203],.024,washed,5);
        b.link([s*1.5,1.786,z+1.397],[s*1.5,1.845,z+1.557],.024,washed,5);
        if(i%2===0)b.drift('z',s*1.409,1.473,z+.726,1.215,.167,.037,12);
      }
    }
  }
  if(c.type==='rear'){
    b.end(1,-.9,1.579,23.217,.859,.091,0xa4ab90,'vent');
    b.end(1,-.9,1.995,23.217,.399,.083,0xe8d8b2,'reflector');
    b.side(1,-.337,1.815,22.485,.437,.218,white,'caution');
    b.box(-.9,2.095,22.505,1.127,.084,1.405,dark);
    b.box(-.9,2.129,22.505,1.142,.026,1.43,washed);
    for(const x of [-1.218,-.586]){
      b.box(x,1.968,23.271,.056,.082,.013,iron);
      b.stud('z',1,x,1.971,23.279,.012,brass);
      b.box(x,1.627,23.218,.065,.166,.03,washed);
    }
    for(const z of [21.957,22.941]){
      b.tube([[-.341,1.956,z],[-.266,1.965,z],[-.257,1.772,z],[-.341,1.767,z]],.016,iron);
      b.box(-.34,1.791,z-.096,.044,.618,.062,washed);
    }
    b.drift('x',-.851,2.192,23.092,.864,.253,.067,15);
    b.drift('z',-.491,2.191,22.361,.817,.19,.051,12);
  }
  for(const [x0,x1,z0,z1,h,tarp] of c.crates||[]){
    const x=(x0+x1)*.5,z=(z0+z1)*.5,w=x1-x0,y=1.45+h;
    const s=x<0?1:-1;
    for(const zz of [z0+.063,z1-.063]){
      b.box(x+s*(w*.5+.023),1.623,zz,.031,.264,.095,iron);
      b.stud('x',s,x+s*(w*.5+.041),1.697,zz,.018,steel);
    }
    b.side(s,x+s*(w*.5+.028),1.45+h*.381,z,.278,.137,white,'crate');
    b.end(1,x,1.45+h*.171,z1+.023,.237,.115,0xb9ae94,'crate');
    for(const dx of sides){
      const off=x+dx*w*.303;
      b.box(off,1.507,z1+(tarp?.052:.032),.086,.085,.022,iron);
      b.stud('z',1,off,1.509,z1+(tarp?.067:.047),.019,brass);
    }
    b.drift('x',x,y+(tarp?.077:.021),z1-.111,w*.756,.18,.051,9);
  }
}

export function trainFinish(cars,cab,scenery){
  isolated(()=>{
    for(const car of cars){
      if(car.type==='loco'){
        fitting(car.inner,'engine room',57,engine);
        fitting(car.inner,'cab exterior',44,cabOutside);
        if(!scenery){
          fitting(car.inner,'cab interior',14,cabInside);
          if(cab?.door)fitting(cab.door,'engine door',25,cabDoor);
        }
      }else{
        const side=fitting(car.inner,'sill '+car.idx,scenery?26:30,b=>{
          underframe(b,car);
          if(car.type==='gond')hopperSides(b,car);
        });
        side._workshopRail='side';
        if(car.type!=='gun'){
          const cargo=fitting(car.inner,'freight '+car.idx,scenery?17:22,
            b=>car.type==='gond'?gondola(b,car):freight(b,car));
          cargo._workshopRail='deck';
        }
      }
    }
  });
}
