import { THREE as T, smooth, mulberry32 } from './core.js';
import { Skin, mount, LR, X, Y, Z, add, mid, ink, seal, rim, nickel } from './airframe-kit.js';
import { launch } from './wing-timing.js';
import { billboards } from './wing-fx.js';

const yellow=0xeab64b,gray=0x859399,white=0xddd9c5;
const wet=`
  vec2 plate=abs(fract(deckXZ/vec2(4.223,7.547)+.5)-.5);
  vec2 weld=1.-smoothstep(vec2(.001),max(fwidth(plate)*1.25,vec2(.006)),plate);
  float rubber=abs(abs(deckXZ.x)-1.86);
  float track=(1.-smoothstep(.061,.47,rubber))*(1.-smoothstep(-35.,-7.,deckXZ.y));
  float stain=texture2D(map,deckXZ*vec2(.009,.003)).r;
  float grain=texture2D(map,deckXZ*vec2(.179,.06)).r;
  float wetness=smoothstep(.56,.941,.67*stain+.33*grain);
  diffuseColor.rgb*=.74+1.11*(stain-.79)+1.57*(grain-.779)-.149*max(weld.x,weld.y)-.39*track;
`;
const reflection=`
  vec2 drift=deckXZ+vec2(.11,.637)*(grain-.72);
  vec2 lane=vec2(abs(drift.x)-.829,mod(drift.y+7.9+1.975,3.95)-1.975);
  float led=exp(-5.62*abs(lane.x)-1.9*abs(lane.y))*step(drift.y,-6.);
  vec2 delta=(drift-vec2(11.,19.))*vec2(.141,.19);
  float pool=exp(-dot(delta,delta));
  vec2 train=vec2(abs(drift.x)-10.,mod(drift.y+5.,10.)-5.);
  float side=exp(-.62*abs(train.x)-.43*abs(train.y));
  totalEmissiveRadiance+=wetness*(vec3(.043,.29,.347)*led+
     vec3(.119,.061,.022)*pool+vec3(.044,.022,.01)*side);
`;

export function flightDeck(kit){
  const m=kit.own(new T.MeshStandardMaterial({
    vertexColors:true,map:kit.spray,roughness:.61,metalness:.248
  }));
  m.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 deckXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ndeckXZ=position.xz;');
    shader.fragmentShader='varying vec2 deckXZ;\n'+shader.fragmentShader
      .replace('#include <map_fragment>','#include <map_fragment>\n'+wet)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor-=.279*wetness;')
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n'+reflection);
  };
  m.customProgramCacheKey=()=> 'wing-wet-apron';
  return m;
}

function slot(b){
  // Wear plates and moving jaws meet the model's lowered tow link exactly.
  b.box([0,.028,-5.1],[.734,.043,1.945],0x26333c);
  for(const s of LR){
    b.box([s*.22,.047,-5.211],[.224,.034,1.672],rim,'metal');
    b.box([s*.35,.049,-5.2],[.031,.035,1.72],nickel,'metal');
    b.box([s*.416,.031,-5.211],[.077,.032,1.684],yellow);
    for(let j=0;j<9;j++){
      const z=-5.956+.189*j;
      b.tube([s*.244,.055,z],[s*.244,.074,z],.024,ink,'metal',6);
      b.tube([s*.244,.073,z],[s*.244,.077,z],.013,nickel,'metal',6);
      b.box([s*.415,.051,z],[.087,.012,.089],seal,'coat',[0,.267,0]);
    }
    for(let j=0;j<4;j++){
      const x=(.53+.18*j)*s;
      b.box([x,.017,-6.372],[.093,.043,.437],yellow,'coat',[0,.403*s,0]);
    }
    for(let j=0;j<34;j++){
      const z=-6-j*2.883;
      b.box([s*.275,.05,z],[.41,.022,.038],seal);
      b.box([s*.51,.031,z],[.27,.016,.134],ink);
      b.box([s*.51,.044,z],[.099,.017,.048],j%4?0x41e1ff:0xffaf49,'lit');
    }
  }
}

function trolley(b,x,z){
  const p=(u,y,v)=>[x+u,y,z+v];
  b.pad(p(0,.442,0),[1.326,.204,3.873],.046,gray);
  b.box(p(0,.562,0),[1.179,.132,3.672],yellow);
  for(const s of LR){
    for(const t of LR){
      b.ring(p(s*.598,.24,t*1.129),X,.173,.063,ink,'rubber',10);
      b.tube(p(s*.581,.24,t*1.129),p(s*.681,.24,t*1.129),.119,rim,'metal');
      b.box(p(s*.534,.694,t*1.463),[.123,.433,.209],seal);
    }
    b.lathe(p(.293*s,.826,0),Z,[[-1.83,0],[-1.56,.164],[-1.297,.189],[-1.2,.189],
      [1.4,.192],[1.619,.134],[1.674,0]],[olive,olive,yellow,olive,seal,ink],'coat',12);
    for(const angle of [.8,-.8])b.box(p(.289*s,.837,1.472),[.061,.583,.425],olive,'coat',[0,0,angle]);
    for(const v of [-.88,.846])b.ring(p(s*.292,.828,v),Z,.195,.026,strap,'coat',11);
    b.tube(p(s*.522,.382,-1.759),p(0,.313,-3.188),.043,rim);
  }
  b.ring(p(0,.302,-3.214),Y,.093,.03,seal,'metal',9);
}
const olive=0x545947,strap=0xaf9775;

function services(b){
  for(const [x,z] of [[13.6,17.82],[13.47,22.92],[-8.73,18.673],[-11.735,19.617]])trolley(b,x,z);
  for(const s of LR){
    for(const d of LR){
      const x=21*s+6.63*d;
      b.box([x,.039,69],[.428,.031,23.342],ink);
      for(let j=0;j<30;j++)b.box([x,.067,57.82+j*.762],[.461,.03,.38],yellow,'coat',[0,.236,0]);
    }
    const hose=Array.from({length:29},(_,i)=>{
      const a=i*.418;
      return [s*(10.98+(1.46-i*.023)*Math.cos(a)),.1+.012*Math.sin(a),5.14+1.393*Math.sin(a)];
    });
    hose.push([s*11.167,.107,4.29],[s*10.524,.181,5.716],[s*10.716,.132,7.113],[s*11.427,.796,8.294]);
    b.pipe(hose,.064,ink,'rubber',6);
    b.box([s*11.405,.514,8.424],[.734,.981,.925],0xa74428);
    b.box([s*11.405,1.055,8.424],[.707,.115,.91],white);
    b.box([s*11.405,.913,7.962],[.457,.133,.029],ink);
    for(let j=0;j<4;j++)b.box([s*11.405,.282+.107*j,7.946],[.546,.045,.022],seal);
  }
  for(let i=0;i<96;i++){
    const z=-7.18+1.907*i;
    b.box([11.896,.016,z],[.476,.023,.862],i%2?0xbd422e:white,'coat',[0,-.325,0]);
  }
}

export function launchRig(kit,group,camera,b){
  slot(b);services(b);
  const shoe=mount(group,'catapult shuttle',[0,0,-5.649]),bar=new Skin();
  bar.box([0,.055,0],[.177,.069,.357],seal);
  bar.box([0,.073,-.122],[.178,.047,.076],yellow);
  for(const s of LR){
    bar.pad([s*.082,.109,0],[.048,.114,.224],.013,rim,'metal');
    bar.tube([s*.102,.128,-.058],[s*.126,.128,-.058],.033,nickel,'metal',10);
    bar.box([s*.087,.132,.066],[.036,.084,.092],nickel,'metal');
  }
  kit.finish(bar,shoe);
  const spray=billboards(kit,group,camera,157),hot=billboards(kit,group,camera,55,true);
  const rnd=mulberry32(7663),q=new T.Vector3();
  const motes=Array.from({length:155},()=>({x:rnd()-.5,y:rnd(),h:rnd(),phase:rnd()}));
  return (t,travel,power)=>{
    shoe.position.z=-5.649-Math.min(travel,96.73);
    const press=smooth((t-9.947)/.23);
    shoe.position.y=-.013*(1-press);
    shoe.visible=travel<98;
    spray.begin();hot.begin();
    for(let i=0;i<motes.length;i++){
      const p=motes[i],s=i%2?1:-1;
      if(i<49){
        const u=(t*.968+p.phase)%1;
        const plume=(.25+.75*power)*smooth((t-9.88)/.29)*(1-smooth((t-launch-.17)/.92));
        q.set((.62+.276*u)*s+u*p.x*1.72,.11+.384*u*p.h,-5.676+u*(p.y+.466));
        spray.add(q,.241+.671*u,plume*.347*Math.sin(Math.PI*u),0xaec2c8,p.phase*6+u);
        if(travel>.12&&travel<96.2){
          const life=(t*6.73+p.phase)%1;
          q.set(p.x*life,.092+life*(1-life)*p.h*.842,shoe.position.z+.059+life*(.51+2.746*p.y));
          hot.add(q,.058+.196*p.h,.896*(1-life),i%3?0xffb04d:0xffe3a4,life,.371);
        }
      }else if(i<105){
        const u=(t*.884+p.phase)%1;
        const plume=power*power*(1-smooth(travel/16));
        q.set(s*1.562+p.x*(2.67+u*3.13),.19+u*(.619+p.h*1.931),10.716+u*(2.82+p.y*2.193));
        spray.add(q,.819+u*2.67,plume*.391*Math.sin(Math.PI*u),i%5?0x718596:0xb5896b,u+4*p.y,1.674);
      }else if(t<3.8||t>=17.38){
        const u=(p.phase+t*.56)%1;
        q.set(s*(4.21+10.27*u+7.32*p.y),-15.91+u*(1-u)*(3.45+8*p.h),-101.91+19.33*p.y+27*u);
        spray.add(q,1.664+4.871*u,.61*Math.sin(Math.PI*u),0xa9cfe6,u*4,1.224);
      }
    }
    spray.end();hot.end();
  };
}
