import assert from 'node:assert/strict';
import * as T from 'three';
import { inflateRawSync } from 'node:zlib';
import { fleetSamples } from './fleet_samples.mjs';
import { fleetSurfaces,shadeFleet } from '../src/fleet-shade.js';
import { fleetVisibility } from '../src/fleet-shade-data.js';
import { geometryKey } from '../src/surface-key.js';
import { carrier } from '../src/carrier.js';
import { runWheels,tire,releaseRig } from '../src/motor-kit.js';
import { snowfall } from './mesh_visibility.mjs';

const models=fleetSamples();
let vertices=0;
const expected=['btr','truck','mine','suv','hind','transport','rescue','strike','escort','launch'].sort();
assert.deepEqual(Object.keys(models).sort(),expected);
assert.deepEqual(Object.keys(fleetVisibility).sort(),expected);
for(const [id,g] of Object.entries(models)){
  const packet=fleetVisibility[id];
  assert.ok(packet,id);
  const sky=packet.sky&&inflateRawSync(Buffer.from(packet.sky,'base64'));
  const values=inflateRawSync(Buffer.from(packet.bytes,'base64'));
  if(sky)assert.equal(sky.length,values.length);
  const seen=new Map();
  let open=0,closed=0;
  fleetSurfaces(g,(o,key)=>{
    const at=packet.offsets[key],geo=o.geometry,{color,panelMask}=geo.attributes;
    assert.equal(geo.userData.contactShade,true,id+' '+o.name+' '+key+' needs bake');
    assert.ok(Number.isInteger(at)&&at+color.count<=values.length);
    vertices+=color.count;seen.set(o,color.array.slice());
    if(panelMask){
      assert.ok(sky);
      for(let i=0;i<panelMask.count;i++){
        const a=panelMask.getX(i);
        assert.equal(Math.round(a*255),sky[at+i]);
        assert.equal(Math.round(panelMask.getY(i)*255),values[at+i]);
        if(a>.92)open++;
        if(a<.04)closed++;
      }
      if(o.parent.isLOD&&o.parent.levels[1].object.geometry.attributes.color===color)
        assert.equal(o.parent.levels[1].object.geometry.attributes.panelMask,panelMask);
    }
  });
  if(sky)assert.ok(open>110&&closed>110,id);
  assert.ok(seen.size>=3);
  shadeFleet(g,id);
  for(const [m,c] of seen)assert.deepEqual(m.geometry.attributes.color.array,c);
}

// Steering must not change the Euler order of later panel construction.
// A distinct paint colour forces an uncached tread of the same dimensions.
const a=carrier(),b=carrier();
const {wheels:{patch:mesh}}=a,other=b.wheels.patch;
assert.equal(a.wheels.geometry,b.wheels.geometry);
assert.notEqual(mesh.g,other.g);
a.suspension.set([-.055,.045,-.02,.019,.036,-.012,.015,-.04]);
runWheels(a,3.14,.39);
assert.equal(geometryKey(tire(a.layout.radius,a.layout.width,0x192733)),geometryKey(a.wheels.geometry));
assert.ok(mesh.p.getZ(0)<-.05&&mesh.p.getZ(2)>.04&&mesh.p.getZ(60)>.01&&mesh.p.getZ(62)<-.03);
assert.equal(other.p.getZ(0),0);
let done=false;
mesh.g.addEventListener('dispose',()=>{done=true});
releaseRig(a);releaseRig(b);
assert.equal(done,true);
const ground=new T.PlaneGeometry(3,3,2,2).rotateX(-Math.PI/2);
const roof=new T.BoxGeometry(1.5,.09,1.5).translate(0,1,0);
const mask=snowfall(ground,[roof]);
assert.equal(mask[4],0);assert.equal(mask[0],255);
console.log('PASS',Object.keys(models).length,'assemblies',vertices,'vertices, moving tyres, shared LOD colour, independent suspension, cabin cover');
