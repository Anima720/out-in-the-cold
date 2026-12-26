import assert from 'node:assert/strict';
import { G, THREE as T } from '../src/core.js';
import { footprint, projectFootprint } from '../src/sortie-footprint.js';
import { SYSTEMS } from '../src/sortie-weapons.js';
import { renderThermal, thermalActive } from '../src/sortie-sensor.js';

const {humans,sortie}=G;
try{
  const skin=new T.MeshStandardMaterial({emissive:0x123047});
  const steel=new T.MeshStandardMaterial({emissive:0x210d0e});
  const cloth=new T.MeshStandardMaterial({emissive:0x020101});
  const glass=new T.MeshStandardMaterial({transparent:true});
  const original=[skin,steel,cloth,glass].map(m=>m.emissive.clone());
  const soldier={av:{mesh:{visible:true,material:skin}}};
  G.humans=[soldier,soldier,{hidden:true,av:{mesh:{visible:true,material:cloth}}}];
  const cabin=new T.Group();
  const body=new T.Mesh(new T.BoxGeometry(),steel);
  body.name='metal';cabin.add(body);
  const pane=new T.Mesh(body.geometry,glass);
  pane.name='metal';cabin.add(pane);
  const s={hostiles:{active:[{group:cabin,active:true}]},
    wing:{helo:{group:cabin}},transports:[{group:cabin,t:-2}]};
  const f={phase:'enter',infrared:true};
  G.sortie={f};
  assert.equal(thermalActive(),false);
  f.phase='active';
  assert.equal(thermalActive(),true);
  const scene=new T.Scene(),camera=new T.PerspectiveCamera();
  let draws=0;
  for(const fail of [false,true,false]){
    const r={render(world,lens){
      ++draws;
      assert.equal(scene,world);assert.equal(camera,lens);
      assert.ok(skin.emissive.r>steel.emissive.r&&steel.emissive.r>.4);
      assert.ok(cloth.emissive.equals(original[2])&&glass.emissive.equals(original[3]));
      if(fail)throw Error('context lost');
    }};
    const shoot=()=>renderThermal(r,scene,camera,s);
    if(fail)assert.throws(shoot,/context lost/);else shoot();
    [skin,steel,cloth,glass].forEach((m,i)=>assert.ok(m.emissive.equals(original[i])));
  }
  assert.equal(draws,3);
  f.infrared=false;assert.equal(thermalActive(),false);
  f.infrared=true;f.phase='return';assert.equal(thermalActive(),false);
  G.sortie=null;assert.equal(thermalActive(),false);
}finally{Object.assign(G,{humans,sortie});}
console.log('PASS white-hot view, shared finishes, depth-tested single pass, handoff and error recovery');

for(const system of [...SYSTEMS[8],...SYSTEMS[10]]){
  const poly=footprint(system);
  assert.equal(footprint(system),poly);
  assert.ok(poly.length>32);
  for(const [down,across] of poly){
    const spacing=system.spacing||0;
    const r=Math.min(...[-spacing,0,spacing].map(offset=>Math.hypot(down-offset,across)));
    assert.ok(Math.abs(r-system.radius)<1e-5);
  }
  const cam=new T.PerspectiveCamera(42,16/9,1,500);
  cam.position.set(106,143,96);cam.lookAt(0,0,-23);cam.updateMatrixWorld();
  const points=[];
  const ctx={beginPath(){},moveTo:(...p)=>points.push(p),lineTo:(...p)=>points.push(p),closePath(){}};
  projectFootprint(ctx,cam,system,{runAxis:.73,sight:new T.Vector3(0,0,-23)},1280,720);
  assert.equal(points.length,poly.length);
  assert.ok(points.every(([x,y])=>x>0&&x<1280&&y>0&&y<720));
  const span=i=>Math.max(...points.map(p=>p[i]))-Math.min(...points.map(p=>p[i]));
  assert.ok(Math.abs(span(0)-span(1))>1.1);
}
console.log('PASS projected impact limits, oblique field of view and selectable three-store bearing');
