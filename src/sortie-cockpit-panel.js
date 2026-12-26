import { THREE as T, clamp, mulberry32 } from './core.js';
import { Skin, mount, TAU, LR, X, Y, Z, times, add } from './airframe-kit.js';

const bark=0x162127,body=0x2a383e,bevel=0x43555c,shadow=0x090f12,steel=0x839196;
const phosphor=0xb0edcf,alum=0xa1afb0,amber=0xe8a342,red=0x94341e;

function uv(x,y,w,h,W,H){
  return [[x/W,1-(y+h)/H],[(x+w)/W,1-(y+h)/H],[(x+w)/W,1-y/H],[x/W,1-y/H]];
}
function silkScreen(kit,width,height,key){
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d');
  const map=kit.own(new T.CanvasTexture(canvas));
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  kit.mats[key]=kit.own(new T.MeshBasicMaterial({
    vertexColors:true,map,toneMapped:false,transparent:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
  }));
  return ctx;
}

export function stencilKit(kit){
  // Shared legends in an 8 × 8 atlas, with room for the long switch
  // labels. Only this static surface and the dials need mipmaps.
  const width=2048,height=512;
  const legends=silkScreen(kit,width,height,'etched legends'),slots=new Map();
  legends.textAlign='center';legends.textBaseline='middle';
  legends.fillStyle='#ffffff';legends.font='bold 42px Consolas, monospace';
  function label(b,s,x,y,z,w,h,color=phosphor,u=X,v=Y){
    let tile=slots.get(s);
    if(!tile){
      const col=slots.size%8,row=Math.floor(slots.size/8);
      const cx=col*256+128,cy=row*64+32;
      const span=Math.min(246,Math.ceil(legends.measureText(s).width)+5);
      legends.fillText(s,cx,cy+1,span-4);
      tile=uv(cx-span*.5,cy-27,span,54,width,height);slots.set(s,tile);
    }
    b.card([x,y,z],times(u,w),times(v,h),color,'etched legends',tile);
  }
  return label;
}

function dialArt(kit){
  const c=silkScreen(kit,1024,256,'luminous instrument scales');
  const design=[
    ['N1 L',100,10,.895],['N1 R',100,10,.895],['ALT',400,8,.885],['G',8,8,.671]
  ];
  for(const [index,[s,limit,steps,redline]] of design.entries()){
    c.save();c.translate(index*256+128,128);
    const base=c.createRadialGradient(0,0,5,0,0,123);
    base.addColorStop(0,'#153139');base.addColorStop(.78,'#0b2026');base.addColorStop(1,'#030709');
    c.fillStyle=base;c.beginPath();c.arc(0,0,123,0,TAU);c.fill();
    const sweep=4.62,zero=-2.31;
    for(const [a,z,color] of [[0,redline,'#5a9786'],[redline,1,index<2?'#ffbf54':'#eb6148']]){
      c.lineWidth=5;c.strokeStyle=color;
      c.beginPath();c.arc(0,0,108,zero+sweep*a-Math.PI*.5,zero+sweep*z-Math.PI*.5);c.stroke();
    }
    for(let i=0;i<=5*steps;i++){
      const t=zero+sweep*i/(steps*5),x=Math.sin(t),y=-Math.cos(t),major=!(i%5);
      c.lineWidth=major?4:1.7;c.strokeStyle=major?'#f2fae8':'#72a89d';
      c.beginPath();c.moveTo(x*101,y*101);c.lineTo(x*(major?82:92),y*(major?82:92));c.stroke();
      if(major&&!(i%10)){
        c.fillStyle='#d4f4cf';c.font='bold 22px Consolas, monospace';
        c.textAlign='center';c.textBaseline='middle';c.fillText(Math.round(i*limit/(steps*5)),x*66,y*66);
      }
    }
    c.font='bold 25px Consolas, monospace';c.fillStyle='#85d3ca';c.fillText(s,0,61);
    c.restore();
  }
}

export function screw(b,x,y,z,r=.0047,angle=0){
  b.tube([x,y,z-.0018],[x,y,z+.001],r,shadow,'coat',8);
  b.tube([x,y,z+.001],[x,y,z+.0021],r*.727,steel,'metal',7);
  b.box([x,y,z+.00232],[r*1.1,r*.239,.00062],bark,'coat',[0,0,angle]);
}

export function knob(b,x,y,z,r=.016,mark=.29){
  const p=[x,y,z];
  b.lathe(p,Z,[[-.001,0],[-.001,r*1.16],[.004,r*1.16],[.006,r],[.024,r],[.027,r*.84],[.027,.001]],
    [shadow,bark,steel,body,bevel,bark],'coat',14);
  for(let i=0;i<12;i++){
    const f=i*TAU/12,off=[r*Math.cos(f),r*Math.sin(f),0];
    b.tube(add(add(p,off),Z,.007),add(add(p,off),Z,.023),r*.108,shadow,'rubber',4);
  }
  b.box([x+r*.471*Math.sin(mark),y+r*.471*Math.cos(mark),z+.0274],[.0029,r*.637,.0011],
    0xbdd1b8,'lit',[0,0,-mark]);
}

function mfd(kit,parent,label,s){
  const g=mount(parent,s<0?'left radar repeater':'right stores management',[s*.446,-.313,-.632]);
  g.rotation.set(-.247,-s*.286,0,'YXZ');
  const b=new Skin(true),w=.244;
  b.pad([0,0,-.051],[.378,.364,.093],.026,shadow);
  b.pad([0,0,-.021],[.369,.355,.052],.018,bevel);
  b.pad([0,0,-.018],[.362,.348,.052],.015,body);
  b.pad([0,0,.006],[.277,.278,.019],.011,shadow);
  b.pad([0,0,.011],[.256,.256,.013],.009,0x3b5b58);
  b.card([0,0,.0184],[w,0,0],[0,w,0],0xffffff,'mission displays',
    uv(s<0?1:433,1,430,430,864,432));
  const names=s<0?
    [['MAP','TAC','TGT','RNG','TRK'],['GAIN','BRT','NAV','SYS','DCL']]:
    [['SMS','A/G','GUN','RKT','BMB'],['TEST','JETT','LOAD','PROG','BRT']];
  for(const j of LR){
    for(let i=-2;i<=2;i++){
      const off=i*.043;
      for(const side of [false,true]){
        const x=side?j*.151:off,y=side?off:j*.149;
        b.box([x,y,.012],side?[.031,.036,.012]:[.037,.031,.012],bark);
        b.pad([x,y,.022],side?[.023,.029,.015]:[.03,.022,.015],.004,shadow);
        b.box([x,y+.008,.03],[.018,.0012,.001],bevel);
        if(side){
          const p=[x-j*.002,y,.0306];
          b.patch([add(p,X,-j*.005),add(add(p,X,j*.004),Y,.004),add(add(p,X,j*.004),Y,-.004)],
            0x6a9988,'lit',Z);
        }else label(b,names[j===1?0:1][i+2],x,y,.0306,.024,.011);
      }
    }
    for(const a of LR){
      screw(b,j*.171,a*.163,.009,.0052,j*.32+a);
      screw(b,j*.128,a*.128,.016,.0039,a*.91);
      b.box([j*.149,a*.114,.011],[.014,.0032,.003],a===1?0x4fa580:0x9cae88,'lit');
    }
  }
  knob(b,-.146,-.144,.013,.014,-.48);
  knob(b,.146,-.144,.013,.014,.64);
  label(b,s<0?'A1   RDR':'A2   SMS',-.145,.146,.013,.046,.012,alum);
  for(let i=0;i<4;i++)b.box([.134+i*.009,.145,.011],[.005,.011,.006],i<3?0x4db28a:0x1e483e,i<3?'lit':'coat');
  // Anti-reflection hoods, recessed bottom lip and a rubber glare seal.
  b.box([0,.176,.013],[.377,.012,.073],shadow,'rubber',[-.112,0,0]);
  b.tube([-.185,.18,.047],[.185,.18,.047],.0044,bevel,'coat',6);
  b.box([0,-.173,.015],[.358,.014,.034],bark);
  for(const j of LR)b.box([j*.178,.005,.009],[.012,.346,.042],bark);
  kit.finish(b,g);
}

function gauge(kit,b,parent,index,x,y,r){
  const p=[x,y,.011];
  b.lathe(p,Z,[[0,.002],[0,r*1.132],[.006,r*1.162],[.014,r*1.14],[.019,r*1.053],[.021,r*.98],[.017,r*.926]],
    [shadow,body,bevel,shadow,steel,bark],'coat',28);
  b.card([x,y,.029],X.map(v=>v*r*2.04),Y.map(v=>v*r*2.04),0xffffff,'luminous instrument scales',
    uv(index*256,0,256,256,1024,256));
  for(let i=0;i<4;i++){
    const a=(i+.5)*TAU/4;
    screw(b,x+Math.sin(a)*r*1.096,y+Math.cos(a)*r*1.096,.025,.0021,i+.15);
  }
  const needle=mount(parent,'servo '+index,[x,y,.032]),pointer=new Skin();
  pointer.patch([[-.0029,-r*.213,0],[.0029,-r*.213,0],[.00067,r*.839,0]],0xffefbb,'lit',Z);
  pointer.box([0,r*.72,.0008],[.0027,r*.214,.0013],0xee7729,'lit');
  kit.finish(pointer,needle);
  b.tube([x,y,.032],[x,y,.036],r*.097,0x50636a,'metal',10);
  b.tube([x,y,.036],[x,y,.037],r*.056,bark,'coat',8);
  return needle;
}

function tileLamp(kit,parent,pos,w,h,color,name){
  const g=kit.own(new T.PlaneGeometry(w,h));
  const m=kit.own(new T.MeshBasicMaterial({color,toneMapped:false}));
  const lamp=new T.Mesh(g,m);lamp.position.fromArray(pos);lamp.name=name;parent.add(lamp);return lamp;
}

function primary(kit,parent,label){
  const g=mount(parent,'flight and engine instruments',[0,-.321,-.688]);
  g.rotation.x=-.245;
  const b=new Skin(true);
  b.pad([0,0,-.065],[.568,.411,.14],.033,shadow);
  b.pad([0,0,-.031],[.53,.357,.082],.018,body);
  b.pad([0,.036,.001],[.204,.208,.031],.022,0x1c292e);
  b.lathe([0,.03,.01],Z,[[0,.095],[.008,.096],[.022,.091],[.027,.086],[.027,.083],[.022,.08]],
    [shadow,bevel,bark,steel,shadow],'coat',44);
  b.card([0,.03,.033],[.17,0,0],[0,.17,0],0xffffff,'attitude');
  for(const s of LR)for(const t of LR)screw(b,.089*s,.03+.09*t,.018,.0044,s*.32+t*.47);
  const gauges=[];
  for(const s of LR){
    gauges.push(gauge(kit,b,g,s<0?0:1,.169*s,.054,.051));
    gauges.push(gauge(kit,b,g,s<0?2:3,.169*s,-.071,.047));
    for(let i=0;i<4;i++){
      const x=s*.239,y=.079-i*.031;
      b.pad([x,y,.013],[.02,.021,.009],.004,shadow);
      b.box([x,y,.019],[.012,.005,.003],i===0?0xb48a41:i===3?0x253937:0x519c72,i===3?'coat':'lit');
    }
    for(const a of LR)screw(b,s*.247,.148*a,.011,.0057,s*.47+a);
  }
  for(const [i,s] of ['HYD','ENG 1','FLT','ENG 2','LINK'].entries()){
    const x=(i-2)*.087;
    b.pad([x,.146,.017],[.084,.029,.018],.004,shadow);
    b.box([x,.146,.026],[.074,.021,.003],0x16483a);
    label(b,s,x,.146,.0284,s.length*.0091,.017,0xa6e9b7);
  }
  for(let i=0;i<4;i++)for(let j=0;j<3;j++){
    const x=(i-1.5)*.043,y=-.096-.037*j;
    b.pad([x,y,.019],[.037,.032,.021],.005,bark);
    label(b,['1','2','3','RCL','4','5','6','CLR','7','8','9','ENT'][j*4+i],x,y,.03,i===3?.023:.012,.016);
  }
  kit.finish(b,g);
  // Mount warnings under their own anti-glare hoods, on the brow above
  // each display just clear of the projector support beam.
  const brow=mount(parent,'glare shield annunciators'),face=new Skin(true);
  const lamps=[],wash=[];
  for(const s of LR){
    const x=s*.478,y=-.118;
    face.pad([x,y,-.622],[.124,.046,.058],.008,bevel);
    face.pad([x,y,-.596],[.118,.04,.012],.006,bark);
    face.pad([x,y,-.591],[.087,.035,.011],.005,shadow);
    face.box([x,y+.022,-.608],[.126,.005,.056],bark);
    face.box([x,y+.022,-.58],[.124,.002,.0015],steel);
    for(const a of LR)screw(face,x+a*.05,y,-.59,.0047,a+s*.73);
    lamps.push(tileLamp(kit,brow,[x,y,-.585],.079,.027,0x093a31,s<0?'temperature caution':'terrain caution'));
    label(face,s<0?'TEMP':'ALT',x,y,-.584,s<0?.056:.042,.021,creamTint);
    const glow=kit.halo(brow,[x,y,-.579],0xff6816,.147,0);
    glow.scale.y=.081;wash.push(glow);
  }
  kit.finish(face,brow);
  return d=>{
    const positions=[.312+.671*d.throttle+.006*Math.sin(d.time*4.7),clamp(d.alt/400,0,1),
      .312+.671*d.throttle+.005*Math.sin(d.time*5.64),clamp(d.g/8,0,1)];
    for(let j=0;j<4;j++)gauges[j].rotation.z=2.31-4.62*positions[j];
    for(let i=0;i<2;i++){
      const caution=i===0?d.heat>.84:d.alt<60;
      lamps[i].material.color.setHex(caution?(i?0xbc461c:0xc24414):0x194038);
      // Keep the low green standby glow resident from the first frame.
      // A warning then changes colour without compiling a new sprite pass.
      wash[i].material.color.setHex(caution?0xff6816:0x479374);
      wash[i].material.opacity=caution?.33+.12*Math.sin(d.time*9):.064;
    }
  };
}
const creamTint=0xffebc2;

function secondary(kit,parent,label,s){
  const panel=mount(parent,s<0?'electrical panel':'armament panel',[.651*s,-.287,-.48]);
  panel.rotation.set(-.462,-s*.487,0,'YXZ');
  const b=new Skin(true);
  b.pad([0,0,-.032],[.169,.356,.081],.016,shadow);
  b.pad([0,0,-.012],[.157,.339,.054],.009,body);
  for(const j of LR)for(const t of LR)screw(b,j*.066,t*.156,.016,.0046,t+j*.32);
  label(b,s<0?'BUS  /  PWR':'MASTER  ARM',0,.142,.016,.105,.016,0xcee8e2);
  for(let j=0;j<3;j++){
    const x=(j-1)*.046;
    b.tube([x,.096,.017],[x,.096,.03],.014,shadow,'coat',12);
    b.tube([x,.096,.027],[x,.096,.036],.01,steel,'metal',7);
    b.tube([x,.096,.034],[x,.108,.059],.0044,alum,'metal',8);
    b.ball([x,.109,.06],.0071,j===2?red:shadow,'rubber',8,5);
    b.box([x,.063,.017],[.021,.006,.004],j<2?0x4ab48a:0xcf8b25,'lit');
    for(const t of LR)b.tube([x+.016*t,.078,.018],[x+.016*t,.113,.035],.0031,bevel,'metal',5);
  }
  for(const u of LR){
    knob(b,u*.035,.015,.018,.019,.67*u);
    label(b,s<0?u<0?'BAT':'INV':u<0?'SAFE':'MODE',u*.035,-.025,.016,.035,.013);
  }
  b.box([0,-.046,.016],[.13,.0017,.002],steel);
  for(const t of LR){
    b.box([.038*t,-.094,.021],[.057,.077,.026],shadow);
    b.pad([.038*t,-.099,.035],[.039,.048,.021],.006,s*t<0?red:oliveDrab);
    b.box([.038*t,-.089,.047],[.028,.005,.002],s*t<0?amber:steel);
  }
  kit.finish(b,panel);
}
const oliveDrab=0x364839;

export function panel(kit,parent,label){
  dialArt(kit);
  for(const s of LR){mfd(kit,parent,label,s);secondary(kit,parent,label,s);}
  return primary(kit,parent,label);
}
