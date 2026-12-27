// Occupied shift office. Surface details, paperwork and furniture share the
// mine's existing material batches, plus a single printed-paper atlas.
import { THREE as T, mulberry32 } from './core.js';
import { mat4,canvasTex } from './geom.js';
import { block,beam,cable } from './industry.js';
import { lining } from './office-finishes.js';

const half=Math.PI*.5,steel=0x6a7374,ink=0x302f2b,brass=0x976536;
const sx=[-1,1];

function forms(b){
  const map=canvasTex(1536,1024,(c,w,h,r)=>{
    for(let i=0;i<12;i++){
      const x=i%4*384,y=Math.floor(i/4)*341;
      c.save();c.translate(x+2,y+2);
      c.beginPath();c.rect(0,0,380,337);c.clip();
      c.fillStyle=i===6?'#46251b':i===7?'#243337':i===8?'#384c4c':i===9?'#d1a249':i%2?'#d5c7a6':'#bcb7a0';
      c.fillRect(0,0,380,337);
      const text=(txt,u,v,k,fill='#2d3738',font='monospace')=>{
        c.fillStyle=fill;c.font='bold '+k+'px '+font;c.fillText(txt,u,v,346);
      };
      if(i<6){
        text(['ВЕДОМОСТЬ','СМЕННЫЙ ЖУРНАЛ','НАКЛАДНАЯ','СВОДКА','ДИСПЕТЧЕРСКАЯ','ПРОПУСК'][i],18,39,27);
        text('07   /   430      № '+(13648+i*134),18,60,13);
        c.fillStyle='#394445';c.fillRect(14,72,346,4);
        c.fillStyle='#57494799';
        for(let j=0;j<11;j++){
          c.fillRect(19,86+j*19,340,1);
          for(let n=0;n<3;n++)if(r()>.08){
            c.fillRect(25+n*112,94+j*19,35+r()*64,2.8);
            c.fillRect(25+n*112,98+j*19,15+r()*34,2.1);
          }
        }
        for(const u of [18,125,241,358])c.fillRect(u,86,1,191);
        c.translate(245,254);c.rotate(-.23+r()*.17);
        c.strokeStyle='#8c2b16a6';c.lineWidth=4;c.strokeRect(-38,-24,144,49);
        text(i%2?'ПРИНЯТО':'СКЛАД 07',-28,6,23,'#8f271b');
      }else if(i===6){
        text('ГРАФИК',23,52,39,'#d5c690');text('СМЕНА   03',23,85,23,'#cea468');
        for(let j=0;j<8;j++){
          text(['00  15','01  40','03  00','03  15','04  10','04  25','05  00','06  30'][j],24,117+j*27,21,'#d5ccb2');
          c.fillStyle='#9ca495';c.fillRect(125,110+j*27,60+r()*146,3);
          c.fillStyle=j===3?'#df6239':'#bfc7b1';c.fillRect(327,101+j*27,14,15);
        }
      }else if(i===7){
        text('−430 М',27,113,93,'#dcdec5');text('СТВОЛ   02',27,200,46,'#f8b551');
        text('ПОДЪЁМ',27,275,49,'#b6c7c8');
        c.strokeStyle='#ddc276';c.lineWidth=6;c.strokeRect(10,10,360,317);
      }else if(i===8){
        text('ШАХТА НОМЕР 7',23,48,34,'#edddac');
        c.strokeStyle='#61acb8';c.lineWidth=4;
        for(let j=0;j<7;j++){
          c.beginPath();c.moveTo(14,75+j*30);c.lineTo(108,75+j*30);
          c.lineTo(154,113+j*30);c.lineTo(362,113+j*30);c.stroke();
        }
        for(let j=0;j<16;j++){
          c.fillStyle='#dacab0';c.fillRect(45+r()*271,88+r()*204,30,8);
        }
      }else if(i===9){
        c.fillStyle='#211f16';
        for(let j=-2;j<9;j++){
          c.setTransform(1,0,-.64,1,x+2,y+2);
          c.fillRect(j*71,0,32,41);c.fillRect(193+j*71,295,32,42);
        }
        c.setTransform(1,0,0,1,x+2,y+2);
        c.beginPath();
        for(const [a,d] of [[197,57],[139,162],[182,151],[162,215],[246,123],[201,133],[238,57]])c.lineTo(a,d);
        c.fill();text('ВЫСОКОЕ НАПРЯЖЕНИЕ',19,260,24);
      }else{
        text(i===10?'ИНВ. 047':'07–КП',15,139,85);text('№ 25  •  СКЛАД',18,218,37);
        for(let j=0;j<61;j++){c.fillStyle='#343030';c.fillRect(22+5.4*j,245,1.2+r()*3.2,58);}
      }
      c.restore();
    }
    for(let i=0;i<9000;i++){
      c.fillStyle=r()>.67?'#3525141f':'#fff7db17';
      c.fillRect(r()*w,r()*h,1+6*r(),r()*3);
    }
  },{repeat:false,seed:647});
  const material=new T.MeshStandardMaterial({map,roughness:.89,envMapIntensity:.27});
  material.name='Shift documents';
  function print(id,x,y,z,w,h,ry=0,rx=0,rz=0){
    const g=new T.PlaneGeometry(w,h),uv=g.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,(384*(id%4)+5+374*uv.getX(i))/1536,
      1-(341*Math.floor(id/4)+5+331*(1-uv.getY(i)))/1024);
    b.add(g,'manifest',0xffffff,mat4(x,y,z,rx,ry,rz),0);
  }
  return {material,print};
}

function desk(b,print){
  // The collision footprint is unchanged. The steel pedestals and a timber
  // modesty board meet the real underside of the writing surface.
  b.boxC(8.3,.791,-62.6,2.65,.067,1.65,'wood',0xe0ab68,0,0,0,.015);
  block(b,8.3,.406,-63.31,2.55,.656,.118,'wood',0x92785b);
  for(const s of sx){
    const x=8.3+s*.941;
    block(b,x,.412,-62.6,.694,.666,1.49,'pGreen',0xffffff);
    block(b,x,.078,-62.6,.61,.083,1.405,'dark',ink);
    for(let j=0;j<3;j++){
      const y=.222+j*.212;
      b.boxC(x,y,-61.826,.663,.197,.049,'pBridge',0xffffff,0,0,0,.007);
      for(const d of sx)block(b,x+d*.092,y+.043,-61.775,.023,.024,.075,'steel',steel);
      b.cyl(x,y+.043,-61.74,.013,.013,.205,'steel',0x999688,0,0,half,7);
      block(b,x,y-.039,-61.797,.18,.069,.015,'dark',ink);
      print(10+j%2,x,y-.039,-61.788,.156,.06);
      if(!j)b.cyl(x+.24,y,-61.798,.019,.019,.026,'steel',brass,half,0,0,8);
    }
  }
  block(b,8.3,.716,-61.807,2.63,.014,.053,'steel',brass);
  block(b,8.33,.826,-62.615,1.17,.003,.79,'pGreen',0xffffff);
  print(0,7.511,.855,-62.413,.298,.335,0,-half,.137);
  print(2,9.208,.843,-62.211,.30,.36,0,-half,-.216);
  print(5,8.041,.826,-62.021,.126,.086,0,-half,-.23);
  for(let i=0;i<5;i++){
    const x=8.75+i*.116;
    b.cyl(x,.916,-62.986,.012,.012,.016,'dark',ink,half,0,0,8);
    print(i%2,x,1.079,-62.982,.064,.144);
  }
  // A jointed lamp with a real reflector and visible fasteners.
  const x=9.384,z=-62.633;
  b.cyl(x,.851,z,.112,.142,.048,'pGreen',0xffffff,0,0,0,16);
  for(const s of sx){
    const dz=.027*s;
    beam(b,[x,.87,z+dz],[9.53,1.23,z+dz],.023,.012,'steel',steel);
    beam(b,[9.53,1.23,z+dz],[9.003,1.533,-62.421+dz],.023,.012,'pGreen',0xffffff);
  }
  for(const [a,y,d] of [[x,.888,z],[9.53,1.23,z],[9.003,1.533,-62.421]]){
    b.cyl(a,y,d,.034,.034,.091,'dark',ink,half,0,0,8);
    b.cyl(a,y,d,.018,.018,.114,'steel',brass,half,0,0,6);
  }
  b.cyl(9.003,1.47,-62.421,.066,.087,.101,'pGreen',0xffffff);
  b.cyl(8.986,1.377,-62.421,.085,.179,.131,'pGreen',0xffffff,0,0,-.24,18);
  b.cyl(8.969,1.311,-62.421,.181,.18,.011,'steel',brass,0,0,-.24,18);
  b.cyl(8.967,1.304,-62.421,.162,.162,.01,'deskGlow',0xffffff,0,0,-.24,18);
  cable(b,[[9.456,.862,-62.633],[9.65,.862,-62.929],[9.728,.137,-63.17],[9.729,.073,-63.4],[10.93,.41,-63.77]],.009);
  // Pen, holder, tea stain and the lapel radio lead.
  b.cyl(7.147,.89,-62.91,.051,.046,.123,'dark',ink);
  for(let i=0;i<5;i++)b.cyl(7.124+i*.012,.975,-62.893-(i%3)*.018,.005,.005,.174,i%2?'file':'steel',steel,0,0,(2-i)*.098,6);
  b.cyl(7.98,.834,-62.288,.006,.006,.194,'dark',ink,half,0,.65,6);
  b.add(new T.TorusGeometry(.074,.0028,4,22),'dark',0x64513a,mat4(7.497,.826,-62.06,half));
}

function records(b,print,cols){
  // The shelves are deep enough to obstruct the player only at this wall.
  // Trays and file spines share the same front face on the negative Z side.
  const r=mulberry32(9306),z=-56.524,x=9.832;
  for(const d of sx)for(const a of sx){
    block(b,x+.983*d,1.151,z+.34*a,.046,2.24,.043,'pGreen',0xffffff);
    block(b,x+.983*d,.076,z+.34*a,.088,.073,.087,'dark',ink);
  }
  for(const d of sx)beam(b,[x+d*.983,.104,z+.34],[x-d*.983,2.219,z+.34],.026,.016,'steel',steel);
  for(let j=0;j<5;j++){
    const y=.158+j*.51;
    block(b,x,y-.016,z,2.011,.032,.716,'pBridge',0xffffff);
    if(!j||j===3){
      for(let n=0;n<3;n++){
        const a=x-.598+n*.592,h=.284+r()*.132,k=z-.023+r()*.099;
        block(b,a,y+h*.5,k,.54,h,.524,'wood',n===2?0xc9a786:0x997e63);
        block(b,a,y+h,k,.565,.061,.542,'wood',0xd0af84);
        print(10+(j+n)%2,a+.082,y+h*.43,k-.263,.224,.109,Math.PI);
        block(b,a-.144,y+h*.5,k-.264,.052,h,.006,'paper',0xffffff);
      }
    }else if(j<3){
      const n=j===1?10:5;
      for(let i=0;i<n;i++){
        const a=x-.866+i*.117,h=.35+r()*.065;
        block(b,a,y+h*.5,z-.111,.109,h,.385,i%7?'pGreen':'file',0xffffff);
        print(i%5,a,y+.204,z-.305,.085,.157,Math.PI);
        b.cyl(a,y+.073,z-.31,.022,.022,.016,'dark',ink,half,0,0,8);
      }
      if(j===2)for(let i=0;i<11;i++){
        const a=x+.012+r()*.036;
        block(b,a,y+i*.024+.012,z-.087,.397,.024,.412,i%4?'paper':'file',0xffffff,.12*r()-.06);
      }
      for(let i=0;i<3;i++){
        const a=x+.384+i*.162;
        b.cyl(a,y+.23,z-.106,.071,.071,.574,'paper',0xffffff,half,0,0,11);
        b.cyl(a,y+.23,z-.107,.045,.045,.577,'dark',0x6f5943,half,0,0,11);
        b.cyl(a,y+.23,z-.081,.074,.074,.077,'pRust',0xffffff,half,0,0,11);
      }
      block(b,x+.551,y+.079,z-.132,.538,.158,.42,'wood',0xae8e63);
    }else for(const d of [-.64,-.18,.6]){
      // Pressed mine helmets with a lamp mount and rolled lip.
      const a=x+d;
      b.add(new T.SphereGeometry(.15,14,6,0,Math.PI*2,0,half),'file',0xffffff,mat4(a,y+.03,z-.104,0,0,0,1,.737,1.1));
      b.cyl(a,y+.019,z-.121,.176,.183,.03,'file',0xffffff,0,0,0,17);
      b.cyl(a,y+.044,z-.104,.158,.158,.04,'dark',ink,0,0,0,15);
      b.cyl(a,y+.078,z-.261,.041,.041,.06,'pGreen',0xffffff,half,0,0,10);
      b.cyl(a,y+.078,z-.292,.031,.031,.007,'steel',0xc6cbd4,half,0,0,10);
    }
  }
  cols.push([x-1.01,.04,z-.378,x+1.01,2.24,z+.375,'metal']);
  // Additional records on the existing cork board, locker doors and cases.
  for(let i=0;i<7;i++){
    const a=6.42+i*.29;
    print(i%6,a,1.881+(i%3-1)*.034,-67.901,.244,.361);
    if(i%2)print(i===3?8:i===1?1:4,a+.016,1.445,-67.915,.412,.383);
  }
  for(const i of sx){
    block(b,7.3,1.8+.649*i,-67.891,2.455,.036,.084,'wood',0xae8c6c);
    block(b,7.3+i*1.213,1.8,-67.891,.036,1.33,.083,'wood',0xae8c6c);
  }
  for(const z of [-67.1,-66.2,-65.3]){
    print(11,10.366,1.035,z,.202,.115,-half);
    for(const d of sx){
      block(b,10.358,.81,z+d*.374,.059,1.538,.018,'pGreen',0xffffff);
      block(b,10.357,.81+d*.77,z,.058,.018,.759,'pGreen',0xffffff);
      block(b,10.335,.81+d*.49,z-.375,.051,.095,.052,'steel',steel);
    }
    b.cyl(10.323,.894,z+.185,.033,.033,.054,'steel',brass,0,0,half,8);
  }
  for(let i=0;i<3;i++)print(i===2?10:11,4.685+i*.9,.493,-65.895,.24,.15);
  for(let i=0;i<8;i++){
    const a=i<5?6.9+r()*.89:9.35+r(),k=i<5?-61.488+r()*1.54:-64.29-r()*.27;
    print(i%5,a,.043+.0004*i,k,.226,.306,0,-half,r()*2.72);
  }
}

function services(b,print,cols){
  // A wall clock and two isolators frame the survey without covering it.
  const z=-64.026;
  b.cyl(10.902,2.082,z,.33,.33,.152,'pGreen',0xffffff,0,0,half,32);
  b.cyl(10.818,2.082,z,.294,.294,.017,'paper',0xffffff,0,0,half,32);
  for(let i=0;i<12;i++){
    const a=half*i/3;
    beam(b,[10.797,2.082+.228*Math.cos(a),z+.228*Math.sin(a)],
      [10.797,2.082+.269*Math.cos(a),z+.269*Math.sin(a)],.011,i%3?.012:.022,'dark',ink);
  }
  beam(b,[10.785,2.082,z],[10.785,2.219,z-.169],.008,.021,'dark',ink);
  beam(b,[10.775,2.082,z],[10.775,2.028,z+.143],.008,.029,'dark',ink);
  b.cyl(10.77,2.082,z,.023,.023,.03,'steel',brass,0,0,half,8);
  for(const a of [-63.77,-63.488]){
    block(b,10.952,.46,a,.093,.196,.169,'pBridge',0xffffff);
    b.cyl(10.894,.491,a,.05,.05,.041,'dark',ink,0,0,half,8);
  }
  for(let i=0;i<3;i++){
    const x=10.938-i*.066;
    block(b,x,2.887,-62,.044,.035,11.88,'steel',steel);
    const a=-59.4+i*.134;
    b.cyl(x,2.595,a,.018,.018,.585,'steel',steel);
    b.cyl(x,1.03,a,.02,.02,2.01,'steel',steel);
  }
  block(b,10.828,1.799,-59.265,.303,1.051,1.23,'pGreen',0xffffff);
  for(const s of sx){
    b.boxC(10.654,1.8,-59.265+s*.296,.052,.999,.57,'pBridge',0xffffff,0,0,0,.014);
    block(b,10.607,1.75,-59.265+s*.079,.077,.14,.031,'steel',steel);
    for(let j=0;j<5;j++)block(b,10.616,1.397+j*.042,-59.265+s*.332,.032,.014,.331,'dark',ink);
  }
  print(9,10.621,1.94,-59.58,.382,.366,-half);
  for(let i=0;i<3;i++)b.cyl(10.617,2.091,-59.125+i*.134,.034,.034,.06,i===2?'deskGlow':'dark',ink,0,0,half,10);
  print(8,10.625,1.834,-58.917,.306,.22,-half);
  cols.push([10.618,1.286,-59.89,11,2.325,-58.649,'metal']);
  // Steam pipes, bolted unions, a hand wheel and a cast-iron heater.
  for(const y of [.294,.892]){
    b.cyl(6.196,y,-56.346,.046,.046,4.658,'pRust',0xffffff,0,0,half);
    for(const a of [4.022,4.526,7.253,8.519]){
      b.cyl(a,y,-56.346,.072,.072,.104,'steel',brass,0,0,half,9);
      block(b,a,y,-56.194,.069,.058,.32,'pGreen',0xffffff);
    }
  }
  for(let i=0;i<19;i++){
    const a=4.723+i*.129;
    b.boxC(a,.591,-56.339,.086,.765,.221,'pBridge',0xffffff,0,0,0,.037);
  }
  for(const a of [4.04,8.456]){
    b.cyl(a,1.597,-56.346,.048,.048,3.16,'pRust',0xffffff);
    for(let j=0;j<4;j++){
      const y=.104+j*.931;
      b.cyl(a,y,-56.346,.074,.074,.08,'steel',steel);
      block(b,a,y,-56.163,.063,.049,.315,'pGreen',0xffffff);
    }
  }
  cols.push([3.962,.23,-56.458,8.532,.982,-56.244,'metal']);
  for(const a of [4.04,8.456]){
    cols.push([a-.064,.04,-56.418,a+.064,3.13,-56.289,'metal']);
  }
  b.cyl(7.816,.896,-56.448,.032,.032,.243,'steel',brass,half);
  b.add(new T.TorusGeometry(.144,.019,5,16),'pRed',0xffffff,mat4(7.816,.896,-56.577));
  for(let j=0;j<4;j++)beam(b,[7.816,.896,-56.577],[7.816+.139*Math.cos(half*j),.896+.139*Math.sin(half*j),-56.577],.02,.015,'pRed',0xffffff);
  block(b,6.161,1.862,-56.082,1.24,1.357,.11,'pGreen',0xffffff);
  print(6,6.161,1.862,-56.144,1.169,1.277,Math.PI);
  print(8,7.581,2.029,-56.027,.829,.614,Math.PI);
  print(2,7.42,1.524,-56.029,.337,.442,Math.PI);
  print(5,7.837,1.565,-56.033,.309,.301,Math.PI);

  // Split ceiling tray and trim. Keep the full doorway clear of collision.
  for(const a of [-66.48,-63.94,-60.14,-57.49]){
    block(b,7.324,3.103,a,7.425,.148,.054,'pBridge',0xffffff);
    block(b,7.324,3.027,a,7.425,.033,.19,'pBridge',0xffffff);
  }
  for(const a of [4.235,4.689]){
    block(b,a,2.871,-62,.023,.127,11.913,'pGreen',0xffffff);
    for(const c of [-66.48,-63.94,-60.14,-57.49])block(b,a,2.968,c,.031,.172,.034,'steel',steel);
  }
  for(let i=0;i<27;i++)block(b,4.461,2.819,-67.91+i*.454,.447,.018,.073,'steel',steel);
  for(let i=0;i<4;i++)b.cyl(4.301+i*.106,2.873,-62,.044,.044,11.95,i<2?'pRust':'dark',ink,half);
  cable(b,[[4.412,2.838,-62.22],[5.04,2.765,-62.162],[6.226,2.783,-62.123],[6.739,3.089,-62.054]],.022);
  for(const s of sx){
    block(b,7.5+s*.781,3.037,-62,.045,.135,.337,'dark',ink);
    block(b,7.5,3.057,-62+s*.17,1.593,.103,.025,'pBridge',0xffffff);
  }
  for(let j=0;j<12;j++)block(b,6.793+.129*j,2.979,-62,.009,.043,.33,'steel',0xa09989);
  for(const a of [-59.427,-63.576]){
    block(b,3.617,1.527,a,.043,3.077,.139,'steel',steel);
    for(let i=0;i<7;i++)b.cyl(3.65,.149+i*.45,a,.022,.022,.031,'steel',brass,0,0,half,6);
  }
  block(b,3.604,2.846,-61.5,.183,.582,4.077,'pGreen',0xffffff);
  block(b,3.644,1.823,-64.186,.073,.785,.805,'steel',steel);
  print(7,3.688,1.823,-64.186,.769,.742,half);
  block(b,3.584,.045,-61.5,.31,.018,3.97,'pBridge',0xffffff);
  for(let i=0;i<14;i++)block(b,3.586,.055,-63.372+i*.284,.304,.005,.113,'file',0xffffff,.36);
}

export function dispatchRoom(b,cols){
  const {material,print}=forms(b);
  desk(b,print);
  records(b,print,cols);
  services(b,print,cols);
  return {office:lining(),manifest:material,
    deskGlow:new T.MeshStandardMaterial({emissive:0xffb86c,emissiveIntensity:3.8,color:0x33210c})};
}
