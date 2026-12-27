// Field fittings share the existing shell and textile draws. The edges
// that matter at eye height are physical and cast into the panel bake.
import { H,TAU,sides } from './motor-kit.js';
const black=0x252928,metal=0x9e9e90,web=0x484a36,dull=0x596359;

function cable(b,points,r,c){
  for(let i=1;i<points.length;i++)b.link(points[i-1],points[i],r,c,7);
}

// Rolled canvas with two pinched strap channels, stitched flap, folded
// ends and offset buckle tongues. Its axis runs across the vehicle.
function canvasRoll(b,len,y,z,r,c){
  const point=(u,i)=>{
    const a=i*TAU/14;
    const knot=Math.exp(-((Math.abs(u)-.628)**2)*225);
    const d=r*(1.01-.139*knot-.055*Math.abs(u)**5+.046*Math.sin(a*3+u*4)+.029*Math.sin(a*7-u*12));
    return [len*u*.5,y+d*Math.cos(a)-.011*u*u,z+d*Math.sin(a)];
  };
  const rows=[-1,-.965,-.84,-.721,-.668,-.628,-.58,-.544,-.27,0,.19,.411,.544,.58,.628,.668,.721,.917,.982,1];
  for(let j=1;j<rows.length;j++){
    const u=rows[j-1],v=rows[j];
    for(let i=0;i<14;i++){
      const tint=i===5?0x797968:j===1||j===rows.length-1?0x535547:c;
      b.quad(point(u,i),point(u,i+1),point(v,i+1),point(v,i),tint,'cloth');
    }
    b.link(point(u,5),point(v,5),.006,web,4);
  }
  for(const s of sides){
    const end=s*len*.5,x=s*len*.314;
    b.rod(end,y-.011,z,r*.932,.009,0x545746,0,H,14);
    b.hoop(end+.006*s,y-.011,z,r*.725,.013,c,0,H,15);
    b.hoop(end+.007*s,y-.011,z,r*.403,.012,dull,0,H,12);
    b.rod(x,y,z,r*.966,.079,web,0,H,16);
    b.block(x,y-.018,z+r*.954,.088,.085,.022,metal);
    b.block(x,y-.012,z+r*1.04,.062,.058,.015,black);
    b.block(x,y-.098,z+r*.9,.046,.139,.012,web,.26);
    b.block(x,y-.137,z-.049,.104,.08,r*1.83,dull);
  }
}
export function carrierKit(b){
  canvasRoll(b,1.625,1.996,3.693,.149,0x92947c);
  for(const s of sides){
    // Crimped tow line. Follow the outside of the bow and dip below the
    // side shutters. Leave the articulated access hatch unobstructed.
    const a=[];
    for(let i=0;i<=15;i++){
      const t=i/15,turn=Math.sin(t*Math.PI);
      a.push([s*(1.523+.033*turn),1.34+.09*t-.116*turn,-2.938+2.213*t]);
    }
    cable(b,a,.024,0x625f54);
    for(let j=0;j<2;j++){
      const e=a[j?15:0],z=e[2]+(j?.077:-.077);
      b.hoop(e[0],e[1],z,.064,.017,metal,0,H,12);
      b.rod(s*1.419,e[1],z,.034,.277,black,0,H,8);
      b.rod(s*1.565,e[1],z,.047,.027,metal,0,H,6);
      b.rod(e[0],e[1],e[2]+(j?-.038:.038),.034,.092,metal,H,0,9);
    }
    for(const i of [3,7,11]){
      const [x,y,z]=a[i];
      b.block(x,y,z,.059,.075,.056,dull);
      b.link([x,y-.025,z],[1.421*s,1.213,z],.018,dull,5);
    }
    for(const z of [.574,1.539])for(const f of sides)
      b.link([s*1.258,2.766,z+f*.142],[s*1.305,2.776,z+f*.142],.016,metal,6);
    // Front fender guides, split wrap, bumper clevis, lever and safety pin.
    b.rod(s*1.288,1.252,-3.933,.031,.198,dull,0,0,9);
    b.rod(s*1.288,1.49,-3.933,.009,.394,metal,0,0,6);
    b.rod(s*1.288,1.692,-3.933,.023,.042,0xe0cb87,0,0,8);
    b.hoop(s*.874,.922,-4.09,.066,.018,0x766c57,H,0,12);
    b.rod(s*.874,.934,-4.097,.014,.213,metal,0,H,7);
    for(let j=0;j<5;j++){
      const x=s*(.223+j*.153);
      b.rod(x,1.172,-4.164,.018,.021,metal,H,0,6);
    }
    for(const f of sides){
      const z=-2.187+f*.282;
      b.rod(.896*s,2.281,z,.046,.198,dull,H,0,8);
      b.rod(.896*s,2.281,z,.024,.223,metal,H,0,8);
    }
  }
  // Exposed torsion hinge and bolted cover on the glacis.
  for(let j=-3;j<=3;j++)b.rod(j*.112,1.583,-3.312,j%2?.029:.023,.107,j%2?dull:metal,0,H,8);
  for(let j=-2;j<=2;j++)b.block(.145*j,1.478,-3.651,.073,.028,.215,dull,-.437);
}
export function turretKit(b){
  for(const s of sides){
    const x=.272*s;
    b.block(x,.645,.129,.164,.058,.229,dull);
    b.block(x,.686,.039,.153,.062,.101,black);
    b.block(x,.691,-.014,.106,.029,.007,0x779896);
    b.rod(x,.653,.166,.013,.205,metal,0,H,7);
  }
  for(let i=0;i<14;i++){
    const a=i*TAU/14;
    b.rod(.411*Math.sin(a),.632,.411*Math.cos(a),.015,.016,metal,0,0,6);
  }
  cable(b,[[-.11,.691,.229],[-.11,.751,.225],[.11,.751,.225],[.11,.691,.229]],.014,metal);
  // Flexible lead from a sight housing to the base of the cupola.
  cable(b,[[.375,.549,-.406],[.537,.473,-.357],[.656,.259,-.358],[.729,.16,-.262],[.749,.083,-.291]],.017,black);
}

export function lorryKit(b,paint){
  const rubber=0x22262b;
  // Air-cleaner body, split cap, flexible elbow and intake clamps.
  b.rod(1.042,1.653,-3.172,.159,.51,paint.trim,0,0,16);
  b.rod(1.042,1.779,-3.172,.167,.226,dull,0,0,16);
  for(const y of [1.492,1.594,1.854])b.rod(1.042,y,-3.172,.171,.018,metal,0,0,16);
  b.rod(1.042,1.934,-3.172,.182,.081,paint.mid,0,0,16,.86);
  b.rod(1.042,1.984,-3.172,.042,.024,black,0,0,9);
  b.rod(1.042,2.117,-3.186,.069,.298,rubber,0,0,10);
  b.rod(1.042,2.295,-3.186,.125,.079,black,0,0,12,1.06);
  b.rod(1.042,2.348,-3.186,.143,.043,paint.mid,0,0,12,.746);
  b.rod(.904,1.601,-3.172,.087,.232,black,0,H,10);
  for(const s of sides){
    // External hood catches, hinge rolls, guard stanchions and hooks.
    b.rod(.802*s,1.917,-3.132,.021,.146,metal,0,H,7);
    for(const z of [-3.639,-3.995]){
      const y=1.828+.13*(z+3.639);
      b.block(s*.893,y,z,.044,.063,.092,paint.trim);
      b.rod(s*.924,y,z,.021,.077,metal,H,0,7);
      b.link([s*.924,y,z],[s*.919,y-.156,z+.017],.013,rubber);
      b.block(s*.923,y-.164,z+.019,.038,.039,.064,metal);
    }
    const x=s*.969;
    for(const a of sides)b.link([x+a*.139,1.326,-4.34],[x+a*.139,1.688,-4.32],.014,paint.trim);
    b.link([x-.139,1.679,-4.316],[x+.139,1.679,-4.316],.014,paint.trim);
    for(const x0 of [.352,.509,1.098])b.rod(x0*s,.928,-4.326,.024,.028,metal,H,0,6);
    for(let i=0;i<9;i++)b.block(s*.614,1.940+i*.0082,-3.885+i*.062,.172,.016,.028,paint.trim,-.18);
    b.rod(s*.952,1.208,-4.301,.049,.012,0xeada9a,H,0,9);
  }
}
export function scoutKit(b,paint){
  for(let i=0;i<6;i++){
    const a=i*TAU/6;
    b.rod(.091+.124*Math.sin(a),.973+.124*Math.cos(a),2.534,.021,.041,metal,H,0,6);
  }
  for(const s of sides){
    b.rod(s*.611,1.226,-1.123,.027,.189,black,0,H,8);
    b.rod(s*.611,1.226,-1.123,.016,.218,metal,0,H,7);
    for(let i=0;i<6;i++)b.block(s*.511,1.145+.0038*i,-1.881+i*.067,.232,.024,.031,dull,-.17);
    b.block(s*.763,1.178,-1.019,.139,.043,.199,paint.trim);
    b.rod(s*.761,1.216,-1.028,.041,.066,metal,0,0,8);
    b.rod(s*.756,.538,-2.507,.022,.045,metal,H,0,6);
  }
}
