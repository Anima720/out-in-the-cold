// Silhouettes for the third-person weapon instances. All variants share one
// material and a butt-to-muzzle +Y axis. Local -Z is up. The existing gameplay
// joints continue to provide the grip transforms, hit tests and muzzle origins.
import { THREE, V3 } from './core.js';
import { canvasTex, mat4, colorize, triUV, rbox } from './geom.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { indoor } from './indoor.js';

const axis = new THREE.Matrix4().makeBasis(V3(0,1,0), V3(0,0,1), V3(1,0,0));
const steel = 0x4a5357, edge = 0x747a79, iron = 0x30363b, black = 0x171c20;
const poly = 0x333936, wood = 0x865038, nut = 0x623726, olive = 0x5e6147;
const H = Math.PI / 2;

let shared;
export function armMaterial() {
  if (shared) return shared;
  // CPU-only simulations have no DOM or renderer.
  const map = typeof document==='undefined' ? null : canvasTex(256, 256, (g, w, h, rand) => {
    const im = g.createImageData(w, h), p = im.data;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
      const ring = Math.sin(.49 * x + .78 * Math.sin(y * .049) + .94 * Math.sin(x * .074));
      p[i] = 211 + 42 * rand();
      p[i + 1] = 192 + 40 * ring + 23 * rand();
      p[i + 2] = rand() > .99 ? 144 : 0; p[i + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    for (let i = 0; i < 84; i++) {
      const x = w * rand(), y = h * rand();
      g.beginPath(); g.moveTo(x,y); g.lineTo(x + (rand() - .5) * 7, y + 1 + rand() * 18);
      g.lineWidth = .61; g.strokeStyle = '#fff'; g.stroke();
    }
  }, { srgb: false });
  const m = new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: .59, metalness: .39, envMapIntensity: 1.21 });
  m.onBeforeCompile = sh => {
    sh.vertexShader = 'attribute float part; varying float vPart;\n' + sh.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nvPart=part;');
    sh.fragmentShader = 'varying float vPart;\n' + sh.fragmentShader;
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `
      vec3 finish = texture2D(map, vMapUv).rgb;
      diffuseColor.rgb *= vPart>1.5 && vPart<2.5 ? finish.g : finish.r;
    `).replace('#include <metalnessmap_fragment>', `
      #include <metalnessmap_fragment>
      if (vPart<.5) {
        diffuseColor.rgb += .095 * finish.b;
        roughnessFactor = .51 - .14 * finish.b;
      } else if (vPart<2.5) {
        metalnessFactor = .035; roughnessFactor = vPart>1.5 ? .52 : .79;
      } else {
        metalnessFactor = .62; roughnessFactor=.21;
      }
    `);
  };
  m.customProgramCacheKey = () => 'carried-arms';
  return (shared = indoor(m));
}

class Prop {
  constructor() { this.parts = []; }
  add(g, color, transform) {
    g.applyMatrix4(transform);
    const type = color === wood || color === nut ? 2 : color === black || color === poly || color === olive ? 1 : color === 0x485d66 ? 3 : 0;
    triUV(g, 3); colorize(g, color);
    const n = g.attributes.position.count;
    g.setAttribute('part', new THREE.Uint8BufferAttribute(new Uint8Array(n).fill(type), 1));
    if (!g.index) {
      const idx = new Uint16Array(n);
      for (let i = 0; i < n; i++) idx[i] = i;
      g.setIndex(new THREE.BufferAttribute(idx, 1));
    }
    this.parts.push(g);
  }
  box(x, y, z, w, l, d, color, pitch = 0, bevel = 0) {
    this.add(rbox(w,l,d,Math.min(bevel,.235 * Math.min(w,l,d))), color, mat4(x,y,z,pitch));
  }
  rod(y, z, r, len, color, x = 0, r2 = r, seg = 8) {
    this.add(new THREE.CylinderGeometry(r,r2,len,seg), color, mat4(x,y,z));
  }
  // Extrude flat side profiles. The control points are in YZ millimetres.
  panel(profile, w, color, x = 0) {
    const path = new THREE.Shape(profile.map(([y,z]) => new THREE.Vector2(y/1000,z/1000)));
    const g = new THREE.ExtrudeGeometry(path, { depth: w, bevelEnabled: false });
    g.translate(0, 0, x - w/2);
    this.add(g, color, axis);
  }
  done() {
    const g = mergeGeometries(this.parts, false);
    g.computeBoundingSphere();
    return g;
  }
}

function brake(b, length, rear, r = .011) {
  b.rod((rear + length) / 2, 0, r, length - rear, steel);
  b.rod(length - .064, 0, r + .004, .012, iron);
  b.rod(length - .024, 0, r + .006, .048, iron);
  b.rod(length - .005, 0, r + .007, .007, steel);
  b.rod(length, 0, r - .003, .001, 0x07090a);
  for (let i = 0; i < 3; i++) b.box(0, length - .013 - .009 * i, 0, 2 * r + .013, .004, .01, black);
}
function post(b, y) {
  b.box(0,y,0,.033,.022,.034,iron,0,.003);
  b.box(0,y,-.031,.017,.016,.051,steel);
  b.box(0,y,-.054,.029,.015,.009,iron);
  for (const s of [-1,1]) b.box(s*.012,y,-.064,.005,.015,.023,iron);
  b.box(0,y,-.062,.003,.005,.013,steel);
}
function optic(b, center, scope = false) {
  const l = scope ? .242 : .102, y = center, z = scope ? -.095 : -.084;
  b.box(0,y,-.046,.044,l*.87,.014,iron);
  for (const s of [-1,1]) b.box(0,y + s*l*.3,-.062,.032,.018,.035,steel);
  b.rod(y,z,.024,l,iron,0,.024,12);
  for (const s of [-1,1]) {
    b.rod(y+s*(l*.5-.012),z,.029,.027,steel,0,.029,12);
    b.rod(y+s*(l*.5+.002),z,.021,.002,0x485d66,0,.021,12);
  }
  b.box(.027,y,z,.018,.028,.027,poly,0,.004);
  b.box(0,y,z-.025,.023,.022,.019,iron,0,.003);
}
function controls(b, grip, color) {
  b.box(0, grip+.013, .077, .034, .047, .106, color, .267, .005);
  b.box(0, grip, .125, .037, .048, .014, black, .267);
  b.box(0, grip+.049, .07, .012, .055, .006, iron);
  b.box(0, grip+.073, .053, .012, .007, .036, iron, .17);
  b.box(0, grip+.045, .046, .006, .006, .027, steel, -.37);
}
function longGun(kind) {
  const b = new Prop(), m4 = kind === 'carbine', pkm = kind === 'pkm', svd = kind === 'dmr', short = kind === 'smg', slug = kind === 'shotgun';
  const furniture = short || slug || m4 ? poly : wood;
  const rear = short ? .154 : .217, front = short ? .42 : pkm ? .596 : svd ? .536 : .483;
  if (short) {
    b.box(0,.091,-.009,.024,.164,.017,steel);
    b.box(0,.077,.049,.024,.164,.015,iron,-.26);
    b.box(0,.009,.031,.036,.019,.106,poly,.045,.004);
  } else if (m4) {
    b.rod(.143,0,.017,.193,iron);
    b.panel([[7,-16],[153,-16],[153,19],[98,23],[22,83],[5,83]],.044,poly);
    b.box(0,.006,.033,.046,.012,.115,black,0,.002);
    b.box(0,.052,.027,.048,.067,.016,iron);
    b.rod(.197,0,.022,.016,steel);
  } else if (svd || pkm) {
    b.panel([[7,-18],[199,-15],[245,12],[228,35],[151,15],[7,14]],.04,furniture);
    b.box(0,.107,.08,.034,.201,.023,furniture,0,.004);
    b.box(0,.021,.039,.044,.039,.117,furniture);
    b.box(0,.196,.057,.036,.029,.076,nut,.24);
    if (svd) b.box(0,.088,-.026,.048,.099,.028,black,.04,.005);
  } else {
    b.panel([[10,-14],[112,-14],[162,1],[222,1],[225,36],[182,37],[98,58],[8,93]],.04,furniture);
    b.box(0,.007,.039,.043,.014,.112,black,0,.002);
    b.box(0,.206,.018,.045,.021,.041,iron,0,.003);
  }
  b.box(0,(rear+front)/2,.003,pkm?.065:.047,front-rear,.066,iron,0,.005);
  b.rod((rear+front)/2,-.021,.024,front-rear,steel);
  b.box(.026,rear+.109,-.011,.005,.088,.023,black);
  b.box(.029,rear+.099,-.009,.006,.057,.011,edge);
  b.box(.036,rear+.128,-.007,.024,.014,.011,steel);
  controls(b,short?.22:pkm?.26:m4?.24:.254,m4 ? poly : furniture);
  for (const s of [-1,1]) {
    b.box(s*.024,rear+.035,.012,.006,.049,.008,steel,-.22);
    b.box(s*.024,front-.056,.019,.005,.051,.007,black);
  }
  if (short) {
    b.rod(.41,.053,.032,.285,poly);
    for (let i = 0; i < 5; i++) b.rod(.31 + .057*i,.053,.034,.007,iron);
    b.rod(.445,-.017,.012,.117,steel);
    b.box(0,.413,-.038,.043,.19,.013,iron);
    brake(b,.63,.407); post(b,.525);
  } else if (pkm) {
    b.box(.032,.441,.122,.113,.172,.158,olive,0,.007);
    b.box(.032,.441,.051,.116,.176,.016,steel);
    b.box(.032,.441,.198,.114,.16,.011,iron);
    for (let i = 0; i < 4; i++) b.box(.089,.389+i*.034,.123,.005,.01,.1,poly);
    b.rod(.755,.029,.011,.383,iron);
    b.rod(.601,0,.023,.071,steel);
    b.box(0,.622,-.053,.016,.014,.085,steel,-.2);
    b.box(0,.666,-.088,.024,.105,.025,nut,0,.005);
    for (const s of [-1,1]) b.rod(.816,.026,.007,.347,iron,s*.022);
    brake(b,1.13,.59,.014); post(b,1.001);
  } else {
    const tip = svd ? .753 : slug ? .691 : .659;
    const center = (front+tip)/2;
    b.rod(center,0,.031,tip-front+.016,furniture,0,.034,10);
    b.rod(center,-.027,.016,tip-front+.049,m4?iron:steel);
    b.rod(tip-.006,0,.035,.015,iron);
    b.rod(front+.004,0,.034,.015,steel);
    for (let i=0; i<(m4?8:4); i++) {
      const y = front + .025 + i*(tip-front-.05)/(m4?7:3);
      b.box(0,y,-.013,.061,.009,.012,black);
    }
    if (m4) {
      b.box(0,.508,-.039,.023,.28,.011,iron);
      for(let k=0;k<9;k++) b.box(0,.488+k*.018,-.045,.027,.008,.006,steel);
      b.box(0,.38,.051,.052,.08,.052,steel,.04,.004);
      b.panel([[343,52],[409,52],[414,117],[431,186],[365,193],[348,129]],.039,poly);
      for (let i=0;i<3;i++) b.box(0,.364+.017*i,.138,.041,.005,.081,iron,-.22);
      optic(b,.341);
    } else if (svd || slug) {
      b.box(0,.411,svd?.089:.119,.042,.084,svd?.118:.181,poly,-.08,.005);
      for (let i=0;i<3;i++) b.box(0,.398+.018*i,.09,.044,.005,.093,black,-.08);
      if (svd) optic(b,.36,true);
    } else {
      b.panel([[335,26],[402,26],[411,86],[434,138],[469,188],[417,222],[375,165],[347,101]],.037,nut);
      for (let i=0;i<3;i++) {
        b.box(0,.358+.016*i,.093,.04,.006,.109,wood,-.32);
        b.box(0,.397+.016*i,.172,.04,.006,.079,wood,-.57);
      }
      b.rod(.67,-.026,.01,.104,iron);
      b.box(0,.714,-.016,.021,.014,.04,steel,.48);
    }
    const length = svd ? 1.17 : slug ? .97 : .85;
    brake(b,length,tip-.013,slug?.017:.011);
    post(b, length - (svd ? .109 : .103));
  }
  if (!m4) {
    b.box(0,front-.065,-.043,.029,.096,.018,iron,-.083);
    b.box(0,front-.1,-.054,.033,.013,.009,steel);
  }
  return b.done();
}

function launcher() {
  const b = new Prop();
  b.rod(.188,0,.031,1.005,olive);
  b.rod(-.355,0,.033,.132,iron,0,.061,12);
  b.rod(-.421,0,.055,.003,black);
  b.rod(.042,0,.04,.36,wood);
  for (const y of [-.129,-.025,.09,.204,.58,.665]) b.rod(y,0,y>.3?.037:.043,.012,steel);
  b.rod(.765,0,.061,.126,olive,0,.027,12);
  b.rod(.836,0,.061,.017,nut,0,.061,12);
  b.rod(.913,0,.011,.138,olive,0,.061,12); b.rod(.99,0,.009,.02,steel);
  b.box(.048,.239,-.042,.106,.084,.014,iron);
  b.box(.088,.239,-.05,.029,.113,.044,iron,0,.004);
  b.rod(.244,-.068,.018,.138,poly,.088);
  for (const y of [.12,.32]) b.box(0,y,.074,.035,.045,.103,poly,.14,.005);
  b.box(0,.151,.071,.018,.045,.01,steel);
  return b.done();
}
function sidearm() {
  const b = new Prop();
  b.box(0,.087,-.036,.03,.208,.033,steel,0,.004);
  b.box(0,.077,-.013,.03,.167,.022,iron,0,.004);
  b.box(0,.009,.034,.034,.052,.1,poly,.23,.005);
  b.box(0,0,.082,.036,.055,.011,black,.23);
  b.rod(.185,-.035,.009,.03,iron); b.rod(.2,-.035,.006,.001,black);
  b.box(0,.012,-.056,.025,.017,.008,black);
  b.box(0,.172,-.056,.006,.012,.008,black);
  b.box(0,.052,.024,.01,.066,.006,iron);
  b.box(0,.084,.011,.01,.006,.028,iron,.2);
  b.box(0,.048,.011,.006,.006,.024,black,-.41);
  for (let i=0;i<6;i++) b.box(0,-.006+.005*i,-.034,.032,.002,.02,iron,.18);
  return b.done();
}
function knife() {
  const b = new Prop();
  b.rod(-.032,0,.017,.12,poly);
  for (let i=0;i<5;i++) b.rod(-.079+.021*i,0,.018,.005,black);
  b.box(0,.028,0,.029,.012,.059,iron);
  b.panel([[31,-14],[154,-14],[221,2],[169,14],[89,14],[63,10],[31,10]],.006,0xadb3af);
  b.box(0,.104,-.006,.007,.131,.006,edge);
  return b.done();
}

const cache = {};
export function carriedArms(faction) {
  const props = {};
  const get = (key, make) => cache[key] ||= make ? make() : longGun(key);
  props.rifle = faction === 'jg' ? get('heavy', () => get('pkm').clone().scale(1,.85 / 1.13,1))
    : get(faction === 'us' ? 'carbine' : 'rifle');
  if (faction !== 'jg') { props.pistol = get('pistol', sidearm); props.knife = get('knife', knife); }
  if (faction === 'ru') {
    for (const key of ['smg','shotgun','pkm','dmr']) props['g_'+key] = get(key);
    props.g_rpg = get('rpg', launcher);
  }
  return props;
}
