import { strict as assert } from 'node:assert';
import { THREE as T } from '../src/core.js';
import { depotLamps } from '../src/warehouse.js';
import { rideLights,lightArmsAtHoist } from '../src/shaft-kit.js';
import { sheds } from '../src/depot-ground.js';

const bank=[new T.PointLight(),new T.PointLight(),new T.PointLight()];
const cab=bank[0],p=new T.Vector3();
const restore=()=>rideLights(bank,0);
restore();
const update=depotLamps(bank,()=>-.25,restore);
const hall=bank.map(l=>[...l.position,l.intensity,l.distance,l.color.getHex()]);
const inverse=new T.Quaternion();
function gun(){
  const w={rim:new T.DirectionalLight(0xffffff,0),fill:new T.DirectionalLight(),scene:new T.Scene()};
  lightArmsAtHoist(w,p,inverse,bank);
  return w.rim;
}
for(const [x,z,w,d] of sheds){
  const s=-Math.sign(x);
  update(p.set(x-w*.2,1.45,z+d*.5+1.18));
  assert.ok(bank[1].position.distanceTo(p)<1.17);
  const warm=gun();assert.ok(warm.intensity>2.1&&warm.color.r>warm.color.b);
  update(p.set(x+s*(w*.5+1.57),1.45,z));
  assert.ok(bank[2].position.distanceTo(p)<2.28);
  const cold=gun();assert.ok(cold.intensity>2&&cold.color.b>cold.color.r);
  update(p.set(0,1.53,z));
  assert.equal(gun().intensity,0);
}
// Walk both directions through the loading court, then cross the seam
// between the two closest loading sockets from multiple angles.
function walk(x0,z0,x1,z1){
  const previous=[0,0,0],n=Math.ceil(Math.hypot(x1-x0,z1-z0)*50);
  for(let j=0;j<=n;j++){
    const f=j/n;update(p.set(x0+(x1-x0)*f,1.6,z0+(z1-z0)*f));
    for(let i=1;i<=2;i++){
      const power=bank[i].intensity;
      assert.ok(power>=0&&Number.isFinite(power));
      if(j)assert.ok(Math.abs(power-previous[i])<.24);
      previous[i]=power;
    }
  }
}
walk(0,-.2,-16,-29);
walk(-8,-78,12,-96);walk(12,-96,-18,-70);walk(-18,-70,0,1);
assert.equal(bank[0],cab);
assert.deepEqual(hall,bank.map(l=>[...l.position,l.intensity,l.distance,l.color.getHex()]));
console.log('PASS four yards, two borrowed lights, reciprocal cold and warm weapon response, continuous handoff');
