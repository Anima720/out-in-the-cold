// Local condensation in the same soft-depth, wind-advected volume as
// muzzle smoke. Its phase and rotation never advance a gameplay RNG.
import { G, V3, clamp, smooth } from './core.js';
import { indoorAt } from './indoor.js';

const mouth=V3(),dir=V3(),eye=V3(),screen=V3(),tint=[.849,.904,.984];
const head=5;

export function coldBreath(h,dt) {
  const av=h.av,cam=G.camera,fog=G.fx?.alpha;
  if(!av||av.crew||!av.bones?.[head]||!cam||!fog?.spawn||!dt||dt<0||
     !h.alive||h.sit||h.hidden||!av.mesh.visible||G.lvl===1||G.lvl===8||
     fog.n>=fog.cap-32)return;
  const zoom=cam.isPerspectiveCamera?clamp(cam.projectionMatrix.elements[5]/1.3764,.83,2.25):1;
  const distance=h.j[0].distanceToSquared(cam.position)/(zoom*zoom);
  if(distance>144)return;

  // Work increases for a few seconds after a dash. Carry the pulse across
  // frame boundaries so the number of puffs doesn't depend on refresh rate.
  const seed=h.slot*.61803399+(h.faction==='ru'?.759:.193);
  const s=h.condensation??={beat:seed%1,effort:0};
  const speed=Math.sqrt(h.vel.x*h.vel.x+h.vel.z*h.vel.z);
  const exertion=clamp((speed-.9)/4.25,0,1);
  s.effort+=(exertion-s.effort)*(1-Math.exp(-dt*(exertion>s.effort?2.45:.49)));
  const freq=.348+.033*Math.sin(seed*8.27)+s.effort*.402;
  const prev=s.beat;
  s.beat=(prev+dt*freq)%1;
  const i=Math.floor(s.beat*17);
  if(i>2||i===Math.floor(prev*17))return;

  const bind=av.mesh.skeleton.boneInverses[head],pose=av.bones[head].matrixWorld;
  mouth.set(0,1.601,.143).applyMatrix4(bind).applyMatrix4(pose);
  const shelter=indoorAt(mouth);
  if(shelter>.56)return;
  if(cam.isPerspectiveCamera) {
    screen.copy(mouth).applyMatrix4(cam.matrixWorldInverse);
    if(screen.z>-.29)return;
    screen.applyMatrix4(cam.projectionMatrix);
    if(Math.abs(screen.x)>1.38||Math.abs(screen.y)>1.54)return;
  }
  dir.set(0,-.139,1).transformDirection(bind).transformDirection(pose);
  const frontal=smooth((eye.subVectors(cam.position,mouth).normalize().dot(dir)-.46)/.39);
  const fade=(1-smooth((distance-29)/115))*(1-.46*frontal)*(1-smooth(shelter/.56));
  if(fade<.035)return;
  const jet=(.802+.455*s.effort)*(1-i*.194);
  const twist=seed*29.67+G.t*2.031+i*1.718;
  mouth.addScaledVector(dir,.028);
  fog.spawn(mouth.x,mouth.y,mouth.z,dir.x*jet+.061*Math.sin(twist),
    dir.y*jet+.099+.029*i,dir.z*jet+.052*Math.cos(twist),{
      c:tint,life:.631+.092*s.effort-.039*i,fadeIn:.059,size:.085,
      grow:3.82+s.effort*.662,wind:G.lvl===2?.106:.24,drag:2.69,grav:-.627,
      alpha:fade*(.156+.053*s.effort)*(1-.196*i),rv:.76*Math.sin(twist),rotation:twist
    });
}
