// Paired crew, authored in the gun's local frame. The gunner seals his
// defenders. The loader holds the next round behind the recoil envelope.
import { Skin,mount,mid,sub,unit,Y,TAU,LR,seal,ink } from './airframe-kit.js';

const cloth=0xe6ecef,grey=0xa6b2b2,trim=0x839097,web=0x515c51;
const rubber=0x171b20,dark=0x303b36,amber=0xe08c30;

function sleeve(b,from,to,r,R,c=cloth){
  const axis=sub(to,from),length=Math.hypot(...axis);
  const rings=[[0,.91],[.21,1.055],[.45,1.01],[.59,1.091],[.662,.946],[.816,1.1],[.875,1.014],[1,.925]];
  b.lathe(from,unit(axis),rings.map(([t,a])=>[t*length,a*(r+t*(R-r))]),
    [c,c,c,grey,c,c,c],'smock',9,0,TAU,true);
}

function uniform(b,loader){
  b.lathe([0,0,0],Y,[[-.103,.174,.216],[-.084,.185,.221],[-.057,.2,.237],
    [-.008,.178,.211],[.042,.181,.218],[.108,.169,.199],[.335,.191,.239],
    [.402,.186,.233],[.48,.142,.18],[.51,.108,.112]],
    [trim,grey,cloth,dark,web,loader?grey:web,web,cloth,seal],'smock',14);
  // Hood rolled under the helmet, an insulated collar and strap hardware.
  b.ball([-.077,.445,0],[.152,.091,.197],grey,'smock',12,6);
  b.ball([-.091,.47,0],[.15,.072,.181],cloth,'smock',12,6);
  b.tube([.027,.46,0],[.017,.504,0],.153,trim,'smock',12,.148);
  b.pad([-.183,.236,0],[.132,.333,.343],.063,dark,'smock');
  b.pad([-.251,.229,0],[.089,.252,.295],.035,web,'smock');
  b.box([-.245,.29,0],[.108,.034,.309],0x737764);
  for(let j=0;j<4;j++){
    b.box([-.297,.142+j*.043,0],[.018,.022,.271],dark);
    b.box([.185,.152+j*.038,0],[.013,.019,.235],0x36423e);
  }
  for(const s of LR){
    const z=.112*s;
    b.pipe([[-.289,.14,z],[-.263,.39,z],[-.132,.492,z],[.074,.485,z],[.18,.372,z],
      [.181,.224,z]],.021,web,'smock',7);
    b.pad([.115,.138,s*.177],[.14,.172,.125],.035,dark,'smock');
    b.box([.116,.195,s*.242],[.137,.054,.026],web);
    b.box([.12,.168,s*.262],[.042,.041,.021],trim);
    b.box([-.275,.34,z],[.032,.04,.054],ink);
    b.box([-.279,.34,z],[.034,.025,.029],trim);
  }
  // Radio in its cradle. A lead runs up the left shoulder to the headset.
  b.pad([-.209,.329,-.161],[.125,.198,.098],.029,seal);
  b.tube([-.233,.41,-.171],[-.3,.777,-.194],.007,ink,'rubber',6,.004);
  b.tube([-.233,.41,-.171],[-.242,.468,-.175],.014,seal);
  b.pipe([[-.205,.401,-.155],[-.13,.514,-.194],[.023,.537,-.176],[.044,.605,-.148]],.009,ink,'rubber');
}

function head(b,loader){
  b.ball([.04,.58,0],[.126,.151,.117],seal,'smock',14,8);
  b.ball([.132,.55,0],[.088,.077,.094],dark,'smock',12,6);
  b.lathe([.034,0,0],Y,[[.606,.161,.145],[.623,.173,.155],[.64,.166,.153],
    [.677,.16,.147],[.737,.138,.125],[.781,.074,.077],[.789,0,0]],
    [ink,web,loader?trim:grey,cloth,cloth,cloth],'smock',16,0,TAU,true);
  b.lathe([.034,0,0],Y,[[.647,.174,.155],[.675,.17,.153]],loader?amber:trim,'smock',16);
  b.pad([.2,.699,0],[.031,.093,.068],.009,seal);
  b.box([.217,.714,0],[.015,.031,.056],trim);
  // Goggle gasket, twin tinted lenses and a flexible boom mic.
  b.ball([.162,.603,0],[.073,.059,.132],ink,'rubber',14,7);
  for(const s of LR){
    b.pad([.216,.606,.059*s],[.032,.071,.094],.018,0x3e5354,'metal');
    b.tube([.029,.584,s*.11],[.029,.584,s*.162],.081,ink,'rubber',11);
    b.pad([.029,.584,s*.161],[.117,.145,.049],.038,web);
    b.pipe([[-.068,.61,s*.129],[-.053,.685,s*.142],[.052,.702,s*.141],[.118,.639,s*.124]],.009,seal);
    b.box([-.032,.699,.142*s],[.104,.041,.023],dark);
    b.box([-.032,.705,.155*s],[.059,.011,.016],grey);
  }
  b.pipe([[.038,.537,.157],[.109,.491,.135],[.216,.506,.075]],.006,ink);
  b.ball([.219,.507,.069],[.021,.016,.027],ink);
}

function boots(b,ankle,s){
  const [x,,z]=ankle;
  b.pad([x+.04,.05,z],[.329,.082,.153],.029,rubber,'rubber');
  b.pad([x+.05,.094,z],[.309,.113,.153],.044,seal,'rubber');
  b.lathe([x,0,z],Y,[[.077,.106,.081],[.141,.099,.083],[.195,.089,.083],[.216,.1,.094]],
    [seal,0x37403d,ink],'rubber',11);
  for(let j=0;j<7;j++)b.box([x-.09+.041*j,.018,z],[.027,.032,.158],seal,'rubber');
  for(let j=0;j<3;j++)b.box([x+.123-.015*j,.132+j*.02,z],[.013,.014,.112],trim);
  b.pad([x-.073,.106,z+s*.066],[.072,.054,.024],.009,web);
}

export function crew(model,finish,loader=false){
  const base=mount(model,loader?'loader':'gunner',loader?[-4.177,0,-.422]:[-1.68,0,1.54]);
  base.rotation.y=loader?-.376:.44;
  const legs=new Skin(),jacket=new Skin(),hip=loader?.87:.566;
  for(const s of LR){
    const knee=loader?[s<0?-.02:.263,.458,s*.161]:s<0?[.232,.154,-.17]:[.382,.467,.17];
    const boot=loader?[s<0?-.22:.19,.16,s*.192]:s<0?[-.165,.126,-.17]:[.365,.161,.17];
    const thigh=[0,hip,s*.113];
    sleeve(legs,thigh,knee,.139,.109);
    sleeve(legs,knee,boot,.112,.089,grey);
    legs.ball(knee,[.126,.124,.112],trim,'smock');
    legs.ball([knee[0]+.071,knee[1],knee[2]],[.069,.112,.098],web,'smock');
    legs.pad([knee[0]+.126,knee[1],knee[2]],[.043,.118,.119],.012,seal,'rubber');
    legs.ball(mid(thigh,knee,.35),[.114,.117,.146],grey,'smock');
    if(!loader&&s<0){
      legs.pad([-.197,.137,-.17],[.151,.283,.159],.038,seal,'rubber');
      legs.pad([-.245,.167,-.17],[.073,.298,.16],.028,ink,'rubber');
    }else boots(legs,boot,s);
  }
  finish(legs,base);
  const upper=mount(base,loader?'carry':'brace',[0,hip,0]);
  uniform(jacket,loader);head(jacket,loader);
  if(loader){
    jacket.lathe([.328,0,0],Y,[[-.188,0],[-.187,.078],[-.15,.078],[-.143,.082],[-.119,.082],
      [-.114,.075],[.282,.075],[.33,.074],[.449,.049],[.536,.021],[.58,.014],[.601,0]],
      [dark,web,amber,0xa77c41,web,web,amber,web,web,trim,seal],'metal',16);
  }
  for(const s of LR){
    const shoulder=[.02,.392,s*.228];
    const elbow=loader?[.076,s<0?.225:.083,s*.304]:[.187,.224,s*.324];
    const hand=loader?[.342,s<0?.274:.047,s*.079]:[.034,.584,s*.192];
    jacket.ball(shoulder,.11,cloth,'smock');
    sleeve(jacket,shoulder,elbow,.102,.079);
    jacket.tube(mid(shoulder,elbow,.267),mid(shoulder,elbow,.465),.106,amber,'smock',11,.099);
    jacket.ball(elbow,.088,web,'smock');
    sleeve(jacket,elbow,hand,.084,.047);
    jacket.tube(mid(elbow,hand,.716),mid(elbow,hand,.808),.072,seal,'rubber',11,.061);
    jacket.ball(hand,[.071,.079,.049],seal,'rubber');
    for(let j=0;j<4;j++){
      const [x,y,z]=hand;
      if(loader)jacket.tube([x+.009,y+.041-j*.024,z],[x+.064,y+.044-j*.024,z*.41],.015,ink,'rubber',7);
      else jacket.tube([x-.05+j*.03,y,z],[x-.051+j*.03,y+.088-.008*Math.abs(j-1),z*.95],.016,ink,'rubber',7);
    }
    jacket.ball([hand[0]+.041,hand[1]-.023,hand[2]*1.16],[.024,.048,.024],dark,'rubber');
  }
  finish(jacket,upper);
}
