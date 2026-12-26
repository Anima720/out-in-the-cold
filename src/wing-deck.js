import { THREE as T, mulberry32, smooth } from './core.js';
import { Skin, mount, LR, X, Y, Z, add, mid, ink, seal, rim, nickel } from './airframe-kit.js';
import { billboards } from './wing-fx.js';
import { stencil27 } from './wing-kit.js';

const hull=0x596974,grey=0x8797a0,rail=0x81929b,light=0xcbd3cc;
const yellow=0xe5af38,red=0xab4429,navy=0x244562,deck=0x424e56;
const outline=[[-104,-14,14],[-76,-22,22],[-33,-25,28],[-11,-28,30],[35,-37,32],[93,-32,32],[144,-24,24]];

function ship(b){
  const pt=([z,l,r],s,y,width=1)=>[(s<0?l:r)*width,y,z];
  for(let i=1;i<outline.length;i++){
    const a=outline[i-1],c=outline[i];
    b.quad(pt(a,-1,0),pt(a,1,0),pt(c,1,0),pt(c,-1,0),deck,'deck',Y);
    const strips=[[0,1],[-.55,1],[-.73,1],[-2.042,.992],[-3.15,.685],[-13.54,.574],[-15.186,.539],[-19.45,.451]];
    for(let j=1;j<strips.length;j++){
      const [y,w]=strips[j-1],[y2,w2]=strips[j];
      const color=[0,light,seal,hull,0x394a56,hull,ink,0x633330][j];
      for(const s of LR){
        b.quad(pt(a,s,y,w),pt(c,s,y,w),pt(c,s,y2,w2),pt(a,s,y2,w2),color,'coat',[s,0,0]);
        if(i===(s<0?1:outline.length-1)){
          const e=s<0?a:c;
          b.quad(pt(e,-1,y,w),pt(e,1,y,w),pt(e,1,y2,w2),pt(e,-1,y2,w2),color,'coat',[0,0,s]);
        }
      }
    }
    for(const s of LR){
      b.tube(pt(a,s,.023,.972),pt(c,s,.023,.972),.106,yellow,'coat',4);
      b.tube(pt(a,s,.037,.957),pt(c,s,.037,.957),.048,light,'coat',4);
      const steps=Math.floor((c[0]-a[0])/3);
      for(let j=0;j<steps;j++){
        const p=mid(pt(a,s,-.33),pt(c,s,-.33),j/steps);
        b.box(add(p,X,.34*s),[.76,.123,2.571],rail);
        b.tube(add(p,X,.714*s),add(add(p,X,.714*s),Y,.346),.043,rim);
        b.tube(add(p,Y,-1.464),add(p,X,.697*s),.078,rim,'coat',5);
        b.ball(add(add(p,X,.676*s),Y,.366),.099,j%6?0x7ae6ed:0xff6e28,'lit',5,3);
      }
    }
  }
  // Island: lookout galleries, two cantilevered bridges and enclosed radomes.
  const block=(x,y,z,w,h,d,c,k)=>b.box([22+x,y,32+z],[w,h,d],c,k);
  block(0,4.53,0,9.562,9.04,31.56,hull);block(-.29,10.11,-3,9.3,6.14,21.4,grey);
  for(const [y,w,d,z] of [[6.2,11.5,33,-.7],[9.47,12.31,28,-1.3],[14.02,12.1,24.1,-3.89],[17.11,9.4,15.1,-6.2]]){
    block(0,y-.154,z,w+.37,.419,d+.68,light);
    block(0,y+.754,z,w,1.61,d,0x233e4b);
    block(0,y+1.674,z,w+.731,.343,d+.835,light);
    for(const s of LR){
      for(let j=0;j<=10;j++)block(w*.504*s,y+.77,z+d*(j/10-.5),.129,1.67,.155,grey);
      for(let j=0;j<=5;j++)block(w*(j/5-.5),y+.77,z+d*.504*s,.148,1.67,.162,grey);
      block(s*w*.53,y+.34,z,.059,.074,d+.39,rail);
    }
  }
  block(.46,17.9,1.77,5.63,6.41,6.28,grey);
  for(const s of LR){
    b.ball([22+s*3.829,19.241,33.842],[1.987,1.929,1.987],light,'coat',16,10);
    b.ball([22+s*2.289,19.611,22.256],1.168,0x9eadb7);
  }
  for(const [z,y,x] of [[34,35.8,22],[42,28,23],[24,23,21]]){
    b.tube([x,13,z],[x,y,z],.582,rail,'coat',9,.091);
    b.ball([x,y,z],.147,0xff2310,'lit');
    for(const s of LR){
      b.tube([x+s*2.89,16,z+1.33],[x,y-3,z],.113,rail,'coat',6);
      b.tube([x,y-4,z],[x+s*4.854,16,z-3.26],.032,seal,'coat',4);
    }
    for(let j=1;j<=4;j++){
      const w=j*1.18;
      b.box([x,y-2.184*j,z],[2*w,.242,.491],hull);
      for(const s of LR)b.tube([x+s*w,y-2.184*j,z],[x+s*w,y-2.184*j+1.616,z],.043,seal);
    }
  }
  for(let i=0;i<12;i++){
    const p=[22-i*.395,31.4-i*1.239,34-i*.281];
    b.patch([p,add(p,Y,-.672),add(p,[.442,-.204,1.004])],[light,red,navy,yellow][i%4],'coat',[-1,0,0]);
  }
  // Bridge number, watertight doors, galleries and the weather side ladder.
  stencil27(b,[22,2.351,16.183],[-1,0,0],Y,3.47,light);
  stencil27(b,[17.186,2.474,25.98],Z,Y,3.563,light);
  for(const z of [19.116,31.672,41.388]){
    b.box([17.162,1.116,z],[.18,2.213,1.534],0x394d59);
    b.box([17.045,1.158,z],[.081,2.111,1.39],rail);
    b.box([16.989,1.694,z],[.08,.465,.539],ink);
    b.tube([16.996,2.646,z-.588],[16.996,2.646,z+.588],.039,0xffd29a,'lit',6);
    for(const h of [.57,1.612])b.box([16.952,h,z-.694],[.134,.15,.167],seal);
  }
  for(const z of [35.188,35.83])b.tube([16.838,.047,z],[16.838,6.061,z],.045,nickel,'metal');
  for(let j=0;j<=17;j++)b.tube([16.836,.244+j*.318,35.19],[16.836,.244+j*.318,35.84],.029,grey);
  for(let j=0;j<10;j++){
    b.box([17.047,4.534,18.13+j*2.754],[.416,.312,1.269],0x334450);
    b.box([16.997,4.934,18.13+j*2.754],[.451,.061,1.55],light);
  }
  for(const x of [17.34,26.22])b.box([x,2.46,15.84],[.514,4.942,1.397],0x667b87);
  for(const h of [2.975,5.724]){
    b.tube([17.348,h,15.441],[17.348,h,6.443],.102,ink);
    b.tube([17.348,h,6.442],[17.348,h+.34,6.431],.067,0xd8a02e);
  }
  // A deck elevator and anti-slip tread by the parked aircraft.
  for(const s of LR){
    b.box([s*21,.015,69],[13,.038,23],0x38434b);
    for(let i=-5;i<=5;i++)b.box([s*21,.045,69+2*i],[12,.013,.082],rail);
  }
}

function galleries(b){
  // Catwalk modules below the overhang, including safety nets, life rafts
  // and a pair of small rescue launches. Follow the local hull flare.
  for(const s of LR){
    for(const [station,u,span,boat] of [[1,.65,8,false],[2,.55,11,false],[4,.56,11,true],[5,.33,13,false],[5,.759,9,true],[6,.52,12,false]]){
      const side=s<0?1:2,l=outline[station-1],r=outline[station];
      const a=[l[side],0,l[0]],z=[r[side],0,r[0]],origin=mid(a,z,u);
      const yaw=Math.atan2(z[0]-a[0],z[2]-a[2]),dir=[Math.sin(yaw),0,Math.cos(yaw)];
      const q=(x,y,v)=>add(add(add(origin,X,x*s),Y,y),dir,v);
      const box=(x,y,v,w,h,d,c)=>b.box(q(x,y,v),[w,h,d],c,'coat',[0,yaw,0]);
      box(-1.194,-3.553,0,4.458,.366,span,grey);
      box(-1.69,-2.42,0,2.487,1.881,span-.62,seal);
      for(const j of LR){
        const v=j*(span/2-.158);
        b.tube(q(.881,-3.51,v),q(-6.32,-6.22,v),.224,rail,'coat',6);
        b.tube(q(.881,-3.51,v),q(.881,-2.58,v),.054,rim);
      }
      b.tube(q(.89,-2.597,-span/2),q(.89,-2.597,span/2),.038,light);
      for(let j=1;j<span;j+=2){
        const v=-span/2+j;
        b.tube(q(.876,-3.509,v),q(.876,-2.588,v),.057,rail,'coat',5);
        if(!boat){
          b.tube(q(.19,-2.818,v-.728),q(.19,-2.818,v+.728),.431,light,'coat',8);
          b.tube(q(.18,-2.823,v-.054),q(.18,-2.823,v+.054),.441,grey,'coat',8);
        }
      }
      if(boat){
        b.ball(q(.309,-2.913,0),[.692,.451,3.814],red,'coat',14,7);
        box(.276,-2.461,.361,.84,.634,3.958,light);
        box(.276,-2.344,.583,.951,.279,2.134,navy);
      }
    }
    // Raised bow lookout, white radome and access platform.
    const p=[s*19.913,-.466,-86.172];
    b.box(p,[4.28,.398,5.778],rail);
    b.tube(p,add(p,Y,1.88),1.046,hull,'coat',10,.893);
    b.ball(add(p,Y,1.889),[.924,.861,.924],light,'coat',12,6);
    for(let j=0;j<11;j++)b.box([s*7.603,-4.364+j*.254,-104.109],[.617,.052,.245],rail);
    b.ring([s*6.32,-6.68,-104.211],Z,.774,.18,seal,'metal',12,5);
    b.tube([s*6.32,-6.68,-104.124],[s*6.32,-6.68,-104.223],.721,ink,'rubber',10);
    b.tube([s*6.32,-6.68,-104.37],[s*6.32,-9.18,-104.37],.171,hull);
    b.tube([s*5.45,-9.07,-104.395],[s*7.191,-9.07,-104.395],.181,hull);
  }
}

function catapult(b){
  const line=(x,z,w,d,c,y=.019)=>b.card([x,y,z],[w,0,0],[0,0,-d],c,'coat');
  for(const x of [0,-12.42]){
    line(x,-54.5,.795,97,ink);
    for(const s of LR){
      line(x+s*.35,-54.5,.131,97,grey,.029);
      line(x+s*.165,-54.5,.151,97,rim,.029);
      line(x+s*.061,-54.5,.037,97,nickel,.032);
      line(x+s*1.094,-54.5,.173,97,yellow);
      line(x+s*1.33,-54.5,.064,97,light);
      for(let j=0;j<25;j++){
        const z=-7.9-j*3.95;
        line(x+s*2.214,z,.124,2.38,light);
        b.box([x+s*.829,.031,z],[.112,.036,.294],j%4===0?0xffcf53:0x70dae6,'lit');
      }
    }
    for(let i=0;i<7;i++){
      const z=-61-i*6.23;
      for(const s of LR)b.quad([x+s*2.47,.041,z],[x+s*3.31,.041,z+1.15],
        [x+s*3.31,.041,z+1.587],[x+s*2.47,.041,z+.437],yellow,'coat',Y);
    }
  }
  for(let i=0;i<33;i++)line(7.421,-98+i*6.5,.596,4.44,light);
  for(const x of [9.365,9.664])line(x,13,.134,224,yellow);
  for(let i=0;i<34;i++){
    line(-4.68,9+i*3.89,.133,2.85,yellow);
    line(4.68,9+i*3.89,.133,2.85,yellow);
    line(0,9+i*3.89,.417,2.85,light);
  }
  for(let i=0;i<30;i++){
    const z=-100+i*7.85;
    line(0,z,26,.022,0x27343d,.009);
    for(let k=-4;k<5;k++){
      const x=k*3.43+1.703;
      b.tube([x,0,z+.515],[x,.022,z+.515],.132,ink,'metal',6);
    }
  }
  for(let i=0;i<10;i++){
    const x=i*2.511-11.24;
    line(x,-100.56,1.042,3.723,light);
  }
  // Heat-scarred blast deflector aft of the live lane.
  for(let j=0;j<10;j++){
    const x=(j-4.5)*1.197;
    b.box([x,1.136,13.825],[1.169,.166,4.953],j%2?0x6a767b:rail,'coat',[-.482,0,0]);
    b.tube([x,.03,17.416],[x,1.759,15.129],.083,seal);
    b.box([x,2.314,15.96],[1.181,.21,.19],j%2?yellow:ink);
  }
  // Deck number 27 in broken white bars, screened from the active slot.
  for(const x of [13.68,-7.54]){
    for(const z of [-49,-45,-41])line(x,z,3.246,.611,light);
    line(x+1.364,-47,.54,3.53,light);line(x-1.364,-43,.54,3.53,light);
    line(x+4.92,-49,3.186,.611,light);
    b.quad([x+6.28,.021,-48.97],[x+6.875,.021,-48.97],[x+4.318,.021,-40.67],[x+3.682,.021,-40.67],light,'coat',Y);
  }
}

function tractor(b,x,z){
  const p=(a,y,c)=>[x+a,y,z+c];
  b.pad(p(0,.587,0),[2.031,.604,3.759],.144,0xa99b76);
  b.box(p(0,.93,.791),[1.901,.27,1.97],yellow);
  b.box(p(0,.584,-1.911),[1.96,.278,.153],ink);
  for(const s of LR){
    for(const t of LR){
      b.ring(p(s*.996,.336,1.112*t),X,.244,.109,ink,'rubber');
      b.tube(p(s*.981,.336,1.112*t),p(s*1.118,.336,1.112*t),.159,rim,'metal');
    }
    b.box(p(s*.644,.885,-1.752),[.271,.158,.153],0xfce9bf,'lit');
    b.pipe([p(s*.869,.684,.264),p(s*.869,1.56,.264),p(s*.869,1.56,-1.37),p(s*.869,.692,-1.37)],.04,grey);
  }
  b.pad(p(.36,1.012,-.714),[.65,.609,.095],.07,seal);
  b.tube(p(-.716,.989,1.513),p(-.716,1.463,1.513),.034,rim);
  b.ball(p(-.716,1.468,1.513),.103,0xff8b2f,'lit');
}

function escort(b,x,z,k){
  const p=(a,y,c)=>[x+a*k,-16+y*k,z+c*k];
  for(const s of LR){
    const side=[[0,6.74,-56],[7.53*s,5.63,-34],[7.75*s,4.28,43],[6.5*s,4.24,52]];
    for(let j=1;j<side.length;j++){
      const a=side[j-1],v=side[j];
      b.quad(p(...a),p(...v),p(v[0]*.86,-2,v[2]),p(a[0]*.86,-2,a[2]),hull,'coat',[s,0,0]);
      b.quad(p(...a),p(...v),p(0,v[1],v[2]),p(0,a[1],a[2]),deck,'coat',Y);
    }
    b.tube(p(0,10,-8),p(s*5.22,9.662,-5),.378,rail);
    b.tube(p(s*4.282,9.5,-12),p(0,26,-7),.224,rail);
  }
  for(const [y,d,w,h,len,c] of [[7,-3,11,6,38,grey],[11,-13,10,3,15,rail],[12,-13,10.6,1.07,15.5,ink],[10,12,6,10,9,hull]])
    b.box(p(0,y,d),[w*k,h*k,len*k],c);
  b.tube(p(0,11,-7),p(0,29,-7),.517,rail);
  b.box(p(0,24,-7),[8,.66,1],rim);
  b.ball(p(0,15,5),2.281,light);
  b.ball(p(0,29,-7),.21,0xff5221,'lit');
}

function deckCrew(kit,parent,x,z,heading,jersey,director=false){
  const crew=mount(parent,director?'launch director':'deck crew',[x,0,z]);
  crew.rotation.y=heading;
  const b=new Skin(),hip=director?.685:.924;
  for(const s of LR){
    const knee=director?(s<0?[s*.238,.146,.129]:[s*.24,.471,.39]):[s*.166,.483,.105*s];
    const boot=director?(s<0?[-.266,.118,-.317]:[.262,.113,.362]):[s*.236,.088,.115*s];
    b.tube([s*.147,hip,.04],knee,.12,0x515848,'coat',9,.102);
    b.tube(knee,boot,.093,0x484e44,'coat',9,.076);
    b.ball(knee,[.112,.121,.108],0x303833);
    b.pad(add(boot,Z,.058),[.16,.167,.325],.046,ink);
    b.box(add(boot,[0,-.081,.053]),[.162,.032,.328],tyreShade);
  }
  kit.finish(b,crew);
  const body=mount(crew,'cranial and vest',[0,hip,0]),upper=new Skin();
  upper.lathe([0,0,0],Y,[[-.107,.151,.116],[.049,.188,.13],[.092,.194,.153],[.357,.237,.159],
    [.458,.258,.161],[.507,.119,.086]], [jersey,seal,jersey,jersey,jersey],'coat',12);
  upper.ball([0,.521,.046],[.104,.129,.1],0x46393a);
  upper.ball([0,.643,.069],[.146,.168,.157],0x6c483b);
  upper.ball([0,.703,.045],[.161,.153,.168],jersey);
  upper.ball([0,.652,.154],[.142,.07,.099],0x15242c,'metal');
  upper.tube([-.15,.709,.24],[.15,.709,.24],.011,grey);
  upper.tube([-.151,.744,-.046],[.151,.744,-.046],.029,light);
  upper.box([0,.231,-.145],[.33,.048,.05],light);
  upper.box([0,.354,-.166],[.271,.112,.028],navy);
  upper.box([0,.359,-.189],[.144,.024,.014],light);
  upper.box([-.198,.089,-.105],[.087,.147,.077],seal);
  upper.tube([-.199,.141,-.118],[-.269,.327,-.134],.008,ink);
  const arms=[];
  for(const s of LR){
    upper.ball([s*.152,.646,.043],[.052,.104,.083],0x293236);
    upper.tube([s*.152,.614,.088],[s*.071,.54,.238],.013,ink);
    upper.tube([s*.106,.132,-.148],[s*.144,.469,-.144],.022,light);
    upper.tube([s*.106,.132,.148],[s*.144,.469,.144],.022,light);
    const arm=mount(body,'signal',[s*.217,.419,.035]),sleeve=new Skin();
    sleeve.tube([0,0,0],[s*.036,.303,.015],.091,jersey,'coat',9,.074);
    sleeve.tube([s*.032,.242,.008],[s*.036,.283,.01],.078,light);
    sleeve.ball([s*.038,.296,.016],.073,jersey);
    sleeve.tube([s*.038,.302,.018],[s*.035,.556,.108],.071,jersey,'coat',8,.052);
    sleeve.ball([s*.03,.604,.129],[.061,.105,.044],ink);
    if(director)sleeve.tube([s*.043,.655,.131],[s*.034,.738,.142],.018,ink);
    else sleeve.tube([s*.03,.639,.121],[s*.028,.972,.188],.027,s<0?0xfe9828:0x7ef199,'lit');
    kit.finish(sleeve,arm);arms.push(arm);
  }
  kit.finish(upper,body);
  return function update(t){
    if(director){
      const ready=smooth((t-2.35)/.87),release=smooth((t-3.82)/.557),clear=smooth((t-5.12)/.61);
      body.rotation.x=.116+.226*release+.33*clear;
      body.rotation.y=-.327+.812*release;
      arms[0].rotation.set(.209-.52*ready-1.72*release-.44*clear,0,.91-.528*ready-.151*release,'YXZ');
      arms[1].rotation.set(.98-1.03*ready+1.04*release,0,-1.01+.739*ready-1.992*release,'YXZ');
    }else{
      for(let i=0;i<2;i++)arms[i].rotation.z=(i?1:-1)*(-.87+.65*Math.sin(t*2.4+z)+1.2*smooth((t-5.1)/1.3));
    }
  };
}
const tyreShade=0x172124;

// Reuse the actual aircraft buffers. Parked planes never share animation
// state with the launched one, and all parked copies cost one draw per part.
function parked(kit,parent,jet,placements){
  const dummy=new T.Object3D(),m=new T.Matrix4();
  jet.updateMatrixWorld(true);
  jet.traverse(node=>{
    if(!node.isMesh||node.material.transparent&&node.name!=='pane')return;
    const copy=kit.own(new T.InstancedMesh(node.geometry,node.material,placements.length));
    copy.name='parked • '+node.name;
    for(const [i,[x,z,yaw]] of placements.entries()){
      dummy.position.set(x,2.092,z);dummy.rotation.y=yaw;dummy.updateMatrix();
      copy.setMatrixAt(i,m.multiplyMatrices(dummy.matrix,node.matrixWorld));
    }
    parent.add(copy);
  });
}

export function buildCarrier(kit,scene,camera,jet){
  const group=mount(scene,'exercise carrier'),b=new Skin();
  kit.mats.deck=kit.own(new T.MeshStandardMaterial({
    vertexColors:true,map:kit.spray,roughness:.76,metalness:.293
  }));
  kit.mats.deck.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 deckXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ndeckXZ=position.xz;');
    shader.fragmentShader='varying vec2 deckXZ;\n'+shader.fragmentShader.replace('#include <map_fragment>',[
      '#include <map_fragment>',
      'vec2 plate=abs(fract(deckXZ/vec2(4.223,7.547)+.5)-.5);',
      'vec2 weld=1.-smoothstep(vec2(.001),max(fwidth(plate)*1.25,vec2(.006)),plate);',
      'float rubber=abs(abs(deckXZ.x)-1.86);',
      'float track=(1.-smoothstep(.061,.47,rubber))*(1.-smoothstep(-35.,-7.,deckXZ.y));',
      'float stain=texture2D(map,deckXZ*vec2(.009,.003)).r;',
      'diffuseColor.rgb*=.79+1.11*(stain-.79)-.149*max(weld.x,weld.y)-.39*track;'
    ].join('\n'));
  };
  kit.mats.deck.customProgramCacheKey=()=> 'wing-nonskid';
  ship(b);galleries(b);catapult(b);tractor(b,-8.77,9.479);tractor(b,14.69,9.811);
  escort(b,-137,-245,.968);escort(b,196,-484,1.249);escort(b,-232,155,.861);
  kit.finish(b,group);
  const crew=[
    deckCrew(kit,group,4.126,-9.068,-.153,0xf1b21a,true),
    deckCrew(kit,group,-8.616,-1.216,1.274,0xe69a1a),
    deckCrew(kit,group,10.529,-.814,-1.411,0x479079),
    deckCrew(kit,group,-9.362,4.768,.725,0xbc5136),
    deckCrew(kit,group,10.855,5.744,-1.437,0x438477)
  ];
  const parkedAt=[[-14.241,31.963,-.185],[-15.441,54.832,-.243],[-17.238,77.362,-.218],[8.74,74.28,.529]];
  parked(kit,group,jet,parkedAt);
  const shadowGeo=kit.own(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2));
  function shade(x,z,w,d,alpha){
    const material=kit.own(new T.MeshBasicMaterial({
      map:kit.mist,color:0x07171f,opacity:alpha,depthWrite:false,transparent:true
    }));
    const s=new T.Mesh(shadowGeo,material);
    s.position.set(x,.059,z);s.scale.set(w,1,d);
    group.add(s);return s;
  }
  for(const [x,z,yaw] of parkedAt)shade(x,z,16,20,.871).rotation.y=yaw;
  const main=shade(0,0,11.41,19.48,.837),wing=shade(0,0,18.53,8.87,.639);
  shade(4.109,-8.744,1.99,2.34,.843);
  shade(21.437,32.7,19.271,53.495,.937);
  shade(16.87,31.79,8.478,41.147,.786);
  shade(-8.77,9.468,4.62,6.33,.86);shade(14.689,9.773,4.632,6.36,.79);
  const contacts=[[-1.921,1.665],[1.921,1.665],[0,-4.609]].map(([x,z])=>({s:shade(x,z,1.68,2.01,.937),z}));
  const blast=kit.own(new T.MeshBasicMaterial({
    map:kit.glow,color:0xff7c28,transparent:true,depthWrite:false,blending:T.AdditiveBlending
  }));
  const wash=new T.Mesh(shadowGeo,blast);wash.scale.set(8.66,1,12.64);group.add(wash);
  const dish=mount(group,'island scanner',[22,28.875,33.9]),antenna=new Skin();
  antenna.box([0,0,0],[5.717,1.679,.271],seal);
  for(let i=-3;i<=3;i++)antenna.box([i*.795,0,.19],[.063,1.624,.056],rail);
  kit.finish(antenna,dish);
  const steam=billboards(kit,group,camera,78),rnd=mulberry32(17714),q=new T.Vector3();
  const plumes=Array.from({length:76},()=>({x:rnd()-.5,z:rnd(),h:rnd(),phase:rnd()}));
  return function update(t,travel,power){
    for(const f of crew)f(t);
    dish.rotation.y=t*2.2;
    const alpha=1-smooth((travel-93)/11);
    main.position.z=-travel;main.material.opacity=alpha*.837;
    wing.position.z=1.84-travel;wing.material.opacity=alpha*.639;
    for(const {s,z} of contacts){s.position.z=z-travel;s.material.opacity=alpha*.928;}
    wash.position.set(0,.069,8.2-travel);blast.opacity=alpha*power*.811;
    steam.begin();
    for(const [i,p] of plumes.entries()){
      if(i<16){
        const u=(p.phase+t*.532)%1;
        q.set(.317*p.x-u*.81,.14+u*.69,-5.87+p.z*1.39+u*.717);
        steam.add(q,1.344+u,.28*Math.sin(u*Math.PI)*(1-smooth((t-5.24)/.8)),0xdeeaf0,u*1.67);
      }else{
        const since=t-5.1-2.68*Math.sqrt(p.z);
        if(since<0||since>2.12)continue;
        const u=since/2.12;
        q.set(p.x*(.79+4.83*u)-.97*u,.093+u*(.732+2.62*p.h),-5.75-96*p.z+u*1.87);
        steam.add(q,1.571+4.657*u,.54*(1-u),0xe0eef2,u*2.452+p.phase*2,1.314);
      }
    }
    steam.end();
  };
}
