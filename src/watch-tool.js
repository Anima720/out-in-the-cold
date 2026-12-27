// Portable spade and field controller use the same contact solver as the
// night-shift tools. Each tool and its glove have one shared pivot.
import { THREE as T, clamp, smooth } from './core.js';
import { Builder, mat4 } from './geom.js';
import { grasp, support } from './north-tools.js';
const ink=0x202626, steel=0x899393, olive=0x5b6559, gold=0xb18144;
const H=Math.PI/2;
function make(mats,radio){
  const o=new T.Group(),b=new Builder();
  o.name=radio?'sentry remote':'folding field spade';
  b.cyl(0,.005,0,.016,.016,.153,'grip',ink,0,0,0,19);
  for(let i=-7;i<=8;i++)b.cyl(0,i*.008,0,.0171,.0171,.0046,'grip',0x424744,0,0,0,17);
  b.cyl(0,-.075,0,.019,.022,.012,'anodized',olive,0,0,0,20);
  b.cyl(0,.070,0,.019,.019,.013,'anodized',steel,0,0,0,20);
  if(radio){
    b.boxC(0,.134,.002,.11,.118,.055,'grip',0x272c28,0,0,0,.009);
    b.boxC(0,.137,.003,.105,.11,.061,'anodized',olive,0,0,0,.006);
    b.boxC(0,.149,.035,.089,.055,.009,'grip',ink,0,0,0,.005);
    b.boxC(0,.149,.04,.082,.049,.002,'anodized',0x15323d);
    for(let n=-2;n<=2;n++){
      b.cyl(n*.017,.1,.036,.005,.006,.007,'grip',n===2?0xc25325:ink,H);
      b.boxC(-.022+n*.005,.16,.0415,.002,.011+n*.003,.001,'chrome',0x96eae1);
    }
    b.boxC(.017,.159,.0415,.031,.005,.001,'chrome',0x99f3ee);
    for(const x of [-.034,.034]){
      b.cyl(x,.196,0,.01,.012,.017,'grip',ink);
      for(let j=0;j<4;j++)b.cyl(x,.19+j*.004,0,.012,.012,.002,'grip',0x474d49);
    }
    b.cyl(-.034,.265,0,.0022,.0031,.13,'grip',ink);
    b.cyl(-.034,.326,0,.003,.003,.009,'grip',0x383e39);
    const bar=new T.Mesh(new T.BoxGeometry(.073,.009,.0016),new T.MeshBasicMaterial({color:0x69ffdd}));
    bar.position.set(0,.136,.042);o.add(bar);o.userData.screen=bar;
  }else{
    b.cyl(0,.135,0,.0138,.0149,.131,'anodized',olive,0,0,0,24);
    b.cyl(0,.163,0,.016,.016,.038,'grip',0x3a4644);
    for(let j=0;j<5;j++)b.cyl(0,.15+.006*j,0,.017,.017,.003,'anodized',steel,0,0,0,17);
    b.cyl(0,.207,0,.027,.027,.053,'anodized',olive,0,0,H,18);
    b.cyl(0,.207,0,.012,.012,.061,'chrome',steel,0,0,H,8);
    b.cyl(0,.207,0,.006,.006,.063,'grip',ink,0,0,H,8);
    const blade=new T.Shape();
    blade.moveTo(-.074,.214);
    blade.lineTo(-.077,.346);blade.lineTo(-.056,.372);blade.lineTo(0,.396);
    blade.lineTo(.056,.372);blade.lineTo(.077,.346);blade.lineTo(.074,.214);
    blade.lineTo(.039,.214);blade.lineTo(.025,.238);blade.lineTo(-.025,.238);blade.lineTo(-.039,.214);blade.closePath();
    const geo=new T.ExtrudeGeometry(blade,{depth:.003,bevelEnabled:true,bevelThickness:.0015,bevelSize:.002,bevelSegments:2});
    const p=geo.attributes.position;
    for(let i=0;i<p.count;i++)p.setZ(i,p.getZ(i)+1.78*p.getX(i)**2+.038*(p.getY(i)-.24));
    geo.computeVertexNormals();b.add(geo,'anodized',0x53605e,mat4(0,0,0));
    b.cyl(0,.264,.004,.006,.014,.094,'anodized',olive,0,0,0,16);
    for(const sign of [-1,1]){
      b.boxC(sign*.055,.218,.012,.041,.011,.021,'grip',ink,0,0,0,.003);
      b.boxC(sign*.042,.286,.008,.006,.119,.008,'anodized',0x727976,.04,0,-sign*.065,.003);
      b.boxC(sign*.028,.385,.013,.062,.004,.004,'chrome',steel,0,0,-sign*.407);
      b.cyl(sign*.012,.242,.012,.004,.004,.004,'chrome',gold,H,0,0,8);
    }
  }
  grasp(o,b,mats,{side:'R',tag:radio?'fieldSwitch':'spadeGrip',palm:[.02325,-.006,.00187],
    fwd:[-.632,.26,-.803],up:[.803,-.03,-.632],
    grip:[{cyl:[[0,0,0],.015,.072,[0,0,0]]}],
    curl:Array(4).fill([1.7,1.84,1.08]),spread:-.39,thumb:{dir:[-.70,-.88,-.63],bend:[.05,1.03,.80]}});
  b.build(mats,o,{cast:false});return o;
}

// Same material family and hand skeleton as the field controller. Build
// these before the viewmodel preflight so the first purchase is warm.
function supply(mats,id){
  const g=new T.Group(),b=new Builder();
  const color=id===2?0x754338:id===1?0x555e42:0x30383a;
  const depth=id===3?.027:.057;
  b.boxC(.028,.031,-.014,.174,.223,depth,'grip',color,0,0,0,.012);
  for(const s of [-1,1])b.boxC(.028+s*.056,.031,.016,.021,.204,.009,'grip',0x323633);
  if(id===2){
    b.boxC(.029,.063,.023,.09,.084,.005,'grip',0xd4c9ad);
    b.boxC(.029,.063,.027,.019,.068,.005,'grip',0x91352e);
    b.boxC(.029,.063,.028,.066,.019,.005,'grip',0x91352e);
  }else{
    for(let i=0;i<5;i++)b.boxC(.028,.033+i*.008,.024,.063-.004*i,.003,.003,'grip',0x899085);
    if(id===1)for(let i=0;i<7;i++)b.cyl(-.036+i*.021,.136,-.009,.006,.009,.057,'anodized',0xb69760);
  }
  grasp(g,b,mats,{side:'R',tag:'supplyGrip',palm:[.135,.012,.016],
    fwd:[-.61,.413,-.691],up:[.62,-.2,-.71],curl:Array(4).fill([1.21,1.08,.86]),spread:-.29,
    grip:[{cyl:[[.111,.015,.001],.023,.1,[0,0,0]]}],thumb:{dir:[-.93,.19,.3],bend:[.2,.44,.3]}});
  b.build(mats,g,{cast:false});return g;
}
export function prepareFieldTools(w,mats){
  for(const [key,obj] of [['fieldPad',make(mats,true)],['fieldSpade',make(mats,false)],
      ['kit1',supply(mats,1)],['kit2',supply(mats,2)],['kit3',supply(mats,3)]]){
    w[key]=obj;obj.visible=false;w.cam.add(obj);
  }
}
export function engineerHands(w,mats,work){
  if(w.fieldTool)w.fieldTool.visible=false;
  if(!work?.valid||w.hidden)return false;
  const pack=work.id<=4,radio=work.id===12,key=pack?'kit'+Math.min(3,work.id):radio?'fieldPad':'fieldSpade';
  if(!w[key]){w[key]=make(mats,radio);w.cam.add(w[key]);}
  const o=w.fieldTool=w[key];
  w.root.visible=w.knife.pivot.visible=w.throwArm.pivot.visible=false;
  w.flash.visible=false;w.flashLight.intensity=0;o.visible=true;
  const u=work.u,raise=smooth(clamp(Math.min(u,1-u)*8,0,1));
  const narrow=Math.max(0,1.13-w.cam.aspect);
  if(pack){
    const tuck=smooth((u-.41)*2.2);
    o.position.set(.024+.043*tuck,-.158-.29*(1-raise)-.065*tuck,-.476-narrow*.18+.19*tuck);
    o.rotation.set(-.32+.22*tuck,-.17+.24*tuck,-.24+.29*tuck);
  }else if(radio){
    const screen=o.userData.screen;
    screen.scale.x=Math.max(.015,u);screen.position.x=-.0365*(1-u);
    o.position.set(.112,-.155-.32*(1-raise)+Math.sin(u*10)*.003,-.488-narrow*.19);
    o.rotation.set(-.31+.084*Math.sin(u*8),-.19,.083+.161*raise);
  }else{
    const t=clamp((u-.096)/.803,0,1)*2;
    const cycle=t%1,hit=smooth(clamp((cycle-.16)*3.1,0,1))-smooth(clamp((cycle-.58)*2.47,0,1));
    const toss=Math.sin(cycle*Math.PI*2);
    o.position.set(.148-.068*hit+.038*toss,-.145-.035*hit-.34*(1-raise),-.455-.12*hit-.15*narrow);
    o.rotation.set(-.835-hit*1.11,.19+.3*hit,.38-.22*toss);
  }
  support(o,.306,-.277-.026*(1-raise),-.105);
  return true;
}
