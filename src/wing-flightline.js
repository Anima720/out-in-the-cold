// Close-up detail carried by the launch aircraft only. A conventional
// strike sortie retains its lightweight pilot and clean belly.
import { THREE as T, smooth } from './core.js';
import { Skin, mount, TAU, LR, X, Y, Z, add, mid, ink, seal, nickel, rim } from './airframe-kit.js';
import { stencil27 } from './wing-kit.js';

const orange=0xff932e,strap=0xb39f71,white=0xe1e6db,olive=0x4c5d50,blue=0x274566;

// A small directional surrogate for the deck reflected in the curved
// glass. Use the actual view vector so that the lamp row rolls across the
// visor as the pilot turns and across the canopy during the dolly.
function glass(kit){
  const visor=kit.own(new T.MeshStandardMaterial({vertexColors:true,roughness:.184,metalness:.41}));
  kit.mats.visor=visor;
  for(const mat of [visor,kit.mats.pane]){
    const bubble=mat===kit.mats.pane;
    mat.customProgramCacheKey=()=>bubble?'wing-launch-glass':'wing-pilot-glass';
    mat.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 eyeDir=normalize(vViewPosition);
        vec3 ray=inverseTransformDirection(reflect(-eyeDir,normal),viewMatrix);
        float rim=pow(1.-clamp(abs(dot(normal,eyeDir)),0.,1.),2.);
        float glint=exp(-42.*abs(ray.y-.122+.074*ray.z));
        float lamp=pow(max(0.,cos(52.*ray.z+13.*ray.x)),8.)*glint;
        float wash=pow(max(0.,dot(ray,normalize(vec3(.23,.266,-.94)))),48.);
        outgoingLight+=vec3(.23,.54,.75)*(.017+.65*rim+.49*wash);
        outgoingLight+=vec3(.798,.586,.327)*lamp*${bubble?'.617':'1.282'};
        outgoingLight+=vec3(.202,.459,.638)*glint*${bubble?'.217':'.492'};
        ${bubble?'diffuseColor.a+=.379*rim+.125*wash;':'outgoingLight+=vec3(.013,.047,.066)*smoothstep(-.4,.2,ray.y);'}
        #include <opaque_fragment>
      `);
    };
  }
}

export function launchPilot(kit,root,b){
  glass(kit);
  const p=(x,y,z)=>[x,1.192+y,-4.99+z];
  // Seat rails, shoulder harness, instrument shroud and two backlit displays.
  b.pad(p(0,-.194,.232),[.556,.79,.164],.061,ink);
  b.pad(p(0,.077,.191),[.439,.336,.182],.051,seal);
  b.ball(p(0,-.339,-.024),[.283,.235,.201],olive,'coat',13,8);
  for(const s of LR){
    b.tube(p(s*.236,-.39,.308),p(s*.236,.187,.308),.022,rim,'metal');
    b.pad(p(s*.231,-.315,-.523),[.182,.175,.044],.025,seal);
    b.box(p(s*.231,-.315,-.498),[.15,.129,.01],0x368f77,'lit');
    for(let j=0;j<4;j++)b.box(p(s*.232,-.346+j*.021,-.492),[.1-.011*j,.006,.004],0x84cd91,'lit');
    b.tube(p(s*.23,-.246,.026),p(s*.257,-.393,-.252),.091,olive,'coat',11,.069);
    b.tube(p(s*.259,-.394,-.252),p(s*.158,-.347,-.41),.066,olive,'coat',10,.053);
    b.ball(p(s*.18,-.21,-.001),[.104,.095,.152],olive);
    b.pipe([p(s*.148,-.31,.2),p(s*.151,-.137,.022),p(s*.138,-.164,-.113),
      p(s*.082,-.357,-.209)],.033,strap,'coat',6);
    b.box(p(s*.102,-.28,-.186),[.069,.056,.03],nickel,'metal',[-.38,0,0]);
    b.tube(p(s*.226,-.141,.204),p(s*.193,.087,.176),.013,orange);
    b.tube(p(s*.178,.192,.178),p(s*.131,.235,.181),.014,orange);
    b.pipe([p(s*.42,-.38,-.08),p(s*.419,-.187,.046),p(s*.317,.055,.373),p(s*.246,.057,.391)],.018,rim);
    b.box(p(s*.237,.054,.37),[.041,.071,.131],seal);
    for(let j=0;j<4;j++){
      b.tube(p(s*.241,-.127+j*.053,.361),p(s*.298,-.127+j*.053,.361),.012,nickel,'metal',6);
    }
    b.box(p(s*.479,-.338,-.355),[.049,.079,.251],ink);
    b.box(p(s*.501,-.318,-.355),[.012,.026,.167],orange);
    b.box(p(s*.493,-.329,-.867),[.036,.064,.198],seal);
    b.box(p(s*.489,-.311,-.872),[.057,.031,.111],0x3a9f82,'lit');
    b.pipe([p(s*.421,-.284,-.727),p(s*.33,-.187,-.61),p(s*.26,-.183,-.626)],.016,rim);
    b.box(p(s*.283,-.164,-.612),[.101,.132,.117],ink);
    for(let j=0;j<4;j++)b.box(p(s*.336,-.192+.023*j,-.616),[.009,.009,.073],j===2?0x47c99e:rim,j===2?'lit':'metal');
    b.tube(p(s*.574,-.439,-.277),p(s*.579,-.415,.469),.022,0x9eafac,'metal',7);
    b.box(p(s*.583,-.411,.132),[.043,.058,.16],seal);
    b.box(p(s*.612,-.411,.132),[.013,.022,.116],orange);
    for(let j=0;j<12;j++){
      const u=j/12;
      b.ball(p(s*(.59+.019*Math.sin(Math.PI*u)),-.365+.052*u,-.389+1.322*u),.01,nickel,'metal',5,3);
    }
  }
  b.tube(p(0,-.386,-.22),p(0,-.283,-.424),.03,ink);
  // Helmet, padded cheek plates, smoked visor and the oxygen demand valve.
  const head=mount(root,'flight lead • visor',p(0,0,0)),h=new Skin();
  h.ball([0,-.036,.006],[.152,.19,.164],seal,'coat',18,11);
  h.ball([0,.038,.013],[.173,.18,.186],white,'coat',32,19);
  h.ball([0,.026,-.084],[.177,.118,.152],ink,'coat',18,11);
  h.ball([0,.029,-.106],[.171,.1,.143],0x133844,'visor',32,17);
  h.pipe([[-.157,.084,-.142],[-.113,.116,-.167],[0,.132,-.193],[.113,.116,-.167],[.157,.084,-.142]],.009,ink);
  h.ball([0,-.076,-.171],[.098,.087,.088],0x3d504d,'coat',16,8);
  h.tube([0,-.088,-.232],[0,-.099,-.271],.045,ink,'metal',12,.038);
  h.ring([0,-.099,-.271],Z,.031,.006,rim,'coat',12);
  for(let j=-2;j<=2;j++)h.box([j*.009,-.099,-.272],[.004,.035,.005],rim);
  h.pipe([[0,-.139,-.213],[.051,-.231,-.304],[.174,-.336,-.283],[.187,-.396,-.139]],.026,ink);
  for(let i=0;i<10;i++){
    const a=.1*i;
    h.ball([.051+.123*a,-.231-.105*a,-.304+.021*a],.028,rim,'coat',7,4);
  }
  for(const s of LR){
    h.tube([s*.119,-.004,0],[s*.183,-.004,0],.087,ink,'coat',14);
    h.tube([s*.178,-.004,0],[s*.19,-.004,0],.074,white,'coat',13);
    h.tube([s*.139,-.013,-.094],[s*.078,-.092,-.196],.014,rim);
    h.pipe([[s*.146,-.042,-.071],[s*.104,-.115,-.141],[s*.054,-.137,-.202]],.009,0x788071);
    h.box([s*.111,-.092,-.146],[.024,.026,.038],nickel,'metal',[.771,0,0]);
    h.pipe([[s*.049,.206,.034],[s*.05,.205,-.029],[s*.044,.164,-.11],[s*.046,.121,-.156]],.011,orange);
    h.tube([s*.122,.15,.013],[s*.165,.094,.019],.018,blue);
    stencil27(h,[s*.192,0,0],[0,0,-s],Y,.074,blue);
    h.box([s*.155,.054,-.141],[.032,.034,.055],rim);
    h.ball([s*.171,.06,-.139],.011,nickel,'metal',7,4);
    h.tube([s*.114,.116,-.114],[s*.087,.143,-.128],.009,seal);
    h.ball([s*.087,.143,-.128],.009,nickel,'metal',6,4);
    h.tube([s*.148,.079,-.117],[s*.148,.032,-.115],.012,rim);
    for(let j=0;j<3;j++)h.tube([s*(.046+j*.013),-.096,-.226],[s*(.046+j*.013),-.067,-.236],.003,seal,'coat',5);
  }
  kit.finish(h,head);
  return t=>{
    const turn=smooth((t-6.72)/.93)-smooth((t-8.474)/.81);
    const nod=smooth((t-7.629)/.316)-smooth((t-7.945)/.344);
    head.rotation.set(-.045-.097*turn-.159*nod+.071*smooth((t-13.8)/.47),-.741*turn,-.063*turn,'YXZ');
  };
}

export function launchGear(b,wheels,bar){
  // Two split rims and pressure stems, twin brake lines, oleo and scissor.
  for(const s of LR){
    const w=[s*.12,0,0],hub=add(w,X,s*.097);
    wheels.ring(add(w,X,s*.076),X,.193,.004,0x3b4141,'rubber',26);
    wheels.ring(hub,X,.129,.014,nickel,'metal',20);
    wheels.tube(hub,add(hub,X,s*.03),.067,seal,'metal',12);
    wheels.tube(add(hub,X,s*.03),add(hub,X,s*.042),.046,nickel,'metal',12);
    for(let j=0;j<8;j++){
      const a=TAU*j/8;
      wheels.ball(add(hub,[0,.101*Math.sin(a),.101*Math.cos(a)]),.016,ink,'metal',7,4);
    }
    for(const x of [-.029,0,.029]){
      wheels.ring(add(w,X,x),X,x===0 ? .29 : .284,.004,0x353b3a,'rubber',25);
    }
    b.pipe([[s*.086,-.151,.054],[s*.102,-.582,.056],[s*.117,-.815,.122],[s*.079,-1.061,.087]],.013,seal);
    b.pipe([[s*.051,-.52,-.072],[s*.083,-.727,-.204],[s*.061,-.951,-.06]],.021,rim,'metal',6);
    b.ball([s*.082,-.727,-.204],.032,nickel,'metal');
    bar.tube([s*.045,.009,0],[s*.035,-.277,-.983],.012,seal,'metal',6);
    bar.tube([s*.047,-.29,-.996],[s*.064,-.29,-.996],.046,nickel,'metal',10);
  }
  for(const y of [-.228,-.578,-.872])b.tube([0,y,0],[0,y+.042,0],y<-.8 ? .089 : .115,seal,'metal',14);
  b.pad([-.128,-.342,-.098],[.138,.28,.165],.021,ink);
  for(const [i,c] of [0xf23b20,0xffca37,0x4dff94].entries()){
    const y=-.27-.074*i;
    b.tube([-.131,y,-.181],[-.131,y,-.201],.032,rim,'metal',12);
    b.tube([-.131,y,-.202],[-.131,y,-.21],.023,c,'lit',10);
  }
  b.box([.204,-.441,.018],[.012,.39,.242],white);
  stencil27(b,[.214,-.376,.016],[0,0,-1],Y,.153,blue);
  for(let j=0;j<3;j++)b.box([.213,-.499-.018*j,.022],[.008,.008,.164-.021*j],seal);
  const pin=[0,0,0],hinge=[0,-.304,-1.04];
  bar.tube(pin,hinge,.046,nickel,'metal',14);
  for(const u of [.29,.67,.88]){
    bar.tube(mid(pin,hinge,u),mid(pin,hinge,u+.031),.051,orange,'metal',14);
  }
}

// Airbrake hinges, inspection hatches and dorsal formation strips follow
// the same elliptical stations as the fuselage, including its rear taper.
export function dorsalPanels(b){
  const stations=[[-2.836,.084,1.114,.862],[-1.44,.014,1.322,.964],[1.57,-.032,1.552,.98],
    [3.562,-.012,1.45,.756],[5.538,.041,1.312,.48],[6.666,.129,.756,.294]];
  const pt=(x,z,offset=.009)=>{
    let j=1;
    while(j<stations.length-1&&stations[j][0]<z)j++;
    const a=stations[j-1],d=stations[j],v=(z-a[0])/(d[0]-a[0]);
    const y=([,center,w,h])=>center+h*Math.sqrt(Math.max(0,1-(x/w)**2));
    return [x,y(a)+(y(d)-y(a))*v+offset,z];
  };
  const line=(a,d,z,h,r=.011,c=rim)=>b.tube(pt(a,z),pt(d,h),r,c,'coat',5);
  for(const z of [-1.44,.13,1.57,3.562,5.538]){
    const curve=[];
    for(let j=-6;j<=6;j++)curve.push(pt(j*.137,z));
    b.pipe(curve,.012,rim,'coat',4);
  }
  for(const s of LR){
    const x=s*.49;
    b.pipe([pt(x,-2.66),pt(x,-1.44),pt(x,1.57),pt(x,3.562),pt(x,5.53),pt(s*.317,6.47)],.012,0x627682,'coat',5);
    line(s*.69,s*.69,-1.348,-.177,.018);
    for(let j=0;j<5;j++)line(s*.178,s*.407,.301+.154*j,.404+.154*j,.024,0x394d56);
    for(const z of [1.653,3.336,5.459]){
      b.box(pt(s*.312,z),[.141,.045,.109],0x637881,'metal');
      b.ball(pt(s*.312,z,.038),.023,nickel,'metal',6,4);
    }
    line(s*.31,s*.308,3.782,5.092,.029,seal);
    b.tube(pt(s*.309,3.813,.034),pt(s*.308,5.058,.034),.013,0x57a9a0,'lit',5);
    for(const z of [1.177,2.319,2.927]){
      b.box([s*4.013,.219,z],[.332,.038,.098],0x697f88);
      b.box([s*4.011,.243,z],[.217,.011,.052],0x485c64);
    }
    b.pipe([[s*2.17,.268,-1.19],[s*3.449,.241,.026],[s*4.512,.183,.999]],.016,0x526871,'coat',5);
    b.pipe([[s*2.138,.248,2.331],[s*3.745,.21,2.725],[s*4.624,.173,2.939]],.014,0x546a78,'coat',5);
    b.tube([s*2.276,-.072,5.708],[s*4.284,-.294,6.973],.022,0x677c87,'coat',5);
    b.tube([s*1.231,.485,5.883],[s*1.225,.486,6.059],.041,rim,'metal',7);
  }
  b.pad(pt(0,-.634),[.521,.051,.619],.041,0x778d9a);
  b.ring(pt(0,-.63,.034),Y,.153,.018,rim,'metal',14);
  b.box(pt(0,-.632,.043),[.19,.025,.054],seal);
  b.pipe([pt(-.358,1.884),pt(.358,1.884),pt(.358,3.06),pt(-.358,3.06),pt(-.358,1.884)],.012,0x687c87,'coat',5);
  b.tube(pt(0,2.153),pt(0,2.739),.081,0x677f8d,'coat',8,.036);
  b.tube(pt(0,2.246,.067),pt(0,2.371,.347),.044,seal,'coat',7,.02);
}
