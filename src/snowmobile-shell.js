// All fixed fittings are baked into the same indexed mesh. Only the skis,
// steering column, track, lamps and laminated screen need separate draws.
import { THREE, V3 } from './core.js';
import { mat4, rbox, triUV } from './geom.js';
import { labels, sledMaterials } from './snowmobile-paint.js';

const PAINT = 0, METAL = 1, RUBBER = 2, LEATHER = 3;
const white = 0xc6cdca, snow = 0xeeefe9, ash = 0x959d9f, tin = 0xb2bbbf;
const red = 0x962c1c, brake = 0xd04525, wine = 0x5c221b, gold = 0xf89830;
const ink = 0x171a20, seal = 0x282c33, black = 0x0e1217, oil = 0x34383e, iron = 0x505961;
const sides = [-1, 1], Y = V3(0, 1, 0), TAU = Math.PI * 2;
const v = V3(), n = V3(), d = V3(), q = new THREE.Quaternion(), color = new THREE.Color();
const N = new THREE.Matrix3(), M = new THREE.Matrix4();
const cylinders = new Map();

class Parts {
  constructor() {
    this.p = []; this.n = []; this.c = []; this.t = []; this.i = [];
    this.spans = [[], [], [], [], []];
    this.cube = new THREE.BoxGeometry(1, 1, 1);
  }
  vertex(x, y, z, normal, u, w) {
    this.p.push(x, y, z); this.n.push(normal.x, normal.y, normal.z);
    this.c.push(color.r, color.g, color.b); this.t.push(u / 1024, 1 - w / 512);
  }
  // Sort indices into size bands once. Even at long range every moving
  // component retains its silhouette.
  span(start, width) {
    const tier = width >= .105 ? 0 : width >= .052 ? 1 : width >= .027 ? 2 : width >= .014 ? 3 : 4;
    const a = this.spans[tier];
    for (let j = start; j < this.i.length; ++j) a.push(this.i[j]);
  }
  add(g, matrix, c, k, width) {
    const start = this.i.length;
    const { position, normal, uv } = g.attributes, off = this.p.length / 3;
    color.set(c); N.getNormalMatrix(matrix);
    const [x, y, a, b] = labels[k] || [k * 256 + 8, 8, k * 256 + 248, 248];
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(matrix);
      n.fromBufferAttribute(normal, i).applyNormalMatrix(N);
      this.vertex(v.x, v.y, v.z, n, x + (a - x) * uv.getX(i), b + (y - b) * uv.getY(i));
    }
    if (g.index) for (const j of g.index.array) this.i.push(j + off);
    else for (let j = 0; j < position.count; j++) this.i.push(j + off);
    this.span(start, width);
  }
  box(x, y, z, w, h, l, c, k = PAINT, rx = 0, ry = 0, rz = 0, bevel = 0) {
    const f = Math.max(Math.min(w,h), Math.min(w,l), Math.min(h,l));
    if (bevel) {
      const g = rbox(w,h,l,bevel);
      if (!g.attributes.uv) {
        triUV(g, 1 / Math.max(w,h,l));
        const uv = g.attributes.uv.array;
        for (let j=0; j<uv.length; ++j) uv[j] += .5;
      }
      this.add(g, mat4(x,y,z,rx,ry,rz), c, k, f);
    }
    else this.add(this.cube, mat4(x, y, z, rx, ry, rz, w, h, l), c, k, f);
  }
  tube(a, b, r, c, k = METAL, seg = 7, cap = false) {
    n.fromArray(a); v.fromArray(b);
    d.subVectors(v, n); const l = d.length();
    q.setFromUnitVectors(Y, d.normalize());
    M.makeRotationFromQuaternion(q).setPosition(v.add(n).multiplyScalar(.5));
    const key = seg * 2 + Number(cap);
    if (!cylinders.has(key)) cylinders.set(key, new THREE.CylinderGeometry(1,1,1,seg,1,!cap));
    M.scale(v.set(r,l,r));
    // Cylinder end faces sit inside the hull or belt shadow.
    this.add(cylinders.get(key), M, c, k, Math.min(.104, r * 2));
  }
  bend(pts, r, c, k = METAL, cuts = pts.length * 2, seg = 5) {
    const path = new THREE.CatmullRomCurve3(pts.map(a => V3(...a)));
    this.add(new THREE.TubeGeometry(path, cuts, r, seg), M.identity(), c, k, r * 2);
  }
  // Points run top-left to bottom-left, bottom-right, top-right on a label.
  face(pts, c, k = PAINT) {
    const start = this.i.length;
    const off = this.p.length / 3;
    v.fromArray(pts[0]);
    n.fromArray(pts[1]).sub(v).cross(d.fromArray(pts[2]).sub(v)).normalize();
    color.set(c);
    const [x, y, a, b] = labels[k] || [k * 256 + 8, 8, k * 256 + 248, 248];
    for (let i = 0; i < pts.length; ++i) {
      const p = pts[i];
      this.vertex(p[0], p[1], p[2], n, i > 1 ? a : x, i === 1 || i === 2 ? b : y);
      if (i > 1) this.i.push(off, off + i - 1, off + i);
    }
    this.span(start, labels[k] ? .088 : 1);
  }
  // Clipped transverse sections along Z. The angular shoulders catch the sky
  // even in deep shadow, while the lower lip stays in the body's own occlusion.
  loft(stations, colors, k = PAINT, cx = 0) {
    let a;
    for (const [z, w, lo, hi, foot = .78, crown = .8, edge = .21] of stations) {
      const bevel = (hi - lo) * edge;
      const b = [[-w * foot, lo], [w * foot, lo], [w, lo + bevel], [w, hi - bevel],
        [w * crown, hi], [-w * crown, hi], [-w, hi - bevel], [-w, lo + bevel]]
        .map(([x, y]) => [cx + x, y, z]);
      if (!a) this.face(b.slice().reverse(), colors[0] ?? colors, k);
      else for (let j = 0; j < 8; ++j) {
        const u = (j + 1) % 8;
        this.face([a[j], a[u], b[u], b[j]], colors[j] ?? colors, k);
      }
      a = b;
    }
    this.face(a, colors[4] ?? colors, k);
  }
  geometry(x = 0, y = 0, z = 0) {
    const g = new THREE.BufferGeometry(), attr = THREE.Float32BufferAttribute;
    g.setAttribute('position', new attr(this.p, 3)); g.setAttribute('normal', new attr(this.n, 3));
    g.setAttribute('color', new attr(this.c, 3)); g.setAttribute('uv', new attr(this.t, 2));
    let count = 0;
    g.userData.intervals = this.spans.map(a => count += a.length);
    g.setIndex(this.spans.flat());
    if (x || y || z) g.translate(-x, -y, -z);
    g.computeBoundingSphere();
    return g;
  }
}

function spring(b, a, end, r, wire, turns, c) {
  const p = V3(...a), axis = V3(...end).sub(p);
  const t = V3(0, 0, 1).cross(axis).normalize(), s = V3().crossVectors(axis, t).normalize();
  const points = [];
  for (let i = 0; i <= turns * 8; ++i) {
    const a = i * Math.PI * .25;
    points.push(p.clone().addScaledVector(axis, i / (turns * 8))
      .addScaledVector(t, r * Math.cos(a)).addScaledVector(s, r * Math.sin(a)).toArray());
  }
  b.bend(points, wire, c, PAINT, turns * 8, 4);
}

function suspension(b, side) {
  const x = side * .468;
  // Spindle, two wishbones, tie rod, coil-over damper and telescoping ram.
  for (const z of [-1.466, -.92]) {
    b.tube([side * .154, .354, z], [x, .187, -1.21], .025, iron);
    b.tube([side * .212, .509, z], [x, .306, -1.198], .018, tin);
    b.tube([side * .179, .377, z - .029], [side * .179, .377, z + .029], .041, seal, RUBBER, 7, true);
  }
  b.tube([x, .134, -1.21], [x, .345, -1.201], .024, tin, METAL, 8, true);
  b.tube([side * .166, .339, -.809], [x, .215, -1.103], .011, tin);
  b.tube([x, .217, -1.103], [x, .217, -1.21], .019, oil);
  b.tube([x, .208, -1.21], [side * .314, .602, -1.047], .022, 0xcdd5d6);
  b.tube([side * .422, .326, -1.161], [side * .314, .602, -1.047], .035, 0x88522e, METAL, 8, true);
  b.tube([side * .439, .278, -1.18], [side * .432, .296, -1.173], .062, ink, PAINT, 9, true);
  spring(b, [side * .432, .296, -1.173], [side * .34, .533, -1.075], .052, .011, 6, brake);
  b.tube([side * .34, .532, -1.075], [side * .333, .551, -1.067], .062, oil, METAL, 8, true);
}

function runner(side) {
  const b = new Parts(), x = side * .468;
  const chars = [black, seal, seal, iron, oil, iron, seal, seal];
  b.loft([[-2.139,.033,.237,.269],[-2.096,.068,.16,.212],[-1.987,.085,.074,.129],
    [-1.82,.093,.024,.078],[-1.64,.094,.004,.055],[-1.19,.09,.005,.052],
    [-.623,.082,.008,.049],[-.488,.067,.033,.067]], chars, RUBBER, x);
  b.bend([[x,.248,-2.123],[x,.26,-2.029],[x,.223,-1.87],[x,.087,-1.682],[x,.054,-1.59]], .023, red, PAINT, 10, 6);
  b.tube([x,.247,-2.121],[x,.274,-2.135],.022,ash,METAL,7,true);
  for (const s of sides) {
    b.box(x + .047 * s, .05, -1.152, .016, .028, 1.037, iron, METAL);
    b.box(x + .031 * s, .099, -1.203, .016, .111, .21, ink, PAINT, 0, 0, 0, .003);
  }
  b.box(x,.023,-1.206,.027,.063,1.096,iron,METAL);
  b.tube([x-.056,.127,-1.21],[x+.056,.127,-1.21],.026,tin,METAL,6,true);
  b.tube([x,.081,-1.21],[x,.258,-1.21],.042,seal,RUBBER,8,true);
  return b.geometry(x, 0, -1.21);
}

// The drive axle and rear idler share an endless belt. Cleats are evenly
// spaced by arc length on both return arcs and the straight runs.
const axle = -.17, last = 1.154, span = last - axle, mid = .492;
const radius = .177, ht = .195, arc = Math.PI * radius;
const perimeter = 2 * (span + arc), count = 31;
const spoke = sides.map(s => mat4(0, 0, 0, 0, 0, s*Math.PI/2, .425, .58, .239));

function trackFrame() {
  const b = new Parts(), rings = [];
  for (const l of [0, 1]) for (let j = 0; j <= 10; ++j) {
    const a = (j / 10 + l) * Math.PI, z0 = l ? axle : last;
    const section = [[-.224, .133], [.224, .133], [.228, .161], [-.228, .161]];
    rings.push(section.map(([x, r]) => [x, ht - r * Math.cos(a), z0 + r * Math.sin(a)]));
  }
  for (let j = 0; j < rings.length; ++j) {
    const a = rings[j], b1 = rings[(j + 1) % rings.length];
    for (let k = 0; k < 4; ++k) {
      const t = (k + 1) % 4;
      b.face([a[k], b1[k], b1[t], a[t]], k % 2 ? oil : ink, RUBBER);
    }
  }
  for (const z of [axle,last]) {
    b.tube([-.268,ht,z],[.268,ht,z],.037,iron,METAL,8,true);
    b.tube([-.085,ht,z],[.085,ht,z],.135,seal,RUBBER,10,true);
  }
  for (const s of sides) {
    const hub = (z, y, a, b1, r, color, swatch, seg = 10) =>
      b.tube([s * a, y, z], [s * b1, y, z], r, color, swatch, seg, true);
    for (const z of [axle,last]) {
      hub(z,ht,.146,.217,.134,ink,RUBBER,14);
      hub(z,ht,.216,.228,.106,z === axle ? iron : ash,METAL,12);
      hub(z,ht,.227,.233,.084,seal,PAINT);
      hub(z,ht,.232,.237,.056,iron,METAL);
      hub(z,ht,.236,.269,.036,tin,METAL,6);
    }
    for (const z of [.113,.382,.655,.93]) {
      hub(z,.148,.119,.2,.086,black,RUBBER);
      hub(z,.148,.2,.208,.061,ash,METAL,9);
      hub(z,.148,.208,.219,.041,seal,PAINT,8);
      hub(z,.148,.219,.25,.024,tin,METAL,6);
    }
    b.box(.228*s,.112,.525,.032,.048,1.026,iron,METAL);
    b.box(.228*s,.093,.527,.039,.021,1.044,ash,METAL);
    b.tube([s*.229,.108,.048],[s*.229,.203,-.149],.028,iron);
    b.tube([s*.227,.106,1.016],[s*.227,.206,1.155],.026,iron);
    b.tube([s*.176,.108,.221],[s*.176,.322,.69],.031,red,PAINT);
    b.tube([s*.176,.115,.918],[s*.176,.318,.63],.022,tin);
    b.tube([s*.183,.286,.63],[s*.183,.189,.774],.039,red,PAINT);
    b.tube([s*.174,.179,.11],[s*.174,.298,.096],.018,iron);
    b.tube([s*.174,.179,.94],[s*.174,.298,1.033],.018,iron);
    b.box(s*.198,.304,.501,.052,.031,.953,oil,PAINT);
    for (const z of [.312,.773]) hub(z,.294,.19,.22,.043,seal,RUBBER,8);
  }
  return b.geometry(0,0,mid);
}

function tread() {
  const b = new Parts();
  for (const s of sides) {
    b.box(s*.115,.002,0,.232,.037,.058,seal,RUBBER,0,-s*.126);
    const x = s * .154;
    b.face([[x-.042,-.018,-.012],[x+.042,-.018,-.012],[x+.042,-.018,.024],[x-.042,-.018,.024]],tin,METAL);
  }
  return b.geometry();
}

export function drive(parts, metres) {
  const { cleats, left, right, skis } = parts;
  left.updateMatrix(); right.updateMatrix();
  skis.setMatrixAt(0, left.matrix); skis.setMatrixAt(1, right.matrix);
  skis.instanceMatrix.needsUpdate = true;
  let d = metres % perimeter;
  for (let i = 0; i < count; ++i) {
    const top = d >= span + arc, u = top ? d - span - arc : d;
    const a = (top ? Math.PI : 0) + (u > span ? (u - span) / radius : 0);
    const z = top ? last - Math.min(u, span) : axle + Math.min(u, span);
    M.makeRotationX(-a).setPosition(0, ht - radius * Math.cos(a), z - mid + radius * Math.sin(a));
    cleats.setMatrixAt(i, M);
    d += perimeter / count;
    if (d >= perimeter) d -= perimeter;
  }
  // The paired tread pads double as the six radial spokes of each driver.
  // Their angle follows belt travel, with no extra material or draw call.
  let i = count;
  for (let j = 0; j < 3; ++j) {
    const a = -metres / .134 + j * Math.PI / 3;
    for (let side = 0; side < 2; ++side) {
      M.makeRotationX(a).multiply(spoke[side]);
      cleats.setMatrixAt(i++, M.setPosition(sides[side]*.234, ht, axle-mid));
      cleats.setMatrixAt(i++, M.setPosition(sides[side]*.234, ht, last-mid));
    }
  }
  cleats.instanceMatrix.needsUpdate = true;
}

function tunnel(b, lamps) {
  // Sheet-aluminium tunnel and rear crash bar with a flexible snow flap.
  b.loft([[-.45,.25,.35,.59],[-.075,.257,.365,.684],[.45,.253,.375,.722],
    [1.047,.249,.394,.71],[1.355,.235,.414,.601]], [ink, iron, oil, ash, oil, ash, oil, iron], PAINT);
  b.box(0,.574,1.275,.536,.051,.304,iron,METAL,0,0,0,.011);
  b.box(0,.335,1.368,.466,.305,.027,seal,RUBBER,-.21);
  b.box(0,.22,1.393,.471,.038,.029,ink,RUBBER,-.21);
  b.bend([[-.232,.549,1.184],[-.26,.55,1.393],[-.215,.56,1.45],[.215,.56,1.45],
    [.26,.55,1.393],[.232,.549,1.184]], .022, ash, METAL, 13, 6);
  for (let j = -3; j <= 3; j++)
    b.box(j*.06,.329,1.386,.012,.16,.01,oil,RUBBER,-.21);
  for (const s of sides) {
    const x = s * .38;
    // Perforated footboards with an outer rolled edge and heel stops.
    b.box(x,.386,-.038,.249,.035,.634,iron,METAL,0,0,0,.007);
    b.box(x,.414,.578,.249,.038,.627,iron,METAL,0,0,0,.007);
    b.box(x,.392,.294,.242,.035,.082,oil,METAL,-.37);
    b.box(x,.457,.899,.241,.111,.029,iron,METAL,-.41);
    b.box(x,.451,-.35,.248,.116,.039,ink,PAINT,.18);
    for (let j = 0; j < 16; ++j) {
      const z = j * .075 - .295, h = j < 8 ? .404 : .433;
      b.box(x,h,z,.19,.012,.03,seal,RUBBER);
      b.box(x+.116*s,h-.002,z,.028,.022,.016,tin,METAL);
    }
    b.tube([.497*s,.398,-.426],[.497*s,.398,.31],.014,tin);
    b.tube([.497*s,.424,.242],[.497*s,.424,.89],.014,tin);
    b.tube([.497*s,.426,.902],[.254*s,.567,1.161],.016,iron);
    b.tube([.478*s,.404,.109],[.256*s,.564,.263],.013,iron);
    b.box(s*.257,.547,.578,.022,.061,1.226,white,PAINT,-.04);
    for (let i = 0; i < 6; ++i) b.tube([.262*s,.531+.007*i,.063+.18*i],
      [.274*s,.531+.007*i,.063+.18*i],.012,ash,METAL,6,true);
    b.box(.237*s,.621,1.061,.042,.077,.365,oil,PAINT,0,0,0,.008);
    b.box(.252*s,.627,1.152,.021,.044,.136,brake,PAINT);
    b.bend([[.22*s,.656,.637],[.31*s,.757,.69],[.306*s,.798,.909],
      [.285*s,.735,1.062],[.229*s,.646,1.158]],.021,seal,RUBBER,10,6);
    b.tube([.298*s,.761,.692],[.298*s,.792,.9],.027,ink,RUBBER,8,true);
  }
  // Luggage deck and a strapped tool wallet between the grab handles.
  b.box(0,.672,1.176,.413,.163,.256,0x575947,LEATHER,-.047,0,0,.026);
  b.box(0,.733,1.181,.421,.065,.269,0x616353,LEATHER,0,0,0,.015);
  for (const s of sides) {
    b.box(.126*s,.695,1.179,.038,.171,.283,oil,RUBBER);
    b.box(.126*s,.706,1.326,.05,.039,.014,ash,METAL);
    b.box(.126*s,.706,1.335,.031,.017,.007,seal,PAINT);
  }
  b.box(0,.633,1.361,.301,.086,.063,ink,PAINT,0,0,0,.015);
  b.box(0,.638,1.396,.26,.062,.022,wine,PAINT,0,0,0,.005);
  for (let i = -4; i < 5; ++i)
    lamps.box(i*.026,.641,1.409,.022,.035,.008,new THREE.Color(2.3,.076,.015));
  b.face([[-.141,.527,1.354],[-.141,.456,1.369],[.141,.456,1.369],[.141,.527,1.354]],snow,'serial');
}

function saddle(b) {
  // The narrow waist lets both sets of boots reach the running boards.
  b.loft([[-.437,.22,.458,.832],[-.29,.224,.49,.877],[-.07,.218,.544,.837],
    [.13,.21,.604,.786],[.487,.228,.623,.84],[.935,.224,.613,.817],[1.1,.203,.601,.698]],
    [ink,seal,white,ash,ash,ash,white,seal]);
  const seat = [[-.241,.109,.757,.884],[-.122,.176,.727,.898],[.018,.203,.709,.862],
    [.22,.217,.703,.853],[.341,.212,.716,.867],[.481,.225,.733,.946],[.642,.224,.739,.952],
    [.856,.223,.728,.945],[.998,.206,.727,.97],[1.044,.167,.706,.927]];
  b.loft(seat,[ink,seal,seal,oil,0x45484b,oil,seal,seal],LEATHER);
  for (const s of sides) {
    b.bend(seat.map(([z,w,l,h]) => [w * .803 * s,h,z]),.005,0xa7a092,LEATHER,15,4);
    b.bend(seat.map(([z,w,l,h]) => [w * 1.009 * s,l + (h - l)*.62,z]),.007,wine,PAINT,15,4);
    b.tube([.142*s,.521,-.14],[.19*s,.728,.4],.022,iron);
  }
  for (let i = 0; i < 5; i++) {
    b.box(0,.864-i*.0021,.012+i*.055,.297,.005,.012,seal,LEATHER,.038);
    b.box(0,.953-i*.0013,.604+i*.058,.327,.005,.011,seal,LEATHER,.02);
  }
  b.box(0,.83,.531,.455,.251,.043,ink,LEATHER,0,0,0,.009);
  b.tube([0,.87,-.298],[0,.907,-.298],.061,seal,RUBBER,10,true);
  b.tube([0,.907,-.298],[0,.916,-.298],.043,iron,METAL,10,true);
  b.box(0,.923,-.298,.061,.015,.017,oil,METAL);
}

function cowling(b, lamps) {
  // A dark belly pan, perimeter tubing and a two-piece stamped cowl.
  b.loft([[-1.556,.209,.406,.509],[-1.433,.28,.322,.604],[-1.201,.285,.267,.624],
    [-.819,.31,.244,.65],[-.477,.323,.264,.648],[-.286,.218,.328,.583]],
    [ink,seal,oil,iron,iron,iron,oil,seal], RUBBER);
  b.loft([[-1.529,.261,.47,.608],[-1.357,.346,.415,.681],[-1.01,.413,.411,.747],
    [-.488,.418,.395,.82],[-.353,.301,.455,.795]],
    [ink,wine,red,brake,red,brake,red,wine]);
  b.loft([[-1.443,.239,.57,.69],[-1.288,.359,.555,.774],[-1.066,.413,.562,.877],
    [-.785,.413,.551,.96],[-.579,.413,.568,.93],[-.431,.388,.526,.855],[-.346,.292,.532,.817]],
    [ink,seal,white,snow,white,snow,white,seal]);
  b.loft([[-1.457,.086,.625,.699],[-1.269,.113,.711,.807],[-1.068,.159,.81,.909],
    [-.791,.218,.871,.998],[-.684,.214,.858,.991],[-.571,.166,.832,.935]],
    [ink,seal,ink,oil,seal,oil,ink,seal], RUBBER);
  b.loft([[-1.396,.028,.687,.739],[-1.271,.036,.786,.823],[-1.068,.041,.895,.926],
    [-.791,.055,.986,1.016],[-.694,.05,.98,1.008]], [wine,wine,red,brake,red,brake,red,wine]);
  b.bend([[-.33,.442,-1.164],[-.334,.467,-1.442],[-.199,.476,-1.591],[.199,.476,-1.591],
    [.334,.467,-1.442],[.33,.442,-1.164]],.029,oil,METAL,16,7);
  b.box(0,.545,-1.533,.435,.111,.041,ink,RUBBER,0,0,0,.009);
  for (let j = -6; j <= 6; ++j)
    b.box(j*.031,.549,-1.562,.011,.084,.018,iron,METAL,-.24);
  b.box(0,.451,-1.599,.089,.041,.034,tin,METAL);
  b.bend([[-.024,.454,-1.596],[-.029,.423,-1.65],[0,.398,-1.663],[.029,.423,-1.65],[.024,.454,-1.596]],.011,red,PAINT,8,5);
  for (const s of sides) {
    // Projectors sit under an angular brow. Reflectors stay visible at range
    // without additional scene lights or a change to the lighting program.
    b.box(.172*s,.702,-1.385,.306,.174,.161,seal,RUBBER,.095,-s*.218,s*.007,.026);
    b.box(.168*s,.708,-1.463,.281,.141,.055,iron,METAL,.082,-s*.218,s*.042,.014);
    for (const i of [0,1]) {
      const x = s * (.119 + i*.107), y = .697 + i*.012, z = -1.496 + i*.025;
      b.tube([x,y,z+.029],[x,y,z-.003],.058-i*.008,ink,RUBBER,12,true);
      b.tube([x,y,z],[x,y,z-.009],.052-i*.008,tin,METAL,12,true);
      lamps.tube([x,y,z-.008],[x,y,z-.014],.044-i*.008,
        i ? new THREE.Color(1.05,1.11,1.23) : new THREE.Color(4.8,3.93,2.46),PAINT,12,true);
    }
    b.box(.181*s,.791,-1.359,.312,.031,.228,white,PAINT,.119,-s*.164,s*.07,.007);
    lamps.box(.297*s,.671,-1.457,.021,.045,.018,new THREE.Color(2.35,.43,.045));
    b.tube([.321*s,.623,-1.36],[.417*s,.53,-1.055],.02,oil);
    b.tube([.406*s,.53,-1.055],[.443*s,.53,-1.055],.03,iron,METAL,6,true);
    b.tube([.417*s,.53,-1.055],[.417*s,.476,-.425],.02,oil);
    // Side cooling louvres, finned drive cover and the retaining fasteners.
    b.box(.416*s,.56,-.709,.039,.151,.502,seal,RUBBER,0,0,0,.009);
    b.box(.439*s,.563,-.8,.013,.121,.241,black,'mesh');
    for (let j=0; j<5; ++j)
      b.box(.453*s,.562,-.917+j*.048,.024,.115,.018,iron,METAL,.4,0,0,.004);
    b.tube([.425*s,.564,-.566],[.452*s,.564,-.566],.094,iron,METAL,13,true);
    b.tube([.451*s,.564,-.566],[.46*s,.564,-.566],.072,seal,RUBBER,12,true);
    b.tube([.46*s,.564,-.566],[.471*s,.564,-.566],.031,ash,METAL,8,true);
    for (let j=0; j<8; ++j) {
      const a=j*TAU/8;
      b.box(.461*s,.564+.052*Math.cos(a),-.566+.052*Math.sin(a),.007,.043,.007,iron,METAL,a);
    }
    b.box(.412*s,.733,-.826,.013,.132,.503,white,PAINT,.082);
    const x = .42*s;
    const flap = [[x,.826,-.581],[x,.697,-.581],[x,.669,-1.067],[x,.774,-1.067]];
    if (s < 0) flap.reverse();
    b.face(flap,snow,'flank');
    for (const [y,z] of [[.798,-.54],[.701,-.535],[.749,-1.094],[.495,-.417],[.479,-1.03]])
      b.tube([s*.39,y,z],[s*.425,y,z],.011,ash,METAL,6,true);
    // Intake vanes on the top deck and the pull-start loop.
    b.box(.247*s,.891,-.99,.122,.017,.258,seal,RUBBER,-.292,0,-s*.037);
    for(let j=0;j<6;++j)
      b.box(.247*s,.867+.011*j,-1.082+.037*j,.126,.017,.014,iron,METAL,-.31);
    b.tube([s*.346,.814,-.458],[s*.346,.614,-.438],.015,seal,RUBBER);
    b.box(.377*s,.725,-.438,.09,.038,.035,iron,METAL,0,0,0,.007);
    b.box(.297*s,.792,-1.247,.061,.031,.184,red,PAINT,-.38,s*.028,-s*.38);
    b.box(.315*s,.721,-1.281,.045,.021,.135,iron,METAL,-.37,s*.026,-s*.47);
  }
  // Insulated exhaust with a slotted heat shield just below the left vent.
  b.bend([[-.18,.34,-.64],[-.31,.318,-.594],[-.391,.359,-.53],[-.425,.405,-.451]],.037,oil,METAL,8,7);
  b.tube([-.425,.405,-.465],[-.434,.407,-.361],.046,ash,METAL,10,true);
  b.tube([-.434,.407,-.362],[-.435,.406,-.355],.037,black,RUBBER,10,true);
  b.face([[.407,.735,-1.106],[.407,.674,-1.106],[.36,.657,-1.276],[.36,.724,-1.276]],snow,'warn');
}

function controls(b, lamp, glass) {
  const y = 1.008, z = -.641, pitch = -.716;
  const py = Math.cos(pitch), pz = Math.sin(pitch);
  const pt = (x, h, d) => [x, y + h*py - d*pz, z + h*pz + d*py];
  const panel = (p, x, h, d, w, l, texture, tint) =>
    p.face([pt(x-w,h+l,d),pt(x-w,h-l,d),pt(x+w,h-l,d),pt(x+w,h+l,d)],tint,texture);
  b.box(0,.914,-.567,.478,.184,.259,seal,RUBBER,-.19,0,0,.032);
  b.box(0,y,z,.482,.227,.106,oil,RUBBER,pitch,0,0,.024);
  b.tube(pt(-.117,0,.036),pt(-.117,0,.067),.095,tin,METAL,20,true);
  b.tube(pt(-.117,0,.066),pt(-.117,0,.073),.09,ink,RUBBER,20,true);
  const dial = pt(-.117,0,.074);
  lamp.add(new THREE.CircleGeometry(.084, 28), mat4(...dial,pitch), 0xbdbebf, 'revs', .16);
  panel(lamp,.1,.021,.054,.1,.051,'speed',0xd1cdbf);
  for (let i = 0; i < 5; i++) {
    const a = .022 + i * .038;
    b.tube(pt(a,-.059,.046),pt(a,-.059,.061),.014,ink,RUBBER,7,true);
    lamp.tube(pt(a,-.059,.06),pt(a,-.059,.064),.009,[0x63dc88,0xdc7c2c,0x506275,0x467a96,0x273242][i],PAINT,7,true);
  }
  for (const s of sides) {
    b.tube(pt(.219*s,.063,.046),pt(.219*s,.063,.062),.013,tin,METAL,6,true);
    b.tube([.085*s,.881,-.401],[.085*s,1.052,-.365],.015,tin);
    b.box(.288*s,.856,-.548,.123,.066,.171,ink,RUBBER,-.41,0,0,.014);
    b.box(.288*s,.89,-.547,.089,.016,.116,oil,'warn',-.41);
  }
  b.tube([0,.833,-.427],[0,1.071,-.35],.047,iron);
  for(let i=0;i<5;i++) b.tube([0,.89+i*.025,-.41+.008*i],[0,.906+i*.025,-.405+.008*i],.066-.002*i,seal,RUBBER,9,true);

  // Canted polycarbonate with swept-back sides and rubber edging.
  const lower = [], upper = [];
  for (let i=-4; i<=4; ++i) {
    const a=i/4;
    lower.push([a*.379,.958-.121*a*a,-.934+.321*a*a]);
    upper.push([a*.397,1.311-.13*a*a,-.716+.247*a*a]);
    if(i % 2 === 0) {
      const [x,y,z]=lower.at(-1);
      b.tube([x,y,z],[x,y+.015,z-.017],.012,tin,METAL,6,true);
    }
    if (i > -4) {
      const j = i + 4;
      glass.face([upper[j-1],lower[j-1],lower[j],upper[j]],0xffffff);
    }
  }
  b.bend(lower,.019,seal,RUBBER,16,5);
  b.bend(upper,.009,ink,RUBBER,16,5);
  for (const j of [0,8]) {
    b.tube(lower[j],upper[j],.01,iron,PAINT);
    b.box(...upper[j],.025,.031,.023,seal,RUBBER,-.32,0,0,.005);
  }
}

function handlebars() {
  const b = new Parts();
  b.tube([0,-.095,0],[0,0,0],.038,ink,RUBBER,8,true);
  b.box(0,0,0,.192,.067,.071,seal,RUBBER,0,0,0,.014);
  b.face([[-.069,.034,-.026],[-.069,.034,.026],[.069,.034,.026],[.069,.034,-.026]],white,'serial');
  for (const s of sides) {
    b.bend([[0,0,0],[.117*s,.008,-.003],[.161*s,.027,.027],[.248*s,.021,.047],
      [.394*s,.017,.071]],.015,tin,METAL,10,6);
    b.box(.104*s,.006,0,.04,.049,.053,iron,METAL,0,0,0,.007);
    b.tube([.104*s,.029,0],[.104*s,.04,0],.012,tin,METAL,6,true);
    b.tube([.237*s,.021,.045],[.388*s,.017,.07],.024,seal,RUBBER,9,true);
    for (const k of [0,1,6,7]) {
      const x=.241+k*.021;
      b.tube([s*x,.019,.045+k*.0035],[s*(x+.006),.019,.046+k*.0035],.027,oil,RUBBER,8,true);
    }
    b.tube([.391*s,.017,.07],[.407*s,.017,.072],.027,iron,METAL,8,true);
    b.box(.207*s,.018,.038,.058,.078,.075,ink,RUBBER,0,-s*.16,0,.012);
    b.box(.203*s,.062,.043,.027,.016,.034,s>0?brake:gold,PAINT,0,0,0,.003);
    b.box(.215*s,.025,.078,.022,.017,.016,ash,METAL);
    // Brake / throttle, knuckle protectors and the flexible cable loops.
    b.bend([[.212*s,.021,.014],[.225*s,.014,-.011],[.294*s,.002,-.017],
      [.374*s,.011,.001]],.008,ash,METAL,7,5);
    b.bend([[.225*s,.016,.021],[.222*s,.045,-.05],[.312*s,.058,-.083],
      [.404*s,.041,-.052],[.398*s,.016,.071]],.011,iron,METAL,9,5);
    b.box(.322*s,.056,-.068,.184,.089,.036,seal,RUBBER,.257,-s*.08,-s*.07,.009);
    b.box(.32*s,.063,-.086,.153,.035,.012,red,PAINT,.257,-s*.08,-s*.07);
    b.bend([[.195*s,.01,.045],[.16*s,-.011,.086],[.086*s,-.055,.078],
      [.037*s,-.103,.046],[.017*s,-.157,-.03]],.006,ink,RUBBER,12,4);
    b.bend([[.209*s,.028,.017],[.181*s,-.022,-.022],[.083*s,-.061,-.05],
      [.025*s,-.134,-.054]],.007,seal,RUBBER,8,4);
  }
  return b.geometry();
}

function build() {
  const body = new Parts(), lamps = new Parts(), screen = new Parts();
  tunnel(body, lamps); saddle(body); cowling(body, lamps);
  for (const side of sides) suspension(body, side);
  controls(body, lamps, screen);
  const g = {
    ...sledMaterials(), hull: body.geometry(), glass: screen.geometry(), lights: lamps.geometry(),
    bars: handlebars(), ski: runner(1), skid: trackFrame(), cleat: tread()
  };
  cylinders.clear();
  return g;
}

// Half a pixel in the active viewport, including magnification by a scope.
// Shadows need only the silhouette and large mechanical components.
function chooseDetail(renderer, scene, camera, geo) {
  const proj = camera.projectionMatrix.elements[5];
  const h = renderer.getRenderTarget()?.viewport.w || renderer.domElement.height;
  const distance = v.setFromMatrixPosition(this.matrixWorld).distanceTo(camera.position) - 1.8;
  const w = distance / (h * proj);
  const i = w > .105 ? 0 : w > .052 ? 1 : w > .027 ? 2 : w > .014 ? 3 : 4;
  geo.drawRange.count = geo.userData.intervals[i] || geo.userData.intervals[1];
}
function fullDetail() { this.geometry.drawRange.count = Infinity; }
function silhouette() { this.geometry.drawRange.count = this.geometry.userData.intervals[0]; }

let cache;
export function makeMachine() {
  const g = cache || (cache = build()), group = new THREE.Group();
  const mesh = (geo, name, mat = g.paint, cast = false) => {
    const o = new THREE.Mesh(geo, mat);
    o.name = name; o.receiveShadow = mat === g.paint; o.castShadow = cast;
    if (mat === g.paint) {
      o.onBeforeRender = chooseDetail; o.onAfterRender = fullDetail;
      o.onBeforeShadow = silhouette; o.onAfterShadow = fullDetail;
    }
    group.add(o); return o;
  };
  group.name = 'Север 740';
  mesh(g.hull, 'cowl-frame', g.paint, true).matrixAutoUpdate = false;
  mesh(g.glass, 'windshield', g.windscreen).matrixAutoUpdate = false;
  mesh(g.lights, 'projectors-instruments', g.lamps).matrixAutoUpdate = false;
  const left = new THREE.Object3D(), right = new THREE.Object3D();
  left.position.set(-.468, 0, -1.21); right.position.set(.468, 0, -1.21);
  const skis = new THREE.InstancedMesh(g.ski, g.paint, 2);
  skis.name = 'steering-skis'; skis.receiveShadow = true;
  skis.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  skis.boundingSphere = new THREE.Sphere(V3(0,.1,-1.21), 1.48);
  skis.onBeforeRender = chooseDetail; skis.onAfterRender = fullDetail;
  group.add(skis);
  const bars = mesh(g.bars, 'steering');
  bars.position.set(0, 1.104, -.349);
  const track = mesh(g.skid, 'slide-rails', g.paint, true);
  track.position.z = mid;
  const cleats = new THREE.InstancedMesh(g.cleat, g.paint, count + 12);
  cleats.name = 'tread'; cleats.receiveShadow = true;
  cleats.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  cleats.boundingSphere = new THREE.Sphere(V3(0, ht, 0), 1.01);
  group.addEventListener('removed', () => { cleats.dispose(); skis.dispose(); });
  track.add(cleats);
  const parts = { group, left, right, track, bars, cleats, skis };
  drive(parts, 0);
  return parts;
}
