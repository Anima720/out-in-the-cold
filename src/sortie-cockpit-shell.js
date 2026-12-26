import { THREE as T, mulberry32, clamp } from './core.js';
import { Skin, mount, LR, Y, Z, add, mid } from './airframe-kit.js';
import { screw } from './sortie-cockpit-panel.js';

const rubber=0x11191c,carbon=0x18242a,iron=0x304047,edge=0x647680,aluminium=0xa4b4b6;
const yellow=0xd99738,blue=0x19455a,cloth=0x4a5042;

function windshield(kit){
  // The windshield receives a grazing reflection, but the outside world
  // remains completely unfiltered through its central sight channel.
  const surface=kit.own(new T.ShaderMaterial({
    depthWrite:false,transparent:true,side:T.DoubleSide,
    uniforms:{bearing:{value:0},roll:{value:0},pitch:{value:0},glassMap:{value:kit.spray}},
    vertexShader:'varying vec2 pane;void main(){pane=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:[
      'varying vec2 pane;uniform float bearing,roll,pitch;uniform sampler2D glassMap;',
      'void main(){',
      ' vec2 q=pane/vec2(.767,.707);float R=length(q);',
      ' float rim=smoothstep(.63,1.12,R),shimmer=texture2D(glassMap,vec2(q.x*2.1,q.y*.21)).r;',
      ' float x=q.x*cos(roll)-q.y*sin(roll);',
      ' float y=q.y*cos(roll)+q.x*sin(roll)+.52*pitch;',
      ' float strip=exp(-18.*abs(y-.71+.059*sin(4.*x+bearing)));',
      ' float warm=pow(max(0.,cos(1.51*x+bearing)),7.);',
      ' vec3 c=mix(vec3(.13,.31,.39),vec3(.76,.52,.21),warm);',
      ' float a=rim*(.076+.31*abs(shimmer-.84)+strip*.18+.082*warm);',
      ' gl_FragColor=vec4(c,a);',
      '#include <tonemapping_fragment>','#include <colorspace_fragment>','}'
    ].join('\n')
  }));
  surface.forceSinglePass=true;
  kit.mats.windshield=surface;
  return d=>{
    surface.uniforms.bearing.value=d.heading*Math.PI/180;
    surface.uniforms.roll.value=d.bank;surface.uniforms.pitch.value=d.pitch;
  };
}

function frame(kit,parent,label){
  const b=new Skin(true),random=mulberry32(24681);
  const at=(a,r=0,z=0)=>[(.714+r)*Math.sin(a),(.734+r)*Math.cos(a)-.046,
    -.584-.068*Math.cos(a)**2+z];
  // A double arch with an extruded bevel and a continuous inflatable seal.
  const profile=[[-.032,-.039],[-.048,-.026],[-.052,.007],[-.045,.019],
    [-.036,.023],[.007,.023],[.019,.018],[.026,-.011],[.014,-.041]];
  const hues=[rubber,carbon,iron,edge,0x26343b,iron,carbon,rubber];
  for(const s of LR){
    const pts=[];
    for(let i=0;i<=44;i++){
      const a=s*1.978*i/44,scale=.747+.41*Math.sin(Math.abs(a));
      const row=profile.map(([r,z])=>at(a,r*scale,z));
      if(i)for(let k=0;k<hues.length;k++){
        const normal=k===1||k===0?[-Math.sin(a),-Math.cos(a),0]:k===6?[Math.sin(a),Math.cos(a),0]:Z;
        b.quad(pts.at(-1)[k],row[k],row[k+1],pts.at(-1)[k+1],hues[k],'coat',normal);
      }
      pts.push(row);
    }
    for(const [r,z,w,c] of [[-.051,.011,.0055,rubber],[-.041,.022,.0035,0x40535b],[-.011,.027,.0053,rubber],
      [.002,.027,.002,edge],[.019,.013,.0054,rubber]]){
      b.pipe(Array.from({length:39},(_,i)=>at(s*1.974*i/38,r,z)),w,c,'coat',6);
    }
    for(let i=0;i<16;i++){
      const a=s*(.324+i*.106),p=at(a,-.026,.024);
      screw(b,...p,.00478,s*1.5*i);
      if(i%4===2)for(const d of [-.001,.008]){
        b.pipe([at(a+d,-.039,.025),at(a+d,-.004,.034),at(a+d,.01,.024)],.00254,0x51636a,'metal',5);
      }
      for(let j=0;j<4;j++){
        const f=a+random()*.093*s,r=-.039+random()*.041;
        b.tube(at(f,r,.0238),at(f+.012*random(),r+.00167,.024),.00072,
          j===2?0x818f91:0x435056,'coat',4);
      }
    }
    // Cockpit pressure line, heater conductors and a flexible cable guide.
    const cable=Array.from({length:24},(_,j)=>at(s*(1.079+j*.039),.043+.028*Math.sin(j*.18),.02));
    b.pipe(cable,.009,carbon,'rubber',8);
    for(let j=1;j<cable.length-1;j++){
      if(j%4===0){
        b.tube(cable[j],mid(cable[j],cable[j+1],.381),.0118,edge,'metal',8);
        const a=s*(1.079+j*.039);
        b.tube(at(a,-.004,.024),cable[j],.0052,iron,'coat',7);
        screw(b,...at(a,-.004,.028),.0049,j*.67);
      }
      b.tube(cable[j],mid(cable[j],cable[j+1],.071),.0097,0x40565b,'coat',7);
    }
    for(const offset of [.072,.084])b.pipe(Array.from({length:27},(_,j)=>at(s*(.847+j*.041),offset,.005)),
      .0041,offset<.08?blue:0x74472b,'coat',6);
    // Structural gusset with a sliding canopy latch and recessed hinge.
    const x=s*.646;
    b.pad([x,-.141,-.548],[.099,.248,.067],.016,iron);
    b.pad([x,-.142,-.517],[.078,.226,.022],.011,carbon);
    b.pad([x,-.142,-.507],[.07,.214,.011],.009,0x27373a);
    b.pad([x,-.14,-.501],[.059,.166,.006],.008,rubber);
    for(const t of LR){
      b.tube([x+t*.034,-.047,-.5],[x+t*.034,-.221,-.5],.0014,edge,'metal',6);
      screw(b,x+t*.024,-.053,-.499,.0042,s*t*.68);
      screw(b,x+t*.025,-.232,-.499,.0051,t*.76);
    }
    b.tube([x,-.081,-.513],[x,-.081,-.48],.0297,edge,'metal',12);
    b.tube([x,-.081,-.48],[x,-.081,-.473],.0234,rubber,'rubber',12);
    const start=[x,-.081,-.466],end=[x-s*.033,-.165,-.454];
    b.tube(start,end,.0121,0xb47624,'coat',10);
    b.ring([x,-.081,-.473],Z,.021,.00292,iron,'metal',14);
    screw(b,x,-.081,-.454,.0096,.67*s);
    for(let j=0;j<4;j++){
      const t=.223+j*.164;
      b.tube(mid(start,end,t),mid(start,end,t+.077),.0131,carbon,'rubber',10);
    }
    b.ball(end,[.017,.024,.016],yellow,'coat',12,8);
    b.tube([end[0],end[1],-.451],[end[0],end[1],-.436],.0093,carbon,'coat',10);
    screw(b,end[0],end[1],-.436,.0061,-.74*s);
    label(b,s<0?'CANOPY':'LOCK',x,-.043,-.497,.054,.013,0xd9d4aa);
    label(b,s<0?'PULL':'OPEN',x,-.22,-.497,.041,.015,0xffce72);
    for(let i=0;i<7;i++)b.box([s*.664,-.115-i*.0116,-.493],[.011,.008,.006],i%2?yellow:rubber,'coat',[0,0,.43*s]);
    for(let i=0;i<16;i++){
      const h=-.054-random()*.166,p=x+s*(.033+random()*.006);
      b.tube([p,h,-.499],[p+s*random()*.004,h-random()*.011,-.499],.0004,edge,'metal',4);
    }
  }
  for(let i=-17;i<17;i++){
    const a=i*.113,z=(i+1)*.113;
    b.patch([[0,0,-1.106],at(a,.114,-.086),at(z,.114,-.086)],0xffffff,'windshield',Z);
  }
  kit.finish(b,parent);
  parent.getObjectByName('windshield').renderOrder=-7;
}

function optics(kit,parent,label){
  const g=mount(parent,'collimator glass'),b=new Skin(true);
  const makeGlass=(color,opacity)=>kit.own(new T.MeshBasicMaterial({
    color,transparent:true,opacity,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,toneMapped:false
  }));
  kit.mats.combiner=makeGlass(0x0c6b5a,.087);
  kit.mats.prism=makeGlass(0x9aebd4,.32);
  kit.mats.ghost=makeGlass(0xb5e7d4,.134);
  const front=[[.346,-.196,-.748],[.431,-.105,-.759],[.407,.274,-.793],[.349,.382,-.808]];
  const p=front.concat(front.slice().reverse().map(([x,y,z])=>[-x,y,z]));
  for(let i=0;i<p.length;i++){
    const a=p[i],q=p[(i+1)%p.length];
    const f=add(a,Z,-.009),v=add(q,Z,-.009);
    b.patch([[0,0,-.766],a,q],0xffffff,'combiner',Z);
    b.quad(a,f,v,q,0xffffff,'prism');
    b.tube(a,q,.00172,0xffffff,'prism',4);
    b.tube([f[0]*1.036,f[1]*1.034,f[2]-.02],[v[0]*1.036,v[1]*1.034,v[2]-.02],.00141,0xffffff,'ghost',4);
  }
  for(const s of LR){
    const x=.342*s;
    // Two independent support shoes with a keeper screw at the top.
    b.tube([x,-.177,-.691],[x+s*.038,-.093,-.724],.021,carbon,'coat',8,.012);
    b.box([x+s*.019,-.127,-.731],[.035,.108,.039],iron,'coat',[-.21,0,-.39*s]);
    b.pad([x+s*.038,-.087,-.715],[.048,.061,.037],.011,carbon);
    screw(b,x+s*.038,-.078,-.694,.0096,s*.79);
    b.box([x+s*.038,-.102,-.694],[.023,.005,.004],0x529477,'lit');
    const foot=[x,-.173,-.652],tip=[x+s*.038,-.087,-.704];
    b.tube(foot,tip,.0099,edge,'metal',10);
    for(const t of [0,.072,.71,.836])b.tube(mid(foot,tip,t),mid(foot,tip,t+.054),.0119,t>.1?iron:carbon,'coat',10);
    b.box([s*.204,-.17,-.684],[.075,.028,.091],carbon);
    label(b,s<0?'HUD':'BRT',s*.204,-.17,-.637,.05,.017,0xd0dcd5);
    for(const j of LR)screw(b,s*.204+j*.031,-.17,-.637,.00351,s*.8+j*.5);
  }
  b.pad([0,-.171,-.709],[.339,.023,.123],.01,rubber);
  b.pad([0,-.156,-.693],[.276,.013,.077],.006,iron);
  b.box([0,-.148,-.694],[.241,.002,.059],0x315c62,'metal');
  for(let j=0;j<7;j++)b.box([0,-.146,-.716+j*.008],[.186,.0012,.0017],0x3b856b,'lit');
  kit.finish(b,g);
  for(const key of ['ghost','prism','combiner'])g.getObjectByName(key).renderOrder=-3;
}

function sidewalls(kit,parent,label){
  const b=new Skin(true);
  // The coaming is a continuous dark backing. No sky leaks between the
  // front panel, pedestal and canted MFD housings at high bank angles.
  b.box([0,-.595,-.904],[1.738,.765,.152],rubber);
  b.box([0,-.518,-.733],[1.458,.413,.137],carbon);
  b.pad([0,-.175,-.739],[.558,.036,.167],.017,0x142024);
  b.tube([-.269,-.166,-.643],[.269,-.166,-.643],.0122,rubber,'rubber',10);
  for(const s of LR){
    const a=[s*.231,-.159,-.653],m=[s*.536,-.129,-.583],z=[s*.69,-.219,-.469];
    for(const [o,v] of [[a,m],[m,z]]){
      b.quad(o,v,add(v,[0,.02,-.158]),add(o,[0,.02,-.158]),0x1e2b2e,'rubber',Y);
      b.quad(o,add(o,Y,-.021),add(v,Y,-.021),v,carbon,'coat',Z);
      b.tube(o,v,.0094,rubber,'rubber',9);
      b.tube(add(o,Y,-.016),add(v,Y,-.016),.0032,edge,'coat',6);
      for(let j=1;j<=12;j++){
        const p=mid(o,v,j/13);
        b.tube(add(p,Z,-.031),add(p,[0,.009,-.089]),.0032,0x080d0e,'rubber',4);
      }
    }
    b.box([s*.659,-.497,-.787],[.581,.553,.142],carbon,'coat',[0,-s*.34,0]);
    b.box([s*.716,-.545,-.241],[.386,.309,.507],0x213135);
    for(let i=0;i<8;i++){
      const x=s*(.522+.014*i);
      b.box([x,-.242,-.325],[.0064,.016,.212],iron);
    }
    // Seat bolsters and leg restraints lie below the controls. The cutout
    // towards the centre leaves room for the paired throttle and cyclic.
    b.pad([s*.303,-.425,-.205],[.117,.207,.436],.032,rubber);
    for(let j=0;j<4;j++)b.pad([s*.298,-.332,-.319+j*.091],[.088,.051,.085],.019,cloth);
    b.pipe([[s*.254,-.337,-.068],[s*.24,-.347,-.17],[s*.232,-.369,-.255]],.0128,0x756951);
    b.ball([s*.163,-.395,-.222],[.131,.103,.224],0x414d41,'rubber',14,9);
    b.box([s*.16,-.305,-.238],[.185,.019,.051],0x30392d);
    const guard=[s*.509,-.309,-.306];
    b.box(guard,[.076,.045,.213],rubber);
    for(let j=0;j<8;j++){
      const p=add(guard,[0,.024,-.094+j*.025]);
      b.box(p,[.072,.006,.012],j%2?rubber:yellow,'coat',[0,.253*s,0]);
    }
    // Egress handhold and the braided seat oxygen line.
    const line=[];
    for(let i=0;i<24;i++){
      const a=i/23;
      line.push([s*(.619-.179*a),-.23-.131*a+.029*Math.sin(5*a),-.525+.391*a]);
    }
    b.pipe(line,.019,rubber,'rubber',10);
    for(let j=1;j<line.length;j++)b.tube(line[j-1],mid(line[j-1],line[j],.38),.0216,iron,'coat',8);
  }
  kit.finish(b,parent);
}

export function shell(kit,scene,body,label){
  const arch=mount(scene,'windshield arch'),glass=mount(scene,'HUD assembly');
  const shade=windshield(kit);
  frame(kit,arch,label);sidewalls(kit,body,label);optics(kit,glass,label);
  return (d,aspect,hudFactor)=>{
    arch.scale.x=clamp(aspect/(16/9),.359,1.59);
    glass.scale.set(hudFactor,1.136,1);
    glass.position.y=-.051+.016*clamp((.865-aspect)/.12,0,1);shade(d);
  };
}
