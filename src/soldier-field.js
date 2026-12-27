// Original Long Watch outerwear. All pieces are measured in Rocketbox bind
// space (+Z forward) and sewn into the existing skinned equipment draw.
import { V3 } from './core.js';
import { KitBuilder, rings, cord } from './kit.js';

const { sin, cos, abs, PI } = Math;
const webbing = 0x272e32, hardware = 0x555d60, nickel = 0x979b91;
export const fieldColours = {
  ru: { shell:0x737d82, seam:0x30393f, edge:0xa6aead, patch:0x56626a, wrap:0x454d52, stripe:0x8f402e },
  us: { shell:0x817458, seam:0x3c3a31, edge:0xc1b596, patch:0x58533e, wrap:0x736651, stripe:0x498898 },
  jg: { shell:0x626659, seam:0x282e2e, edge:0x9a9c81, patch:0x444c43, wrap:0x373e3f, stripe:0xa44733 }
};

// Keep milled bevels for the silhouettes. Using a plain indexed cuboid for
// thin tabs and seams saves 108 skinning vertices per small fitting.
export class FieldBuilder extends KitBuilder {
  boxC(x,y,z,w,h,d,key,color,rx,ry,rz,r) {
    return super.boxC(x,y,z,w,h,d,key,color,rx,ry,rz,Math.min(w,h,d)<.018 ? 0 : r);
  }
}

export function fieldWrap(b,c) {
  // The upper edge sits below the eyes and dips towards the ear pieces.
  // Ease the fabric out at the throat and pull it in over the cheekbones.
  // The face rig adds the last few mm around the nose and the mm01 mic.
  const rows = [
    [1.416,.14,.106,.56],[1.45,.159,.131,.73],[1.469,.164,.137,.9],
    [1.499,.141,.124,.66],[1.515,.13,.119,.81],[1.523,.112,.114,.52],
    [1.551,.092,.109,1],[1.560,.087,.107,.63],[1.575,.085,.119,.96],
    [1.587,.081,.121,.58],[1.597,.084,.125,.97],[1.613,.083,.12,.66],
    [1.630,.084,.12,.93],[1.638,.082,.119,.71],[1.644,.085,.123,1.09],
    [1.648,.08,.116,.55]
  ];
  const shape = ([y,w,d,light],a,i) => {
    const f = cos(a), side = sin(a), t = i/(rows.length-1), face = Math.max(0,f);
    const pleat = .011*sin(2*a + t*3.7) + .004*sin(3*a - t*8.2);
    const lift = face**12 * t**2;
    const slack = (1-t)*(.004*sin(5*a+.45*i)+.003*cos(2*a-.6*i));
    // The bottom pleats drape over the shoulder straps and are sewn to
    // the spine. Only the tighter folds above the jaw turn with the face.
    return [side*(w+slack), y+(1-t)*pleat+.016*lift-.014*t*t*(1-f)-.018*side*side*(1-t),
      .019+f*(d+slack)+.012*lift, light*(.92+.085*sin(3*a+7*t)), y];
  };
  // Rolled storm collar, higher over the nape than the chin. Overlap
  // the mask by a full row so head turns cannot open a gap in the seam.
  const collar=rows.slice(0,4).concat([[1.516,.15,.14,.8],
    [1.532,.147,.143,.98],[1.542,.131,.137,.76],[1.538,.093,.107,.46]]);
  rings(b,'neck',24,collar,c.patch,([y,w,d,ao],a,i)=>{
    const k=i/(collar.length-1),front=cos(a),s=sin(a);
    const fold=.003*sin(6*a+3*k)+.005*sin(3*a-k);
    return [s*(w+fold),y+.019*s*k+.009*sin(2*a+3*k)-.017*s*s*(1-k)-.013*front*k,
      .013+front*(d+fold),ao*(.94+.08*sin(5*a+3*k)),y];
  });
  rings(b,'wrap',24,rows.slice(4),c.wrap,(row,a,i)=>shape(row,a,i+4));
  // Bound hem, following the same skinning weights as the fabric.
  const points=rows.slice(4,15).map((v,i)=>{
    const [x,y,z]=shape(v,-.86+.021*i,i+4);
    return [x-.0014,y,z+.0013];
  });
  cord(b,'wrap',points,.0017,c.patch,10,4);
}

// Rails and retaining clips follow each helmet's existing contour. Avoid the
// front-mounted monocular, lifted goggles and the ear cutouts below the rim.
export function fieldHelmet(b,c,head) {
  const heavy = head==='jugg', wide = head==='mm03';
  const radius = wide ? .120 : heavy ? .110 : .117;
  const zRadius = wide ? .134 : heavy ? .123 : .128;
  const base = heavy ? 1.705 : 1.709;
  for (const s of [-1,1]) {
    const rail = (h,angle,r) => {
      const x=sin(angle), z=cos(angle);
      return [s*x*(radius-.33*h+r),base+h+.009*z,.019+z*(zRadius-.29*h+r)];
    };
    const strip = (key,color,a0,a1,profile,n) => {
      rings(b,'head:'+key,n,profile,color,([h,r,ao],a) => {
        const angle=a0+(a1-a0)*a/(2*PI);
        return [...rail(h,angle,r),ao,h];
      });
    };
    strip('rubber',webbing,.78,2.36,[[-.012,-.006,.62],[-.009,.004,.88],[.012,.004,1.1],[.015,-.007,.75]],9);
    strip('rubber',hardware,.95,2.19,[[-.006,.004,.72],[-.004,.009,.98],[.004,.009,1],[.006,.004,.54]],8);
    for(const angle of [1.01,2.13]){
      const p=rail(0,angle,.009);
      b.cyl(...p,.004,.004,.003,'head:steel',nickel,0,0,PI/2,6);
    }
    // Twin recognition tabs stitched over a dark backing on the rear arc.
    const y = heavy ? .026 : .029;
    strip('rubber',webbing,2.42,3.03,[[y-.014,-.002,.8],[y-.011,.007,1],[y+.009,.007,1],[y+.012,-.005,.74]],4);
    for(const a of [2.56,2.78]) strip('tape',c.stripe,a,a+.125,[[y-.009,.008,.8],[y+.006,.008,1]],2);
  }
  if (heavy) {
    // The original lifted goggle frame has an open cutout. Fit one curved
    // smoked lens behind the frame and arch it at the nose bridge.
    rings(b,'head:steel',16,[0,.23,.62,1],0x365568,(t,a)=>{
      const u=a/PI-1;
      const bottom=1.738+.028*Math.max(0,1-abs(u)*3.2);
      return [u*.079,bottom*(1-t)+(1.801-.011*u*u)*t,.158-.056*u*u-.007*t,.43+.67*t,t*.06];
    });
  }
}

export function shoulder(b,c,s,model,heavy) {
  const start=model.jb[s>0?3:4], elbow=model.jb[s>0?5:6];
  const arm=V3().subVectors(elbow,start).normalize();
  const fore=V3(0,0,1).projectOnPlane(arm).normalize();
  const outer=V3().crossVectors(fore,arm).multiplyScalar(s);
  const key=s>0?'lu':'ru';
  const shell = (type,color,rows,halfAngle,n=12,lip=0) => {
    rings(b,key+type,n,rows,color,([d,r,ao],a)=>{
      const angle=(a/PI-1)*halfAngle;
      // Roll the sides of the two moulded panels back into their backing.
      r -= lip * abs(a/PI-1)**8;
      const p=start.clone().addScaledVector(arm,d).addScaledVector(outer,r*cos(angle)).addScaledVector(fore,r*sin(angle));
      return [p.x,p.y,p.z,ao*(.93+.07*cos(2*angle)),d];
    });
  };
  const r=heavy?.094:.083;
  // A gathered fabric cuff returns into the sleeve at both ends, enclosing
  // the shoulder without a floating open ring in front of the upper arm.
  shell('',c.patch,[[-.008,.059,.62],[.018,r,.88],[.05,r+.004,1.1],[.087,r,1],
    [.111,r-.001,.83],[.142,r-.005,.94],[.155,r-.009,.72],[.158,.052,.52]],PI);
  shell('',c.seam,[[.092,r-.004,.72],[.097,r+.003,.92],[.138,r+.001,1],[.143,r-.009,.66]],PI);
  shell(':tape',c.stripe,[[.102,r+.005,.86],[.129,r+.004,1.04]],PI);
  // A shallow curved reinforcement over the deltoid. The heavy's second
  // overlapping splint broadens its outline without a separate rigid box.
  const depth=heavy?.026:.007;
  shell(heavy?':rubber':'',c.shell,[[-.014,.054,.66],[.014,r+depth,.94],[.031,r+depth+.004,1.1],
    [.071,r+depth,1],[.086,r+depth-.001,.83],[.092,r-.003,.57]],1.40,8,heavy?.032:.016);
  shell(':rubber',c.seam,[[.027,r+depth+.006,.86],[.063,r+depth+.004,1]],.56,5);
  shell('',c.edge,[[.038,r+depth+.007,.98],[.047,r+depth+.007,1.12]],.38,4);
  if(heavy) shell(':rubber',c.patch,[[.063,r+.006,.62],[.075,r+.019,1.12],[.111,r+.016,.89],[.122,r+.004,.7]],1.15,8,.023);
}
