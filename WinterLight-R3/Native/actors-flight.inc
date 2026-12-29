// Flight deck details follow the original helmet and radio IK. The raised
// cuff belongs to the forearm and the four fingertips follow the hand node.
function winterHarness(h,p){
  const {sin,cos,PI}=Math;
  const arc=(n,fn)=>Array.from({length:n+1},(_,j)=>fn(j/n));
  const soot=0x1d2426,cotton=0x364347,thread=0x756f58,trim=0x855037;
  const section=(t,y,r)=>p((r+.0024*sin(5*t))*sin(t),
    y+.0044*cos(3*t+y*8)-.005*cos(t),-.014-(r+.0021*sin(3*t+y))*cos(t));
  // The collar flares outward over a gathered weather seal.
  const collar=[[.149,.087],[.159,.118],[.174,.138],[.184,.141],[.193,.142],[.196,.144],
    [.21,.145],[.221,.143],[.229,.136],[.237,.117],[.243,.118],[.251,.095],[.25,.087]];
  for(let i=1;i<collar.length;i++){
    const [y,r]=collar[i-1],[z,R]=collar[i];
    const color=[soot,soot,0x273134,cotton,0x263337,0x283038,0x354040,0x415050,
      cotton,0x25292b,cotton,0x182024,soot][i];
    for(let j=0;j<36;j++){
      const a=TAU*j/36,b=TAU*(j+1)/36;
      const side=i<6?-.56:i<8?.06:.72;
      h.quad(section(a,y,r),section(b,y,r),section(b,z,R),section(a,z,R),color,'hardware',
        [sin(a),side,-cos(a)]);
    }
  }
  for(const [y,r,c] of [[.178,.141,soot],[.199,.146,0x596260],[.213,.146,soot],[.219,.145,0x646761]])
    h.pipe(arc(31,f=>section((f-.5)*3.6,y,r)),.00155,c,'hardware',5);
  for(const s of LR){
    const route=[[.09,.04,-.184],[.082,.079,-.177],[.082,.115,-.166],[.093,.144,-.153],[.129,.164,-.111],[.155,.173,-.059],[.157,.19,-.019]];
    for(const a of [0]){
      const pts=route.map(([x,y,z])=>p(s*(x+a),y,z+(a>.03?.011:0)));
      h.pipe(pts,.0035,trim,'hardware',5);
    }
    // Ribbed buckle and a loop returning to the inflatable vest.
    for(let i=0;i<8;i++)h.box(p((.109+i*.0057)*s,.077,-.213),[.0021,.006,.001],0x515343);
    h.pad(p(.108*s,.124,-.184),[.059,.022,.013],.004,0xa98d60);
    h.pad(p(.108*s,.125,-.191),[.043,.009,.005],.0027,0x34302a);
    for(let i=-1;i<=1;i++)h.box(p(.108*s+i*.011,.125,-.194),[.005,.004,.001],thread);
    h.pipe([p(.181*s,.147,-.064),p(.21*s,.185,-.043),p(.234*s,.172,-.06),p(.242*s,.133,-.072),
      p(.257*s,.097,-.084)],.0034,0x2e3d42,'hardware',6);
  }
  const wire=arc(48,f=>p(-.095-.107*f+.004*cos(f*12*PI),.159-.164*f+.004*sin(f*12*PI),-.146-.024*sin(f*PI)));
  h.pipe(wire,.0041,0x202626,'hardware',6);
  h.box(p(-.113,.127,-.162),[.015,.029,.018],0x535755);
  h.pipe([p(.044,.049,-.159),p(.031,.097,-.166),p(.016,.113,-.166),
    p(-.008,.106,-.159)],.0033,0x202828,'hardware',5);
  h.pad(p(-.007,.119,-.168),[.018,.025,.008],.004,0x535956);
  h.pad(p(-.006,.12,-.174),[.007,.015,.004],.0026,0x1e2326);
}
function winterHelmetHardware(h) {
  const {sin,cos}=Math;
  // Mic boom enters a sealed earpad and the locking tabs straddle the visor.
  for(const s of LR){
    const axis=times(X,s);
    h.tube([.155*s,.057,.0],[.161*s,.057,.0],.0171,0x252e32,'hardware',20,.0152);
    h.ring([.162*s,.057,.0],axis,.0124,.00155,0x717776,'hardware',16,4);
    h.tube([.162*s,.057,0],[.164*s,.057,0],.009,0x465152,'hardware',14);
    h.tube([.167*s,.057,-.008],[.167*s,.057,.008],.0023,0x191d1e,'hardware',6);
    h.pipe([[s*.077,.098,-.101],[s*.079,.083,-.085],[s*.083,.041,-.064],[s*.075,.012,-.054],
      [s*.055,-.029,-.056],[s*.041,-.041,-.068]],.007,0x212528,'hardware',9);
    h.pipe([[s*.081,.083,-.087],[s*.086,.041,-.068],[s*.079,.012,-.06],[s*.061,-.029,-.061]],.0017,
      0x636159,'hardware',5);
    const d=s*.054;
    h.pad([d,.135,-.145],[.028,.023,.009],.0056,0x182328);
    h.pad([d,.136,-.15],[.016,.011,.004],.0025,0x535e62);
    for(let i=-1;i<=1;i++)h.box([d+.0042*i,.135,-.1524],[.0017,.006,.0016],0x252d30);
    const tape=[[.014,.16,-.137],[.014,.185,-.124],[.014,.209,-.084],[.014,.224,-.022],
      [.014,.224,.022],[.014,.209,.084],[.014,.185,.124],[.014,.154,.141]];
    h.pipe(tape.map(([x,y,z])=>[x*s,y,z]),.00135,0x685d52,'hardware',5);
    // Stacked visor pivots and a flexible guard over the pivot cable.
    h.tube([.134*s,.113,-.046],[.145*s,.113,-.046],.0171,0x212c30,'hardware',18,.016);
    h.tube([.145*s,.113,-.046],[.146*s,.113,-.046],.0108,0x697275,'hardware',14);
    h.tube([.146*s,.113,-.046],[.148*s,.113,-.046],.0078,0x333839,'hardware',7);
    h.pipe([[s*.143,.109,-.045],[s*.153,.095,-.033],[s*.159,.08,-.018]],.0032,0x2e3334,'hardware',5);
  }
  h.pad([-.021,.012,-.156],[.043,.022,.007],.009,0x202528);
  for(let i=-3;i<=3;i++){
    const x=.017-.005*(i/3)**2;
    h.tube([-.021-x,.012+i*.00254,-.1607],[-.021+x,.012+i*.00254,-.1607],.00068,0x535d60,'hardware',5);
  }
  h.tube([-.117,.012,-.093],[-.113,.012,-.096],.0077,0x75726a,'hardware',10);
}
function winterAirSleeve(m,l,r,s,name){
  const lower=name==='forearm',color=lower?0x253033:0x303d44;
  if(lower){
    // Narrow fleece cuff, a cinched nylon band and two rows of stitching.
    const p=[0,l,0];
    m.lathe(p,Y,[[-.084,.05],[-.072,.059],[-.06,.061],[-.052,.059],[-.048,.062],[-.037,.063],
      [-.027,.062],[-.022,.058],[-.008,.06],[.001,.055],[.007,.048],[.007,.037],[.002,.027]],
      [nylon,nylon,0x28363c,0x1e2528,0x3d4b4e,color,0x233136,0x2c3536,0x212727,0x23292a,ink,ink],
      'cloth',22,0,TAU,true);
    for(const u of [-.044,-.029])m.ring([0,l+u,0],Y,.063,.0012,0x767668,'cloth',19,3);
    m.pad([.008,l-.036,-.063],[.036,.019,.006],.003,0x1f282b);
    m.pad([.008,l-.036,-.067],[.025,.011,.003],.002,0x808578);
    m.pipe([[.033,.089,-.06],[.035,.128,-.058],[.031,.16,-.056],[.023,.18,-.059],
       [.02,.207,-.056],[.015,.223,-.052]],.0025,0x415158,'cloth',5);
  }else{
    for(const i of [-1,1])m.pipe([[-.024,.019,i*.074],[-.056,.044,i*.061],
      [-.076,.075,i*.036],[-.078,.129,i*.019],[-.074,.144,i*.024]],.0022,0x3d4c51,'cloth',4);
    m.ring([0,l*.504,0],Y,r*.884,.0041,color,'cloth',18,5);
    m.ring([0,l*.491,0],Y,r*.905,.0013,0x887a58,'cloth',20,4);
  }
}
function winterAirHand(b){
  for(let i=0;i<4;i++){
    const z=-.034+i*.022,l=[.067,.079,.076,.059][i],u=.014+l*.47;
    b.ball([-.008,u,z*1.053],[.0114,.012,.011],0x374442,'cloth',9,6);
    b.ball([-.013,.026,z],[.008,.014,.009],0x4e5951,'cloth',9,6);
    b.pipe([[-.019,.013,z-.006],[-.018,u-.011,z*1.04-.006],[-.016,u+.005,z*1.07-.006],
      [-.005,u+.016,z*1.09-.006],[.014,.011+l*.903,z*1.126-.006]],.00106,0x777764,'cloth',5);
    b.tube([.017,.014+l*.90,z*1.13],[.031,.013+l,z*1.144],.0106,0x37413c,'cloth',9,.0098);
  }
  b.pipe([[-.033,-.034,-.018],[-.036,-.004,-.018],[-.035,.009,.003],[-.032,.006,.025]],.0018,0x796f5c,'cloth',5);
}
