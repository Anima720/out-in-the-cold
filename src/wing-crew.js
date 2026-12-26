import { THREE as T, smooth } from './core.js';
import { Skin, mount, LR, X, Y, Z, add, mid, ink, seal, rim, nickel } from './airframe-kit.js';
import { stencil27 } from './wing-kit.js';
import { launch } from './wing-timing.js';

const tape=0xe0e0bf,olive=0x455145,cloth=0x36443b;
const vertical=new T.Vector3(0,1,0),axis=new T.Vector3();

function flightDeckHelmet(b,color){
  b.ball([0,-.069,.024],[.105,.115,.126],0x4d362f);
  b.ball([0,.037,0],[.142,.149,.16],color,'coat',14,8);
  b.ball([0,-.011,.098],[.135,.075,.092],ink,'coat',14,8);
  b.ball([0,-.014,.116],[.124,.056,.084],0x254657,'metal',14,6);
  b.ball([0,-.092,.104],[.096,.079,.065],seal);
  b.tube([-.129,.073,.136],[.129,.073,.136],.019,color);
  b.pipe([[-.113,.104,-.047],[0,.126,-.111],[.113,.104,-.047]],.011,tape);
  b.box([0,.061,-.151],[.151,.036,.015],tape);
  for(const s of LR){
    b.tube([s*.109,-.022,-.021],[s*.164,-.022,-.021],.084,ink,'coat',10);
    b.tube([s*.164,-.022,-.021],[s*.178,-.022,-.021],.067,cloth,'coat',10);
    b.pipe([[s*.169,-.041,-.031],[s*.145,.101,-.024],[s*.09,.165,-.016],[0,.177,-.007]],.012,rim);
    b.tube([s*.096,.027,-.121],[s*.144,.02,.056],.014,ink);
    b.tube([s*.106,.101,.064],[s*.064,.172,.063],.013,tape);
  }
  b.pipe([[.167,-.053,.014],[.155,-.085,.179],[.023,-.097,.196]],.008,ink);
  b.ball([.026,-.096,.196],[.031,.013,.014],seal);
}

function trousers(b,director,hip){
  for(const s of LR){
    const knee=director?(s<0?[-.211,.146,.116]:[.246,.468,.372]):[s*.153,.472,.124*s];
    const boot=director?(s<0?[-.237,.129,-.326]:[.273,.121,.369]):[s*.224,.119,.162*s];
    const seat=[s*.119,hip,.016];
    b.tube(seat,knee,.131,olive,'coat',10,.099);
    b.tube(knee,boot,.1,cloth,'coat',9,.077);
    b.ball(knee,[.106,.119,.106],ink);
    b.ball(add(knee,Z,.072),[.093,.091,.051],cloth);
    b.tube(mid(knee,boot,.39),mid(knee,boot,.51),.097,0x67726a);
    b.tube(mid(knee,boot,.68),mid(knee,boot,.83),.089,olive);
    b.pad(add(mid(seat,knee,.49),X,s*.096),[.085,.163,.186],.027,cloth);
    b.box(add(mid(seat,knee,.425),X,s*.126),[.043,.059,.192],olive);
    b.tube(mid(knee,boot,.76),boot,.085,ink);
    b.pad(add(boot,[0,-.024,.049]),[.161,.155,.327],.048,ink);
    b.box(add(boot,[0,-.095,.053]),[.166,.041,.325],0x0d1316);
    for(let j=0;j<3;j++)b.box(add(boot,[0,.011+j*.024,.084]),[.096,.009,.045],cloth);
  }
}

function floatVest(b,c,director){
  b.lathe([0,0,0],Y,[[-.106,.156,.114],[.021,.192,.147],[.064,.201,.156],[.239,.221,.144],
    [.358,.233,.155],[.441,.238,.149],[.497,.123,.087]], [olive,ink,c,c,c,c],'coat',14);
  b.ball([0,.502,.021],[.093,.11,.094],seal);
  b.box([0,.236,-.145],[.361,.043,.033],tape);
  b.box([0,.363,-.157],[.201,.121,.022],0x243646);
  if(director)stencil27(b,[0,.367,-.171],[-1,0,0],Y,.095,tape);
  b.pad([-.196,.119,-.079],[.075,.16,.099],.013,seal);
  b.tube([-.211,.164,-.113],[-.257,.337,-.149],.007,ink);
  b.pipe([[-.187,.135,-.121],[-.208,.372,-.158],[-.152,.5,-.092],[-.129,.588,-.041]],.008,ink);
  for(const s of LR){
    b.pipe([[s*.121,.137,-.139],[s*.16,.404,-.127],[s*.142,.48,-.067],
      [s*.146,.478,.082],[s*.133,.373,.145],[s*.093,.133,.144]],.022,tape);
    b.box([s*.117,.226,.144],[.079,.059,.031],seal);
    b.pad([s*.129,.122,.112],[.122,.135,.093],.014,cloth);
    b.ball([s*.23,.413,.005],[.085,.093,.092],c);
  }
}

// The upper arm and forearm are independently posed, keeping the elbow
// folded when a glowing baton crosses the body or sweeps towards the bow.
function signalArm(kit,body,s,c,director){
  const shoulder=mount(body,'signal shoulder',[s*.226,.412,.012]);
  const elbow=mount(body,'signal wand',[s*.226,.412,.012]);
  const b=new Skin(),f=new Skin();
  b.lathe([0,0,0],Y,[[0,.078],[.061,.089],[.17,.077],[.214,.079],[.232,.073],[.294,.067]],
    [c,c,tape,c,c],'coat',9);
  b.ball([0,.295,0],.072,c,'coat',9,5);
  f.lathe([0,0,0],Y,[[0,.064],[.063,.072],[.13,.061],[.173,.062],[.192,.059],[.236,.049],[.26,.047]],
    [c,c,c,tape,c,ink],'coat',9);
  f.ball([0,.302,0],[.051,.078,.048],ink);
  f.ball([s*-.038,.299,.024],[.022,.043,.02],seal);
  for(let i=-1;i<=1;i++)f.tube([i*.021,.319,0],[i*.021,.367,.017],.015,seal,'coat',6);
  f.tube([0,.249,-.009],[0,.394,-.009],.026,seal);
  f.tube([0,.392,-.009],[0,.417,-.009],.032,nickel);
  f.tube([0,.417,-.009],[0,.718,-.009],.025,director?0xff8a31:s<0?0xff4b22:0x3bff8d,'lit',8);
  f.ball([0,.715,-.009],.025,tape);
  if(director)kit.halo(elbow,[0,.547,0],0xff7624,.608,.693);
  kit.finish(b,shoulder);kit.finish(f,elbow);
  return (x,y,z,u,v,w)=>{
    axis.set(x,y,z).normalize();
    shoulder.quaternion.setFromUnitVectors(vertical,axis);
    elbow.position.copy(shoulder.position).addScaledVector(axis,.295);
    elbow.quaternion.setFromUnitVectors(vertical,axis.set(u,v,w).normalize());
  };
}

export function deckCrew(kit,parent,x,z,heading,jersey,director=false){
  const crew=mount(parent,director?'launch director':'deck crew',[x,0,z]);
  crew.rotation.y=heading;
  const legs=new Skin(),hip=director ? .624 : .914;
  trousers(legs,director,hip);kit.finish(legs,crew);
  const body=mount(crew,'flotation vest',[0,hip,0]),vest=new Skin();
  floatVest(vest,jersey,director);kit.finish(vest,body);
  const helmet=mount(body,'deck cranial',[0,.643,.054]),head=new Skin();
  flightDeckHelmet(head,jersey);kit.finish(head,helmet);
  const left=signalArm(kit,body,-1,jersey,director),right=signalArm(kit,body,1,jersey,director);
  return t=>{
    const clear=smooth((t-launch+.24)/.71);
    helmet.rotation.y=.213*Math.sin(1.71*t+x)+.151;
    if(director){
      const ready=smooth((t-7.62)/.87),signal=smooth((t-8.77)/.593);
      const release=smooth((t-13.417)/.594);
      body.rotation.x=.088+.142*signal+.39*clear;
      body.rotation.y=-.24-.296*ready+.725*signal+.519*release;
      helmet.rotation.y-=signal*.49;
      left(-.9,.23+.58*ready-.79*signal-.64*clear,.4-.881*signal,
        -.274,.417+.61*ready-1.272*signal,.429-1.553*signal);
      right(.62,.42+.42*ready-.675*signal,.31+.38*signal,
        .27,1.121-.944*signal-.246*clear,.365+.833*signal);
    }else{
      const beat=Math.sin(t*2.062+z)*.49+.37-clear*.733;
      left(-.88,beat,.14,-.234,.533+beat,.34);right(.87,beat,.15,.245,.533+beat,.34);
      body.rotation.x=.098+.219*clear;
      body.rotation.y=.163*Math.sin(t*1.292+z);
    }
  };
}
