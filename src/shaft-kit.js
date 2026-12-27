// The two temporary work lights walk up the real shaft. Neither the
// number of lights nor the shader variant changes when a lamp passes.
import { THREE as T, clamp, smooth } from './core.js';
import { block,beam,cable } from './industry.js';
import { Builder,mat4,colorize } from './geom.js';

const H=Math.PI/2,black=0x2b2c2a,oil=0x414744,brass=0x9d7232,iron=0x787872;
export const landings=[
  [-64,'ГОРИЗОНТ −430',0xffb160],
  [-44,'ГОРИЗОНТ −310',0x90ceea],
  [-22,'ГОРИЗОНТ −190',0xffaa56]
];
const line=Array.from({length:8},(_,i)=>{
  const s=i%2?-1:1;
  return {s,y:-68+i*9,x:2.174*s,z:s>0?7.145:5.365,c:i%3?0xffbf74:0x9edfff};
});
const ramp=(v,a,b)=>smooth(clamp((v-a)/(b-a),0,1));
function fill(l,x,y,z,c,k,d){
  l.position.set(x,y,z);l.color.setHex(c);l.intensity=k;l.distance=d;
}
export function rideLights(lights,y) {
  const [cab,level,rack]=lights;
  cab.position.set(0,y+2.45,6.8);
  cab.intensity=5.1+ramp(y,-10,-1)*1.4;
  const eye=y+1.58;
  if(y<-12){
    const [sy,,c]=landings[y<-54?0:y<-33?1:2];
    const power=1-ramp(Math.abs(y-sy),.66,3.67);
    fill(level,-.63,sy+2.346,3.287,c,power*(sy===-64?11.45:18.3),7.6);
  }else fill(level,-4,5.9,-.5,0xffb469,37*ramp(y,-12,-5.5),10);
  if(y<-3){
    const p=line[clamp(Math.round((eye+68)/9),0,line.length-1)];
    const k=(1-ramp(Math.abs(eye-p.y),.75,4.4))*(1-ramp(y,-5.62,-3));
    fill(rack,p.x,p.y,p.z,p.c,6.25*k,5.9);
  }else fill(rack,5,5.9,3.5,0x92dfff,29*ramp(y,-3,-.39),9);
}

function cagedLamp(b,bulbs,x,y,z,s,c){
  const horizontal=!!s;
  block(b,x,y,z,horizontal?.096:.28,horizontal?.38:.069,horizontal?.26:.329,'steel',oil);
  const cx=horizontal?x-.081*s:x,cy=horizontal?y:y-.086;
  bulbs.sphere(cx,cy,z,.089,'filament',c,1,1.34,1,8);
  for(const d of [-1,1]){
    b.cyl(cx,cy+.111*d,z,.102,.106,.034,'steel',iron);
    block(b,cx,cy,z+.095*d,.021,.21,.019,'steel',black);
    block(b,cx+.086*d,cy,z,.016,.21,.019,'steel',black);
  }
}
function burn(b,g){
  b.build({filament:new T.MeshBasicMaterial({vertexColors:true,color:new T.Color(3.47,3.47,3.47)})},g,{cast:false,receive:false});
}

export function shaftKit(b,g) {
  const bulbs=new Builder();
  for(const p of line){
    cagedLamp(b,bulbs,p.x+.096*p.s,p.y,p.z,p.s,p.c);
    block(b,p.x+.12*p.s,p.y,p.z,.148,.56,.357,'pRust');
    const x=2.308*p.s;
    cable(b,[[x,p.y+.132,p.z],[x,p.y+.637,p.z-.041],[x,p.y+.71,p.z-.394],[x,p.y+.7,p.z-.586]],.02);
    // The guides are wood-faced steel, clamped to the shaft timber.
    block(b,2.11*p.s,p.y-.181,6.2,.198,.166,.276,'steel',brass);
  }
  for(const s of [-1,1]){
    for(let i=0;i<3;i++){
      const z=(s>0?6.4:4.62)+i*.093;
      b.cyl(s*2.316,-36,z,.034,.034,72,i===0?'pRust':'steel',oil,0,0,0,6);
    }
    for(let i=0;i<14;i++){
      block(b,2.284*s,-68.5+i*5,s>0?6.51:4.72,.132,.068,.413,'steel',brass);
    }
    block(b,2.004*s,-36,6.2,.046,72,.112,'steel',iron);
  }
  for(const [y,,c] of landings){
    for(const s of [-1,1]){
      block(b,1.576*s,y+1.55,4.081,.167,3.13,.194,'steel',oil);
      for(let j=0;j<7;j++){
        b.boxC(1.576*s,y+.238+j*.414,4.181,.152,.145,.037,'steel',0xb17d2a,0,0,.18*s);
      }
      beam(b,[s*1.452,y+2.29,3.071],[s*.874,y+2.926,3.071],.127,.121,'wood',iron);
      block(b,1.132*s,y+.427,3.086,.123,.845,.118,'steel',iron);
      for(const z of [2.73,3.47])block(b,s*1.438,y+.504,z,.116,.971,.123,'steel',brass);
    }
    block(b,0,y+3.046,4.111,3.427,.171,.149,'pRust');
    block(b,0,y+3.303,4.115,1.683,.394,.111,'steel',black);
    block(b,-.63,y+2.764,3.352,.086,.418,.081,'steel',iron);
    cagedLamp(b,bulbs,-.63,y+2.592,3.352,0,c);
    cable(b,[[-.63,y+2.582,3.39],[-.918,y+2.458,3.382],[-1.341,y+2.76,3.26],[-1.405,y+2.478,2.137]],.023);
    for(let i=0;i<8;i++){
      block(b,0,y+.039,3.802-i*.705,1.674,.081,.186,'wood',iron);
    }
    // A real stop at the end of the rail; the bottom station is open.
    const depth=y===-64?-1.215:3.748;
    for(const s of [-1,1]){
      block(b,s*1.09,y+.56,depth,.128,1.11,.124,'steel',brass);
      block(b,s*1.09,y+.75,depth+.053,.145,.172,.088,'pRed');
    }
    block(b,0,y+.269,depth,2.334,.178,.19,'pRust');
    block(b,0,y+.268,depth+.113,1.41,.109,.064,'steel',black);
    // Cable reels and service boxes at the rear of the gallery.
    b.cyl(.72,y+.541,-.723,.46,.46,.63,'steel',oil,0,0,H,14);
    for(const x of [.387,1.05])b.cyl(x,y+.545,-.723,.536,.536,.087,'wood',brass,0,0,H,14);
    block(b,-.947,y+.701,-.53,.746,1.344,.623,'pGreen');
    for(const yy of [.255,.911,1.278])block(b,-.949,y+yy,-.199,.779,.055,.039,'steel',black);
    block(b,-.944,y+.675,-.181,.294,.331,.031,'steel',brass);
    for(const s of [-1,1])b.cyl(s*1.453,y+2.34,1.073,.071,.071,5.589,'steel',s>0?0x815839:0x545f65,H);
  }
  burn(bulbs,g);
}

// Expanded metal guard with two offset planes of actual bars. Long
// diagonals are clipped at the rails so no end projects into the car.
export function cageTrim(b,{X,Z,H:h}) {
  for(const s of [-1,0,1]){
    const w=(s?Z:X)*2-.068, lo=.298, hi=h-.063;
    const xy=(u,y,v)=>s?[s*(X-v),y,u]:[u,y,Z-v];
    for(const k of [-1,1]){
      // u ranges from -w/2 to w/2; the diagonal intercept is at y=lo.
      for(let u=-w/2-(hi-lo);u<w/2;u+=.137){
        const y0=lo+Math.max(0,-w/2-u),y1=lo+Math.min(hi-lo,w/2-u);
        if(y1-y0<.01)continue;
        beam(b,xy(k*(u+y0-lo),y0,k*.0037),xy(k*(u+y1-lo),y1,k*.0037),
          .0079,.0076,'steel',k<0?0x9e7a47:0x645642);
      }
    }
    for(const y of [lo,hi,1.201]){
      block(b,...xy(0,y,.015),s?.026:w,.039,s?w:.026,'steel',0x575246);
    }
    for(const u of [-w/2+.053,w/2-.053]){
      block(b,...xy(u,1.48,.013),s?.028:.035,h-.338,s?.035:.028,'steel',iron);
      for(const y of [.36,1.21,2.425])block(b,...xy(u,y,.036),.053,.046,.052,'steel',black);
    }
  }
  for(const s of [-1,1]){
    // Edge rubbers, bolted diamond-plate floor joints and ceiling bows.
    for(const u of [.31,.977,1.575]){
      block(b,s*u,.043,0,.013,.01,2*Z-.04,'steel',black);
      for(let j=0;j<7;j++)b.cyl(s*(u-.051),.048,-1.365+.456*j,.016,.016,.011,'steel',iron,0,0,0,6);
      block(b,0,h-.047,s*(u-.128),X*2,.09,.086,'steel',oil);
      block(b,0,h-.105,s*(u-.128),X*2,.029,.167,'steel',iron);
    }
    for(const z of [-1.32,0,1.32]){
      block(b,s*(X-.073),1.501,z,.124,.066,.068,'steel',oil);
      b.cyl(s*(X-.12),1.501,z,.042,.042,.047,'steel',brass,H);
    }
    for(const z of [-Z,Z]){
      for(const y of [.143,2.56]){
        block(b,s*(X-.06),y,z,.084,.22,.136,'steel',oil);
        block(b,s*(X-.066),y,z-Math.sign(z)*.066,.043,.077,.037,'steel',iron);
      }
      for(const y of [.28,1.21,2.445])block(b,s*X,y,z,.139,.131,.14,'steel',brass);
      beam(b,[s*1.247,h-.056,z],[s*1.658,h-.397,z],.078,.049,'steel',oil);
    }
    // Top roller tracks and guide catches.
    block(b,s*1.636,1.294,-Z-.015,.06,2.516,.065,'steel',oil);
    block(b,s*1.631,1.279,-Z+.049,.091,.359,.1,'steel',brass);
    for(const y of [1.141,1.416])block(b,s*1.625,y,-Z+.114,.042,.036,.041,'steel',black);
    for(const z of [-.122,.122]){
      block(b,s*1.84,h-.04,z,.147,.745,.078,'steel',oil);
      b.cyl(s*1.883,h-.069,z,.079,.079,.112,'steel',black,H);
    }
    for(const z of [-1.074,.957])block(b,s*1.722,.14,z,.068,.119,.239,'steel',oil);
  }
  block(b,0,h-.163,-Z-.057,X*2,.221,.129,'steel',black);
  for(const y of [h-.084,h-.246])block(b,0,y,-Z+.012,X*2,.052,.074,'steel',iron);
  for(let j=0;j<17;j++){
    b.boxC((j-8)*.19,h-.153,-Z+.019,.095,.108,.023,'steel',j%2?oil:brass,0,0,-.346);
  }
  block(b,0,.034,-Z+.064,X*2,.061,.146,'steel',oil);
  for(let j=0;j<23;j++)block(b,(j-11)*.142,.072,-Z+.064,.134,.013,.126,'steel',j%2?black:brass);
  // Crosshead sockets sit directly on the bridle.
  block(b,0,h+.307,0,.552,.121,.951,'steel',brass);
  for(const z of [-.3,.3]){
    b.cyl(0,h+.441,z,.108,.115,.095,'steel',black);
    for(const a of [-1,1])b.cyl(.166*a,h+.411,z,.039,.043,.146,'steel',iron,0,0,0,6);
  }
  cable(b,[[-1.645,h-.07,.778],[-1.157,h-.197,.674],[-.349,h-.099,.641],[0,h-.063,.6]],.018);
  b.cyl(0,h-.047,.6,.125,.158,.079,'steel',oil);
  for(let j=0;j<8;j++){
    const t=j*Math.PI/4,x=.09*Math.cos(t),z=.09*Math.sin(t);
    block(b,x,h-.141,.6+z,.009,.154,.009,'steel',black);
  }
  b.add(new T.TorusGeometry(.088,.01,4,16),'steel',black,mat4(0,h-.214,.6,H));
}

// The full-height latch follows the same leading stile used by the
// teammate's hand target. All pivots and wheels share one instance set.
export function gateFinish(grp,m,n,z){
  const b=new Builder(),handle=new T.Group();grp.add(handle);
  for(const y of [1.056,1.46]){
    block(b,0,y,.065,.051,.054,.129,'steel',iron);
    block(b,0,y,.023,.09,.095,.037,'steel',black);
  }
  b.cyl(0,1.256,.125,.023,.023,.443,'steel',iron);
  b.cyl(0,1.256,.125,.03,.03,.273,'steel',black);
  b.build(m,handle);
  const pinGeo=colorize(new T.CylinderGeometry(1,1,1,8).rotateX(H),0xc6b398);
  const pins=new T.InstancedMesh(pinGeo,m.steel,4*(n-1)+2*n);
  pins.frustumCulled=false;pins.receiveShadow=true;grp.add(pins);
  const mat=new T.Matrix4();
  return (xs)=>{
    let i=0;
    for(let j=0;j<n;j++){
      for(const y of [.115,2.409]){
        pins.setMatrixAt(i++,mat.makeScale(.016,.038,.081).setPosition(xs[j],y,z));
      }
      if(j)for(let r=0;r<4;r++){
        const x=(xs[j]+xs[j-1])*.5;
        pins.setMatrixAt(i++,mat.makeScale(.016,.016,.088).setPosition(x,.36+.58*r,z));
      }
    }
    pins.instanceMatrix.needsUpdate=true;
    handle.position.set(xs[n-1],0,z);
  };
}

const point=new T.Vector3(),dir=new T.Vector3(),radiance=new T.Color();
// A travelling rack lamp and two successive levels illuminate the gun in
// the same colour, direction and phase as the soldier opposite the player.
export function lightArmsAtHoist(w,receiver,inverse,bank) {
  const yard=receiver.z< -17;
  if(!bank||(!yard&&(receiver.z< -6.6||receiver.z>9.7||Math.abs(receiver.x)>8.1)))return;
  const below=yard?0:1-ramp(receiver.y,-3.35,.46);
  const shelter=yard?1:1-ramp(-receiver.z,5.3,6.54);
  let energy=0;
  radiance.setRGB(0,0,0);dir.set(0,.003,0);
  for(let i=0;i<bank.length;i++){
    const l=bank[i];
    if(!l.intensity)continue;
    point.subVectors(l.position,receiver);
    const d=Math.max(.26,point.length());
    if(d>=l.distance)continue;
    const e=l.intensity*(1-(d/l.distance)**4)**2/(1.08+d**1.7)*(i===0?.199:1);
    dir.addScaledVector(point,e/d);
    radiance.r+=l.color.r*e;radiance.g+=l.color.g*e;radiance.b+=l.color.b*e;
    energy+=e;
  }
  const k=shelter*(1-Math.exp(-energy*.69));
  if(energy>.0001){
    radiance.multiplyScalar(1/energy);
    dir.normalize().applyQuaternion(inverse).multiplyScalar(5);
    w.rim.position.lerp(dir,Math.min(1,k*1.91));
    w.rim.color.lerp(radiance,Math.min(1,k*1.84));
    w.fill.color.lerp(radiance,.46*k);
  }
  w.rim.intensity=w.rim.intensity*(1-.69*below)+k*3.55;
  w.scene.environmentIntensity*=1-.183*below;
}
