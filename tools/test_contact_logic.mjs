// Run with node tools/test_contact_logic.mjs. CPU simulation using real perception, AI, physics,
// combat and actor updates. Geometry-only stand-ins for the mounted guns avoid initializing WebGL.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { build } from 'esbuild';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bundle = await build({
  stdin: { resolveDir: root, contents: `
    export * from './src/contact.js';
    export * from './src/combat.js';
    export { G, THREE, reseed, mulberry32 } from './src/core.js';
    export { Raider } from './src/raider.js';
    export { Enemy, Mate } from './src/ai.js';
    export { initHumans, clearHumans, J } from './src/humans.js';
    export { CARS, T, GUN_PIVOT, DECK, COVER } from './src/train.js';
    export { addBox, los } from './src/physics.js';
    export { NADES } from './src/grenade.js';
    export { P } from './src/player.js';
    export { D } from './src/director.js';
    export { TX } from './src/mats.js';
    export { S } from './src/station.js';
    export { BTR } from './src/cave.js';
    export { Hind } from './src/vehicles.js';
    export { seated } from './src/motor-kit.js';
    import './src/part5.js';
  ` },
  // Only expose the existing private class to the in-memory test bundle.
  plugins: [{ name: 'carrier-test', setup(b) {
    b.onLoad({ filter: /[\\/]cave\.js$/ }, async ({ path }) =>
      ({ contents: (await readFile(path, 'utf8')) + '\nexport { BTR };', loader: 'js' }));
  } }],
  bundle: true, write: false, format: 'esm', platform: 'node', logLevel: 'warning'
});
globalThis.window = {};
const game = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const { G, THREE, P, TX, D, J, T, S, CARS, GUN_PIVOT, DECK, AI, TOK, NADES, Raider, Enemy,
  initHumans, clearHumans, addBox, scanContact, knownContact, requestToken, shootAtPlayer,
  friendlyInLine, available, chooseCover, nadeOk, prepareLob, releaseLob, updateCombat, BTR, Hind, seated } = game;
const v = (x=0,y=0,z=0) => new THREE.Vector3(x,y,z);
const dt = 1 / 60, shots = [], calls = [], results = [], originalRandom = Math.random;
TX.camoRU = TX.camoUS = { map: null, normalMap: null, orm: null };
G.scene = new THREE.Scene();
G.fx = { add: { spawn() {} }, impact() {}, decal() {}, tracer() {}, flash() {}, bloodPool() {},
  muzzle(p, d) { assert.ok(Number.isFinite(p.lengthSq() + d.lengthSq())); shots.push({ from:p.clone(), dir:d.clone() }); }
};
G.bark = id => calls.push(id);
initHumans();
function at(x, z, y=0) {
  P.pos.set(x,y,z); P.eye.set(x,y+1.62,z); P.chest.set(x,y+1.1,z);
}
function reset() {
  Math.random = game.mulberry32(34019); game.reseed(610);
  clearHumans();
  for (const list of [G.enemies,G.mates,G.sleds,G.rockets,G.boxes,S.cover,NADES,shots,calls]) list.length=0;
  G.t=1; G.dt=dt; G.v=0; G.state='play'; G.lvl=5; G.hind=null; G.hud=null; G.groundFn=()=>0;
  D.cur={id:'test'}; D.q.length=0; D.p5=null;
  P.alive=true; P.moving=P.sprinting=P.crouched=P.mounted=false; P.god=true; P.health=100; P.vel.set(0,0,0);
  at(0,16); G.resetCombat();
  T.cars=CARS.map((c,idx)=>({...c,idx})); T.dshk=null;
}
function fixture(e) {
  e.h.pos.y=0; e.h.yaw=Math.PI; e.h.aim.set(0,0,1); e.h.aimTarget=1; e.h.animate(dt);
  e.active=true; e.state=e.jugg?'pause':'cover'; e.t=e.coverT=e.relT=999;
  e.freeSpot?.(); if (e.path) e.path.length=0;
  return e;
}
const ground=(x=0,z=0,opts={})=>fixture(new Raider(x,z,{wk:'ak',maxTier:0,...opts}));
const train=(x=0,z=0,kind='c')=>fixture(new Enemy(x,z,kind));
const wall=(z=6,height=4)=>addBox(-100,-1,z,100,height,z+.3,'rock');
function tick(e, n=1, animate=true) {
  for(let i=0;i<n;i++) { G.t+=dt; updateCombat(dt); e.update(dt); if(animate)e.h.update(dt); }
}
const observe=e=>scanContact(e,dt,e.h.j[J.Hc],Infinity,null,true);
function test(name,fn) { reset(); fn(); results.push(name); console.log('PASS',name); }
function parked(e) {
  for(let i=0;i<15;i++){ observe(e); G.t+=0.25; }
  assert.ok(e.contact.still>2.5);
  wall(8,1.9); // blocks the eyes, with open air above
  G.t+=3.1; observe(e); e.hiddenT=3.1;
  assert.ok(!e.seen && nadeOk(e,16));
}
try {
  for (const [name,level,make] of [['mine',1,ground],['surface',3,ground],['station',5,ground],['train',2,train]]) {
    test(name+' freezes aim between samples and cancels a blocked burst before the next round',()=>{
      G.lvl=level;
      const e=make(); tick(e,1,false);
      const point = e.contact.point.clone(), aim=e.h.aim.clone();
      assert.ok(e.seen && point.equals(P.eye));
      at(9,16); wall(); tick(e,2,false);
      assert.ok(e.contact.point.equals(point) && e.h.aim.distanceTo(aim)<1e-8,'no live position between samples');
      assert.ok(requestToken(e)); e.state='fire'; e.t=0; e.burst=5; e.losT=999; tick(e,1,false);
      assert.equal(shots.length,0); assert.equal(TOK.n,0); assert.equal(e.seen,false);
      assert.ok(e.contact.point.equals(point)); assert.equal(e.state,'cover');
      G.t+=6.1; assert.equal(knownContact(e),null);
      G.boxes.length=0; e.losT=0; tick(e,1,false);
      assert.ok(e.seen && e.contact.point.equals(P.eye),'reacquisition');
    });
  }
  test('an unseen player never supplies a contact, a grenade target or an aim direction',()=>{
    wall(); const e=ground(); e.t=0;
    for(let i=0;i<400;i++){ at(i%2?30:-16,16); tick(e); }
    assert.equal(knownContact(e),null); assert.equal(nadeOk(e,16),false);
    assert.equal(shots.length,0); assert.equal(NADES.length,0); assert.equal(AI.stillT,0);
    assert.ok(Math.abs(e.h.aim.x)<1e-8);
  });
  test('radio contacts are copied once, expire from the original sighting and never grant direct fire',()=>{
    const a=ground(),b=ground(20),c=ground(40);
    addBox(6,-1,4,60,4,5,'rock');
    const sight=observe(a); assert.ok(a.seen);
    G.t+=0.4; const bContact=observe(b);
    assert.ok(!b.seen && bContact.shared && bContact.at===sight.at);
    assert.ok(bContact.point.equals(sight.point) && bContact.point!==sight.point);
    assert.equal(observe(c),null,'the second recipient cannot relay');
    assert.equal(nadeOk(b,16),false);
    b.state='fire'; b.burst=4; b.t=0; tick(b); assert.equal(shots.length,0);
    const copied=bContact.point.clone(); at(-9,16); observe(a);
    assert.ok(bContact.point.equals(copied));
    G.t=bContact.at+2.41; assert.equal(knownContact(b),null);
  });
  test('dead, downed, hidden, inactive, seated and distant witnesses cannot broadcast',()=>{
    for(const condition of ['dead','downed','hidden','inactive','seated','distant']) {
      reset(); const a=ground(), b=ground(condition==='distant'?30:20);
      addBox(6,-1,4,60,4,5,'rock'); observe(a);
      if(condition==='dead')a.h.alive=false;
      if(condition==='downed')a.downed=true;
      if(condition==='hidden')a.h.hidden=true;
      if(condition==='inactive')a.active=false;
      if(condition==='seated')a.h.sit={};
      assert.equal(observe(b),null,condition);
    }
  });
  test('a low obstruction requires a real peek; the cached crouched eye cannot see through it',()=>{
    const e=ground(); wall(2,1.48);
    e.h.crouch=e.h.crouchT=1; e.h.animate(dt); e.t=0; tick(e);
    assert.ok(!e.seen && e.state==='peek'); tick(e,26);
    assert.ok(e.seen && (e.state==='aim' || e.state==='fire'));
  });
  test('muzzle and ally checks suppress unsafe shots, and the two-token cap survives a reset',()=>{
    const e=ground(), other=ground(0,8), third=ground(-5,4);
    const muzzle=v(0,1.48,1);
    assert.ok(friendlyInLine(e.h,muzzle,P.chest));
    assert.equal(shootAtPlayer(muzzle,{shooter:e.h,pBase:1}),null); assert.equal(shots.length,0);
    other.h.pos.x=3; assert.equal(shootAtPlayer(muzzle,{shooter:e.h,pBase:0}),false); assert.equal(shots.length,1);
    wall(); assert.equal(shootAtPlayer(muzzle,{shooter:e.h,pBase:1}),null); assert.equal(shots.length,1);
    assert.ok(requestToken(e)); assert.ok(!requestToken(other)); G.t+=0.56; assert.ok(requestToken(other));
    G.t+=0.56; assert.ok(!requestToken(third)); assert.equal(TOK.n,2);
    G.resetCombat(); assert.ok(!e.hasTok && !other.hasTok && TOK.n===0);
  });
  test('a passing squadmate delays a shot; continued blockage sends the rifleman to a clear lane',()=>{
    const e=ground(), ally=ground(0,8);
    S.cover.push({x:5,z:1,tier:0});
    observe(e); e.decide(16,e.h.j[J.Hc]);
    assert.equal(e.state,'cover'); assert.equal(TOK.n,0); assert.equal(e.spot,null);
    G.t+=.55; observe(e); e.decide(16,e.h.j[J.Hc]);
    assert.equal(e.state,'advance'); assert.equal(e.spot,S.cover[0]); assert.equal(e.spot.used,e);
    assert.equal(shots.length,0); assert.equal(ally.h.hp,100);
  });
  test('a checkpoint drops the remembered point, suppression, throw plan and owned attack token',()=>{
    const e=ground();
    observe(e); assert.ok(requestToken(e)); wall(); observe(e);
    assert.ok(game.suppress(e,true)); e.lob={target:v(0,0,16),at:G.t};
    G.t+=.56; assert.ok(requestToken(e)); G.resetCombat(); tick(e);
    assert.equal(knownContact(e),null); assert.equal(e.lob,null); assert.equal(e.suppPoint,null);
    assert.equal(TOK.n,0); assert.equal(shots.length,0);
  });
  test('cover quality, reservation ownership and clearing a released spot',()=>{
    const e=ground(-4),b=ground(6); const target=observe(e);
    const good={x:0,z:1,tier:0}, bad={x:-5,z:1,tier:0};
    addBox(-1,0,2,1,1.3,2.3,'metal'); addBox(-6,0,2,-4,4,2.3,'rock');
    assert.equal(chooseCover(e,[{spot:bad,score:0},{spot:good,score:1}],target),good);
    assert.ok(e.takeSpot(good)); assert.ok(!available(b,good)); assert.ok(!b.takeSpot(good));
    b.freeSpot(); assert.equal(good.used,e); e.freeSpot(); assert.ok(available(b,good));
    assert.ok(b.takeSpot(good)); b.h.onDeath(); assert.equal(good.used,null);
  });
  test('an exposed train shooter clears its crate; a fresh full-height obstruction cancels the next shot',()=>{
    G.lvl=2; G.groundFn=null; at(-.95,16.4,DECK);
    const c=CARS[5]; addBox(-1.55,1.25,c.z0,1.55,DECK,c.z1,'wood');
    for(const [x0,x1,z0,z1,h] of c.crates)addBox(x0,DECK,z0,x1,DECK+h,z1,'wood');
    const e=new Enemy(-.95,8.4,'c');
    assert.ok(e.h.aim.z>0.99,'a new guard faces the rear with his rifle, as well as his body');
    e.active=true; e.state='fire'; e.t=0; e.burst=4;
    e.h.aimT=e.h.aimTarget=1; e.h.update(.1);
    assert.ok(game.los(e.h.j[J.Hc],P.eye) && game.los(e.h.j[J.W1],P.eye));
    const mz=e.h.j[J.W1].clone(); tick(e); assert.equal(shots.length,1);
    assert.ok(shots[0].from.distanceTo(mz)<1e-8);
    wall(11,5); e.t=0; tick(e); assert.equal(shots.length,1); assert.equal(e.state,'cover');
  });
  test('runtime train car copies match their definitions and two movers cannot claim one destination',()=>{
    G.lvl=2; at(0,29);
    const a=train(-.95,8.4), b=train(.95,12.6);
    a.relT=b.relT=0; tick(a); tick(b);
    assert.equal(a.state,'move'); assert.equal(a.dest.car,CARS[5]); assert.notEqual(a.dest,b.dest);
    const where=a.dest; tick(a,240); assert.ok(Math.hypot(a.h.pos.x-where.x,a.h.pos.z-where.z)<0.5);
    assert.ok(a.h.pos.z>5 && a.h.pos.z<18);
  });
  test('flanker uses a local firing line and one supporter suppresses a frozen report',()=>{
    const a=ground(0,0),b=ground(4,0),c=ground(-4,0,{wk:'pkm'});
    for(let i=0;i<20;i++){ observe(a); observe(b); G.t+=0.25; }
    addBox(-5,-1,1,-2,4,2,'rock'); observe(a); observe(b); observe(c);
    assert.ok(!c.seen && c.contact.shared);
    S.cover.push({x:13,z:15,tier:0}); AI.flankT=0; AI.lastFireT=G.t;
    assert.ok(a.tryFlank(16)); assert.ok(a.flank && a.state==='advance' && AI.flankT>0);
    assert.equal(c.state,'supp'); assert.equal(c.hasTok,false); assert.equal(b.tryFlank(16),false);
    const fixed=c.suppPoint.clone(), lastShot=AI.lastFireT; P.god=false; at(9,18); tick(c,30);
    assert.ok(c.suppPoint.equals(fixed) && shots.length>0);
    assert.equal(P.health,100); assert.equal(AI.lastFireT,lastShot); assert.equal(TOK.n,0);
  });
  test('station heavy and shotgunner stop tracking behind a new wall',()=>{
    const heavy=ground(2,0,{jugg:true}), rush=ground(0,0,{wk:'saiga'});
    at(0,13); tick(heavy); tick(rush); const pos=heavy.contact.foot.clone();
    rush.state='rush'; rush.t=2; heavy.state='fire'; heavy.t=0; heavy.burst=10;
    at(15,17); wall(); rush.losT=0; heavy.repathT=0; tick(heavy); tick(rush);
    assert.ok(heavy.contact.foot.equals(pos) && heavy.path.at(-1).x===pos.x);
    assert.equal(rush.state,'cover'); assert.equal(heavy.state,'pause'); assert.equal(shots.length,0);
    G.t+=6.1; tick(heavy); assert.deepEqual(heavy.path.at(-1),{x:0,z:-9});
  });
  test('a lob is imprecise at the last sighting, fixed through wind-up and calls RU_09 only at release',()=>{
    const e=ground(); parked(e); assert.ok(prepareLob(e,16,1));
    const target=e.lob.target.clone(), range=target.distanceTo(e.contact.foot);
    assert.ok(range>1.2 && range<2.6);
    at(11,18); tick(e,30);
    assert.equal(NADES.length,1); assert.equal(calls.filter(k=>k==='RU_09').length,1);
    const grenade=NADES[0], flight=(target.z-grenade.pos.z)/grenade.vel.z;
    const landed=grenade.pos.clone().addScaledVector(grenade.vel,flight); landed.y-=9.5*flight*flight;
    assert.ok(landed.distanceTo(target)<1e-5 && landed.distanceTo(P.pos)>8);
    assert.ok(!nadeOk(e,16));
  });
  test('a low ceiling, an ally entering the landing zone, an expired report and a concurrent grenade cancel release',()=>{
    for(const why of ['ceiling','friend','expired','cooldown']) {
      reset(); const e=ground(); parked(e); assert.ok(prepareLob(e,16,1));
      if(why==='ceiling') addBox(-30,2.2,0,30,3.5,16,'rock');
      if(why==='friend') ground(e.lob.target.x,e.lob.target.z);
      if(why==='expired') G.t+=6.5;
      if(why==='cooldown') G.lastEnemyNade=G.t;
      assert.equal(releaseLob(e),false,why); assert.equal(NADES.length,0); assert.equal(calls.includes('RU_09'),false);
    }
  });
  test('grenade dodge drops a claim and a token, escapes a blocked retreat, and stays on a train car',()=>{
    const e=ground(),spot={x:-1,z:-1,tier:0};
    e.takeSpot(spot); e.arrive(); e.state='fire'; assert.ok(requestToken(e));
    addBox(-.8,0,-1.2,.8,2,-.6,'rock');
    const nd={pos:v(0,0,1),vel:v(),fuse:1.8,owner:'player',rest:true};
    NADES.push(nd); tick(e,45);
    assert.equal(TOK.n,0); assert.equal(spot.used,null);
    assert.ok(Math.abs(e.h.pos.x)>1 && e.h.pos.distanceTo(nd.pos)>2);
    reset(); G.lvl=2; at(0,29);
    const walker=train(-.95,8.4); nd.pos.set(-.95,0,9);
    NADES.push(nd); tick(walker,120);
    assert.ok(walker.h.pos.z>=5.5 && walker.h.pos.z<7 && Math.abs(walker.h.pos.x)<.2);
  });
  test('a hidden RPG target cannot trigger a rocket; the scripted dish event still works',()=>{
    at(0,24); wall(); const e=ground(0,0,{rpg:true});
    D.p5={up:20,dishHit:false}; e.t=0; tick(e,32);
    assert.equal(G.rockets.length,0); assert.equal(D.p5.dishHit,false);
    D.p5.up=55; e.t=0; tick(e,32);
    assert.equal(D.p5.dishHit,true); assert.equal(G.rockets.length,0);
    assert.ok(window.__p5().Q.missiles.some(m=>m.point?.equals(v(-3.5,5.6,-.5))));
  });
  test('DShK holds an old point without player damage, then forgets it after three seconds',()=>{
    G.lvl=2; const yaw=new THREE.Group(), pitch=new THREE.Group(); yaw.add(pitch);
    yaw.position.copy(GUN_PIVOT); yaw.rotation.y=Math.PI;
    T.dshk={yaw,pitch,muzzleLocal:v(0,0,-1.1)}; yaw.updateMatrixWorld(true);
    at(0,-28,DECK);
    const e=new Enemy(0,0,'gunner'); e.wake(); e.h.animate(dt); tick(e);
    const sight=e.contact.point.clone(); assert.ok(e.seen); wall(-35,8); at(18,-26,DECK);
    e.state='fire'; e.burst=4; e.t=0; P.god=false; tick(e);
    assert.ok(!e.seen && e.contact.point.equals(sight)); assert.equal(shots.length,1); assert.equal(P.health,100);
    assert.ok(Math.abs(shots[0].dir.x)<0.16,'round stays near the old position');
    G.t+=3.1; e.state='fire'; e.t=0; tick(e); assert.equal(shots.length,1);
  });
  test('downed pistol uses its observed point between checks and loses the target before firing',()=>{
    const e=ground(0,0,{wk:'smg'}); AI.forceDown=1;
    e.h.hurt(110,v(0,0,-1),'torso',J.P,{bullet:true}); AI.forceDown=undefined;
    assert.ok(e.downed); e.crawlLeft=0; tick(e,58); assert.equal(e.dtg,P);
    const before=e.downPoint.clone(); at(12,16); wall(); e.dlT=9; e.dfT=2; tick(e,4);
    assert.ok(e.downPoint.equals(before)); e.h.aimT=1; e.dfT=0; tick(e);
    assert.equal(e.dtg,null); assert.equal(shots.length,0);
  });
  test('a mounted BTR burst breaks at the wall while the turret keeps the sampled bearing',()=>{
    const group=new THREE.Group(),tur=new THREE.Group(),barrel=new THREE.Group(),wheel=new THREE.Group();
    tur.position.set(0,2.281,-.78); barrel.position.set(0,.347,-.636); tur.add(barrel); group.add(tur,wheel);
    const b=Object.assign(Object.create(BTR.prototype),{
      group,tur,pos:v(),path:[v(),v(0,0,60)],i:1,dir:1,v:0,yaw:Math.PI,fireT:10,burst:0,impacts:0,
      cabDriver:{sit:seated(true),aim:v(),pos:v()},snd:{setPos(){}},
      rig:{barrel,group,wheel,door:new THREE.Group(),travel:0,steer:0,cab:{r:.2},suspension:new Float32Array(8),
        wheels:{instanceMatrix:{},setMatrixAt(){}},layout:{tread:1,radius:.4,axles:[-2,-1,1,2]}}
    });
    G.lvl=3; at(0,24); tick(b,3,false); assert.ok(b.seen);
    const fixed=b.contact.point.clone(); b.burst=3; b.fireT=0; tick(b,1,false);
    assert.equal(shots.length,1);
    wall(10,8); at(17,24); b.fireT=0; tick(b,1,false);
    assert.ok(!b.seen && b.contact.point.equals(fixed)); assert.equal(b.burst,0);
    assert.equal(shots.length,1); assert.ok(Math.abs(tur.rotation.y)<.1);
  });
  test('helicopter rockets and gun cannot follow an unseen target',()=>{
    const group=new THREE.Group(); group.position.set(0,5,0); group.updateMatrixWorld(true);
    group.userData={rotor:new THREE.Group(),tail:new THREE.Group()};
    const h=Object.assign(Object.create(Hind.prototype),{group,visible:true,pos:v(0,5,0),vel:v(),yaw:0,pitch:0,roll:0,
      wp:v(0,5,0),t:0,stT:0,faceTarget:v(),hp:100,maxHp:100,snd:{setPos(){}},state:'gun',gunT:0,gunN:8});
    at(0,-24); tick(h,1,false); assert.ok(h.seen); const before=h.faceTarget.clone();
    at(15,-24); wall(-12,10); h.gunT=0; tick(h,1,false);
    assert.ok(!h.seen && h.faceTarget.equals(before)); assert.equal(shots.length,1);
    h.state='rockets'; h.rk=0; h.stT=1; tick(h,1,false); assert.equal(G.rockets.length,0);
  });
  console.log(JSON.stringify({status:'PASS',cases:results.length,scope:'CPU AI and physics contracts; no WebGL'}));
} catch (err) {
  console.error('FAIL after',results.length,err.message);
  for(const line of String(err.stack).split('\n').filter(x=>x.includes('test_contact_logic.mjs')))console.error(line.slice(-200));
  process.exitCode=1;
} finally { Math.random=originalRandom; clearHumans(); }
