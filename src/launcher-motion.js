// Camera-space staging for the tube and a single full-length moving round.
// The muzzle is the aiming pivot. The base of the round is the mating pivot.
// Keeping these distinct avoids rotating the tail through the iron sight.
import { THREE, V3, lerp, smooth } from './core.js';

export const ROUND = Object.freeze({
  reach:.149, show:.139, align:.455, feed:.485, lock:.724,
  release:.766, clear:.792, home:.932
});
const tail=.400, identity=new THREE.Quaternion();
const rot=new THREE.Euler(), carry=new THREE.Quaternion(), tilt=new THREE.Quaternion();
const lip=V3(),base=V3(),offset=V3(),axis=V3(0,0,1);
const step=(u,a,b)=>smooth((u-a)/(b-a));
const beat=(u,a,b,c)=>step(u,a,b)-step(u,b,c);

// Compose over the live weapon transform so camera bob, leaning and recoil
// act on both halves. No new matrices, callbacks or keyframe arrays per frame.
export function loadLauncher(m,u) {
  const {g,hip,rk}=m,{outer,mz}=rk;
  const draw=step(u,.008,.213)-step(u,.817,.992);
  const cant=step(u,.024,.233)-step(u,.795,.988);
  const lift=beat(u,.08,.239,.459), brace=beat(u,.39,.501,.644);
  const press=beat(u,.591,.694,.784), seat=beat(u,.701,.732,.788);
  const x=.249*draw+.054*lift-.031*press-.017*seat;
  const y=.879*cant+.041*lift-.035*brace-.023*press;
  const z=.225*draw-.088*lift+.029*brace-.044*press+.031*seat;
  tilt.setFromEuler(rot.set(x,y,z));
  // Bring the barrel in, leaving the front sight below the incoming shell.
  lip.set(...hip).add(mz);
  lip.x=lerp(lip.x,.091,draw)-.036*lift+.015*press+.009*seat;
  lip.y=lerp(lip.y,-.062,draw)+.036*lift-.014*brace-.013*press-.009*seat;
  lip.z=lerp(lip.z,-.366,draw)+.019*lift+.014*press+.013*seat;
  offset.copy(mz).applyQuaternion(tilt);
  g.position.x+=lip.x-offset.x-hip[0];
  g.position.y+=lip.y-offset.y-hip[1];
  g.position.z+=lip.z-offset.z-hip[2];
  g.rotation.x+=x;g.rotation.y+=y;g.rotation.z+=z;

  // Fetch below the frame, lift past the left rim, then rotate about the
  // trailing cap. Finish alignment with an air gap before axial travel.
  const up=step(u,ROUND.reach,.377),level=step(u,.211,ROUND.align);
  const line=step(u,.302,ROUND.align);
  const inset=.382*step(u,ROUND.feed,.674)+.038*step(u,.668,ROUND.lock);
  const gap=.020-inset;
  base.set(.017-.011*up-.046*beat(u,.168,.284,.421),-.373+.321*up,
           -.132-.256*up);
  carry.setFromEuler(rot.set(-.118+.539*level,.667+.234*up,.316-.205*level));
  tilt.invert();
  outer.quaternion.copy(tilt).multiply(carry).slerp(identity,line);
  base.sub(lip).applyQuaternion(tilt).multiplyScalar(1-line);
  base.z-=gap*line;
  offset.copy(mz).addScaledVector(axis,tail).applyQuaternion(outer.quaternion);
  outer.position.copy(mz).add(base).sub(offset);

  // Roll the cradle toward the camera about the shell's centre line. The
  // thumb stays on the near side, with the fingers supporting the far side.
  const roll=-.69+.12*line+.066*press;
  rk.hand.rotation.z=roll;
  rk.hand.position.set(mz.x*(1-Math.cos(roll)),-mz.x*Math.sin(roll),0);
  outer.visible=u>=ROUND.show && u<ROUND.lock;
  m.mag.visible=u>=ROUND.lock;
}
