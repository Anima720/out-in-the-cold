// Exterior dressing for the two northern work sites. Keep each set in
// the site's static batches and keep the doors, cables and levers clear.
import { THREE } from './core.js';
import { canvasTex, mat4 } from './geom.js';
import { block, beam, cable } from './industry.js';

const H=Math.PI*.5, sides=[-1,1], iron=0x596065, soot=0x282f35, rim=0x848b88;
function lintel(b,x,y,z,w,dx,dy,tint=iron) {
  const len=Math.hypot(dx,dy);
  b.boxC(x+dx*.5,y+dy*.5,z,len,w,.159,'steel',tint,0,0,Math.atan2(dy,dx),0);
}
function triangle(b,x,y,z,r,h,front) {
  const g=new THREE.BufferGeometry(),left=front?-r:r;
  g.setAttribute('position',new THREE.Float32BufferAttribute([x+left,y,z,x-left,y,z,x,y+h,z],3));
  g.computeVertexNormals();
  b.add(g,'pGreen',0xffffff);
}
// Each gable is a continuous sheet, with a shared ridge and no overlapping
// caps fighting at the peak when the sun hits the front of the station.
function pitch(b,x,y,z,width,height,depth,key){
  const g=new THREE.BoxGeometry(width,height,depth,2,1,1).toNonIndexed();
  const p=g.attributes.position;
  for(let i=0;i<p.count;i++)if(Math.abs(p.getX(i))<.001)p.setY(i,p.getY(i)+1.61);
  g.computeVertexNormals();
  b.add(g,key,0xffffff,mat4(x,y,z));
}
function glazed(s) {
  // Translucent ground glass with a dark lower shelf and rivulets of frost.
  const map=canvasTex(384,336,(ctx,w,_,random)=>{
    const h=256;
    const color=ctx.createRadialGradient(174,74,3,177,105,247);
    color.addColorStop(0,'#f3ffff');color.addColorStop(.53,'#b5c3d8');color.addColorStop(1,'#5f6b7c');
    ctx.fillStyle=color;ctx.fillRect(0,0,w,h);
    ctx.filter='blur(9px)';ctx.fillStyle='rgba(27,32,38,.62)';
    ctx.fillRect(2,182,w,81);ctx.fillRect(42,71,27,158);
    for(let i=0;i<12;i++){
      const y=160-random()*42;
      ctx.fillRect(6+random()*361,y,17+random()*42,h-y);
    }
    ctx.filter='none';
    for(let i=0;i<5200;i++){
      const x=random()*w,y=random()*h;
      ctx.fillStyle='rgba(196,220,248,'+(.014+.47*Math.abs(y/128-1)**5)+')';
      ctx.fillRect(x,y,.6+random()*3,1+random()**4*21);
    }
    // Spare strip in the glass atlas for the charging rack's serials.
    ctx.fillStyle='#17191c';ctx.fillRect(0,h,w,80);
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#818996';ctx.font='bold 26px monospace';
    for(let i=0;i<16;i++)
      ctx.fillText(String(i+1).padStart(2,'0'),24+48*(i%8),277+40*(i>>3));
  },{repeat:false,seed:4918});
  const glass=new THREE.MeshBasicMaterial({map});
  // The lamps and glazing share their power state, including a blackout.
  glass.color=s.mats.warm.color;
  s.mats.frosted=glass;
}
function atlasPlate(b,x,y,z,w,h,u,v,du,dv){
  const g=new THREE.PlaneGeometry(w,h),t=g.attributes.uv;
  for(let i=0;i<t.count;i++)t.setXY(i,(u+t.getX(i)*du)/384,1-(v+(1-t.getY(i))*dv)/336);
  b.add(g,'frosted',0xffffff,mat4(x,y,z),0);
}
function frontWindow(b,x,z) {
  block(b,x,1.91,z-.055,2.3,1.72,.136,'steel',soot);
  atlasPlate(b,x,1.91,z+.029,2.083,1.505,0,0,384,251);
  for(const side of sides) {
    block(b,x+side*1.097,1.91,z+.047,.113,1.696,.093,'pWhite');
    block(b,x,1.91+side*.81,z+.047,2.094,.114,.094,'pWhite');
    block(b,x+side*.344,1.91,z+.074,.048,1.498,.079,'steel',soot);
  }
  block(b,x,2.093,z+.08,2.1,.058,.086,'steel',soot);
  block(b,x,.996,z+.105,2.5,.12,.4,'wood');
  block(b,x,1.081,z+.201,2.47,.078,.232,'snow');
  block(b,x,2.834,z+.133,2.48,.109,.412,'steel',iron);
  block(b,x,2.914,z+.155,2.55,.083,.438,'snow');
}
function stove(b,x,y,z) {
  b.cyl(x,y+.82,z,.23,.243,1.86,'pRust',0xffffff,0,0,0,12);
  for(const a of [.16,1.02,1.69])b.cyl(x,y+a,z,.269,.269,.101,'steel',iron,0,0,0,12);
  b.cyl(x,y+1.855,z,.261,.268,.19,'steel',soot,0,0,0,12);
  b.cyl(x,y+2.015,z,.118,.396,.25,'steel',iron,0,0,0,12);
  b.cyl(x,y+2.087,z,.115,.393,.206,'snow',0xffffff,0,0,0,12);
}

export function dressJunction(s,b) {
  const x=14.4,z=19;
  glazed(s);
  // Timber signal box with a pitched, snow-laden roof and an attic vent.
  pitch(b,x,4.19,z,11.12,.201,9.32,'pGrey');
  pitch(b,x,4.374,z,11.19,.213,9.38,'snow');
  for(const side of sides) {
    const front=z+side*4.43;
    triangle(b,x,4.092,front,5.4,1.61,side>0);
    block(b,x,4.219,front+side*.067,10.86,.213,.177,'wood');
    for(const k of sides) {
      lintel(b,x+k*.029,5.735,front+side*.1,.144,k*5.51,-1.64);
      lintel(b,x+k*.5,4.27,front+side*.1,.118,k*1.33,.822);
      block(b,x+k*3.47,4.5,front+side*.065,.121,.455,.169,'wood');
    }
    block(b,x+5.47*side,4.111,z,.164,.243,9.38,'wood');
    block(b,x+5.54*side,4.258,z,.186,.098,9.42,'snow');
    frontWindow(b,x+2.923*side,22.951);
    block(b,x+side*4.515,1.9,22.948,.14,3.817,.193,'pWhite');
    block(b,x+side*2.982,.313,22.901,3.345,.56,.128,'wood');
    for(let j=0;j<5;j++) {
      const zz=15.09+1.925*j;
      block(b,x+4.97*side,3.941,zz,1.04,.17,.226,'wood');
      if(j===0||j===4)beam(b,[x+4.75*side,3.13,zz],[x+5.367*side,3.917,zz],.123,.129,'wood');
    }
    block(b,x+side*1.123,2.71,23.054,.09,.154,.538,'steel',iron);
    beam(b,[x+side*1.089,2.704,23.051],[x+side*.721,2.796,23.468],.071,.081,'steel',iron);
    block(b,x+side*1.268,1.199,23.015,.1,2.37,.075,'steel',soot);
    for(let k=0;k<4;k++)
      block(b,x+side*1.268,.269+.266*k,23.073,.106,.129,.045,'pWhite');
  }
  block(b,x,6.008,z,.187,.146,9.493,'snow');
  b.cyl(x,4.99,23.534,.505,.497,.158,'steel',iron,H,0,0,16);
  b.cyl(x,4.99,23.641,.435,.435,.068,'steel',soot,H,0,0,16);
  for(let j=-2;j<=2;j++)
    block(b,x,4.99+.14*j,23.7,Math.sqrt(.417**2-(j*.14)**2)*2,.065,.138,'pGrey');
  block(b,x,2.907,23.489,1.694,.116,.596,'steel',soot);
  for(let i=0;i<16;i++){
    const px=x-2.85+(i%9)*.655,py=1.48+Math.floor(i/9)*.9;
    atlasPlate(b,px,py+.306,z-3.365,.178,.119,48*(i%8)+3,40*(i>>3)+261,42,30);
  }
  stove(b,11.57,5.2,16.52);
  // Plank floor and a ribbed rubber door mat under the crew's feet.
  for(let j=0;j<15;j++)block(b,x,.019,15.68+j*.476,9.126,.06,.465,'wood');
  block(b,x,.042,22.667,2.136,.057,1.375,'steel',soot);
  for(let j=0;j<9;j++)block(b,x,.076,22.086+j*.14,2.033,.021,.053,'steel',iron);
  for(const xx of [10.39,12.64,16.23,18.411]){
    block(b,xx,3.641,z,.143,.213,7.23,'wood');
    block(b,xx,1.84,15.476,.153,3.52,.188,'wood');
  }
  for(const side of sides){
    const y=3.338+side*.083;
    cable(b,[[10.312,y,15.637],[12.592,y-.098,15.633],[16.368,y-.095,15.647],[18.55,y,15.614]],.032);
    block(b,x+side*1.956,.511,18.168,.084,.94,.142,'steel',iron);
  }
  // Signalman's shelter. The open sides retain the sightline to the train.
  for(const side of sides) {
    block(b,9.56+side*1.84,.171,-4.6,.321,.348,.302,'steel',soot);
    for(let k=0;k<4;k++)block(b,9.56+side*1.84,.43+.298*k,-4.493,.188,.146,.059,k%2?'pWhite':'pRed');
    block(b,9.56+side*1.699,3.47,-6.2,.127,.193,4.083,'wood');
    block(b,9.56,3.5,-6.2+side*1.921,4.354,.18,.121,'wood');
    block(b,9.56+side*.687,3.40,-6.2,.041,.247,.071,'steel',iron);
  }
  block(b,9.56,3.304,-6.2,1.671,.109,.632,'steel',soot);
  block(b,9.56,3.231,-6.2,1.49,.052,.411,'warm');
  for(let k=0;k<7;k++)block(b,11.349,.211+k*.458,-6.2,.102,.067,3.12,'steel',iron);
}

function fascia(b,x,z,width) {
  const half=width*.5;
  // Rolled gutters and downpipes, frosted fittings and a stand-off hood
  // over the existing enamel plate. No geometry within the open door.
  for(const a of sides) {
    const px=x+(half-.25)*a;
    b.cyl(px,2.04,z+.33,.103,.126,4.074,'steel',iron,0,0,0,8);
    for(const y of [.363,1.713,3.35,3.927])
      b.cyl(px,y,z+.33,.146,.146,.09,'steel',rim,0,0,0,8);
    b.cyl(px,.119,z+.505,.101,.123,.338,'steel',soot,H,0,0,8);
    b.cyl(px,4.116,z+.328,.218,.113,.26,'steel',iron,0,0,0,8);
    block(b,x+a*(half+.235),4.298,z-3.21,.125,.2,7.25,'steel',iron);
    block(b,x+a*1.047,2.782,z+.296,.086,.259,.092,'steel',soot);
    beam(b,[x+a*1.047,2.677,z+.323],[x+a*1.047,2.879,z+.568],.062,.075,'steel',iron);
    const jack=x+a*(half*.58+.56);
    block(b,jack,3.311,z+.267,2.811,.109,.444,'steel',iron);
    block(b,jack,3.379,z+.302,2.848,.095,.44,'snow');
    for(let j=0;j<3;j++){
      const xx=jack-1.24+j*1.24;
      block(b,xx,1.36,z+.21,.11,.24,.209,'steel',iron);
    }
    // Keep the lamp numbered 17 on the first sill unobstructed.
    for(let j=0;j<2;j++) {
      const px=jack-.88+1.76*j;
      block(b,px,.522,z+.174,.486,.39,.127,'steel',soot);
      for(let k=-1;k<=1;k++)
        block(b,px,.52+.108*k,z+.247,.461,.035,.081,'steel',iron);
    }
    block(b,x+(half+.064)*a,1.086,z-3.2,.113,.097,6.44,'steel',soot);
    block(b,x+(half+.079)*a,3.138,z-3.2,.122,.093,6.35,'steel',soot);
    for(let j=0;j<3;j++){
      const v=z-1.08-j*2.14;
      block(b,x+(half+.128)*a,2.139,v,.138,1.372,1.72,'steel',soot);
      for(const t of sides)block(b,x+(half+.206)*a,2.148,v+.388*t,.058,1.194,.713,'window',0x987755);
      block(b,x+(half+.212)*a,1.418,v,.369,.105,1.976,'snow');
    }
  }
  block(b,x,2.896,z+.369,2.354,.073,.515,'steel',iron);
  block(b,x,2.959,z+.399,2.46,.061,.501,'snow');
  block(b,x,4.233,z+.497,width+.897,.125,.247,'steel',iron);
  block(b,x,4.144,z+.409,4.978,.061,.404,'steel',soot);
  block(b,x,4.208,z+.531,4.935,.069,.425,'snow');
  // Header used by the hall lamps, mounted clear of both moving doors.
  for(const a of sides) {
    block(b,x+a*2.053,4.031,z+.436,.466,.151,.306,'steel',iron);
    block(b,x+a*2.053,3.96,z+.526,.315,.066,.194,'amber');
  }
}
function stack(b,x,z) {
  block(b,x,4.886,z,1.852,.384,1.591,'steel',soot);
  block(b,x,5.396,z,1.724,.849,1.493,'pGrey');
  block(b,x,5.871,z,1.936,.144,1.61,'snow');
  block(b,x,5.36,z+.757,1.457,.621,.098,'steel',soot);
  for(let k=0;k<4;k++)
    b.boxC(x,5.153+k*.138,z+.838,1.408,.061,.176,'steel',rim,.33,0,0,0);
  b.cyl(x,6.05,z-.32,.337,.362,.416,'pRust',0xffffff,0,0,0,12);
  b.cyl(x,6.295,z-.32,.498,.523,.171,'steel',iron,0,0,0,12);
  b.cyl(x,6.409,z-.32,.428,.493,.107,'snow',0xffffff,0,0,0,12);
}
function serviceMain(b) {
  // Behind the yard fence, a lagged steam main crosses to the boiler room.
  // Its braces break up the perimeter without putting props in the route.
  const z=-56.57;
  for(const x of [-23.6,-12.4,-1.2,10,21.2]) {
    for(const a of sides) {
      block(b,x,3.59,z+a*.794,.313,8.758,.297,'pGrey');
      beam(b,[x,4.91,z+a*.794],[x+a*1.926,6.59,z+a*.794],.165,.197,'steel',iron);
    }
    block(b,x,6.689,z,.417,.257,3.295,'steel',soot);
    block(b,x,7.876,z,.334,.235,2.3,'steel',soot);
    block(b,x,7.99,z,.379,.082,2.336,'snow');
    beam(b,[x,1.17,z-.67],[x,4.54,z+.67],.138,.138,'steel',iron);
  }
  for(const a of sides) {
    const h=a<0?7.206:7.374,r=a<0?.339:.503;
    const zz=z+a*.671;
    b.cyl(-1.2,h,zz,r,r,47.52,'pRust',0xffffff,0,0,H,10);
    block(b,-1.2,h+r-.015,zz,47.492,.143,r*1.62,'snow');
    for(let j=0;j<15;j++)
      b.cyl(-23.66+3.19*j,h,zz,r+.079,r+.079,.146,'steel',iron,0,0,H,10);
    for(const x of [-24.873,22.473]){
      b.cyl(x,(h-1)*.5,zz,r,r,h+1,'pRust',0xffffff,0,0,0,10);
      b.sphere(x,h,zz,r*1.047,'pRust',0xffffff,1,1,1,8);
      b.cyl(x,h-.963,zz,r+.067,r+.067,.194,'steel',iron,0,0,0,10);
    }
  }
  for(let k=0;k<2;k++) {
    const x=k?19.36:-16.65,y=k?9:12.24,zz=z-8.5;
    b.cyl(x,y*.5,zz,4.25,4.29,y,'pGrey',0xffffff,0,0,0,16);
    b.cyl(x,y+.422,zz,1.097,4.46,.939,'snow',0xffffff,0,0,0,16);
    b.cyl(x,y+1.011,zz,.82,.82,.44,'steel',soot);
    b.cyl(x,y+1.493,zz,.139,.164,.58,'brake');
    for(const h of [.26,.52,.86,.971])b.cyl(x,y*h,zz,4.338,4.338,.182,'steel',iron,0,0,0,16);
    for(const a of sides)block(b,x+.38*a,y*.5,zz+4.35,.077,y+.771,.085,'steel',rim);
    for(let j=0;j<22;j++)block(b,x,y-.04-j*.39,zz+4.38,.839,.062,.112,'steel',rim);
  }
}

export function dressYard(b) {
  fascia(b,-10,-5.6,11.2);
  fascia(b,12,-20.2,10.7);
  stack(b,-13.205,-8.82);stack(b,9.49,-23.03);
  stove(b,-7.37,4.81,-10.86);
  // Two steam lines have a visible junction, frozen elbows and a small
  // maintenance platform over the roof of the pump house.
  for(const a of sides) {
    const z=-15.89+a*.398;
    block(b,0,5.399,z,48.85,.128,.488,'snow');
    for(const x of [-24.4,24.4]){
      b.cyl(x,2.16,z,.318,.327,5.904,'pRust',0xffffff,0,0,0,10);
      b.sphere(x,5.1,z,.334,'pRust',0xffffff,1,1,1,8);
    }
  }
  for(const x of [-18,-5.2,5.2,18]) {
    block(b,x,.236,-15.89,.711,.524,.994,'concrete');
    for(let j=0;j<4;j++)
      block(b,x,.734+j*.45,-15.535,.309,.206,.093,j%2?'pWhite':'pRed');
  }
  for(const x of [15.1,15.95]) {
    b.cyl(x,9.26,-23.4,.331,.323,.188,'steel',soot,0,0,0,12);
    b.cyl(x,9.353,-23.4,.26,.26,.037,'steel',0x191a1c,0,0,0,12);
  }
  block(b,15.528,7.057,-23.4,2.629,.213,2.063,'steel',iron);
  for(const a of sides) {
    block(b,15.528,8.147,-23.4+a*.939,2.61,.078,.079,'steel',rim);
    block(b,15.528+1.237*a,8.147,-23.4,.079,.078,1.799,'steel',rim);
    for(const k of sides)block(b,15.528+1.237*k,7.556,-23.4+a*.939,.086,1.14,.094,'steel',iron);
    beam(b,[14.495,7.018,-23.4+a*.832],[15.06,5.338,-23.4+a*.232],.104,.104,'steel',iron);
  }
  // Grit and a painted slip guard around the open end of the winch hatch.
  for(const a of sides)for(let j=0;j<5;j++)
    block(b,9.29+.827*a,.115,-18.436+j*.289,.087,.018,.135,j%2?'pRed':'pWhite');
  serviceMain(b);
}
