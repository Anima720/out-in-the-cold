// Mine No. 7 and km 47, main campaign. Cosmetic geometry goes into the level's existing
// material batches. All wear, signs and ambient movement are local to the scenery.
import { G, THREE, mulberry32 } from './core.js';
import { canvasTex, mat4, Builder } from './geom.js';
import { M } from './mats.js';
import { beam, block, cable } from './industry.js';
import { mineBed, landingSlab, yardSnow, sheds, leaks } from './depot-ground.js';

const H = Math.PI / 2, iron = 0x555958, oxide = 0x7c4933;
let enamel;

// An atlas keeps all the chipped safety boards, freight numbers and striped jambs in one batch.
function plates() {
  if (enamel) return enamel;
  const map = canvasTex(1024, 1024, (c, w, h, rng) => {
    for (let i = 0; i < 16; i++) {
      c.save();
      c.translate(i % 2 * 512, Math.floor(i / 2) * 128);
      c.beginPath(); c.rect(0, 0, 512, 128); c.clip();
      const color = ['#ebad39','#12534c','#204666','#983e23','#345858','#954629','#33576b','#785235'][i] || (i<12?'#3b3029':['#974530','#1e4547','#854129','#2c3f4a'][i-12]);
      c.fillStyle = color; c.fillRect(0, 0, 512, 128);
      const text = (word, x, y, px, width) => {
        c.font = 'bold ' + px + 'px Arial,sans-serif';
        c.fillText(word, x, y, width);
      };
      if (!i) {
        c.fillStyle = '#191e20'; c.transform(1, 0, -.76, 1, 0, 0);
        for (let u = 0; u < 660; u += 113) c.fillRect(u, 0, 57, 128);
      } else {
        c.strokeStyle = c.fillStyle = '#f0e2be';
        c.lineWidth = 3; c.strokeRect(11, 10, 490, 108);
        c.textBaseline = 'middle'; c.textAlign = 'center';
        if (i === 1) {
          text('ВЫХОД', 299, 67, 91, 350);
          c.beginPath();
          for (const [x,y] of [[70,23],[112,65],[86,65],[86,101],[54,101],[54,65],[28,65]]) c.lineTo(x,y);
          c.fill();
        } else if (i === 2) {
          text('РАЗЪЕЗД', 162, 65, 66, 244); text('47 КМ', 395, 66, 76, 168);
          c.fillRect(305, 23, 3, 82);
        } else if (i === 3) {
          text('НЕ СТОЙ', 251, 44, 49, 414); text('ПОД ГРУЗОМ', 251, 88, 46, 423);
        } else if (i < 8) {
          text('СКЛАД', 175, 67, 72, 251); c.fillRect(323, 23, 3, 82);
          text('0' + (i - 3), 408, 66, 92, 127);
        } else if(i<12) {
          text('07–' + [213, 196, 245, 228][i - 8], 188, 68, 83, 285);
          text(['640 кг','525 кг','790 кг','158 кг'][i-8], 414, 68, 55, 121);
        } else {
          text(['ДРОБЛЕНИЕ  07','КОТЕЛЬНАЯ','ВЫСОКОЕ НАПРЯЖЕНИЕ','ЭСТАКАДА  2'][i-12],256,67,77,453);
        }
      }
      const shade = c.createLinearGradient(0, 0, 0, 128);
      shade.addColorStop(0, '#190c06a1'); shade.addColorStop(.22, '#28180f00'); shade.addColorStop(1, '#2d140d40');
      c.fillStyle = shade; c.fillRect(0, 0, 512, 128);
      for (let j = 0; j < 1600; j++) {
        c.fillStyle = rng() < .72 ? '#361e1199' : '#b9986859';
        c.fillRect(rng() * 512, rng() * 128, rng() * 6, rng() * 2.6);
      }
      for (const x of [22, 490]) for (const y of [19, 109]) {
        c.fillStyle = '#3c221388'; c.fillRect(x - 3, y, 6, rng() * 25);
        c.fillStyle = '#23272a'; c.beginPath(); c.arc(x,y,4.9,0,Math.PI*2); c.fill();
        c.fillStyle = '#cebea5'; c.fillRect(x - 2, y - 3, 4, 2);
      }
      c.restore();
    }
  }, { seed: 430, repeat: false });
  enamel = new THREE.MeshStandardMaterial({ map, roughness: .71, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: .075 });
  return enamel;
}

function plate(b, id, x, y, z, w, h, yaw = 0, roll = 0) {
  const geo = new THREE.PlaneGeometry(w,h), uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const u = (id % 2 * 512 + 4 + uv.getX(i) * 504) / 1024;
    const v = 1 - (Math.floor(id / 2) * 128 + 124 - uv.getY(i) * 120) / 1024;
    uv.setXY(i,u,v);
  }
  b.add(geo, 'enamel', 0xffffff, mat4(x,y,z,0,yaw,roll), 0);
}

// Preserve cylindrical UVs. Projecting each smooth vertex on its dominant axis creates
// long smear bands halfway around a column. Keep both seam vertices on the same ridge.
export function rockPillar(b, x, z, r, tint) {
  const seg = 12, rings = 9, rng = mulberry32(Math.abs(Math.round(71*x + 173*z)));
  const geom = new THREE.CylinderGeometry(r, r*1.2, 7, seg, rings, true);
  const p = geom.attributes.position, uv = geom.attributes.uv;
  for (let j = 0; j <= rings; j++) {
    const edge = j === 0 || j === rings;
    for (let k = 0; k <= seg; k++) {
      const i = j*(seg+1) + k;
      if (k === seg) p.setXYZ(i,p.getX(i-seg),p.getY(i-seg),p.getZ(i-seg));
      else {
        const radius = 1 - .084*rng();
        p.setXYZ(i,p.getX(i)*radius,p.getY(i)+(edge ? 0 : .42*(rng()-.5)),p.getZ(i)*radius);
      }
      uv.setXY(i,k/seg + x*.37,p.getY(i)/7 + z*.23);
    }
  }
  geom.computeVertexNormals();
  b.add(geom,'rock',tint,mat4(x,3.5,z),0);
}

function valves(b) {
  const ring = new THREE.TorusGeometry(.152,.019,5,14);
  for (const z of leaks) {
    for (const dz of [-.22,.22]) {
      b.cyl(-3.03,1.04,z+dz,.111,.111,.061,'steel',iron,H,0,0,10);
      b.cyl(-3.03,1.04,z+dz*.82,.108,.108,.025,'pRust',0xffffff,H,0,0,10);
    }
    b.cyl(-2.97,1.04,z,.091,.103,.23,'pBridge',0xffffff,0,0,H);
    b.cyl(-2.78,1.04,z,.038,.038,.204,'steel',0xb3a074,0,0,H);
    b.add(ring,'steel',0xbb3b25,mat4(-2.71,1.04,z,0,H));
    for (let i = 0; i < 3; i++) {
      const a = i * Math.PI / 3, dy = .144*Math.sin(a), dz = .144*Math.cos(a);
      beam(b,[-2.71,1.04-dy,z-dz],[-2.71,1.04+dy,z+dz],.023,.021,'steel',0xbb3b25);
    }
    block(b,-3.482,.864,z,.082,.86,.161,'pRust',0xffffff);
    block(b,-3.202,.905,z,.551,.066,.119,'steel',iron);
    beam(b,[-3.477,.493,z],[-3.024,.891,z],.052,.071,'steel',iron);
  }
}

export function dressLanding(b, g) {
  valves(b);
  // Continuous polished running faces over the darker, jointed rails.
  for (const s of [-1,1]) {
    block(b,s*.62,.151,-61.5,.118,.027,125,'steel',0xd8dce0);
    for (let z=0; z>-119; z-=1.8) block(b,s*.713,.115,z,.041,.032,.048,'dark',0x444138);
    // Header to roof braces sit above the accessible cage. No change to the folding gate.
    block(b,s*2.34,3.68,-120.64,.16,.19,1.66,'pRust',0xffffff);
    block(b,s*1.99,3.46,-119.83,.12,.28,.085,'steel',iron);
    beam(b,[s*2.36,3.82,-119.85],[s*2.11,6.98,-119.78],.19,.19,'steel',iron);
    beam(b,[s*2.28,4.16,-119.8],[s*.14,6.74,-119.8],.108,.12,'pRust',0xffffff);
    cable(b,[[s*2.32,6.72,-120],[s*2.18,5.15,-119.49],[s*2.45,4.34,-119.67],[s*1.99,3.37,-119.79]],.032);
    plate(b,0,s*1.96,3.69,-119.733,1.21,.33);
  }
  block(b,0,6.72,-119.76,4.74,.21,.26,'steel',iron);
  block(b,0,5.28,-119.76,4.41,.13,.18,'steel',iron);
  block(b,0,4.16,-119.76,4.72,.12,.18,'steel',iron);
  // Empty and loaded weights are visible in a clear pocket between each cart's riveted ribs.
  for (const [i,[x,z]] of [[-1,-38],[1,-47],[-.6,-84],[.8,-92]].entries()) {
    plate(b,8+i,x,.928,z+1.112,.626,.204);
    block(b,x,.39,z+1.116,1.29,.066,.053,'pRust',0xffffff);
    block(b,x,.156,z,1.338,.163,2.247,'dark',0x39383a);
    for (const s of [-1,1]) for (const dz of [-.7,.7]) {
      b.cyl(x+s*.651,.241,z+dz,.215,.215,.077,'dark',0x353434,0,0,H,10);
      b.cyl(x+s*.692,.241,z+dz,.092,.092,.024,'steel',iron,0,0,H,8);
    }
    for (const a of [-.4,.4]) for (const y of [.726,1.19]) block(b,x+a,y,z+1.158,.039,.039,.029,'dark',iron);
  }
  air(g, leaks.map(z => [-2.93,.946,z+.23]), true);
  return { mfloor: mineBed(M.mfloor), enamel: plates() };
}

function hoist(b) {
  for (const s of [-1,1]) {
    // Painted kick panels wrap the doorway without hiding the supply lamp and radio.
    block(b,s*5.6,.677,-5.967,4.7,1.26,.072,'steel',0x475b55);
    block(b,s*7.973,.31,1.75,.107,.579,15.512,'steel',0x475b55);
    block(b,s*7.917,.621,1.75,.051,.052,15.5,'pWhite',0xffffff);
    for (const z of [-5.2,-2.6,0,2.6,5.2,7.8]) block(b,s*7.868,3.62,z,.31,.138,.081,'pRust',0xffffff);
    block(b,s*5.6,1.325,-5.926,4.7,.045,.037,'pWhite',0xffffff);
    block(b,s*5.6,.159,-5.921,4.7,.192,.049,'dark',0x393a39);
    block(b,s*3.145,2.14,-5.928,.263,4.16,.148,'steel',0x434846);
    block(b,s*3.157,.334,-5.847,.302,.551,.086,'pRust',0xffffff);
    plate(b,0,s*3.145,1.302,-5.837,1.32,.216,0,s*H);
    for (let y=2.28; y<4.16; y+=.41) block(b,s*3.145,y,-5.848,.195,.059,.05,'dark',0x353434);
    block(b,s*1.49,4.71,-5.76,.073,1.01,.071,'dark',iron);
  }
  // Maintenance walk above the door. Supports sit over the columns on either side.
  block(b,0,5.81,-5.407,15.92,.154,1.106,'pGrey',0xffffff);
  block(b,0,5.77,-4.845,15.89,.243,.112,'pRust',0xffffff);
  for (const y of [6.39,6.931]) block(b,0,y,-4.874,15.88,.055,.055,'steel',0xd69731);
  for (let i=-5; i<=5; i++) {
    block(b,i*1.53,6.374,-4.884,.048,1.123,.053,'steel',0x936f38);
    if (Math.abs(i)>=3) beam(b,[i*1.53,4.996,-5.997],[i*1.53,5.757,-4.919],.091,.092,'steel',iron);
  }
  block(b,0,4.29,-5.899,6.5,.183,.21,'steel',iron);
  block(b,0,4.81,-5.726,3.28,.831,.125,'dark',iron);
  plate(b,1,0,4.81,-5.652,3.185,.761);
  for (const x of [-2.53,2.53]) {
    block(b,x,4.56,-5.773,.49,.091,.436,'pRust',0xffffff);
    block(b,x,4.459,-5.734,.264,.141,.26,'lampOff');
  }
  // A lock-out cabinet and conduit opposite the RPG chest.
  block(b,-5.7,1.71,-5.851,1.4,1.25,.276,'pGrey',0xffffff);
  block(b,-5.7,1.72,-5.709,1.28,1.126,.042,'steel',0x5e7777);
  block(b,-5.18,1.6,-5.671,.056,.307,.064,'steel',iron);
  plate(b,3,-5.72,1.78,-5.674,.918,.329);
  for (const x of [-6.12,-5.89]) {
    b.cyl(x,3.44,-5.841,.043,.043,2.31,'steel',0x827666);
    for (let y=2.6;y<4.4;y+=.74) block(b,x,y,-5.84,.116,.067,.156,'pRust',0xffffff);
  }
  block(b,-5.03,4.607,-5.861,3.6,.19,.171,'pGrey',0xffffff);
  cable(b,[[-6.67,4.58,-5.83],[-7.68,4.48,-5.55],[-7.75,3.36,-4.02],[-7.82,4.55,-2]],.044);
  cable(b,[[-3.38,4.6,-5.84],[-3.11,4.96,-5.7],[-2.62,4.63,-5.75]],.021);
}

function warehouse(b, ground, i) {
  const [x,z,w,d] = sheds[i], y = ground(x-w/2,z-d/2,x+w/2,z+d/2);
  const s = -Math.sign(x), face = x + s*w/2, span = Math.min(4.72,d-.98);
  // Shutter, trolley rail and snow cap snug against the existing solid side face.
  block(b,face+s*.038,y+1.379,z,.073,2.78,span,'pGrey',0xffffff);
  for (let j=-4;j<=4;j++) block(b,face+s*.083,y+1.376,z+j*span/9,.045,2.736,.066,'steel',0x4f5048);
  for (const k of [-1,1]) {
    block(b,face+s*.087,y+1.42,z+k*(span*.5+.057),.12,2.95,.119,'pRust',0xffffff);
    block(b,face+s*.11,y+1.165,z+k*.12,.07,.37,.043,'dark',0x2a2826);
  }
  block(b,face+s*.093,y+2.839,z,.21,.142,span+.55,'steel',iron);
  block(b,face+s*.107,y+2.955,z,.218,.092,span+.41,'snow',0xffffff);
  block(b,face+s*.022,y+3.34,z,.082,.623,2.263,'steel',iron);
  plate(b,4+i,face+s*.079,y+3.34,z,2.193,.562,s*H);
  return [x+w*.25,y+sheds[i][4]+1.993,z-d*.15];
}

function turnout(b, height) {
  // The km board hangs above the platform's actual lamp columns. The approach remains open
  // below the full span and the rail line is visible through the truss.
  const z = -136.5;
  for (const s of [-1,1]) {
    for (const x of [s*10,s*20]) {
      const foot = height(x,z)+4.59;
      const top = Math.abs(x) === 10 ? 7.01 : 6.13;
      block(b,x,(top+foot)*.5,z,.137,top-foot,.137,'steel',iron);
      block(b,x,top-.29,z,1.25,.104,.123,'pRust',0xffffff);
      for (const a of [-.47,.47]) block(b,x+a,top-.14,z,.112,.265,.112,'pWhite',0xffffff);
    }
    beam(b,[s*10,4.92,z],[s*8.42,5.76,z],.111,.097,'steel',iron);
    for (const a of [-.47,.47]) cable(b,[[s*10+a,6.88,z],[s*15+a,5.83,z],[s*20+a,6.02,z]],.018);
    for (const x of [s*3.29,s*7.53]) {
      block(b,x,5.77,z+.172,.23,.38,.24,'dark',iron);
      block(b,x,5.76,z+.325,.15,.23,.076,'lampOff');
      block(b,x,5.948,z+.296,.318,.064,.366,'steel',iron);
    }
  }
  for (const y of [5.76,6.79]) block(b,0,y,z,20.12,.14,.227,'pRust',0xffffff);
  block(b,0,6.884,z,19.93,.069,.245,'snow',0xffffff);
  for (let i=0;i<16;i++) {
    const x = i*1.25-10;
    beam(b,[x,i%2?6.76:5.79,z],[x+1.25,i%2?5.79:6.76,z],.093,.085,'steel',iron);
  }
  block(b,0,6.28,z+.177,5.86,1.375,.119,'steel',iron);
  block(b,0,7.012,z+.165,5.986,.108,.309,'snow',0xffffff);
  plate(b,2,0,6.28,z+.254,5.763,1.285);
}

// Only serials, battens and bands stay in the all-distance yard. Share
// one close-range hardware mesh per size, including across shadow passes.
const freightPositions=[[-9,-18],[12,-36],[-2,-88],[11,-110],[15,-112],[4.8,-12.5]];
const barriers=[[.6,-17.5],[-4,-40],[5,-66],[-5,-102],[4,-115],[-20,-55],[22,-70]];
export const hardwareRange=13.42;
export function freightHardware(group,ground){
  // Galvanised angles wrap the two faces of each corner. The top lid,
  // clamps and folded grips stay within six centimetres of the solid.
  // Only the cap of a flush bolt can be seen above a corner iron.
  const pin=new THREE.CircleGeometry(.013,6);
  function chest(w,h,paint){
    const x=0,y=0,z=0,top=h,b=new Builder(),half=h*.5,edge=w*.5,width=w*.105;
    for(const s of [-1,1]){
      const X=s*edge,Z=s*edge,post=s*w*.319;
      block(b,post,y+h*.775,z+edge+.081,.046,.094,.016,'steel',0x879086);
      b.cyl(post,y+h*.813,z+edge+.088,.012,.012,.101,'steel',iron,0,0,H,7);
      block(b,post,y+h*.779,z-edge-.047,.077,.12,.019,'steel',0x676961);
      // Inset sockets behind the drop handles.
      block(b,X+s*.012,y+h*.579,z,.028,.123,w*.312,'steel',0x33393c);
      for(const dir of [-1,1]){
        const u=z+dir*w*.134;
        block(b,X+s*.042,y+h*.591,u,.055,.086,.052,'steel',0x838584);
        block(b,X+s*.061,y+h*.55,u,.021,.136,.019,'steel',0x8e908b);
      }
      b.cyl(X+s*.061,y+h*.498,z,.021,.021,w*.291,'steel',0x737b79,H,0,0,8);
      for(const d of [-1,1]){
        const u=x+edge*d;
        block(b,u,y+half,Z,.026,h,.027,'steel',0x4d5355);
        for(const level of [y+.106,top-.099]){
          block(b,u-d*(width*.5-.015),level,Z+s*.029,width,.181,.022,'steel',paint);
          block(b,u+d*.019,level,Z-s*(width*.5-.022),.024,.182,width,'steel',paint);
          for(const v of [-.053,.053])
            b.add(pin,'steel',0xaaa798,mat4(u-d*width*.643,level+v,Z+s*.044,0,s<0?Math.PI:0,0));
          b.add(pin,'steel',0xaaa798,mat4(u+d*.035,level,Z-s*width*.591,0,d*H,0));
        }
      }
    }
    return b.geometry('steel');
  }
  function hooks(){
    const b=new Builder(),line=new THREE.CatmullRomCurve3(
      [[-.097,.991],[-.089,1.122],[0,1.158],[.089,1.122],[.097,.991]]
        .map(([x,y])=>new THREE.Vector3(x,y,0)));
    const handle=new THREE.TubeGeometry(line,8,.017,5);
    const lip=new THREE.CircleGeometry(.033,8),hole=new THREE.CircleGeometry(.019,8);
    for(const s of [-1,1]){
      b.add(handle,'steel',0x62523c,mat4(s*.682,0,0));
      for(const face of [-1,1])for(const h of [.292,.71]){
        const rot=face<0?Math.PI:0;
        b.add(lip,'steel',0x81776b,mat4(s*.216,h,face*.355,0,rot));
        b.add(hole,'steel',0x473d38,mat4(s*.216,h,face*.358,0,rot));
      }
    }
    return b.geometry('steel');
  }
  const big=chest(1.4,1.4,0x666c57),small=chest(.9,.8,0x58614c),cast=hooks();
  const meshes=[];
  function add(x,y,z,part){
    const m=new THREE.Mesh(part,M.steel);
    m.position.set(x,y,z);
    m.name='Freight / '+(part===cast?'lifting eyes':part===big?'corner irons':'latches');
    m.castShadow=m.receiveShadow=true;
    group.add(m);meshes.push(m);
  }
  for(const [x,z] of freightPositions){
    const y=ground(x-.7,z-.7,x+.7,z+.7);
    add(x,y,z,big);
    if(x===4.8)add(4.85,y+1.4,-12.55,small);
  }
  for(const [x,z] of barriers)add(x,ground(x-1.1,z-.35,x+1.1,z+.35),z,cast);
  return eye=>{
    for(const m of meshes){
      const r=m.visible?hardwareRange:hardwareRange-1.05;
      m.visible=m.position.distanceToSquared(eye)<r*r;
    }
  };
}

function shipping(b, ground) {
  const band=(x,y,z,w,h,serial)=>{
    const edge=w*.5,half=h*.5,top=y+h;
    for(const s of [-1,1]){
      const X=x+s*edge,Z=z+s*edge;
      const post=x+s*w*.319;
      // Straps pass over the lid, over the two lip braces and down
      // behind the runners. The latch catches tuck under a sprung bail.
      block(b,post,y+half,z,.055,h+.051,w+.081,'steel',0x545455);
      block(b,post,y+h*.776,z+edge+.059,.088,.147,.046,'pRust',0xffffff);
      block(b,x,y+h*.73,Z+s*.011,w-.064,.082,.025,'wood',0xdbbd9e);
      block(b,x,y+.092,Z+s*.012,w-.061,.109,.031,'wood',0xdebe9d);
      block(b,X+s*.011,top-.058,z,.025,.096,w-.055,'wood',0xcda885);
      block(b,X+s*.011,y+.086,z,.025,.114,w-.05,'wood',0x9b8e7e);
      const labelY=y+h*.536;
      block(b,x,labelY,Z+s*.009,w*.494,w*.134,.021,'steel',0x383638);
      plate(b,8+serial%4,x,labelY,Z+s*.026,w*.472,w*.116,s<0?Math.PI:0);
    }
    if(w>1){
      for(const s of [-1,1])
        block(b,x+s*.615,top+.024,z,.138,.041,1.294,'snow',0xf2f6ff);
    }
  };
  for(const [serial,[x,z]] of freightPositions.entries()){
    const y=ground(x-.7,z-.7,x+.7,z+.7);
    band(x,y,z,1.4,1.4,serial);
    if(x===4.8)band(4.85,y+1.4,-12.55,.9,.8,3);
  }
  for (const [x,z,length,rows,along] of [[-4.6,-11.6,2.8,4,false],[11,-31,2.4,3,true],[-7,-93,3,3,false]]) {
    const dx=along ? .3 : length/2, dz=along ? length/2 : .3;
    const y=ground(x-dx,z-dz,x+dx,z+dz)-.06, h=.24*rows;
    block(b,x,y+h*.47,z,2*dx-.27,h*.94,2*dz-.27,'burlap',0xffffff);
    for (const s of [-1,1]) {
      const xx=along?x+.219:x+s*dx*.68, zz=along?z+s*dz*.68:z+.219;
      block(b,xx,y+h*.5,zz,.084,h+.055,.083,'pRust',0xffffff);
      block(b,xx,y+h*.829,zz,.09,.051,.089,'steel',iron);
    }
  }
  const y=ground(-16,-133.2,-8,-128.2);
  for(const x of [-11.35,-9.5]) {
    block(b,x,y+1.69,-128.093,1.23,1.21,.084,'pWhite',0xffffff);
    block(b,x,y+1.69,-128.035,1.066,1.05,.046,'lampOff');
    block(b,x,y+1.69,-127.995,.06,1.057,.047,'pGrey',0xffffff);
    block(b,x,y+1.9,-127.996,1.072,.06,.046,'pGrey',0xffffff);
    block(b,x,y+1.056,-128.012,1.31,.081,.271,'snow',0xffffff);
  }
}

export function dressDepot(b, g, terrain, ground, height) {
  terrain.material = yardSnow(terrain.material);
  hoist(b); turnout(b,height); shipping(b,ground);
  plate(b,3,32,15.933,-106.574,4.701,1.162);
  plate(b,12,-23.665,5.57,-13.09,5.081,1.243,H);
  plate(b,13,31.27,8.123,-27.035,4.256,.889);
  block(b,31.27,8.123,-27.12,4.411,.972,.154,'steel',iron);
  plate(b,15,-25.128,9.348,-46.456,1.918,.472);
  for(const [x,z,w,d] of sheds){
    const y=ground(x-w/2,z-d/2,x+w/2,z+d/2);
    plate(b,14,x-.503*w+1.04,y+1.665,z+d*.5+.28,.501,.112);
  }
  const vents = sheds.map((_,i) => warehouse(b,ground,i));
  vents.push([-10.9,ground(-16,-133.2,-8,-128.2)+5.41,-131.1]);
  air(g,vents,false);
  const backing=new THREE.PlaneGeometry(.653,.211);
  for (const [x,z] of barriers) {
    const y = ground(x-1.1,z-.35,x+1.1,z+.35);
    for(const s of [-1,1]){
      const X=x+s*.682;
      for(const face of [-1,1]){
        const Z=z+face*.356;
        b.add(backing,'steel',0x434341,mat4(X,y+.713,Z,0,face<0?Math.PI:0));
        plate(b,0,X,y+.714,Z+face*.016,.625,.184,face<0?Math.PI:0);
      }
    }
  }
  return { landing: landingSlab(M.concrete), enamel: plates() };
}

// A handful of falling beads below the valves, or exhaust caught by the same crosswind as
// the blizzard. The only per-frame work is two uniform writes while this scene is visible.
function air(parent, sources, drops) {
  const rng = mulberry32(112), positions = [], seeds = [];
  for (const source of sources) for (let i=0;i<(drops?3:18);i++) {
    positions.push(...source);
    seeds.push(drops ? i*.16+rng()*.034 : i/18, rng()-.5);
  }
  // The two platform warning lamps share this small, unshadowed pass.
  if (!drops) for (const side of [-1,1]) {
    positions.push(7.53*side,5.76,-136.099); seeds.push(-1,side);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('seed',new THREE.Float32BufferAttribute(seeds,2));
  geo.computeBoundingSphere();
  geo.boundingSphere.radius += drops ? 1 : 10;
  const m = new THREE.ShaderMaterial({
    depthWrite: false, transparent: true,
    uniforms: { clock: { value:0 }, pixels: { value:720 } },
    vertexShader: `
      uniform float clock, pixels;
      attribute vec2 seed;
      varying float opacity;
      varying float beacon;
      void main(){
        vec3 p = position;
        beacon = 0.;
        ${drops ? `
          float age = fract(clock*.57 + seed.x + position.z*.19)*1.75;
          p.y -= min(.92,4.9*age*age);
          float splash = max(0., age-.433);
          p.x += splash*(.8+seed.y);
          p.z += splash*seed.y*1.9;
          p.y += max(0., splash*(1.37-4.9*splash));
          float size=.019;
          opacity=.82*(1.-smoothstep(.56,.71,age));` : `
          float age = fract(clock*.227 + seed.x + position.z*.29);
          p.x -= 7.6*age*age + age*(.52+seed.y*.5);
          p.y += 3.36*age + age*(seed.y + .19*sin(clock+position.z));
          p.z += age*(seed.y*2.7 + .48*sin(clock*.83+position.x));
          float size=.21+2.64*age;
          opacity=.23*(1.-smoothstep(.16,1.,age));
          if (seed.x<0.) {
            p=position;
            beacon=1.;
            size=.56;
            opacity=.64+.3*cos(clock*4.2+seed.y*1.57);
          }`}
        vec4 v = modelViewMatrix * vec4(p,1.);
        gl_Position = projectionMatrix*v;
        gl_PointSize = clamp(size*pixels/max(.07,-v.z),1.,${drops?'4.':'64.'});
        opacity *= 1.-smoothstep(${drops?'4.,15.':'30.,64.'},-v.z);
      }`,
    fragmentShader: `
      varying float opacity;
      varying float beacon;
      void main(){
        vec2 d=gl_PointCoord-.5;
        float alpha=opacity*(1.-smoothstep(.002,.25,dot(d,d)));
        if(beacon>.5) {
          float lens=1.-smoothstep(.007,.039,dot(d,d));
          gl_FragColor=vec4(vec3(3.1,1.05,.098),alpha*(.148+.852*lens));
          return;
        }
        gl_FragColor=vec4(${drops?'vec3(.62,.8,.91)':'vec3(.43,.5,.54)'},alpha);
      }`
  });
  const p = new THREE.Points(geo,m);
  p.onBeforeRender = () => {
    m.uniforms.clock.value = G.t;
    m.uniforms.pixels.value = G.sceneTarget?.height ?? G.renderer.domElement.height;
  };
  parent.add(p);
}
