// Night-shift rescue workers. All pieces are drafted around their bind-pose
// joints in metres and joined in one weighted mesh per person.
import { THREE, V3, lerp, smooth } from './core.js';
import { KitBuilder, rings, cord, badge, sew } from './kit.js';

const TAU = Math.PI * 2, H = Math.PI / 2;
const { cos, sin, exp } = Math;
const charcoal = 0x24282a, tape = 0xc0ccb6, nickel = 0x888276;
const dye = [
  { shell: 0x29677a, shade: 0x174451, lining: 0x28343c, hat: 0x977144, trim: 0x839290 },
  { shell: 0xc55727, shade: 0x8f3922, lining: 0x51322b, hat: 0xc47336, trim: 0xebc17e },
  { shell: 0xb12a31, shade: 0x23354a, lining: 0x192a3b, hat: 0x213349, trim: 0xe0e9cd },
];

// Interpolate the width, depth and centre of the section at an arbitrary height.
function sample(rows, t) {
  let i = 1;
  while (i < rows.length - 1 && t > rows[i][0]) i++;
  const a = rows[i - 1], b = rows[i], f = (t - a[0]) / (b[0] - a[0]);
  return [lerp(a[1], b[1], f), lerp(a[2] || 0, b[2] || 0, f), lerp(a[3] || 0, b[3] || 0, f)];
}
function columns(lo, hi, step) {
  const a = [];
  for (let v = lo; v < hi - .001; v += step) a.push(v);
  return [...a, hi];
}

function coat(b, c, operator, rescuer) {
  const outline = [
    [.759, .185, .138], [.767, .215, .153], [.789, .224, .166], [.806, .218, .163],
    [.884, .212, .158], [.96, .2, .152], [1.017, .197, .146], [1.055, .187, .139],
    [1.105, .188, .141], [1.147, .201, .15], [1.2, .201, .152], [1.314, .218, .166],
    [1.394, .224, .155, -.004], [1.442, .223, .134, -.014], [1.479, .207, .121, -.016],
    [1.509, .157, .111, -.015], [1.53, .1, .083, -.014],
  ];
  const point = (y, a, offset = 0) => {
    const [width, depth, centre] = sample(outline, y);
    const side = sin(a), front = cos(a);
    const pinch = sin(5 * a + y * 4) + .5 * sin(8 * a - y * 8) + .4 * cos(13 * a + 2);
    const ridge = sin(46 * y + 1.17 * sin(3 * a + 8 * y) - 1.5 * side + .47 * cos(9 * a - 3 * y));
    const crease = exp(-10 * (ridge + .82) ** 2);
    const wave = .0026 * pinch + (.0041 * ridge - .0033 * crease) * (.42 + .48 * Math.abs(side));
    const t = smooth((y - .78) / .08) * (1 - smooth((y - 1.45) / .06));
    const r = (wave + .0034 * sin(83 * y + 6 * a) * side) * t + offset;
    const ao = (.96 + .054 * ridge - .127 * crease + .039 * pinch) * (.72 + .28 * smooth((y - .76) / .042));
    return [(width + r) * side, y, (depth + r) * front + centre, ao];
  };
  rings(b, 'coat', 30, [.759, .767, .779, ...columns(.789, 1.53, .017)], c.shell, (y, a) => point(y, a));
  const band = (lo, hi, key, color, d) =>
    rings(b, key, 32, columns(lo, hi, .012), color, (y, a) => point(y, a, d));
  // The yoke, belt and high-visibility bands follow the same wrinkles as the shell.
  band(.769, .8, 'coat', c.lining, .003);
  band(1.425, 1.524, 'coat', c.shade, .004);
  band(1.019, 1.079, 'coat', c.lining, .006);
  band(1.026, 1.071, 'coat', charcoal, .009);
  band(1.09, 1.137, 'coat', c.shade, .004);
  band(1.097, 1.13, 'coat:tape', tape, .006);
  if (rescuer) {
    band(.812,.854,'coat',c.lining,.004);
    band(.819,.844,'coat:tape',c.trim,.007);
    band(1.425,1.44,'coat:tape',c.trim,.009);
  }
  const buckle = (x, y, z, width, height) => {
    b.boxC(x, y, z, width, height, .014, 'coat:steel', nickel);
    b.boxC(x, y, z + .008, width - .011, height - .01, .006, 'coat:rubber', charcoal);
    b.boxC(x, y, z + .011, .015, height - .008, .007, 'coat:steel', nickel);
  };
  buckle(0, 1.047, .157, .076, .051);
  // Stitched webbing. The height and angle of each row are sampled from the
  // shell so the tape and fabric are deformed by exactly the same spine bones.
  const strip = (angle, half, y0, y1, color, offset, key = 'coat') => {
    rings(b, key, 3, columns(y0, y1, .023), color, (y, a) => {
      const s = a / Math.PI - 1, u = typeof angle === 'function' ? angle(y) : angle;
      const q = point(y, u + half * s, offset);
      q[3] *= Math.abs(s) === 1 ? .73 : 1;
      return q;
    });
  };
  for (const s of [-1, 1]) {
    for (const rear of [0, Math.PI]) {
      const path = y => rear + s * (.59 + .093 * smooth((y - 1.32) / .15));
      strip(path, .11, 1.14, 1.5, c.lining, .006);
      strip(path, .078, 1.122, 1.503, tape, .009, 'coat:tape');
    }
    // Bellows pockets angle around the wearer's hips.
    const x = .105 * s, yaw = .46 * s;
    b.boxC(x, .907, .138, .127, .153, .043, 'coat', c.shade, -.035, yaw, .03 * s, .01);
    b.boxC(x + s * .011, .947, .158, .131, .059, .018, 'coat', c.lining, .07, yaw, .03 * s, .004);
    b.boxC(x + s * .013, .951, .163, .126, .049, .016, 'coat', c.shell, .07, yaw, .03 * s, .003);
    b.cyl(x + .017 * s, .945, .172, .007, .007, .003, 'coat:steel', nickel, H, 0, -yaw, 10);
    b.boxC(s * .144, 1.05, .103, .047, .071, .023, 'coat', c.shade, 0, s * .82);
    b.boxC(s * .17, 1.047, .082, .042, .067, .042, 'coat:rubber', charcoal, 0, s * 1.03);
  }
  strip(0, .076, .795, 1.49, c.shade, .005);
  strip(0, .035, .797, 1.49, charcoal, .009);
  for (let i = 0; i < 29; i++) {
    const y = .826 + i * .021, [x, , z] = point(y, 0, .012);
    if (y > 1.017 && y < 1.081) continue;
    b.boxC(x, y, z, .008, .005, .003, 'coat:steel', 0x87755b);
  }
  b.boxC(0, 1.375, .174, .017, .026, .009, 'coat:steel', nickel, .2);
  b.boxC(.005, 1.348, .181, .012, .043, .006, 'coat', charcoal, 0, 0, .21);
  const z = operator ? .174 : .178;
  b.boxC(-.072, 1.341, z, .129, .046, .015, 'coat', charcoal, 0, -.29, 0, .003);
  badge(b, 'coat', rescuer ? 3 : operator ? 0 : 1, -.075, 1.341, z + .0099, .121, -.29);
  if (operator || rescuer) {
    // Shoulder microphone, coiled lead to the radio on her belt.
    b.boxC(.113, 1.356, .16, .068, .093, .038, 'coat:rubber', charcoal, .15, .47, -.13, .007);
    for (let i = 0; i < 5; i++) b.boxC(.121, 1.329 + .009 * i, .177 + i * .001, .045, .004, .004, 'coat:steel', 0x655e54, 0, .47, -.13);
    b.cyl(.122, 1.384, .185, .004, .004, .003, 'coat:tape', 0x94ce88, H, 0, -.47);
    b.boxC(.189, 1.025, .088, .073, .136, .054, 'coat:rubber', charcoal, .06, 1.18, 0, .01);
    const wire = [];
    for (let i = 0; i <= 40; i++) {
      const t = i / 40;
      wire.push([.117 + t * .081 + .005 * sin(t * 88), 1.309 - .226 * t,
        .17 - .069 * t + .031 * sin(t * Math.PI) + .004 * cos(t * 88)]);
    }
    cord(b, 'coat:rubber', wire, .0033, 0x242426, 54, 4);
  } else {
    // The substitute carries a folded wrench in a belt sleeve.
    b.boxC(.144, 1.007, .139, .078, .137, .047, 'coat', 0x413e33, .04, .66, 0, .01);
    b.boxC(.143, 1.11, .137, .022, .158, .015, 'coat:steel', nickel, -.08, .66, .14);
    b.boxC(.135, 1.18, .128, .051, .028, .022, 'coat:steel', nickel, -.08, .66, .14);
    b.boxC(.15, 1.203, .119, .019, .04, .02, 'coat:steel', nickel, -.08, .66, .14);
  }
}

function sleeves(b, c, model, s) {
  const left = s === 1, key = left ? 'sleeveL' : 'sleeveR';
  const A = model.jb[left ? 3 : 4], E = model.jb[left ? 5 : 6], W = model.jb[left ? 7 : 8];
  const upper = E.clone().sub(A), elbow = upper.length(), lower = W.clone().sub(E);
  const end = elbow + lower.length();
  upper.normalize(); lower.normalize();
  const dir = V3(), f = V3(), r = V3(), pos = V3();
  const profile = [[-.085, .037], [-.066, .071], [-.029, .094], [.004, .099], [.068, .092],
    [.13, .084], [.202, .077], [.258, .075], [.285, .071], [.316, .073], [.372, .071], [.445, .065],
    [end - .065, .063], [end - .04, .058], [end - .032, .05], [end + .013, .046], [end + .022, .037]];
  const arm = (d, a, offset = 0) => {
    const [rad] = sample(profile, d);
    const t = smooth((d - elbow + .07) / .14);
    dir.copy(upper).lerp(lower, t).normalize();
    f.set(0, 0, 1).projectOnPlane(dir).normalize(); r.crossVectors(dir, f);
    const u = a + s * d * 2;
    const fold = sin(91 * d + 1.56 * sin(u + d * 13) + .87 * cos(3 * u - d * 4));
    const bunch = .34 + .5 * exp(-((d - elbow) ** 2) * 121) + .39 * smooth((d - .396) / .12);
    const ease = 1 - smooth((d - (end - .076)) / .047);
    const roll = bunch * (.0039 * fold - .0043 * exp(-8 * (fold + .83) ** 2)) + .0019 * sin(8 * u + 12 * d);
    const radius = rad + offset + roll * ease;
    pos.copy(E).addScaledVector(d < elbow ? upper : lower, d - elbow);
    pos.addScaledVector(r, sin(a) * radius).addScaledVector(f, cos(a) * radius * .94);
    return [pos.x, pos.y, pos.z, .93 + 23 * roll * ease, d];
  };
  const section = (lo, hi, material, color, offset) =>
    rings(b, key + material, 18, columns(lo, hi, .012), color, (d, a) => arm(d, a, offset));
  section(-.084, end + .018, '', c.shell, 0);
  section(.11, .173, '', c.shade, .0025);
  section(.119, .162, ':tape', tape, .0045);
  section(end - .107, end - .038, '', c.shade, .003);
  section(end - .087, end - .06, ':tape', tape, .005);
  section(end - .038, end + .022, '', charcoal, .002);
  section(end - .025, end + .011, ':rubber', 0x363332, .0075);
  rings(b, key, 18, [[.022,.002], [.023,-.003], [.018,-.018]], charcoal,
    ([d, r], a) => arm(end + d, a, r));
  b.sphere(W.x, W.y, W.z, .042, key, 0x3a322c, 1.04, 1.1, 1, 12);
  const shin = left ? 'lk' : 'rk';
  const gaiter = (y, a, d) => {
    const r = .077 + .1 * (y - .13) + .002 * sin(a * 5 + y * 34) + d;
    return [s * .114 + r * sin(a), y, -.013 + .077 * (y - .11) + r * cos(a) * 1.14];
  };
  rings(b, shin, 18, [.123, .147, .177, .21, .247, .274, .299], c.lining, (y, a) => gaiter(y, a, 0));
  rings(b, shin + ':tape', 18, [.245, .274], tape, (y, a) => gaiter(y, a, .003));
}

function hood(b, c) {
  // A low scarf under the jaw, and a heavier folded hood bunched at the back.
  for (let i = 0; i < 2; i++) {
    const rows = i ? [[1.425,.16,.148], [1.461,.184,.162], [1.483,.181,.166], [1.501,.169,.146], [1.532,.157,.131], [1.541,.145,.118], [1.516,.107,.092]]
      : [[1.457,.115,.11], [1.49,.128,.119], [1.506,.123,.127], [1.524,.13,.132], [1.534,.124,.132], [1.552,.124,.13], [1.57,.108,.121], [1.559,.082,.085]];
    rings(b, 'neck', 32, rows, i ? c.shade : c.lining, ([y, w, d], a, j) => {
      const f = cos(a), q = sin(a * 3 + .36 * j) + .5 * sin(a * 7 - .4 * j);
      const dy = i ? -.041 * f + .025 : -.012 * f;
      return [(w + .005 * q) * sin(a), y + dy + .007 * q, (d + .005 * q) * f - (i ? .055 : -.012),
        (j === 2 || j === 5 ? .72 : 1) + q * .095];
    });
  }
}

function hair(b, operator) {
  const dark = operator ? 0x40261d : 0x241e1b, strand = operator ? 0x76402b : 0x352b24;
  // Open at the forehead. The sides narrow behind the jaw and ear defenders.
  rings(b, 'head:hair', 36, [[1.563,.077,.075],[1.592,.092,.097],[1.666,.094,.111],
    [1.713,.095,.119],[1.754,.091,.118],[1.813,.04,.04]], dark, ([y, w, d], a) => {
    const t = .89 + a * (1 - 1.78 / TAU), wiggle = sin(34 * t + y * 19);
    return [(w + .0016 * wiggle) * sin(t), y, d * cos(t) + .005, .91 + .17 * wiggle];
  });
  for (const s of [-1, 1]) {
    for (let i = 0; i < (operator ? 9 : 4); i++) {
      const d = i * .0025, w = i % 3 === 0 ? .006 : .0014;
      const lock = new THREE.CatmullRomCurve3([
        V3(s * (.032 + d), 1.758, .107), V3(s * (.057 + d), 1.725, .102 - d * .35),
        V3(s * (.07 + d), 1.684, .072 + .006 * sin(i)), V3(s * (.065 + d), 1.642, .079 - d),
        V3(s * (.06 + .014 * sin(i)), operator ? 1.58 - .021 * cos(i) : 1.633, operator ? .087 : .048),
      ]);
      const pts = lock.getPoints(11);
      rings(b, 'head:hair', 5, pts, i % 2 ? dark : strand, (p, a, j) => {
        const t = j / 11, r = w * (1.07 - .98 * t ** 2);
        return [p.x + sin(a) * r, p.y, p.z + cos(a) * r, .92 + .26 * cos(a), t];
      });
    }
  }
  if (!operator) return;
  // A short tucked braid, with its ends inside the collar.
  for (let i = 0; i < 3; i++) {
    const path = [];
    for (let j = 0; j <= 21; j++) {
      const f = j / 21, a = f * TAU * 2.2 + i * TAU / 3;
      path.push([.027 + .012 * cos(a), 1.65 - .155 * f, -.097 - .073 * f + .01 * sin(a)]);
    }
    cord(b, 'head:hair', path, .011, i === 1 ? strand : dark, 26, 6);
  }
}

function helmet(b, c, operator) {
  // Rolled rim, sloping peak and raised ribs on a pressed hard hat.
  const profile = [[1.724,.102,.126],[1.72,.112,.132],[1.724,.118,.144],[1.729,.117,.143],
    [1.733,.111,.137],[1.755,.11,.133],[1.78,.107,.129],[1.806,.096,.114],
    [1.827,.076,.096],[1.841,.049,.066],[1.847,.012,.017],[1.848,.0002,.0002]];
  const shell = ([y,w,d], a, j) => {
    const f = cos(a), t = j <= 4 ? smooth((f - .48) / .52) : 0;
    return [w * sin(a), y + .006 * f - .003 * t, .006 + d * f + .026 * t, j < 2 ? .43 : 1];
  };
  rings(b, 'head:steel', 40, profile, c.hat, shell);
  for (const x of [-.041, 0, .041]) {
    const pts = [];
    for (let i = 0; i <= 19; i++) {
      const a = -.94 + i * .1;
      const k = x ? .92 : 1;
      pts.push([x, 1.743 + .106 * k * cos(a), .004 + .134 * k * sin(a)]);
    }
    cord(b, 'head:steel', pts, .0056, c.hat, 19, 6);
  }
  rings(b, 'head', 36, [1.737, 1.742, 1.757, 1.762], charcoal, (y,a) =>
    [.113 * sin(a), y + .006 * cos(a), .006 + .139 * cos(a)]);
  for (const s of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const a = s * (.66 + j * .49);
      b.boxC(.114 * sin(a), 1.749 + .006 * cos(a), .006 + .14 * cos(a), .045, .012, .005,
        'head:tape', c.trim, 0, a);
    }
    // Headset on the operator. The mechanic has a torn grey knit liner.
    b.sphere(.092 * s, 1.659, .012, .054, 'head', charcoal, .37, .96, .78, 13);
    if (operator) {
      b.sphere(.107 * s, 1.656, .011, .047, 'head:rubber', 0x4e4840, .4, 1, .84, 14);
      b.cyl(.122 * s, 1.656, .012, .021, .022, .009, 'head:steel', 0x302f2d, 0, 0, H, 14);
      b.boxC(.11 * s, 1.704, .015, .009, .07, .023, 'head:steel', 0x69655c, 0, 0, -.13 * s);
    }
    cord(b, 'head', [[s * .095, 1.721, .078], [s * .083, 1.674, .064],
      [s * .066, 1.608, .077], [s * .036, 1.567, .077], [0,1.557,.074]], .0053, charcoal, 15, 5);
  }
  if (operator) {
    cord(b, 'head:rubber', [[.121,1.669,.018],[.113,1.641,.083],[.082,1.607,.127],[.041,1.612,.147]], .0038, charcoal, 19);
    b.sphere(.037,1.612,.147,.0098,'head:rubber',charcoal,1.51,.94,.96,10);
  }
  const h = 1.763, scale = operator ? .72 : .94;
  b.boxC(0, h, .141, .079 * scale, .064 * scale, .034, 'head:rubber', charcoal, -.068, 0, 0, .008);
  for (const [z,r,length,finish,color] of [[.16,.032,.029,'rubber',charcoal],[.174,.033,.006,'steel',nickel],
    [.178,.029,.004,'rubber',charcoal],[.181,.024,.003,'steel',0xb4a387],[.183,.021,.003,operator?'lamp':'rubber',operator?0xeab372:0x78837c]])
    b.cyl(0,h,z,r * scale,r * scale,length,'head:'+finish,color,H,0,0,20);
  for (let i = 0; i < 8; i++) {
    const a = TAU * i / 8;
    b.cyl(.029 * scale * cos(a), h + .029 * scale * sin(a), .178, .0015, .0015, .005, 'head:steel', 0x60584e, H, 0, 0, 6);
  }
}

// A knitted watch cap with a folded band and the six-spoked rescue
// insignia. The ear pads and earpiece leave the mouth unobstructed.
function driverCap(b,c) {
  const rows = [[1.703,.1,.122],[1.718,.108,.131],[1.735,.107,.13],
    [1.763,.108,.128],[1.792,.102,.118],[1.816,.091,.1],
    [1.839,.063,.072],[1.852,.037,.044],[1.856,.001,.001]];
  const weave = ([y,w,d],a) => {
    const rib = .0011 * cos(22*a), edge = .014*cos(a) + .005*sin(a);
    return [(w+rib)*sin(a),y+edge*(1-smooth((y-1.74)/.085)),
      .005+(d+rib)*cos(a)-.011*smooth((y-1.77)/.07),.88+rib*104];
  };
  rings(b,'head',48,rows,c.hat,weave);
  rings(b,'head',48,[[1.7,.099,.12],[1.703,.112,.134],[1.711,.115,.137],
    [1.743,.115,.137],[1.752,.111,.132],[1.754,.105,.127]],c.shade,weave);
  rings(b,'head',48,[[1.722,.116,.139],[1.739,.116,.139]],c.shell,weave);
  for (const s of [-1,1]) {
    b.sphere(.095*s,1.664,.007,.056,'head',c.hat,.39,1.12,.84,15);
    b.sphere(.108*s,1.659,.009,.039,'head:rubber',charcoal,.37,1,.9,13);
    cord(b,'head',[[.108*s,1.713,.045],[.106*s,1.69,.056],[.097*s,1.649,.051],[.085*s,1.623,.029]],.006,c.lining,13,5);
  }
  b.cyl(0,1.745,.147,.024,.024,.008,'head',c.lining,H,0,0,20);
  b.cyl(0,1.745,.152,.021,.021,.003,'head:tape',c.trim,H,0,0,20);
  // Six non-overlapping arms leave no coplanar faces on the badge.
  for (let j=0;j<6;j++) {
    const a=j*Math.PI/3;
    b.boxC(.0113*sin(a),1.745+.0113*cos(a),.155,.006,.011,.003,
      'head',0x1b507b,0,0,-a,.0006);
  }
  b.cyl(0,1.745,.155,.006,.006,.0033,'head',0x1b507b,H,0,0,12);
}

const cache = new Map();
export function rescueGear(model, operator, rescuer=false) {
  const key=rescuer ? 2 : +operator;
  if (cache.has(key)) return cache.get(key);
  const b = new KitBuilder(), c = dye[key];
  coat(b, c, operator, rescuer); hood(b, c);
  for (const s of [-1, 1]) sleeves(b, c, model, s);
  hair(b, operator);
  if (rescuer) driverCap(b,c); else helmet(b, c, operator);
  const g = sew(b, model); cache.set(key, g);
  return g;
}
