// Details on the original concrete sheds. Each additional draw uses the
// same material as the large processing buildings, including the frost.
import { mulberry32,smooth } from './core.js';
import { Fabrication,ice,glazing,sheet,lantern,cast } from './mill-skin.js';
import { sheds } from './depot-ground.js';

const pale=0xaca997,iron=0x4e595b,coal=0x2c3436,steel=0x85908e;
const oxide=0x86422c,brass=0xbf8939,glow=0xffc881,snow=0xdeedf5;
const signs=[-1,1],cladding=[0x467577,0xa14935,0x455c6a,0x84704f];

function shutter(b,x,y,z,d,side,paint){
  const panel=(a,h,u,thick,t,w,c,s)=>b.box(x+side*a,y+h,z+u,thick,t,w,c,s);
  const span=Math.min(4.72,d-.98);
  // A centre overlap and two hooks in a travelling trolley. Avoid
  // drawing a second flat door at the same depth as the original.
  panel(.086,1.39,0,.047,2.77,.094,coal);
  panel(.19,2.762,0,.25,.08,span+.385,iron);
  for(const s of signs){
    const u=s*span*.246;
    panel(.065,2.304,u,.078,.532,span*.452,paint,sheet);
    panel(.107,2.282,u,.042,.348,span*.412,coal);
    panel(.137,2.282,u,.029,.238,span*.397,0x294350,glazing);
    for(let i=-2;i<=2;i++)
      panel(.163,2.275,u+i*span*.078,.027,.298,.035,iron);
    panel(.137,2.099,u,.091,.038,span*.432,pale);
    for(const h of [.371,1.923]){
      panel(.091,h,u,.074,.094,span*.482,paint);
      for(let i=-2;i<=2;i++)panel(.143,h,u+i*span*.103,.049,.036,.036,steel);
    }
    for(const k of signs){
      const a=u+k*.691;
      panel(.143,2.65,a,.067,.324,.13,oxide);
      panel(.178,2.58,a,.045,.075,.083,pale);
      panel(.211,2.719,a,.084,.136,.168,coal);
    }
    panel(.129,1.237,s*.139,.055,.461,.143,iron);
    panel(.209,1.228,s*.142,.061,.302,.052,brass);
    for(const j of signs)panel(.177,1.228+j*.15,s*.142,.09,.041,.053,brass);
    for(let j=0;j<7;j++)panel(.168,.504+j*.208,s*(span*.5+.06),.047,.106,.113,j%2?coal:brass);
    // Boxed flashings over each wheel carriage.
    panel(.167,2.967,s*(span*.5+.164),.27,.226,.083,oxide);
    panel(.116,3.332,s*1.298,.179,.327,.144,iron);
    panel(.177,3.336,s*1.298,.13,.213,.107,brass);
  }
  // Shielded loading lamp. Project the diffuser past the number board.
  panel(.298,3.808,0,.692,.092,1.706,iron);
  panel(.297,3.881,0,.703,.064,1.711,snow,ice);
  panel(.469,3.709,0,.261,.118,1.49,coal);
  panel(.469,3.642,0,.208,.048,1.386,0xd3eaff,lantern);
  for(const s of signs)panel(.283,3.719,s*.756,.534,.141,.055,oxide);
  panel(.173,1.167,0,.126,.066,.59,coal);
  panel(.255,1.157,0,.083,.127,.117,brass);
  panel(.091,.137,0,.105,.217,span,iron);
}

function front(b,x,y,z,w,h,paint,rng){
  const pos=x-w*.2;
  // Suspended door canopy. Three sides of a small junction box carry
  // enamel; its conduit disappears underneath the folded gutter.
  b.box(pos,y+2.61,z+.362,1.844,.105,.824,paint,sheet);
  b.box(pos,y+2.685,z+.371,1.853,.083,.832,snow,ice);
  b.box(pos,y+2.532,z+.768,1.857,.117,.052,iron);
  b.box(pos,y+2.43,z+.259,.467,.101,.232,iron);
  b.box(pos,y+2.36,z+.261,.401,.087,.183,glow,lantern);
  for(const s of signs){
    b.beam([pos+s*.739,y+2.137,z+.031],[pos+s*.739,y+2.588,z+.723],.071,iron);
    b.box(pos+s*.623,y+1.093,z+.092,.083,2.257,.086,paint);
    b.box(pos+s*.522,y+1.063,z+.126,.031,2.044,.035,steel);
  }
  for(const t of [.319,1.036,1.86]){
    b.box(pos-.496,y+t,z+.124,.188,.079,.059,iron);
    b.cylinder(pos-.539,y+t,z+.155,.028,.028,.127,pale,0,8);
  }
  b.box(pos,y+.167,z+.117,1.067,.22,.047,iron);
  b.box(pos+.403,y+1.124,z+.139,.097,.308,.068,coal);
  b.box(pos+.334,y+1.165,z+.202,.186,.031,.049,pale);
  // Narrow glazed strips, weather bars and angle iron below the sill.
  for(const ox of [w*.12,w*.32]){
    const u=x+ox;
    b.box(u,y+1.753,z+.016,1.081,.861,.114,coal);
    b.box(u,y+1.753,z+.079,.98,.764,.037,0x354952,glazing);
    b.box(u,y+1.801,z+.115,.984,.049,.043,iron);
    for(let i=-2;i<=2;i++)b.box(u+i*.243,y+1.757,z+.114,.034,.81,.048,paint);
    b.box(u,y+1.309,z+.121,1.165,.098,.278,iron);
    b.box(u,y+1.382,z+.152,1.144,.068,.278,snow,ice);
    b.box(u,y+2.202,z+.135,1.171,.104,.287,paint);
    b.box(u,y+2.278,z+.16,1.152,.052,.269,snow,ice);
    for(const dir of signs)b.beam([u+.393*dir,y+1.159,z+.013],[u+.393*dir,y+1.291,z+.221],.046,steel);
    for(let j=0;j<11;j++){
      const a=rng()**2*.224+.039;
      b.cylinder(u+(rng()-.5)*1.09,y+1.281-a/2,z+.251,.017+.023*rng(),.002,a,snow,ice,5);
    }
  }
  const m=x-.503*w+1.04;
  b.box(m,y+1.59,z+.107,.589,.704,.231,coal);
  b.box(m,y+1.593,z+.241,.544,.664,.061,paint);
  b.box(m,y+1.988,z+.123,.658,.121,.363,snow,ice);
  for(let i=0;i<5;i++)b.box(m-.048,y+1.379+i*.047,z+.278,.319,.019,.032,iron);
  b.box(m-.025,y+1.762,z+.284,.283,.074,.039,pale);
  b.box(m+.211,y+1.651,z+.294,.039,.155,.054,brass);
  for(const s of signs){
    const a=m+s*.12;
    b.cylinder(a,y+2.568,z+.07,.031,.031,1.287,s===1?iron:oxide,0,8);
    b.cylinder(a,y+.631,z+.07,.036,.036,1.296,coal,0,8);
  }
  b.box(x,y+3.217,z+.072,w-.119,.135,.112,paint);
  for(let i=-3;i<=3;i++)b.box(x+w*i*.131,y+3.213,z+.107,.053,.203,.087,steel);
  const l=x+w*.5+.08;
  for(let t=.493;t<h;t+=.938)b.box(l-.016,y+t,z+.067,.184,.047,.228,iron);
  b.rod([l,y+.186,z+.076],[l,y+.098,z+.347],.063,oxide);
}

function roof(b,x,top,z,w,d,paint,rng){
  const alongX=w>=d,L=alongX?w:d,D=alongX?d:w;
  const rise=D*.18+.4;
  const box=(a,y,t,l,h,v,c,k)=>b.box(x+(alongX?a:t),top+y,z+(alongX?t:a),
      alongX?l:v,h,alongX?v:l,c,k);
  const icicle=(a,y,t,rad,len)=>b.cylinder(x+(alongX?a:t),top+y-len*.5,z+(alongX?t:a),
    rad,.002,len,snow,ice,5);
  box(0,rise+.173,0,L+.613,.083,.216,snow,ice);
  const eave=D*.5+.266;
  for(const s of signs){
    box(0,-.047,s*eave,L+.645,.181,.175,iron);
    box(0,.044,s*(eave+.013),L+.643,.059,.157,snow,ice);
    box(0,-.179,s*eave,L+.568,.075,.113,paint);
    for(let i=0;i<8;i++)box((i-3.5)*(L+.31)/7,-.126,s*(eave-.128),.076,.159,.424,steel);
    // Angled bargeboards at the gable ends, tied into the eaves.
    for(const side of signs){
      const a=(L*.5+.247)*side,t=eave*s;
      const u=[x+(alongX?a:0),top+rise+.067,z+(alongX?0:a)];
      b.beam(u,[x+(alongX?a:t),top-.052,z+(alongX?t:a)],.159,paint,.176);
    }
    for(let i=0;i<41;i++){
      const a=(rng()-.5)*(L+.522),thick=.012+rng()*.039;
      icicle(a,-.182,s*(eave+.014),thick,.071+thick*7.61*rng());
    }
  }
  if(alongX)for(const s of signs){
    const u=x+(L*.5+.063)*s;
    b.box(u,top+.526,z,.136,.661,1.299,coal);
    for(let j=0;j<7;j++)b.box(u+s*.074,top+.294+j*.08,z,.133,.043,1.192,steel);
    b.box(u+s*.074,top+.886,z,.243,.091,1.416,paint);
    b.box(u+s*.087,top+.96,z,.237,.063,1.42,snow,ice);
  }
  b.cylinder(x+w*.25,top+2.029,z-d*.15,.107,.22,.118,snow,ice,12);
}

function serviceWall(b,x,y,z,w,h,paint){
  for(const s of signs){
    const u=x+w*.263*s;
    b.box(u,y+2.279,z-.077,2.148,1.11,.211,coal);
    b.box(u,y+2.271,z-.19,2.049,.994,.069,iron);
    for(let j=-4;j<=4;j++)
      b.box(u,y+2.276+j*.105,z-.227,1.972,.046,.133,steel);
    b.box(u,y+2.887,z-.131,2.307,.127,.334,paint);
    b.box(u,y+2.986,z-.138,2.316,.078,.335,snow,ice);
  }
  for(const dh of [.863,1.108]){
    b.rod([x-w*.41,y+dh,z-.187],[x+w*.41,y+dh,z-.187],.083,dh<1?oxide:steel);
    for(const s of signs)b.rod([x+w*.41*s,y+dh,z-.187],[x+w*.41*s,y+dh,z+.03],.093,iron);
  }
  for(let i=-2;i<=2;i++){
    const l=x+i*w*.177;
    b.box(l,y+.954,z-.202,.106,.583,.192,iron);
    b.box(l,y+.789,z-.101,.096,.084,.198,pale);
  }
  b.box(x,y+h-.192,z-.093,w+.056,.174,.112,paint);
}

export function storageSheds(group,mat,ground){
  const rng=mulberry32(7010);
  for(let index=0;index<sheds.length;index++){
    const [x,z,w,d,h]=sheds[index],side=-Math.sign(x);
    const y=ground(x-w/2,z-d/2,x+w/2,z+d/2);
    const paint=cladding[index],b=new Fabrication();
    roof(b,x,y+h,z,w,d,paint,rng);
    front(b,x,y,z+d*.5,w,h,paint,rng);
    shutter(b,x+side*w*.5,y,z,d,side,paint);
    serviceWall(b,x,y,z-d*.5,w,h,paint);
    // Guard both exposed corners, including the face seen from the rails.
    for(const s of signs)for(const k of signs){
      b.box(x+s*(w*.5-.043),y+h*.49,z+k*(d*.5-.04),.184,h,.177,paint);
      b.box(x+s*(w*.5-.047),y+.234,z+k*(d*.5-.041),.261,.602,.254,0x757674,cast);
    }
    b.finish(group,'warehouse 0'+(index+1),mat);
  }
}

// Once the winding hall has dropped out of range, its pair of work
// lights can serve the sidings. Cut the power before moving a source.
// This keeps the shadow, depth and colour passes on the same light count.
export function depotLamps(bank,ground,restore){
  const sites=sheds.map(([x,z,w,d])=>{
    const y=ground(x-w/2,z-d/2,x+w/2,z+d/2),s=-Math.sign(x);
    return [
      [x-.2*w,y+2.251,z+d*.5+.418,0xffb464,9.8,4.83],
      [x+s*(w*.5+.815),y+3.385,z,0xbadfff,15.4,6.34]
    ];
  });
  // Less than half the minimum separation of equivalent sockets.
  // The changeover is dark even on a diagonal between warehouses 3 and 4.
  const range=13.4;
  let outside=false;
  return (p)=>{
    if(p.z>=-11.3){
      if(outside)restore();
      outside=false;return;
    }
    outside=true;
    if(p.z>-17.5){
      restore();
      const fade=smooth((p.z+17.5)/6.2);
      bank[1].intensity*=fade;bank[2].intensity*=fade;return;
    }
    for(let i=0;i<2;i++){
      let nearest=null,r2=range*range;
      for(const pair of sites){
        const a=pair[i],d=(p.x-a[0])**2+(p.z-a[2])**2;
        if(d<r2){nearest=a;r2=d;}
      }
      const light=bank[i+1];
      if(!nearest){light.intensity=0;continue;}
      light.position.set(nearest[0],nearest[1],nearest[2]);
      light.color.setHex(nearest[3]);
      light.distance=nearest[5];
      light.intensity=nearest[4]*smooth((range-Math.sqrt(r2))/4.7)*smooth((-p.z-17.5)/4.6);
    }
  };
}
