import { armPrints } from './carried-arms.js';
import { queueLoadouts } from './field-geometry.js';
import { loadLauncher, ROUND } from './launcher-motion.js';
import { alignPrism, focusEyepiece, SEAL } from './eye-relief.js';
import { handling, stockImpulse } from './rifle-rest.js';
import { engineerHands, prepareFieldTools } from './watch-tool.js';
import { updateWork } from './north-tools.js';
import { lightArmsAtHoist } from './shaft-kit.js';
import { G, THREE, rr, clamp, damp, lerp, smooth } from './core.js';
import { fireRocket } from './vehicles.js';
import { Builder, mat4, rbox } from './geom.js';
import { closePass } from './fireteam.js';
import { initDischarge, ejectShell, updateDischarge } from './discharge.js';
import { M } from './mats.js';
import { carbine } from './carbine.js';
import { kalashnikov } from './model-ak.js';
import { servicePistol } from './model-1911.js';
import { machineGun } from './model-pkm.js';
import { workshop } from './model-kit.js';
import { airDefenceTube, grenadeTube, rocketBody } from './model-launcher.js';
import { shadeWeapon } from './weapon-shade.js';
import { armoryMaterials } from './armory.js';
import { coatEquipment,onSleeves } from './winter-kit.js';
import { lightArmsInMine } from './mine-lights.js';
import { sampleWorkLight } from './station-night.js';
import { driveHands, rigArm } from './hand-motion.js';
import { input, key } from './input.js';
import { prefs } from './preferences.js';
import { beginCast, clearCast, stepCast } from './throw-clock.js';
import { buildThrowArm, moveThrowArm } from './throw-motion.js';
import { hand, gloveMats } from './hands.js';
import { IN } from './indoor.js';
import { W as WLD } from './world.js';
import { LoadoutGroup } from './active-groups.js';
import { clipLaunch } from './mobile-collision.js';
import { raycast } from './physics.js';
import { play, gunShot, impactSnd, A } from './audio.js';
import { fireGL, GL, throwNade } from './grenade.js';
import { buildAttachments, fitAttachments } from './attach.js';
import { T } from './train.js';

// First-person viewmodel (separate scene rendered over the world) + firing for rifle, pistol, DShK.
export const WP = {};
const UP = new THREE.Vector3(0, 1, 0), _viewQ = new THREE.Quaternion(), _rv1 = new THREE.Vector3(), _rv2 = new THREE.Vector3(), _rv3 = new THREE.Vector3();

function segm(b, A, B, r0, r1, key, color = 0xffffff, seg = 12) {
  const a = new THREE.Vector3(...A), c = new THREE.Vector3(...B), d = c.clone().sub(a), len = d.length();
  const m = new THREE.Matrix4().compose(a.clone().add(c).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), new THREE.Vector3(1, 1, 1));
  b.add(new THREE.CylinderGeometry(r1, r0, len, seg), key, color, m);
}
const H = Math.PI / 2;
// viewmodel materials: US multicam sleeves + coyote gloves with suede palms and black rubber guards (filled in initWeapon, after the PBR textures exist)
let VM = M;
function vmMats() { return { ...M, ...gloveMats(), ...armoryMaterials(), shell: new THREE.MeshStandardMaterial({ color: 0xb08a3c, metalness: 1, roughness: 0.35 }) }; } // brass for belts

// hands on a rifle: right hand round the pistol grip (grip centre (0,-0.078,0.13), raked 0.3 rad), left hand under the handguard
// around z=-0.27. The left hand + forearm go into their own builder `lb` (own group) so an underbarrel can move them onto the tube.
const GRIP_F = [.14,.02,-.98];
const RE_RIFLE=[.145,-.214,.536];
const LE_RIFLE=[-.356,-.214,.122];
function rifleHands(b, fy = 0, lb = b, rb = b, hz = -.25, trig = [.001,-.049,.0715], support = {}) {
  const carbine=!!support.carbine;
  const R = hand(rb, {side:'R',tag:'rifleR',grip:b.prims,
    palm:carbine?[.017,-.089,.148]:[.017,-.078,.151],fwd:carbine?[.14,-.058,-.98]:GRIP_F,clasp:true,up:[1,.028,.23],aim:{f:0,at:trig},
    curl:[[.55,.75,.35],[1.6,1.75,.9],[1.6,1.75,.9],[1.6,1.75,.9]],spread:-.4,
    thumb:{path:[[-.009,-.049,.175],[-.032,-.051,.143],[-.03,-.055,.125]]},elbow:RE_RIFLE});
  const z=hz+(carbine?.005:0),r=support.radius??.030;
  hand(lb,{side:'L',tag:'rifleL',grip:b.prims,
    palm:[-.013,-.031-fy,z],fwd:[.84,-.19,-.52],up:[-.35,-.94,-.13],
    curl:[[1.4,1.5,.8],[1.45,1.55,.8],[1.45,1.55,.8],[1.45,1.5,.8]],spread:-.3,
    thumb:{path:[[-r-.021,.004,z-.043],[-r-.009,.024,z-.066],[-r+.002,.035,z-.076]]},
    elbow:LE_RIFLE});
  return R;
}
function viewArm(g, lb, z = 0) { const lh = new THREE.Group(), la = new THREE.Group(); rigArm(lb, VM, la); lh.add(la); lh.userData.anim = la; lh.position.z = z; g.add(lh); return lh; }

// Reload targets only. The one support hand travels to and from these frames.
// The magazine copy matches the seated magazine exactly when transferred.
// `opts.mag` overrides the carried magazine (pistol: the full body, not just the base plate that shows under the grip).
function reloadRig(m, opts = {}) {
  if (opts.none) return m;
  m.g.updateMatrixWorld(true);
  const src = opts.mag || m.mag, box = new THREE.Box3().setFromObject(src), c = box.getCenter(new THREE.Vector3());
  const outer = new THREE.Group(), inner = new THREE.Group(); outer.add(inner); outer.position.copy(c); inner.position.copy(c).negate();
  const clone = opts.mag || m.mag.clone(); inner.add(clone);
  const f = new THREE.Vector3(.04, .06, -.997).normalize(), u = new THREE.Vector3(-1, 0, 0.05);
  u.addScaledVector(f, -u.dot(f)).normalize(); const xv = new THREE.Vector3().crossVectors(f, u);
  const K = new THREE.Vector3(box.min.x - 0.013, THREE.MathUtils.lerp(box.max.y, box.min.y, opts.gy ?? 0.58), box.min.z - 0.004);
  const W = K.clone().addScaledVector(f, -0.095).addScaledVector(xv, -0.0092);
  const b = new Builder();
  const mc = box.getCenter(new THREE.Vector3()), mh = box.getSize(new THREE.Vector3()).multiplyScalar(0.5);
  // close onto the magazine's own parts (a curved AK magazine is not its bounding box), moved to where it sits in the gun,
  // and put the palm on the section of it at the hand's height, not on the middle of its bounding box
  const mp = src.userData.prims ? src.userData.prims.map((q) => q.box ? { box: [[q.box[0][0] + src.position.x, q.box[0][1] + src.position.y, q.box[0][2] + src.position.z], q.box[1], q.box[2]] }
    : q.cyl ? { cyl: [[q.cyl[0][0] + src.position.x, q.cyl[0][1] + src.position.y, q.cyl[0][2] + src.position.z], q.cyl[1], q.cyl[2], q.cyl[3]] } : q) : [{ box: [mc.toArray(), mh.toArray(), [0, 0, 0]] }];
  const PY = THREE.MathUtils.lerp(box.max.y, box.min.y, opts.gy ?? 0.55);
  let PZ = mc.z, rear = mc.z + mh.z, right = mc.x + mh.x, bd = 1e9;
  for (const q of mp) if (q.box && q.box[1][2] > 0.01 && q.box[1][1] > 0.01) { const d = Math.abs(q.box[0][1] - PY); if (d < bd) {
    bd = d; PZ = q.box[0][2]; rear = PZ + q.box[1][2]; right = q.box[0][0] + q.box[1][0];
  } }
  const PC = [box.min.x - 0.0015, PY, PZ + 0.004];
  hand(b, { side: 'L', tag: 'magHand', grip: mp, palm: PC, fwd: f.toArray(), up: u.toArray(), compact:opts.bolt==='pistol',
    curl: [[1.6, 1.7, 0.9], [1.6, 1.7, 0.9], [1.6, 1.7, 0.9], [1.6, 1.7, 0.9]], spread: -0.4,
    thumb:{path:[[-.013,PY+.028,rear+.020],[.017,PY+.016,rear+.010],[right+.016,PY+.009,rear-.008]]},
    // The PKM box has a flat side and an overhanging lid. Keep the thumb below the lid.
    ...(opts.bolt==='belt'?{palm:[-.003,-.129,-.036],fwd:[.20,-.02,-1],up:[-1,-.11,-.2],
      thumb:{path:[[-.012,-.077,-.013],[-.007,-.050,-.043],[-.003,-.061,-.060]]}}:{}),
    elbow:[W.x-.157,W.y-.16,W.z+.394] });
  rigArm(b, VM, inner);
  outer.visible = false; m.g.add(outer);
  m.rl={outer,inner,c,top:box.max.y,clone,rock:opts.rock||0,bolt:opts.bolt||'m4'};
  return m;
}
// Reload pose, solved per weapon: cant the gun (left side to the eye, muzzle up) and move it so the magazine sits in the
// lower middle of the view at arm's length, whatever the gun's length or where its magazine well is. Hand-set offsets put
// the well of longer guns (SVD, Saiga) below the frame, so the swap happened off screen.
const RL_ROT = { rifle: [0.4, 0.22, -0.6], pistol: [0.42, 0.3, -0.34] };
function solveReloadPose(m, pistol) {
  const rot = pistol ? RL_ROT.pistol : RL_ROT.rifle, RL = m.rl;
  RL.rot = rot;
  const R = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rot[0], rot[1], rot[2]));
  const top = RL.c.clone(); top.y = RL.top ?? RL.c.y;                         // the magazine well (top of the magazine)
  const p = top.applyMatrix4(R), depth = pistol ? 0.36 : 0.44, th = Math.tan(THREE.MathUtils.degToRad(25));
  const target = new THREE.Vector3((pistol ? 0.08 : 0.16) * depth * th, (pistol ? -0.12 : -0.1) * depth * th, -depth); // NDC-ish x, y at that depth
  return target.sub(p).sub(new THREE.Vector3(...m.hip));
}
// AK family and the dedicated SVD optic. Keep the action, magazine and the
// two hands as separate animation groups, with simple solids for finger IK.
function buildAK(o = {}) {
  const g=new THREE.Group(),lb=new Builder(),rb=new Builder();
  const {boltG,knob,mag,rs,bracket,handZ,grip,sightY,rearZ,mount}=kalashnikov(VM,g,o);
  const HS=rifleHands({prims:grip},o.scope?-.002:0,lb,rb,handZ,undefined,{radius:o.scope?.027:.03});
  return reloadRig({g,mag,lh:viewArm(g,lb),rh:viewArm(g,rb),rw:new THREE.Vector3().setFromMatrixPosition(HS.m),boltG,knob,mount,bracket,rs,
    ubm:o.ub?{y:-.03,z:-.3}:null,ak:true,magY0:mag.position.y,sightY,rearZ,
    muzzle:new THREE.Vector3(0,.004,o.smg?-.445:-.69-(o.ext||0)),eject:new THREE.Vector3(.03,.02,.04),
    hip:o.smg?[.12,-.13,-.29]:[.12,-.135,-.3],adsZ:o.scope?-.06:-.2,sprint:[.07,-.19,o.smg?-.27:-.28]},
    {rock:o.mag==='box'?.12:.38,bolt:'ak'});
}

// PKM general-purpose machine gun: stamped receiver with a feed cover hinged at its front (rear sight just ahead of the
// hinge), belt fed from a 100-round box hung under the right side, non-reciprocating charging handle on the right, fluted
// quick-change barrel with a gas cylinder underneath, carry handle folded to the left, folded bipod under the gas block,
// slotted flash hider, skeleton stock. Grip and trigger sit where the AK's do so the shared right hand fits; the left
// hand holds the folded bipod legs and gas tube. Reload: the feed cover is opened, the box changed, the belt laid on the
// tray and the cover slapped shut (and, empty, the handle pulled).
function buildPKM() {
  const g=new THREE.Group(),lb=new Builder(),rb=new Builder(),SY=.066,CV=[0,.036,-.02],CL=.15;
  const {grip,cover,chG,mag,belt,bel}=machineGun(VM,g,CV,CL,SY);
  const HS=rifleHands({prims:grip},.008,lb,rb,-.33,undefined,{radius:.023});
  const lh = viewArm(g, lb), rh = viewArm(g, rb);
  // the hand that works the feed cover: palm down on the cover's rear, fingers forward, forearm from the left
  const coverHand = new THREE.Group(), chh = new Builder();
  hand(chh, { side: 'L', tag: 'pkmCover', palm: [-0.004, CV[1] + 0.031, CV[2] + CL - 0.028], fwd:[.72,.027,-.69], up:[.05,1,-.12], curl: 'relax', spread: 0.1, grip: false,
    elbow:[-.392,-.04,.328] });
  rigArm(chh, VM, coverHand); coverHand.visible = false; g.add(coverHand);
  const m = reloadRig({ g, mag, lh, rh, sightY: SY, rearZ: -0.085, muzzle: new THREE.Vector3(0, 0.004, -0.75), eject: new THREE.Vector3(-0.03, 0.012, 0.11), ejectL: true, mount: null,
    hip: [0.12, -0.13, -0.3], adsZ: -.242, sprint: [0.07, -0.19, -0.28], magY0: 0 }, { bolt: 'belt', gy: 0.45 });
  m.pk = { cover, coverHand, chG, belt, bel, CV, CL, knob: new THREE.Vector3(0.04, -0.012, -0.075), rw: new THREE.Vector3().setFromMatrixPosition(HS.m) };
  return m;
}

// M4A1 (SOPMOD-era Delta carbine): flat-top upper with a flip-up rear aperture, A-frame front sight base,
// RIS quad rail, straight 30-round STANAG magazine, collapsible stock. Same grip/handguard spots as the AK
// so the shared hands fit; sight line SY, rear aperture at z=RZ, front post tip exactly on the sight line.
function buildM4() {
  const g=new THREE.Group(), lb=new Builder(), rb=new Builder();
  const {rs,mag,boltG,grip}=carbine(VM,g);
  rifleHands({prims:grip},-.001,lb,rb,-.224,[.001,-.063,.0655],{carbine:true});
  return reloadRig({g,mag,rs,boltG,lh:viewArm(g,lb),rh:viewArm(g,rb),
    mount:{y:.0325,cy:.084,z:-.012},ubm:{y:-.03,z:-.245},magY0:0,
    sightY:.072,rearZ:.085,muzzle:new THREE.Vector3(0,0,-.575),eject:new THREE.Vector3(.026,.006,0),
    hip:[.121,-.139,-.272],adsZ:-.2,sprint:[.07,-.19,-.28]},{bolt:'m4'});
}

function buildSMG() {
  return buildAK({smg:true});
}

function buildPistol() {
  const g = new THREE.Group(), b = new Builder(), lb = new Builder(), SY = 0.046;
  const {slide,mag,pm,grip:solid}=servicePistol(VM,g);
  // two-hand grip: right hand round the grip (centre (0,-0.072,0.035), raked 0.25 rad), index on the trigger, thumb high on the left;
  // the support hand cups it from the left: palm on the left panel, fingers wrapped over the right hand's fingers, thumb forward along the frame.
  const PF = [.19,.024,-.98];
  const PR = hand(b, { side: 'R', tag: 'pistolR', grip: solid, aim: { f: 0, at: [0, -.022, -.016] }, palm:[.014,-.061,.052],fwd:PF,up:[1,.028,.23],contact:true,
    curl: [[0.5, 0.8, 0.45], [1.6, 1.75, 0.9], [1.6, 1.75, 0.9], [1.6, 1.75, 0.9]], spread: -0.4,
    thumb:{path:[[-.008,-.022,.081],[-.056,-.010,.052],[-.065,-.010,.042]]},elbow:[.131,-.207,.5] });
  // Fit the supporting fingers over the actual firing fingers and leave
  // the index clear. Both thumbs lie along the same side of the frame.
  const le=[-.152,-.212,.47];
  hand(lb,{side:'L',tag:'pistolL',grip:[...solid,...PR.contact],
    palm:[-.024,-.073,.027],fwd:[-.15,.052,-.98],up:[-1,.02,.22],
    curl:[[1.5,1.6,.8],[1.5,1.6,.8],[1.5,1.6,.8],[1.5,1.6,.8]],spread:-.48,
    thumb:{path:[[-.036,-.017,.026],[-.025,-.012,-.012],[-.022,-.012,-.033]]},elbow:le});
  const lh=viewArm(g,lb),rh=viewArm(g,b);
  return reloadRig({ g, mag, lh, rh, slide, sightY: SY, rearZ: 0.052, muzzle: new THREE.Vector3(0, .0212, -.14), eject: new THREE.Vector3(0.02, 0.03, -0.02),
    hip: [0.065, -0.085, -0.47], adsZ: -0.34, sprint: [0.06, -0.2, -0.36] }, { mag: pm, bolt: 'pistol', gy: 0.8 });
}

// 9K38 Igla MANPADS on the right shoulder; the iron-sight frame sits at x=0 so ADS centres it
function buildIgla() {
  const g=new THREE.Group(),b=new Builder(),lb=new Builder(),TX0=.13,SY=.04;
  const grip=airDefenceTube(VM,g,TX0,SY);
  // hands: right round the gripstock (raked 0.2 rad), left under the tube
  hand(b, { side: 'R', tag: 'iglaR', grip, palm:[TX0+.018,-.092,.081], fwd:[.13,.045,-.99], up:[1,.06,.27],
    curl: [[0.5, 0.8, 0.45], [1.6, 1.75, 0.9], [1.6, 1.75, 0.9], [1.6, 1.75, 0.9]], spread: -0.4,
    thumb:{path:[[.128,-.067,.111],[.095,-.064,.081],[.097,-.061,.065]]}, elbow:[.278,-.248,.56] });
  hand(lb, { side: 'L', tag: 'iglaL', grip, palm:[TX0-.014,-.052,-.4],fwd:[.82,.065,-.56],up:[-.2,-.95,-.12],
    curl: [[1.4, 1.5, 0.8], [1.45, 1.55, 0.8], [1.45, 1.55, 0.8], [1.45, 1.5, 0.8]], spread: -0.3,
    thumb:{path:[[.069,-.026,-.43],[.066,.002,-.455],[.071,.016,-.461]]},elbow:[-.229,-.257,.023] });
  const lh=viewArm(g,lb),rh=viewArm(g,b);
  const mag = new THREE.Group(); g.add(mag);
  return { g, mag, lh, rh, sightY: SY, rearZ: -0.02, muzzle: new THREE.Vector3(TX0, 0, -1.15), eject: new THREE.Vector3(0, 0, 0),
    hip: [0.03, -0.075, -0.2], adsZ: -0.13, sprint: [0.08, -0.2, -0.15] };
}

// RPG-7: steel tube on the right shoulder, wooden heat guard, flared blast cone, trigger grip and front grip under the
// tube, iron sights on brackets at the left (sight line x=0). The PG-7V round shows as the warhead ahead of the muzzle;
// the reload rig carries a whole round (warhead, sustainer, booster) carried by the support hand.
const RPG_TX = 0.06, RPG_MZ = -0.53;
function buildRPG() {
  const g=new THREE.Group(),b=new Builder(),lb=new Builder(),X=RPG_TX,SY=.068;
  const grip=grenadeTube(VM,g,X,SY,RPG_MZ), R=workshop(VM);
  // hands: right on the trigger grip, left round the front grip
  const PF = [.13,.018,-.98];
  hand(b, { side: 'R', tag: 'rpgR', grip, palm:[X+.017,-.085,.047], fwd: PF, up: [1, 0.02, 0.12],
    curl: [[0.5, 0.8, 0.45], [1.6, 1.75, 0.9], [1.6, 1.75, 0.9], [1.6, 1.75, 0.9]], spread: -0.4,
    thumb:{path:[[.058,-.061,.078],[.03,-.059,.051],[.032,-.058,.033]]},elbow:[X+.139,-.227,.503] });
  const LF = [-.19,.03,-.98];
  hand(lb, { side: 'L', tag: 'rpgL', grip, palm: [X - 0.0175, -0.075, -0.19], fwd: LF, up: [-1, 0.02, 0.1],
    curl: [[1.6, 1.75, 0.9], [1.6, 1.75, 0.9], [1.6, 1.75, 0.9], [1.6, 1.75, 0.9]], spread: -0.4,
    thumb:{path:[[.062,-.052,-.144],[.09,-.05,-.17],[.089,-.052,-.189]]},elbow:[X-.232,-.236,.262] });
  const lh = viewArm(g,lb), triggerHand=viewArm(g,b);
  const mag = new THREE.Group(), mb = new Builder(); rocketBody(mb,X,RPG_MZ,false); mb.build(R, mag, { cast: false }); g.add(mag);
  // reload rig: a whole round with the left hand cradling the warhead from below
  const outer = new THREE.Group(), rb = new Builder(), hb = new Builder(); rocketBody(rb,X,RPG_MZ,true);
  const WZ = RPG_MZ - 0.12;
  hand(hb, { side: 'L', tag: 'rocket', grip: rb.prims, palm: [X - 0.012, -0.0445, WZ + 0.02], fwd: [0.85, 0.35, -0.38], up: [0.25, -0.95, 0.05],
    curl: [[1.6, 1.7, 0.9], [1.6, 1.7, 0.9], [1.6, 1.7, 0.9], [1.6, 1.7, 0.9]], spread: -0.3,
    thumb: { dir: [-0.3, -0.55, -0.78], bend: [0.0, 0.25, 0.2] }, elbow: [X - 0.44, -0.3, WZ + 0.26] });
  const rocket = new THREE.Group(), rh = new THREE.Group(); rb.build(R, rocket, { cast: false }); rigArm(hb, VM, rh);
  outer.add(rocket, rh); outer.visible = false; g.add(outer);
  return { g, mag, lh, rh:triggerHand, rk: { outer, hand:rh, rocket, mz: new THREE.Vector3(X, 0, RPG_MZ) },
    sightY: SY, rearZ: -0.06, muzzle: new THREE.Vector3(X, 0, RPG_MZ - 0.38), eject: new THREE.Vector3(0, 0, 0),
    hip: [0.115, -0.105, -0.3], adsZ: -0.22, sprint: [0.07, -0.2, -0.2] };
}

// a left hand holding a small round from below-left (the RPG's carry grip scaled to the round): item built by `make(b)`
// around (cx, cy, cz) with radius `rad`; returned groups sit in `parent`'s space at the round's seated pose
function carryRig(parent, make, cx, cy, cz, rad) {
  const outer = new THREE.Group(), item = new THREE.Group(), hg = new THREE.Group(), ib = new Builder(), hb = new Builder();
  make(ib); ib.build(VM, item, { cast: false });
  const w = [cx - 0.08, cy - rad - 0.06, cz + 0.08];
  hand(hb, { side: 'L', tag: 'carry', grip: ib.prims, palm: [cx - rad * 0.3, cy - rad - 0.002, cz + 0.012], fwd: [0.85, 0.35, -0.38], up: [0.25, -0.95, 0.05],
    curl: [[1.6, 1.7, 0.9], [1.6, 1.7, 0.9], [1.6, 1.7, 0.9], [1.6, 1.7, 0.9]], spread: -0.4,
    thumb: { dir: [-0.3, -0.55, -0.78], bend: [0.0, 0.25, 0.2] }, elbow: [w[0] - 0.36, w[1] - 0.24, w[2] + 0.2] });
  rigArm(hb, VM, hg);
  outer.add(item, hg); outer.visible = false; parent.add(outer);
  return { outer, item, hand: hg };
}
// rounds for the underbarrels: 40x46 (M203), VOG-25 (GP-25), 12-gauge shells (Masterkey)
function ubRigs(U) {
  { const u = U.gl, zc = u.Z + u.L / 2 - 0.05, Y = u.Y;
    const round = (b) => { b.cyl(0, Y, zc + 0.03, 0.0195, 0.0195, 0.04, 'steel', 0xa89060, H, 0, 0, 18); b.cyl(0, Y, zc - 0.018, 0.0195, 0.0195, 0.056, 'paint', 0x6b6a3a, H, 0, 0, 18);
      b.add(new THREE.SphereGeometry(0.0195, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), 'paint', 0x6b6a3a, mat4(0, Y, zc - 0.046, -H, 0, 0)); };
    u.rig = carryRig(u.g, round, 0, Y, zc, 0.02);
    const cr = new THREE.Group(), cb = new Builder(); round(cb); cb.build(VM, cr, { cast: false }); cr.visible = false; u.barrel.add(cr); u.chambered = cr; }
  { const u = U.gp, zc = u.Z - u.L / 2 + 0.06, Y = u.Y;
    const vog = (b) => { b.cyl(0, Y, zc + 0.012, 0.0198, 0.0198, 0.07, 'paint', 0x2d3226, H, 0, 0, 18); b.cyl(0, Y, zc - 0.032, 0.0198, 0.011, 0.024, 'paint', 0x2d3226, H, 0, 0, 18);
      b.cyl(0, Y, zc - 0.049, 0.011, 0.006, 0.012, 'steel', 0xb0b0a8, H, 0, 0, 12); for (let i = 0; i < 3; i++) b.cyl(0, Y, zc + 0.03 + i * 0.01, 0.0202, 0.0202, 0.003, 'steel', 0xb89a5a, H, 0, 0, 18); };
    u.rig = carryRig(u.g, vog, 0, Y, zc, 0.02); }
  { const u = U.shotgun, zc = 0.045, Y = -0.042;
    const shell = (b) => { b.cyl(0, Y, zc - 0.006, 0.0104, 0.0104, 0.056, 'paint', 0x8a2a20, H, 0, 0, 14); b.cyl(0, Y, zc + 0.028, 0.0108, 0.0108, 0.014, 'steel', 0xb89a5a, H, 0, 0, 14); };
    u.rig = carryRig(u.g, shell, 0, Y, zc, 0.0105); }
}

// sleeve-only upper arm between two points (elbow ball + tapered tube)
function upperArm(b, A, B) {
  const a = new THREE.Vector3(...A), c = new THREE.Vector3(...B), d = c.clone().sub(a), L = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(UP, d.normalize());
  b.add(new THREE.CylinderGeometry(0.056, 0.05, L, 16, 1, true), 'sleeve', 0xffffff, new THREE.Matrix4().compose(a.clone().addScaledVector(d, L / 2), q, new THREE.Vector3(1.1, 1, 0.9)));
  b.add(new THREE.SphereGeometry(0.051, 14, 10), 'sleeve', 0xffffff, new THREE.Matrix4().compose(a, q, new THREE.Vector3(1.1, 1, 0.9)));
}

// right arm with a combat knife for melee slashes: hammer grip, blade out of the thumb side
function buildKnifeArm() {
  const pivot = new THREE.Group(), b = new Builder();
  const tilt=1.245, k=new THREE.Vector3(0,Math.sin(tilt),-Math.cos(tilt)), Hc = new THREE.Vector3(-0.045, 0.01, -0.53), at = (t) => Hc.clone().addScaledVector(k, t);
  hand(b, { side: 'R', tag: 'knife', palm: [-0.032, 0.0, -0.508], fwd:[0,-Math.cos(tilt),-Math.sin(tilt)],up:[1,0,0],thumb:{path:[[-.052,.048,-.51],[-.073,.044,-.541],[-.07,.039,-.558]]},curl:'fist', spread: -0.6,
    grip: [{ box: [Hc.toArray(), [0.011, 0.014, 0.055], [tilt,0,0]] }], elbow:[-.015,.034,-.215] }); // fist round the handle, thumb over the fingers
  upperArm(b, [-.015,.034,-.215], [0, 0, 0.02]);
  const along = (t, w, h, len, key, col = 0xffffff) => b.add(rbox(w, h, len, Math.min(0.004, Math.min(w, h) * 0.3)), key, col,
    new THREE.Matrix4().compose(at(t), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), k), new THREE.Vector3(1, 1, 1)));
  along(0, 0.022, 0.028, 0.11, 'poly');                    // handle
  along(0.062, 0.05, 0.014, 0.012, 'gun');                 // guard
  along(0.145, 0.006, 0.03, 0.16, 'gunW');                 // blade
  along(0.232, 0.005, 0.016, 0.02, 'gunW');                // tip
  b.build(VM, pivot, { cast: false });
  pivot.position.set(0.24, -0.3, 0.1);
  return { pivot };
}

// piecewise smooth keyframes [[t, v], ...]
function keys(k, t) {
  if (t <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) if (t <= k[i][0]) { const [t0, a] = k[i - 1], [t1, b] = k[i]; return a + (b - a) * smooth((t - t0) / (t1 - t0)); }
  return k[k.length - 1][1];
}

const _sh = new THREE.Vector3(), _hd = new THREE.Vector3(), _aq = new THREE.Quaternion(), _av1 = new THREE.Vector3(), _av2 = new THREE.Vector3(), _XA = new THREE.Vector3(1, 0, 0);
// Swing an arm (group whose geometry has its wrist at `wr` and elbow at `el`, group-local) about the elbow so the wrist
// lands on `to`; the elbow slides along the arm by the length difference. A translated arm drags its whole sleeve toward
// the camera; a swung one keeps the shoulder end where it was (off screen).
function armTo(g, el, wr, to) {
  const a = _av1.subVectors(wr, el), b = _av2.subVectors(to, el);
  _aq.setFromUnitVectors(a.normalize(), b.normalize());
  g.quaternion.copy(_aq);
  g.position.copy(to).sub(_av1.copy(wr).applyQuaternion(_aq));
}
function keysV(k, t) { return [0, 1, 2].map(i => keys(k.map(([tt, v]) => [tt, v[i]]), t)); }
// orient an arm group (origin at shoulder, hand along -z at distance len) so its hand lands on `hand`
function aimArm(pivot, sh, hand, roll, len) {
  _sh.fromArray(sh); _hd.fromArray(hand).sub(_sh);
  const d = _hd.length();
  pivot.rotation.order = 'YXZ';
  // Translate the shoulder along the reach. Never squash the hand, watch,
  // grenade or knife just to make an animated endpoint easier to hit.
  pivot.position.copy(_sh).addScaledVector(_hd,1-len/Math.max(.001,d));
  pivot.rotation.set(Math.atan2(_hd.y, Math.hypot(_hd.x, _hd.z)), Math.atan2(-_hd.x, -_hd.z), roll);

}

// snd = gun sound class (audio.js GUNS), far = name enemies pass to play() for that weapon at a distance
const DEF = {
  m4: { name: 'M4A1', mag: 30, reserve: 270, rate: 0.08, auto: true, dmg: 31, force: 6, snd: 'm4', far: 'm4_far', tracer: 3, spreadHip: 0.026, spreadAds: 0.0022, kick: 0.0088, reload: [1.95, 2.4] },
  ak: { name: 'AK-74M', mag: 30, reserve: 270, rate: 0.1, auto: true, dmg: 34, force: 6, snd: 'ak', far: 'ak_far', tracer: 3, spreadHip: 0.028, spreadAds: 0.0025, kick: 0.0105, reload: [2.0, 2.45] },
  ak12: { name: 'AK-12', mag: 30, reserve: 270, rate: 0.086, auto: true, dmg: 33, force: 6, snd: 'ak12', far: 'ak12_far', tracer: 3, spreadHip: 0.025, spreadAds: 0.002, kick: 0.0094, reload: [1.9, 2.35] },
  smg: { name: 'АКС-74У', mag: 30, reserve: 240, rate: 0.068, auto: true, dmg: 26, force: 5, snd: 'smg', far: 'smg_far', tracer: 3, spreadHip: 0.02, spreadAds: 0.0045, kick: 0.0082, reload: [1.75, 2.15], move: 1.06 },
  pistol: { name: 'M1911', mag: 8, reserve: 56, rate: 0.14, auto: false, dmg: 36, force: 4, snd: 'pistol', far: 'pistol_far', spreadHip: 0.02, spreadAds: 0.004, kick: 0.016, reload: [1.5, 1.8] },
  pkm: { name: 'PKM', mag: 100, reserve: 200, rate: 0.085, auto: true, dmg: 40, force: 7, snd: 'pkm', far: 'pkm_far', tracer: 2, spreadHip: 0.045, spreadAds: 0.006, kick: 0.012, reload: [4.6, 5.0], move: 0.86 },
  svd: { name: 'СВД', mag: 10, reserve: 40, rate: 0.32, auto: false, dmg: 160, force: 10, snd: 'svd', far: 'svd_far', spreadHip: 0.05, spreadAds: 0.0004, kick: 0.034, reload: [2.6, 3.0], adsFov: 22 },
  saiga: { name: 'Сайга-12', mag: 8, reserve: 40, rate: 0.26, auto: false, pellets: 9, dmg: 22, force: 9, snd: 'saiga', far: 'saiga_far', spreadHip: 0.065, spreadAds: 0.05, kick: 0.032, reload: [2.6, 3.0] },
  rpg: { name: 'РПГ-7', mag: 1, reserve: 3, rate: 1.0, auto: false, launcher: true, kind: 'rpg', dmg: 0, force: 0, snd: 'rocket', spreadHip: 0, spreadAds: 0, kick: 0.035, reload: [2.8, 2.8] },
  igla: { name: '9K38 «Игла»', mag: 1, reserve: 1, rate: 1.2, auto: false, launcher: true, dmg: 0, force: 0, snd: 'rocket', spreadHip: 0, spreadAds: 0, kick: 0.03, reload: [3.0, 3.0] },
};
// underbarrels: toggled with X on a primary that carries one; ammo lives in WP.ub
const UBDEF = {
  gl: { name: 'M203 榴弹', mag: 1, reserve: 3, rate: 0.6, auto: false, gl: true, dmg: 0, force: 0, snd: 'gl', spreadHip: 0, spreadAds: 0, kick: 0.03, reload: [2.1, 2.1], ub: true },
  gp: { name: 'ГП-25 榴弹', mag: 1, reserve: 3, rate: 0.6, auto: false, gl: true, dmg: 0, force: 0, snd: 'gl', spreadHip: 0, spreadAds: 0, kick: 0.03, reload: [2.2, 2.2], ub: true },
  shotgun: { name: 'M26 霰弹', mag: 4, reserve: 8, rate: 0.75, auto: false, pellets: 8, dmg: 21, force: 8, snd: 'ubsg', spreadHip: 0.06, spreadAds: 0.045, kick: 0.03, reload: [2.2, 2.6], ub: true },
};
// default attachments (starting M4 has a red dot; rack weapons are plain) and plausible random sets for drops
const ATT0 = { m4: { optic: 'reddot', under: null }, ak12: { optic: 'reddot', under: null }, svd: { optic: 'pso', under: null } };
const NOATT = { optic: 'iron', under: null };
const ROLL = {
  m4: [[['reddot', 4], ['holo', 3], ['x2', 3], ['iron', 1]], [[null, 5], ['gl', 3], ['shotgun', 2]]],
  ak: [[['iron', 5], ['reddot', 2], ['holo', 1], ['x2', 2]], [[null, 6], ['gl', 4]]],
  ak12: [[['reddot', 3], ['holo', 3], ['x2', 3], ['iron', 1]], [[null, 5], ['gl', 3], ['shotgun', 2]]],
  smg: [[['iron', 5], ['reddot', 3], ['holo', 2]], [[null, 1]]],
  saiga: [[['iron', 6], ['reddot', 2], ['holo', 2]], [[null, 1]]],
};
function wpick(list) { let t = 0; for (const [, w] of list) t += w; let r = Math.random() * t; for (const [v, w] of list) if ((r -= w) <= 0) return v; return list[0][0]; }
export function rollAtt(key) {
  const R = ROLL[key]; if (!R) return { ...(ATT0[key] || NOATT) };
  return { optic: wpick(R[0]), under: wpick(R[1]) };
}
G.rollAtt = rollAtt;

export function initWeapon() {
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.01, 10);
  scene.add(cam);
  WP.scene = scene; WP.cam = cam;
  WP.hemi = new THREE.HemisphereLight(0xdde6ef, 0x5d636a, 0.55); scene.add(WP.hemi);
  WP.sun = new THREE.DirectionalLight(0xfff1e2, 1.6); scene.add(WP.sun); scene.add(WP.sun.target);
  WP.fill = new THREE.PointLight(0xbcd2ff, 0.25, 1.6, 2); WP.fill.position.set(-0.37, 0.34, 0.15); cam.add(WP.fill);
  WP.rim=new THREE.DirectionalLight(0xa8d1ff,1.6);
  WP.rim.position.set(2,2.15,-3.9);scene.add(WP.rim);
  WP.flashLight = new THREE.PointLight(0xffb060, 0, 2.5, 2); scene.add(WP.flashLight);
  const root = new LoadoutGroup(); cam.add(root);
  WP.root = root;
  VM = vmMats();coatEquipment(VM);
  armPrints(VM.ink.map,workshop(VM).stamp.map);
  queueLoadouts(ROLL);
  WP.models = { m4: buildM4(), ak: buildAK({ ub: true }), ak12: buildAK({ rail: true, ub: true }), smg: buildSMG(), pistol: buildPistol(), igla: buildIgla(), rpg: buildRPG(), pkm: buildPKM(), svd: buildAK({ ext: 0.24, barrel: 0.009, mag: 'short', scope: true }), saiga: buildAK({ ext: -0.06, barrel: 0.016, muzR: 0.022, mag: 'box' }) };
  for(const [id,m] of Object.entries(WP.models)){
    shadeWeapon(m.g,id);
    m.g.visible=false;root.add(m.g);
  }
  WP.attm=buildAttachments(VM);root.add(WP.attm.scope);
  for(const pack of [WP.attm.opt,WP.attm.ub])
    for(const [key,m] of Object.entries(pack))shadeWeapon(m.g,key);
  ubRigs(WP.attm.ub);
  WP.throwArm = buildThrowArm(VM); WP.throwArm.pivot.visible = false; cam.add(WP.throwArm.pivot);
  WP.knife = buildKnifeArm(); WP.knife.pivot.visible = false; cam.add(WP.knife.pivot);
  initDischarge(WP);
  prepareFieldTools(WP,VM);
  WP.equipWork=()=>updateWork(WP,G.player,VM,0);
  Object.assign(WP, {
    cur: 'm4', st: {}, cool: 0, reloadT: -1, reloadDur: 2.3, flashT: 0, kick: 0,
    swayX: 0, swayY: 0, sprintT: 0, adsT: 0, shotN: 0, bloom: 0, hidden: false,
    heat: 0, overheated: false, dCool: 0, sw: null, throwT: -1, nades: 3, meleeT: -1, togT: -1, ubOn: false, tb: null,
  });
  resetWeapons();
  equip(WP.prim, true);
  // ammo/reserve follow the active mode: the underbarrel's rounds while it is selected
  const ubA = () => WP.ubOn && WP.ub && WP.cur === WP.prim;
  Object.defineProperty(WP, 'ammo', { get: () => (ubA() ? WP.ub.ammo : WP.st[WP.cur].ammo), set: (v) => { if (ubA()) WP.ub.ammo = v; else WP.st[WP.cur].ammo = v; } });
  Object.defineProperty(WP, 'reserve', { get: () => (ubA() ? WP.ub.reserve : WP.st[WP.cur].reserve), set: (v) => { if (ubA()) WP.ub.reserve = v; else WP.st[WP.cur].reserve = v; } });
}

export function resetWeapons() {
  clearCast(WP);
  // every level starts with the Delta loadout: M4A1 (red dot) + M1911; enemy guns (AK, PKM, ...) are picked up from the dead
  WP.st = { m4: { ammo: DEF.m4.mag, reserve: DEF.m4.reserve }, pistol: { ammo: DEF.pistol.mag, reserve: DEF.pistol.reserve } };
  for (const k of Object.keys(DEF)) if (!WP.st[k]) WP.st[k] = { ammo: 0, reserve: 0 };
  WP.att = { m4: { ...ATT0.m4 } }; WP.ub = null; WP.ubOn = false; WP.togT = -1; WP.tb = null;
  WP.cool = WP.dCool = WP.adsT = WP.bloom = WP.kick = WP.sprintT = WP.flashT = WP.swayX = WP.swayY = 0;
  WP.checkT=-1; WP.checkMix=WP.checkPose=WP.sideLag=WP.fallLag=WP.landing=0;
  WP.cyc=9;
  WP.flash.visible = false; WP.flashLight.intensity = 0;
  WP.wall=0;
  if(WP.fieldTool)WP.fieldTool.visible=false;
  for (const s of WP.shells) s.m.visible = false;
  WP.hasIgla = false; WP.prim = 'm4'; WP.launch = null;
  WP.nades = 3; WP.reloadT = -1; WP.sw = null; WP.throwT = -1; WP.meleeT = -1; WP.heat = 0; WP.overheated = false;
  if (WP.models) equip(WP.prim, true);
}
// the active weapon definition (the underbarrel's while it is selected)
export function curDef() { return WP.ubOn && WP.ub && WP.cur === WP.prim ? WP.ub.def : DEF[WP.cur]; }
export function attOf(id) { return WP.att[id] || ATT0[id] || NOATT; }
// ADS field of view of the current weapon (optic magnification)
export function adsFov() { const m = WP.m; return m && m.adsFov && WP.cur === WP.prim ? m.adsFov : DEF[WP.cur].adsFov || 54; }

function equip(id, instant) {
  for (const [k, m] of Object.entries(WP.models)) m.g.visible = k === id;
  WP.cur = id; WP.m = WP.models[id];
  if(WP.attm)WP.attm.scope.visible=false;
  if (WP.attm && WP.m.mount !== undefined) fitAttachments(WP.attm, WP.m, attOf(id));
  WP.m.g.add(WP.flash); WP.flash.position.copy(WP.m.muzzle);
  if (!instant) play('magin', { vol: 0.35, rev: 0 });
}
export function giveIgla() { WP.hasIgla = true; WP.launch = 'igla'; WP.st.igla = { ammo: 1, reserve: 2 }; switchTo('igla'); }
export const WDEF = DEF;
G.weaponDef = (key) => DEF[key];
// pick up / swap a weapon: long guns replace the primary slot (with their attachments), launchers the third slot
export function giveWeapon(id, ammo, reserve, att) {
  const D = DEF[id]; if (!D) return;
  WP.st[id] = { ammo: ammo ?? D.mag, reserve: reserve ?? D.reserve };
  if (D.launcher) { WP.launch = id; if (id === 'igla') WP.hasIgla = true; }
  else if (id !== 'pistol') {
    WP.prim = id; WP.att[id] = { ...(att || ATT0[id] || NOATT) };
    const m = WP.models[id], u = WP.att[id].under && m.ubm ? WP.att[id].under : null;
    WP.att[id].under = u;
    WP.ub = u ? { kind: u, def: UBDEF[u === 'gl' && m.ak ? 'gp' : u], ammo: UBDEF[u].mag, reserve: UBDEF[u].reserve } : null;
    WP.ubOn = false;
    if (WP.cur === id) equip(id, true); // same model, new attachments
  }
  WP.sw = null; switchTo(id);
}
export function switchTo(id) {
  if (!id || WP.throwT>=0) return;
  if (DEF[id].launcher && WP.launch !== id) return;
  if (!DEF[id].launcher && id !== 'pistol' && id !== WP.prim) return;
  if (id === WP.cur && !WP.sw) return;
  if (WP.sw && WP.sw.to === id) return;
  const roundPhase=WP.m?.rk && WP.reloadT>=0 ? WP.reloadT/WP.reloadDur : WP.sw?.roundPhase;
  WP.reloadT = -1; WP.ubOn = false; WP.togT = -1;
  WP.sw = { t: 0, to: id, swapped: false, roundPhase };
  play('rustle', { vol: 0.25, rev: 0 });
}
// X: switch between the rifle and its underbarrel
export function toggleUB() {
  if (!WP.ub || WP.cur !== WP.prim || WP.sw || WP.throwT >= 0 || WP.meleeT >= 0 || WP.togT >= 0) return false;
  WP.reloadT = -1; WP.togT = 0; WP.togDone = false;
  play('rustle', { vol: 0.3, rev: 0, rate: 1.5 }); play('dry', { vol: 0.35, rev: 0, rate: 0.7, delay: 0.12 });
  return true;
}
export function busy() { return !!WP.sw || WP.throwT >= 0 || WP.reloadT >= 0 || WP.meleeT >= 0 || WP.togT >= 0; }

const _o = new THREE.Vector3(), _d = new THREE.Vector3(), _r = new THREE.Vector3(), _u = new THREE.Vector3(), _mz = new THREE.Vector3();

function hitMaterial(hit) {
  if(hit.part==='head')return 'helmetHit';
  return hit.ent.faction==='jg'||hit.part==='torso'?'plateHit':'webbing';
}
function hitResult(hit, dir, dmg, force, heavy = false) {
  if (!hit) return 0;
  const e = hit.ent;
  if (e && e.hurt) {
    G.stats.hits++;
    if (!heavy && e.armor && !e.faction) dmg *= e.armor;                 // vehicles: rifle rounds do a fraction; the DShK does full damage
    if (e.isHelo && !heavy) { e.hurt(dmg, dir, hit.part, hit.joint, { force, point: hit.point }); G.fx.impact(hit.point, hit.normal, 'metal'); return 0; } // armour: sparks + hint, no hit marker
    const killed = e.hurt(dmg, dir, hit.part, hit.joint, { force, point: hit.point, heavy, zone: hit.zone, bullet: true });
    const soldier=(e.faction==='ru'||e.faction==='jg');
    if(!e.inTransport)G.fx.impact(hit.point,hit.normal,soldier?hitMaterial(hit):e.faction?'flesh':hit.zone==='glass'?'glass':'metal');
    if (e.faction === 'us') return 0;
    if (!soldier && (e.faction || e.isSled || e.isHind || (e.isHelo && heavy))) play(killed ? 'kill' : 'hit', { vol: 0.45, rev: 0, noSlow: true });
    return killed ? 2 : 1;
  }
  if(hit.box?.stormHit){
    G.fx.impact(hit.point,hit.normal,hit.mat||'metal');
    hit.box.stormHit(dmg,hit.point,dir);
    return 1;
  }
  if(hit.box?.breakLamp){
    hit.box.breakLamp();
    G.fx.impact(hit.point,hit.normal,'metal');
    return 0;
  }
  if (hit.box?.roadTarget && G.coldRoad) {
    G.fx.impact(hit.point, hit.normal, 'metal');
    return hit.box.roadTarget(dmg, hit.point) ? 2 : 1;
  }
  G.fx.impact(hit.point, hit.normal, hit.mat);
  if (hit.box && (hit.mat === 'metal' || hit.mat === 'wood' || hit.mat === 'concrete' || hit.mat === 'rock' || hit.mat === 'ore')) G.fx.decal(hit.point, hit.normal, hit.mat === 'metal' ? 0.07 : 0.09, hit.mat);
  if (Math.random() < 0.5) impactSnd(hit.mat, hit.point, 0.5, 3);
  return 0;
}

export function muzzleWorld(out) {
  const cam = G.camera, a = WP.adsT, ub = WP.ubOn && WP.cur === WP.prim;
  _r.set(1, 0, 0).applyQuaternion(cam.quaternion);
  _u.set(0, 1, 0).applyQuaternion(cam.quaternion);
  cam.getWorldDirection(_d);
  return out.copy(cam.position).addScaledVector(_d, WP.cur === 'pistol' ? 0.45 : WP.cur === 'igla' ? 1.2 : ub ? 0.6 : 0.75).addScaledVector(_r, lerp(0.12, 0, a)).addScaledVector(_u, lerp(-0.12, -0.06, a) - (ub ? 0.07 : 0));
}

export function fireWeapon(player) {
  const W = WP, D = curDef();
  if (D.launcher || D.gl) {
    W.ammo--; W.cool = D.rate; W.kick = D.gl ? 1.2 : 1.6;
    const cam = G.camera; cam.getWorldDirection(_d);
    muzzleWorld(_mz); clipLaunch(cam.position,_mz);
    if (D.gl) { // 40 mm grenade: slow round on a ballistic arc, explodes on impact once armed
      _d.addScaledVector(_u, 0.035).normalize();
      fireGL(_mz.clone(), _d.clone().multiplyScalar(44).add(_o.set(player.vel.x, 0, player.vel.z + (player.carryZ || 0))));
      player.recoil(D.kick, (Math.random() - 0.5) * 0.01); player.addShake(0.12);
      W.flashT = 0.03; gunShot('gl', { self: true, vol: 0.9 });
      G.fx.alpha.spawn(_mz.x, _mz.y, _mz.z, 0, 0.3, 0, { life: 1.0, size: 0.12, grow: 4, c: [0.85, 0.85, 0.85], alpha: 0.35, wind: 0.6 });
      if (G.onPlayerShot) G.onPlayerShot(cam.position, _d);
      return;
    }
    if (D.kind === 'rpg') fireRocket(_mz.clone(), _d.clone().add(_r.set(rr(-0.012, 0.012), rr(-0.008, 0.012), rr(-0.012, 0.012))).normalize(), { speed: 62, owner: 'player' });
    else if (G.onLaunch) G.onLaunch(_mz.clone(), _d.clone());
    player.recoil(D.kick, 0); player.addShake(0.25);
    G.fx.alpha.spawn(_mz.x, _mz.y, _mz.z, 0, 0.5, 0, { life: 1.6, size: 0.5, grow: 5, c: [0.85, 0.85, 0.85], alpha: 0.5, wind: 0.6 });
    const back = _o.copy(cam.position).addScaledVector(_d, -1.2);
    for (let i = 0; i < 6; i++) G.fx.alpha.spawn(back.x, back.y, back.z, -_d.x * 6 + (Math.random() - 0.5) * 2, 0.5, -_d.z * 6 + (Math.random() - 0.5) * 2, { life: 1.4, size: 0.6, grow: 4, c: [0.8, 0.8, 0.8], alpha: 0.45, wind: 0.6 });
    play('rocket', { vol: 1.2, rev: 0.3, prio: true });
    return;
  }
  W.ammo--; W.cool = nextInterval(D.rate, W.cool, D.auto); W.shotN++; G.stats.shots++; if (!D.ub) W.cyc = 0;
  const cam = G.camera;
  cam.getWorldDirection(_d);
  const spread = player.braced ? D.spreadAds*.55+W.bloom*.001 :
    lerp(D.spreadHip, D.spreadAds, W.adsT) + W.bloom * lerp(0.03, 0.006, W.adsT) + (player.moving ? lerp(0.02, 0.006, W.adsT) : 0);
  _r.set(1, 0, 0).applyQuaternion(cam.quaternion); _u.set(0, 1, 0).applyQuaternion(cam.quaternion);
  const base = _o.copy(_d);
  let hit = null, best = 0, body = null;
  for (let k = 0; k < (D.pellets || 1); k++) {
    _d.copy(base);
    const a = Math.random() * 6.28, m = Math.sqrt(Math.random()) * spread;
    _d.addScaledVector(_r, Math.cos(a) * m).addScaledVector(_u, Math.sin(a) * m).normalize();
    const h = raycast(cam.position, _d, D.pellets ? 120 : 500, null, { factionSkip: 'us', noCorpse: true });
    if(!k)(G.survival?.nearShot||closePass)(cam.position,_d,h?.t??(D.pellets?120:500));
    const res = hitResult(h, _d, D.dmg, D.force);
    if (res && (h.ent?.faction==='ru'||h.ent?.faction==='jg') &&
        (!body||res>best||res===best&&h.part==='head')) body=h;
    best = Math.max(best, res); if (!hit) hit = h;
  }
  // One audible response per trigger pull, even with nine pellets.
  if(body){
    const delay=clamp(.021+body.t/780,.021,.092);
    if(!body.ent.inTransport)play(hitMaterial(body),{pos:body.point,ref:11,roll:.46,vol:.92,delay,rev:.11,prio:true});
    play(best===2?'kill':'hit',{vol:best===2?.38:.29,delay,rev:0,noSlow:true,prio:true});
  }
  if (best && G.hud) G.hud.hitmarker(best === 2,body?.part);
  muzzleWorld(_mz);
  const end = hit ? hit.point : _o.copy(cam.position).addScaledVector(_d, 300);
  if (D.tracer && W.shotN % D.tracer === 0) G.fx.tracer(_mz, end, { start: 2.5, width: 0.022 });
  G.fx.flash(_mz, 0xffb060, 9, 7, 0.05);
  W.flashT = 0.045; W.kick = Math.min(1.6, W.kick + (W.cur === 'pistol' ? 1.3 : 1)); W.bloom = Math.min(1, W.bloom + 0.18);
  stockImpulse(W,player,D);
  gunShot(D.snd, { self: true, vol: D.ub ? 0.8 : W.cur === 'pistol' ? 0.78 : 0.86 });
  if (D.ub) play('pump', { vol: 0.4, rev: 0, delay: 0.32 }); else ejectShell(W);
  if (G.onPlayerShot) G.onPlayerShot(cam.position, _d);
}
export const fireRifle = fireWeapon;

// Carry only the fraction of the last held frame that overshot the timer.
// Never bank missed shots across an idle interval, a click or a pause.
function nextInterval(rate, remaining, automatic) {
  const held = automatic && input.lmb && !input.lmbPressed && input.epoch === WP.coolEpoch;
  return rate + (held ? clamp(remaining,-.05,0) : 0);
}
function tickInterval(remaining,dt) {
  if (remaining <= 0) return 0;
  const next=remaining-dt;
  return next>1e-9 ? next : input.lmb ? Math.min(0,next) : 0;
}

export function fireDShK(player) {
  const W = WP, Dk = T.dshk;
  W.dCool = nextInterval(.095,W.dCool,true); G.stats.shots++; W.shotN++;
  W.heat = Math.min(1, W.heat + 0.032);
  if (W.heat >= 1) { W.overheated = true; play('dry', { vol: 0.7 }); }
  const cam = G.camera;
  cam.getWorldDirection(_d);
  const spread = 0.006 + W.bloom * 0.006;
  _r.set(1, 0, 0).applyQuaternion(cam.quaternion); _u.set(0, 1, 0).applyQuaternion(cam.quaternion);
  const a = Math.random() * 6.28, m = Math.sqrt(Math.random()) * spread;
  _d.addScaledVector(_r, Math.cos(a) * m).addScaledVector(_u, Math.sin(a) * m).normalize();
  const hit = raycast(cam.position, _d, 900, null, { factionSkip: 'us', noCorpse: true });
  const res = hitResult(hit, _d, 110, 16, true);
  if(res && G.hud)G.hud.hitmarker(res===2,hit.part);
  if(res&&hit.ent?.faction&&!hit.ent.inTransport)play(hitMaterial(hit),{pos:hit.point,ref:16,roll:.42,vol:.84,delay:Math.min(.11,hit.t/750),prio:true});
  Dk.movement?.shot(G.t);
  Dk.pitch.localToWorld(_mz.copy(Dk.muzzleLocal));
  const end = hit ? hit.point : _o.copy(cam.position).addScaledVector(_d, 600);
  if (W.shotN % 2 === 0) G.fx.tracer(_mz, end, { start: 1, width: 0.045, speed: 520, len: 5 });
  G.fx.muzzle(_mz, _d, 2.2, W.shotN % 2 ? 0 : 0.4); // a 10-round-a-second gun: thin smoke every other shot, or the wind folds it back over the sights
  G.fx.flash(_mz, 0xffa050, 14, 9, 0.05);
  W.bloom = Math.min(1, W.bloom + 0.12);
  player.recoil(0.006 + Math.random() * 0.004, (Math.random() - 0.5) * 0.008);
  player.addShake(0.05);
  play('dshk', { vol: A.b?.dshk_rec ? 0.55 : 1, rev: 0.45, prio: true }); play('dshk_rec', { vol: 0.95, rate: 0.78, vary: 0.03, rev: 0.45, prio: true }); // recorded 7.62x54R pitched down under the synthetic 12.7 mm boom
}

export function startReload() {
  const D = curDef();
  if (busy() || WP.ammo >= D.mag || WP.reserve <= 0) return;
  WP.reloadT = 0; WP.reloadEmpty = WP.ammo === 0; WP.reloadDur = D.reload[WP.reloadEmpty ? 1 : 0];
  WP.rsnd = 0;
}

export function startMelee() {
  if (WP.meleeT >= 0 || WP.throwT >= 0 || WP.sw) return false;
  WP.reloadT = -1; WP.meleeT = 0; WP.meleeHit = false;
  play('rustle', { vol: 0.5, rev: 0, rate: 1.4 });
  return true;
}

// The carried grenade is only spent on release. The key-up can arrive
// before the draw finishes. A return always uses the original live object.
function prepareThrow(live=null){
  // Keep the actual last pose (including the RPG round, magazine or bolt)
  // rigidly attached until the gun has cleared the camera. The cancelled
  // reload cannot play more events or transfer ammunition.
  const interrupted=WP.reloadT>=0||WP.checkT>=0||WP.togT>=0;
  beginCast(WP,input.epoch,live);
  if(interrupted){
    const g=WP.m.g;
    WP.cast.lowerFrom={pos:g.position.clone(),rot:g.rotation.clone()};
  }
  WP.reloadT=WP.togT=WP.checkT=-1;
}
export function startThrow() {
  if (WP.nades<=0 || WP.throwT>=0 || WP.sw || WP.meleeT>=0 || WP.hidden) return false;
  prepareThrow();
  play('rustle',{vol:.33,rev:0,rate:1.23});
  return true;
}
export function startThrowBack(n) {
  if (!n||n.held||n.fuse<=0||WP.throwT>=0||WP.sw||WP.meleeT>=0||WP.hidden) return false;
  prepareThrow(n);
  n.held=true;n.owner='player';n.warned=true;n.g.visible=false;
  play('rustle',{vol:.58,rev:0,rate:1.6});play('clink',{vol:.34,rev:0,rate:.81});
  return true;
}

function advanceThrow(w,p,dt){
  const arm=w.throwArm;
  if(w.throwT<0||!p.alive||p.downed||p.mounted||w.hidden||!p.enabled||p.mantle){
    if(w.cast)clearCast(w);
    return 0;
  }
  const a=stepCast(w,dt,key('KeyG'),input.epoch);
  if(!a)return 0;
  moveThrowArm(arm,a,w.throwT,w.cam,w.hidden);
  if(a.pull)play('pin',{vol:.59,rev:0});
  if(a.whoosh)play('rustle',{vol:.43+.19*a.heat,rev:0,rate:1.16+.18*a.heat});
  if(a.release){
    w.thrown=true;
    if(a.back){
      const n=w.tb;w.tb=null;
      if(n?.held&&n.fuse>0)G.onThrowBack?.(n,arm);
    }else if(w.nades>0){
      --w.nades;
      G.onThrow?.(a.heat,arm);
    }
    p.recoil(-.004-.008*a.heat,-.0015);
    p.fovKick=.64+1.33*a.heat;
  }
  return arm.lower;
}

// The arms have a separate camera. Reuse its rim light as the nearest
// work lamp so the handguard responds to movement through the light pools
// without adding a light or compiling another material variant.
const workPoint=new THREE.Vector3(), workRay=new THREE.Vector3();
const rimCold=new THREE.Color(0xb0d9ff),rimWarm=new THREE.Color(0xffbc79);
const baseRim=new THREE.Vector3(2,2.15,-3.9),blueKey=new THREE.Color(0xc6dfff);
const fireRay=new THREE.Vector3(),copperGlow=new THREE.Color(0xff7227);
let lastFinish=null;
function fieldLight(W,dt,ind) {
  if(G.lvl!==5){
    if(lastFinish){
      for(const [mat,rough,normal] of lastFinish){
        mat.roughness=rough;
        mat.normalScale.copy(normal);
      }
      W.rim.position.copy(baseRim);
      lastFinish=null;W.workGlow=0;
    }
    return;
  }
  if(!lastFinish){
    lastFinish=[VM.anodized,VM.chrome,VM.grip].map(m=>[m,m.roughness,m.normalScale.clone()]);
    VM.anodized.normalScale.multiplyScalar(1.56);VM.anodized.roughness=.671;
    VM.chrome.normalScale.multiplyScalar(1.21);VM.chrome.roughness=.49;
    VM.grip.normalScale.multiplyScalar(1.23);
  }
  const camera=G.camera;
  workPoint.set(.095,-.185,-.37).applyQuaternion(camera.quaternion).add(camera.position);
  const light=sampleWorkLight(workPoint.x,workPoint.y,workPoint.z,workRay,G.relayLighting);
  W.workGlow=damp(W.workGlow??light,light,12,dt);
  const glow=W.workGlow;
  workRay.applyQuaternion(_viewQ).multiplyScalar(5);
  W.rim.position.copy(baseRim).lerp(workRay,smooth(light*2.35));
  W.rim.color.copy(rimCold).lerp(rimWarm,smooth(glow*2.1));
  W.rim.intensity=(G.survival?1.65:1.31)+glow*3.2;
  if(!G.survival)return;
  W.hemi.intensity*=.86;
  W.fill.intensity*=.72;
  W.sun.color.copy(blueKey);
  W.sun.intensity=1.28*(1-(WLD.sun.castShadow ? .19 : .76)*ind);
  W.scene.environmentIntensity*=.85;
}

export function updateViewmodel(dt, p) {
  const W = WP, cam = WP.cam; let mdl = W.m;
  cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix();
  W.rim.position.copy(baseRim);
  W.sun.position.copy(WLD.sunDir).applyQuaternion(_viewQ.copy(G.camera.quaternion).invert());
  // A slightly broader overhead key on the viewmodel keeps the rail from blooming into the sight.
  W.sun.position.y += WLD.sun.castShadow ? .194 : .42;
  W.sun.position.normalize().multiplyScalar(5);
  { // the gun lives in its own scene: borrow the world's light level (mine, blizzard, interiors) so it never glows in a dark room
    const ind = IN.cam || 0, sk = clamp(WLD.sun.intensity / 1.9, 0, 1.2), hk = clamp(WLD.hemi.intensity / 0.6, 0.35, 1.3);
    // no sun to borrow (mine, the cage shaft): a dim warm key stands in for the work lamps so the gun still reads as metal, not a cut-out
    const dark = 1 - Math.min(1, sk / 0.35);
    W.hemi.intensity = .69 * Math.max(hk, .74) * lerp(1, .71, ind);
    W.rim.intensity=1.28-.49*ind+.67*dark;
    W.rim.color.set(G.north?0x88c4ff:dark>.5?0xffb070:0xc5e3ff);
    W.fill.color.set(G.north?0xc0d8ff:dark>.42?0xffd4a5:0xd9e8ff);
    W.sun.intensity = Math.max(1.32 * sk * (1 - ind * (WLD.sun.castShadow ? .153 : .78)), .87 * dark);
    W.sun.color.setRGB(1, lerp(0.88, 0.62, dark), lerp(0.76, 0.38, dark)); // linear: 0xfff1e2 -> lamp amber
    W.scene.environmentIntensity = Math.max(.58,(G.scene.environmentIntensity ?? 1) * lerp(1,.65,ind));
    if(!dark) W.sun.color.lerp(WLD.sun.color,.62);
    W.fill.intensity=(.569+(1-Math.min(1,sk))*.135)*(1-.395*ind);
  }
  fieldLight(W,dt,IN.cam||0);
  if(G.lvl===1||G.lvl===3){
    workPoint.set(.104,-.186,-.419).applyQuaternion(G.camera.quaternion).add(G.camera.position);
    if(G.lvl===1) lightArmsInMine(W,workPoint,_viewQ);
    else lightArmsAtHoist(W,workPoint,_viewQ,G.hoist?.lights);
  }
  // The viewmodel uses a separate scene. Borrow the direction of the
  // reflected flame, including the falloff across the station windows.
  const heat=G.fx?.embers;
  let thaw=0;
  if(heat?.gain){
    fireRay.subVectors(heat.point,G.camera.position);
    const burn=clamp(heat.gain*14/(6+fireRay.lengthSq()),0,1)*(1-.91*(IN.cam||0));
    thaw=burn;
    if(burn>.004){
      fireRay.normalize().applyQuaternion(_viewQ).multiplyScalar(5);
      W.rim.position.lerp(fireRay,smooth(burn*1.4));
      W.rim.color.lerp(copperGlow,smooth(burn*1.77));
      W.rim.intensity+=3*burn;
      W.fill.color.lerp(copperGlow,.39*burn);
    }
  }
  onSleeves(dt,_viewQ,IN.cam||0,thaw);
  const field=G.survival?.hands||G.survival?.building;
  if((field||W.fieldTool?.visible)&&engineerHands(W,VM,field))return;
  if(G.north){W.attm.scope.visible=false;updateWork(W,p,VM,dt);return;}
  // Cant the complete gun/optic around the eye's view axis, not the weapon's grip origin.
  W.root.rotation.z = W.inspect ? 0 : -(p.leanOff || 0) * 0.3 * (1 - W.adsT);   // hip: gun cants with the lean; ADS: rigid with the eye so sight/reticle stay on the crosshair
  W.cool = tickInterval(W.cool,dt); W.dCool = tickInterval(W.dCool,dt);
  W.coolEpoch = input.epoch;
  W.bloom = damp(W.bloom, 0, 5, dt);
  W.heat = Math.max(0, W.heat - dt * (W.overheated ? 0.32 : 0.22));
  if (W.overheated && W.heat < 0.35) W.overheated = false;
  const ads = W.adsT, spr = W.sprintT;
  W.kick = damp(W.kick, 0, handling(W.cur)[5], dt);
  const perFrame=.0009 * clamp(1/Math.max(dt*60,.2),.45,2.4);
  W.swayX = damp(W.swayX, clamp(-p.lookDX * perFrame, -0.04, 0.04), 8, dt);
  W.swayY = damp(W.swayY, clamp(p.lookDY * perFrame, -0.04, 0.04), 8, dt);
  const stride = prefs.steady ? .35 : 1;
  const bobA = p.bobAmt * (1 - ads * 0.85) * stride;
  const bx = Math.sin(p.bobPhase * Math.PI * 2) * 0.012 * bobA, by = -Math.abs(Math.cos(p.bobPhase * Math.PI * 2)) * 0.012 * bobA;
  const breathe = (p.braced?.16:1)*Math.sin(G.real * 1.6) * 0.0015 * (1 - ads * 0.7);
  const hip = mdl.hip, sp = mdl.sprint;
  W.ubK = damp(W.ubK || 0, W.ubOn && W.cur === W.prim ? 1 : 0, 10, dt);
  const ubh = mdl.ub && W.cur === W.prim ? 1 - ads : 0;                    // hip carry raised a little so the launcher shows
  let x = lerp(hip[0], 0, ads) - ubh * (0.012 + W.ubK * 0.018), y = lerp(hip[1], -mdl.sightY, ads) + ubh * (0.028 + W.ubK * 0.035), z = lerp(hip[2], mdl.adsZ - mdl.rearZ, ads);
  x = lerp(x, sp[0], spr); y = lerp(y, sp[1], spr); z = lerp(z, sp[2], spr);
  let rx = spr * -0.3, ry = spr * 0.62, rz = spr * 0.32 + W.ubK * 0.3 * (1 - ads * 0.8);
  if(W.cur==='m4'){
    const low=(1-ads)*(1-spr);
    ry+=.092*low;rx+=.012*low;rz-=.026*low;
  }
  if (p.wake) {
    const k=p.wake.low;
    y-=.149*k; x+=.06*k; z+=.043*k;
    rx-=.37*k; ry+=.42*k; rz-=.26*k;
  }
  // The stock follows the shoulder before the barrel catches up. Dampen the
  // vertical response separately so that touching down has a brief rebound.
  const free=(1-ads)*(W.hidden||busy()||p.mantle?0:1);
  W.sideLag=damp(W.sideLag,clamp(p.vel.x*Math.cos(p.yaw)-p.vel.z*Math.sin(p.yaw),-5.2,5.2),8.5,dt);
  W.fallLag=damp(W.fallLag,clamp(p.vel.y,-7,6),8,dt);
  W.landing=damp(W.landing,p.landDip,12,dt);
  const step=p.bobPhase*Math.PI*2;
  x+=free*(-.0022*W.sideLag+stride*spr*.009*Math.cos(step-.4));
  y+=free*(-.0022*W.fallLag+.31*p.landDip-.36*W.landing);
  z+=free*.011*spr*Math.cos(2*step-.43)*stride;
  rx+=free*(.0065*W.fallLag+.6*p.landDip-.78*W.landing+.024*spr*Math.sin(step*2)*stride);
  ry+=free*(.006*W.sideLag-.015*Math.sin(step-.3)*p.bobAmt*stride);
  rz+=free*(-.012*W.sideLag+(.013+spr*.029)*Math.cos(step)*p.bobAmt*stride);
  if (p.kneeT>0) {
    const lower=Math.sin(Math.PI*p.kneeT/.55)*(1-ads);
    rz-=lower*.26; x-=.021*lower; y-=.013*lower;
  }
  // weapon switch: lower, swap, raise
  if (W.sw) {
    W.sw.t += dt;
    const t = W.sw.t, low = t < 0.24 ? smooth(t / 0.24) : 1 - smooth((t - 0.24) / 0.3);
    if (!W.sw.swapped && t >= 0.24) { W.sw.swapped = true; equip(W.sw.to); mdl = W.m; }
    y -= low * 0.32; rx -= low * 0.6; rz += low * 0.3;
    if (t >= 0.54) W.sw = null;
  }
  const lower=advanceThrow(W,p,dt);
  const from=W.cast?.lowerFrom;
  if(from&&!W.thrown&&lower<.995){
    const g=mdl.g;
    g.position.copy(from.pos);g.position.x+=lower*.074;g.position.y-=lower*.475;
    g.rotation.copy(from.rot);g.rotation.x-=lower*.62;g.rotation.z-=lower*.24;
    W.attm.scope.visible=false;
    W.root.visible=!W.hidden&&!W.throwArm.pivot.visible;
    updateDischarge(W,dt);
    return;
  }
  if(lower>0){
    y-=lower*.475;rx-=lower*.62;x+=lower*.074;rz-=lower*.24;
  }
  // underbarrel toggle: cant the rifle, thumb the selector
  if (W.togT >= 0) {
    W.togT += dt; const k = Math.sin(Math.min(1, W.togT / 0.34) * Math.PI);
    rz -= k * 0.22; y -= k * 0.035; rx += k * 0.08;
    if (!W.togDone && W.togT > 0.17) { W.togDone = true; W.ubOn = !W.ubOn; if (G.hud) G.hud._bk = null; }
    if (W.togT >= 0.34) W.togT = -1;
  }
  // melee: knife slash across the screen
  const KA = W.knife;
  KA.pivot.visible = false;
  if (W.meleeT >= 0) {
    W.meleeT += dt;
    const t = W.meleeT;
    const low = keys([[0, 0], [0.08, 1], [0.38, 1], [0.6, 0]], t);
    y -= low * 0.3; rx -= low * 0.5; x -= low * 0.05;
    KA.pivot.visible = t < 0.42;
    aimArm(KA.pivot, [0.24, -0.3, 0.1],
      keysV([[0, [0.3, -0.58, -0.25]], [0.07, [0.29, -0.0, -0.38]], [0.13, [0.02, -0.07, -0.56]], [0.22, [-0.28, -0.22, -0.4]], [0.4, [-0.2, -0.62, -0.25]]], t),
      keys([[0, -0.9], [0.07, -1.25], [0.2, -1.45], [0.4, -1.6]], t), 0.48);
    if (!W.meleeHit && t >= 0.13) { W.meleeHit = true; if (G.onMelee) G.onMelee(); }
    if (t >= 0.62) W.meleeT = -1;
  }
  // reload animation
  let magY = 0, magVis = true, reloadPhase=-1;
  const RL = mdl.rl, LA = mdl.lh && mdl.lh.userData.anim;
  if (RL) RL.outer.visible = false;
  if (mdl.rk) mdl.rk.outer.visible = false;
  if (mdl.pk) { const K = mdl.pk; K.cover.rotation.x = 0; K.coverHand.visible = false; K.chG.position.z = 0; K.belt.visible = true; K.belt.position.set(0, 0, 0); }
  if (LA) { LA.position.set(0, 0, 0); LA.quaternion.identity(); LA.visible = true; }
  const RA0 = mdl.rh && mdl.rh.userData.anim; if (RA0) { RA0.position.set(0, 0, 0); RA0.quaternion.identity(); }
  W.boltZ = null; W.slideLock = null;
  if (mdl.ub && mdl.ub.rig) { mdl.ub.rig.outer.visible = false; if (mdl.ub.barrel) mdl.ub.barrel.position.z = 0; if (mdl.ub.chambered) mdl.ub.chambered.visible = false; }
  if (W.reloadT >= 0) {
    W.reloadT += dt;
    const t = W.reloadT, D = W.reloadDur, k = D / 2.3, u = Math.min(1, t / D), E = W.reloadEmpty;
    reloadPhase=u;
    if (W.ubOn && W.cur === W.prim && mdl.ub && mdl.ub.rig) {
      // Keep a support grip through the first barrel travel. The same hand
      // then fetches a round and closes the breech.
      const U = mdl.ub, K = U.kind, rig = U.rig, Pu = U.g.position;
      if (U.dpFor !== mdl) {
        const anc = K === 'gl' ? new THREE.Vector3(0, Pu.y + U.Y, Pu.z + U.Z + U.L / 2 - 0.03) : K === 'gp' ? new THREE.Vector3(0, Pu.y + U.Y, Pu.z + U.Z - U.L / 2) : new THREE.Vector3(0, Pu.y - 0.05, Pu.z + 0.07);
        // swing the rifle across the view (muzzle left, left side and belly toward the eye) so the long gun lies along
        // the screen instead of pointing its stock at the camera
        U.rot = [0.12, 0.72, -0.42];
        const R = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...U.rot)), th = Math.tan(THREE.MathUtils.degToRad(25)), dep = 0.52;
        U.dp = new THREE.Vector3(0.0 * th * dep, -0.12 * th * dep, -dep).sub(anc.applyMatrix4(R)).sub(new THREE.Vector3(...mdl.hip)); U.dpFor = mdl;
      }
      const r = keys([[0, 0], [0.12, 1], [0.84, 1], [0.97, 0]], u);
      rx += r * U.rot[0]; ry += r * U.rot[1]; rz += r * U.rot[2]; x += r * U.dp.x; y += r * U.dp.y; z += r * U.dp.z;
      let bz = 0, d = null, itemOn = false, outerOn = false;
      if (K === 'gl') {
        bz = keys([[0.12, 0], [0.22, -0.1], [0.74, -0.1], [0.82, 0]], u);
        d = keysV([[0.3, [-0.06, -0.26, 0.08]], [0.44, [0, -0.035, -0.03]], [0.48, [0, 0, -0.03]], [0.57, [0, 0, -0.1]], [0.66, [-0.06, -0.26, 0.0]]], u);
        outerOn = u > 0.3 && u < 0.66; itemOn = u < 0.57;
        U.chambered.visible = u >= 0.57 && u < 0.82;
        if (W.rsnd === 0 && u > 0.16) { W.rsnd = 1; play('magout', { vol: 0.6, rate: 0.8, rev: 0.1 }); }
        if (W.rsnd === 1 && u > 0.56) { W.rsnd = 2; play('magin', { vol: 0.55, rate: 0.75, rev: 0.1 }); }
        if (W.rsnd === 2 && u > 0.8) { W.rsnd = 3; play('bolt', { vol: 0.7, rate: 0.85, rev: 0.1 }); rx -= 0.04; }
      } else if (K === 'gp') {
        d = keysV([[0.22, [-0.08, -0.26, -0.18]], [0.42, [0, -0.02, -0.14]], [0.46, [0, 0, -0.13]], [0.62, [0, 0, 0]], [0.7, [-0.08, -0.26, -0.06]]], u);
        outerOn = u > 0.22 && u < 0.7; itemOn = u < 0.62;
        if (W.rsnd === 0 && u > 0.47) { W.rsnd = 1; play('metal', { vol: 0.18, rate: 1.7, rev: 0.1 }); }
        if (W.rsnd === 1 && u > 0.61) { W.rsnd = 2; play('magin', { vol: 0.6, rate: 0.8, rev: 0.1 }); rx -= 0.03; }
      } else {
        if (W.rsnd === 0) W.ubNeed = clamp(curDef().mag - W.ammo, 1, 4);
        const n = W.ubNeed || 1, t0 = 0.2, t1 = 0.76, c = (u - t0) / ((t1 - t0) / n), i = Math.floor(c), f = c - i;
        if (u > t0 && u < t1) {
          d = keysV([[0, [-0.05, -0.2, 0.05]], [0.45, [0, -0.03, 0.03]], [0.6, [0, 0, 0.03]], [0.8, [0, 0, -0.02]], [1, [-0.05, -0.2, 0.05]]], f);
          outerOn = true; itemOn = f < 0.8;
          if (W.rsnd <= i && f > 0.76) { W.rsnd = i + 1; play('magin', { vol: 0.45, rate: 1.35, rev: 0.1 }); }
        }
      }
      if (U.barrel) U.barrel.position.z = bz;
      if(LA)LA.position.z=bz;
      rig.outer.visible=outerOn && itemOn;
      const rest=K==='gl'?[-.06,-.26,.08]:K==='gp'?[-.08,-.26,-.18]:[-.05,-.2,.05];
      rig.outer.position.fromArray(d||rest);
      rig.item.visible=itemOn;
    } else if (RL && mdl.pk) {
      // The left hand lifts the feed cover, replaces the box and guides
      // the belt onto the tray, then closes the cover.
      const K = mdl.pk, jolt = (tj, kk) => Math.max(0, 1 - Math.abs(u - tj) / 0.03) * kk;
      if (!K.dp) {
        // rolled well over (top of the receiver toward the eye), muzzle only a little up and left, the feed tray held
        // low and a little left of centre so both hands work in the lower half of the frame and come in from below
        K.rot = [0.14, 0.34, 0.5];
        const R = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...K.rot));
        K.dp = new THREE.Vector3(0.05, -0.1, -0.52).sub(new THREE.Vector3(0.007, -0.03, -0.01).applyMatrix4(R)).sub(new THREE.Vector3(...mdl.hip));
      }
      const TE = E ? 0.92 : 0.86, r = keys([[0, 0], [0.1, 1], [TE, 1], [Math.min(0.99, TE + 0.08), 0]], u);
      rx += r * K.rot[0]; ry += r * K.rot[1]; rz += r * K.rot[2]; x += r * K.dp.x; y += r * K.dp.y; z += r * K.dp.z;
      // feed cover
      const ca = keys([[0.13, 0], [0.24, 1], [0.704, 1], [0.775, 0]], u) * 1.3;
      K.cover.rotation.x = -ca; rx -= jolt(0.78, 0.05) + jolt(0.25, 0.015);
      // Move the contact frame along with the latch even between contacts.
      {
        const L0 = _rv1.set(K.CV[0], K.CV[1] + 0.012, K.CV[2] + K.CL - 0.004);
        _aq.setFromAxisAngle(_XA, -ca); const La = _rv2.set(0, 0.012, K.CL - 0.004).applyQuaternion(_aq).add(_rv3.fromArray(K.CV));
        _aq.setFromAxisAngle(_XA, -ca * 0.45);
        K.coverHand.quaternion.copy(_aq);
        K.coverHand.position.copy(La).sub(L0.applyQuaternion(_aq));
      }
      // the box hand: off the old box, back with a full one, then lays the belt on the tray
      const T1 = 0.32, T6 = 0.555;
      const d = keysV([[T1, [0, 0, 0]], [0.33, [0, -0.006, 0]], [0.43, [-0.08, -0.42, 0.14]], [0.47, [-0.08, -0.42, 0.14]], [0.53, [0.004, -0.05, 0.004]], [T6, [0, 0, 0]],
        [0.575, [0, 0, 0]], [0.61, [-0.012, 0.115, 0.05]], [0.635, [-0.016, 0.118, 0.05]]], u);
      const q = keysV([[T1, [0, 0, 0]], [0.36, [-0.2, 0, 0.1]], [0.5, [0.15, 0, -0.05]], [T6, [0, 0, 0]], [0.575, [0, 0, 0]], [0.61, [0.1, -0.2, -0.55]], [0.635, [0.1, -0.2, -0.55]]], u);
      RL.outer.visible=u>=T1&&u<T6;
      RL.clone.visible=true;
      RL.outer.rotation.fromArray(q);
      RL.outer.position.copy(RL.c).add(_rv1.fromArray(d));
      magVis=!RL.outer.visible;
      rx -= jolt(T6, 0.04); y += jolt(T6, 0.005);
      // the belt goes with the old box, and is drawn up onto the tray by the box hand
      K.belt.visible = !(u > 0.335 && u < 0.585);
      const bl = 1 - smooth(clamp((u - 0.585) / 0.05, 0, 1));
      K.belt.position.set(0.014 * bl, -0.04 * bl, 0.0);
      // empty: the right hand pulls the charging handle
      if (E) {
        const t0 = 0.8, t1 = 0.84, t2 = 0.87, t3 = 0.875, t4 = 0.91;
        const RA = mdl.rh && mdl.rh.userData.anim;
        const pull = keys([[t1, 0], [t2, 0.11], [t3, 0.11], [t3 + 0.01, 0]], u);
        K.chG.position.z = pull; rx -= jolt(t3 + 0.01, 0.035);
        if (RA) {
          const reach = keys([[t0, 0], [t1, 1], [t3, 1], [t4, 0]], u), at = _rv2.set(K.knob.x + 0.028, K.knob.y - 0.028, K.knob.z + 0.07 + keys([[t1, 0], [t2, 0.11], [t3, 0.11], [t4, 0.03]], u));
          _rv1.copy(K.rw).lerp(at, reach);
          armTo(RA, _rv3.fromArray(RE_RIFLE), K.rw, _rv1);
        }
      }
      const fs = (n) => (A.b?.[`${n}_ak`] ? `${n}_ak` : n);
      if (W.rsnd === 0 && u > 0.14) { W.rsnd = 1; play('metal', { vol: 0.3, rate: 1.3, rev: 0.1 }); }
      if (W.rsnd === 1 && u > 0.36) { W.rsnd = 2; play(fs('magout'), { vol: 0.7, rate: 0.85, rev: 0.1 }); }
      if (W.rsnd === 2 && u > T6 - 0.01) { W.rsnd = 3; play(fs('magin'), { vol: 0.85, rate: 0.85, rev: 0.1 }); }
      if (W.rsnd === 3 && u > 0.59) { W.rsnd = 4; play('rustle', { vol: 0.45, rev: 0.05 }); }
      if (W.rsnd === 4 && u > 0.772) { W.rsnd = 5; play('bolt', { vol: 0.7, rate: 0.9, rev: 0.1 }); }
      if (W.rsnd === 5 && E && u > 0.865) { W.rsnd = 6; play(A.b?.rack_ak ? 'rack_ak' : 'bolt', { vol: 0.75, rev: 0.1 }); }
    } else if (RL) {
      // Keep the hand on the old magazine until it clears the well. The
      // fresh magazine follows a separate arc up from the belt. The hand
      // then stays seated for the action and releases onto the handguard.
      const PI = RL.bolt === 'pistol', AKB = RL.bolt === 'ak';
      const T1 = PI ? 0.0 : 0.15, T2 = PI ? 0.08 : 0.21, T3 = 0.33, T4 = 0.45, T5 = E ? 0.56 : 0.62, T6 = E ? 0.63 : 0.7;
      const TB = E ? T6 + (PI ? 0.09 : AKB ? 0.22 : 0.14) : T6 + 0.06, TO = Math.min(0.96, TB + 0.1);
      const r = keys([[0, 0], [0.1, 1], [TB, 1], [Math.min(0.995, TO + 0.05), 0]], u);
      if (!RL.dp) RL.dp = solveReloadPose(mdl, PI);
      rz += r * RL.rot[2]; rx += r * RL.rot[0]; ry += r * RL.rot[1]; x += r * RL.dp.x; y += r * RL.dp.y; z += r * RL.dp.z;
      const jolt = (tj, k) => Math.max(0, 1 - Math.abs(u - tj) / 0.03) * k;
      rx -= jolt(T6, 0.05); y += jolt(T6, 0.006);
      RL.returnAt=TB;
      RL.homeAt=Math.min(.994,TO+.045);
      const D0 = PI ? [-0.07, -0.24, 0.05] : [-0.05, -0.26, 0.1];
      let d, q;
      if (PI) {
        d = keysV([[0, D0], [T4, D0], [T5, [0, -0.085, 0.02]], [T6, [0, 0, 0]], [TB, [0, 0, 0]]], u);
        q = keysV([[T4, [-0.4, 0.3, 0.5]], [T5, [0, 0, 0]]], u);
      } else {
        d = keysV([[T1, [0, 0, 0]], [T2, [0, -0.008, 0]], [T3, [0, -0.17, 0.012]], [T4, [-0.1, -0.45, 0.14]], [T5, [-0.008, -0.1, 0.006]], [T6, [0, 0, 0]]], u);
        q = keysV([[T2, [0, 0, 0]], [T3, [-0.1, 0, 0.06]], [T4, [-0.5, 0.4, 0.6]], [T5, [-RL.rock, 0, 0]], [T6 - 0.02, [-RL.rock * 0.3, 0, 0]], [T6, [0, 0, 0]]], u);
        if (u > T6) {
          if(E&&!AKB){ // lift the palm to the catch
            d=keysV([[T6,[0,0,0]],[T6+.053,[-.006,.038,.018]],[T6+.069,[-.006,.028,.018]],[TB,[-.012,.020,.02]]],u);
            q=keysV([[T6,[0,0,0]],[T6+.052,[.16,0,.03]],[TB,[.11,0,.03]]],u);
          }
        }
      }
      RL.outer.visible=(PI?u>=T4:u>=T1)&&u<T6;
      RL.clone.visible=true;
      RL.outer.rotation.fromArray(q);
      RL.outer.position.copy(RL.c).add(_rv1.fromArray(d));
      // the gun's own magazine: hidden while the hand carries one; the pistol's empty one drops free first
      if (PI) { if (u > T2 && u < T6) { const f = (u - T2) * D; magY = -4.9 * f * f; magVis = u < T3; } }
      else magVis = !RL.outer.visible;
      // bolt / slide. AK family, empty: roll the gun right side up, the right hand leaves the grip, hooks the knob,
      // racks the carrier, lets it fly home and goes back to the grip.
      if (AKB && E && mdl.boltG) {
        const t0 = T6 + 0.02, t1 = T6 + 0.08, t2 = T6 + 0.13, t3 = T6 + 0.135, t4 = T6 + 0.2;
        const rk = keys([[T6, 0], [t1, 1], [t3, 1], [TB, 0]], u); rz += rk * 1.25; ry -= rk * 0.45; rx -= rk * 0.15; x -= rk * 0.05; z -= rk * 0.1;
        W.boltZ = keys([[t1, 0], [t2, 0.085], [t3 - 0.001, 0.085], [t3 + 0.012, 0]], u); rx -= jolt(t3 + 0.012, 0.04);
        const RA = mdl.rh && mdl.rh.userData.anim;
        if (RA) {
          const k = mdl.knob, at = _rv2.set(k.x + 0.034, k.y - 0.03, k.z + 0.065);
          const reach = keys([[t0, 0], [t1, 1], [t3, 1], [t4, 0]], u), pull = keys([[t1, 0], [t2, 0.085], [t3, 0.085], [t4, 0.03]], u);
          at.z += pull;
          _rv1.copy(mdl.rw).lerp(at, reach);
          armTo(RA, _rv3.fromArray(RE_RIFLE), mdl.rw, _rv1);
        }
      }
      if (PI && E) { W.slideLock = u < T6 + 0.05; rx -= jolt(T6 + 0.06, 0.05); }
      const fam = PI ? 'pistol' : RL.bolt === 'm4' ? 'ar' : 'ak', fs = (n) => (A.b?.[`${n}_${fam}`] ? `${n}_${fam}` : n); // recorded foley when loaded
      if (W.rsnd === 0 && u > T2) { W.rsnd = 1; play(fs('magout'), { vol: 0.75, rev: 0.1 }); }
      if (W.rsnd === 1 && u > T6 - 0.012) { W.rsnd = 2; play(fs('magin'), { vol: 0.85, rev: 0.1 }); }
      if(E&&W.cur==='m4')W.boltZ=.054*(1-smooth((u-T6-.053)/.031));
      const tBolt = PI ? T6 + 0.05 : AKB ? T6 + 0.19 : T6 + 0.07;
      if (W.rsnd === 2 && E && u > tBolt) { W.rsnd = 3; play(fam === 'ak' && A.b?.rack_ak ? 'rack_ak' : fs('bolt'), { vol: 0.75, rev: 0.1 }); if (!AKB && !PI) rx -= 0.05; }
    } else if (mdl.rk) {
      // The round and glove share contact times, including the final check
      // on the seated round. Only the completed reload transfers ammunition.
      if (W.rsnd===0 && u>.067) { W.rsnd=1; play('rustle',{vol:.41,rate:.92,rev:.05}); }
      if (W.rsnd===1 && u>ROUND.reach) { W.rsnd=2; play('rustle',{vol:.28,rate:1.26,rev:.04}); }
      if (W.rsnd===2 && u>.513) { W.rsnd=3; play('metal',{vol:.27,rate:1.45,rev:.09}); }
      if (W.rsnd===3 && u>ROUND.lock-.009) { W.rsnd=4; play('magin',{vol:.69,rate:.79,rev:.1}); }
      if (W.rsnd===4 && u>ROUND.home-.024) { W.rsnd=5; play('rustle',{vol:.22,rate:1.16,rev:.05}); }
    } else if (W.cur === 'igla') { // disposable launch tube: the empty one goes down out of frame, a fresh one comes up
      const dip = keys([[0, 0], [0.32, 1], [0.66, 1], [0.95, 0]], u);
      y -= dip * 0.42; rx -= dip * 0.55; rz += dip * 0.3; x += dip * 0.05;
      if (W.rsnd === 0 && u > 0.3) { W.rsnd = 1; play('rustle', { vol: 0.5, rev: 0.05 }); }
      if (W.rsnd === 1 && u > 0.8) { W.rsnd = 2; play('magin', { vol: 0.6, rate: 0.7, rev: 0.1 }); }
    } else { // launchers / belt boxes without a rig: tilt and dip
      const tilt = Math.sin(u * Math.PI);
      rz += tilt * 0.55; rx += tilt * 0.18; y -= tilt * 0.04; x -= tilt * 0.02;
      if (t > 0.35 * k && t < 1.0 * k) { magY = -Math.min(1, (t - 0.35 * k) / (0.3 * k)) * 0.35; if (t > 0.7 * k) magVis = false; }
      else if (t >= 1.0 * k && t < 1.4 * k) magY = -(1 - (t - 1.0 * k) / (0.4 * k)) * 0.2;
      if (W.rsnd === 0 && t > 0.35 * k) { W.rsnd = 1; play('magout', { vol: 0.6, rev: 0.1 }); }
      if (W.rsnd === 1 && t > 1.35 * k) { W.rsnd = 2; play('magin', { vol: 0.7, rev: 0.1 }); }
      if (W.rsnd === 2 && W.reloadEmpty && t > 1.75 * k) { W.rsnd = 3; play('bolt', { vol: 0.6, rev: 0.1 }); rx -= 0.1; }
    }
    if (t >= D) {
      const need = curDef().mag - W.ammo, take = Math.min(need, W.reserve);
      W.ammo += take; W.reserve -= take; W.reloadT = -1;
    }
  }
  if (mdl.rk && W.reloadT < 0) magVis = W.ammo > 0;                          // the RPG shows its round only when loaded
  if (mdl.pk) for (let i = 0; i < mdl.pk.bel.length; i++) mdl.pk.bel[i].visible = W.reloadT >= 0 || i < W.ammo; // the belt runs out on the tray
  mdl.mag.position.y = (mdl.magY0 || 0) + magY; mdl.mag.visible = magVis;
  // the action cycles with each shot: AK carrier and knob run back, the pistol slide recoils and locks back on the last round
  W.cyc = (W.cyc ?? 9) + dt;
  const cyc = W.cyc < 0.065 ? Math.sin(clamp(W.cyc / 0.065, 0, 1) * Math.PI) : 0;
  if (mdl.boltG) mdl.boltG.position.z = W.boltZ ?? (W.cur==='m4' ? (W.ammo===0?.054:cyc*.054) : cyc*.075);
  if (mdl.slide) {
    const lock = W.slideLock != null ? W.slideLock : W.cur === 'pistol' && W.ammo === 0 && W.cyc > 0.03;
    mdl.slide.position.z = lock ? 0.026 : cyc * 0.028;
  }
  x += (p.leanOff || 0) * 0.02 * (1 - ads);
  // Centre the physical tube before the eye reaches its exit pupil.
  // Touching the trigger moves the world camera and the rifle independently.
  // A second kick here would move the reticle away from the shot's axis.
  const prism=mdl.optic==='x2' && W.cur===W.prim && !W.hidden && !W.inspect &&
    !p.mantle && !p.mounted && !p.downed && !busy();
  const sv=prism && ads>=SEAL;
  mdl.g.visible=!sv;W.attm.scope.visible=sv;
  if(sv)focusEyepiece(W.attm.scope,ads);
  // Inspection has no gameplay lock. Both grips stay attached to the moving
  // receiver. A turn of the supporting wrist brings the upper rail into view.
  if (W.hidden||p.mantle||p.downed||busy()||G.north) W.checkT=-1;
  if (W.checkT>=0){
    W.checkT+=dt; W.checkPose=W.checkT;
    W.checkMix=smooth(W.checkT/.53)*smooth((3.58-W.checkT)/.57);
    if(W.checkT>=3.58) W.checkT=-1;
  }else{
    W.checkMix=damp(W.checkMix,0,(W.cool>0||busy()||ads>.01)?38:19,dt);
  }
  if(W.checkMix>.0002){
    const t=W.checkPose, mix=W.checkMix*(1-ads);
    const pistol=W.cur==='pistol', long=W.cur==='igla'||W.cur==='rpg'||W.cur==='pkm'||W.cur==='svd';
    const roll=smooth((t-1.35)/.67)-smooth((t-2.7)/.55);
    const lift=Math.sin((t-.35)*1.85), ease=Math.sin(t*2.2);
    x=lerp(x,(pistol?-.002:long?.099:.075)+roll*(pistol?.001:.057)+ease*.013,mix);
    y=lerp(y,(pistol?.007:long?-.057:-.03)+lift*.018+roll*.03,mix);
    z=lerp(z,(pistol?-.42:long?-.64:-.512)+roll*(pistol?.035:.062)+.018*ease,mix);
    rx=lerp(rx,.192+.043*ease-.14*roll,mix);
    ry=lerp(ry,1.068+.076*lift-.26*roll,mix);
    rz=lerp(rz,.096+(pistol?.45:.49)*roll+.048*ease,mix);
  }
  if (W.inspect) { const q = W.inspect; x = q[3]; y = q[4]; z = q[5]; rx = q[0]; ry = q[1]; rz = q[2]; } // test hook: fixed pose
  { const ub = W.ubOn && W.cur === W.prim && mdl.ub; if (W._fub !== ub) { W._fub = ub; W.flash.position.copy(ub ? mdl.ubMuzzle : mdl.muzzle); } }
  const close=W.inspect?0:free*(W.wall||0);
  rx-=.59*close;ry+=.26*close;z+=.071*close;y-=.044*close;
  const kz=handling(W.cur)[4]*(p.braced?.42:1),kr=W.cur==='pistol'?.09:kz*1.24;
  mdl.g.position.set(x + W.swayX + bx, y + W.swayY + by + breathe, z + W.kick * kz);
  mdl.g.rotation.set(rx + W.kick * kr + W.swayY * 0.6, ry + W.swayX * 0.8, rz + W.swayX * 0.5);
  if(prism && ads>.21){
    const k=alignPrism(ads);
    const pos=mdl.g.position,rot=mdl.g.rotation;
    pos.set(pos.x*(1-k),lerp(pos.y,-mdl.sightY,k),lerp(pos.z,mdl.adsZ-mdl.rearZ,k));
    rot.set(rot.x*(1-k),rot.y*(1-k),rot.z*(1-k));
    W.root.rotation.z*=1-k;
  }
  if (mdl.rk) {
    // During an interrupted reload lower the whole pose out of view.
    // Snapping back to the empty grip here teleports the wrist and shell.
    if (W.sw && !W.sw.swapped && W.sw.roundPhase!=null) reloadPhase=W.sw.roundPhase;
    if (reloadPhase>=0) loadLauncher(mdl,reloadPhase);
  }
  driveHands(W,mdl,reloadPhase);
  W.root.visible = !W.hidden && !W.throwArm.pivot.visible && lower<.995;
  updateDischarge(W,dt);
}

export function renderViewmodel(renderer) {
  renderer.clearDepth();
  const sc = IN.u.uSnowCov.value; IN.u.uSnowCov.value = 0;
  renderer.render(WP.scene, WP.cam);
  IN.u.uSnowCov.value = sc;
}

// test hooks (headless checks in tools/test_weapons.py)
if (typeof window !== 'undefined') window.__wpn = { giveWeapon, curDef, adsFov, toggleUB, rollAtt, get GL() { return GL; }, DEF, UBDEF, throwNade };
