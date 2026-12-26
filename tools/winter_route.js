// Browser regression driver. The campaign runtime never imports this file.
// Clear infantry like playtest_train does. Follow the actual F interactions,
// lane controls and the mounted weapon. Do not call chapter transitions.
() => {
  const p=__P,g=__G,d=__D,i=__input;
  const checks=[], add=x=>{if(checks.at(-1)!==x)checks.push(x);};
  const state=()=>[d.ck,d.phase,g.coldRoad?.phase,Math.round(g.s),p.pos.toArray(),p.health];
  function expect(ok,note){
    if(!ok)throw new Error(note+' '+JSON.stringify({state:state(),checks}));
  }
  function advance(t){
    __sim(t,.03333334);
    expect(g.state==='play'&&p.alive&&!window.__errors.length,'fight ended early');
    add(d.ck);
  }
  function down(key,t){
    i.pressed.add(key);i.down.add(key);advance(t);i.down.delete(key);advance(.08);
  }
  function pose(x,z,pitch=-.093,yaw=0){
    p.pos.set(x,g.groundFn(x,z),z);p.vel.set(0,0,0);
    p.yaw=yaw;p.pitch=pitch;p.camY=p.pos.y;advance(.16);
  }
  function phase(x){expect(g.coldRoad.phase===x,'expected '+x);}
  i.down.clear();
  expect(d.phase==='southBank'&&d.ck===30,'train must hand off to south bank');
  advance(5.12);phase('locate');
  pose(4.78,33);
  down('KeyF',.15);phase('read');
  advance(.27);down('KeyF',.11);phase('approach');
  expect(g.enemies.length>=5,'interception missing');
  __killAll();advance(.24);
  phase('cross');
  __killAll();advance(.18);
  // Fire ordinary rounds through the active weapon instead of calling the
  // interactions directly. The falling pile must become solid at its new y.
  pose(-2.04,21.82);
  const pin=g.boxes.find(b=>b.roadTarget&&b.min.y>4);
  const pipes=g.boxes.find(b=>Math.abs(b.min.x+4.71)<.001&&b.min.z===10);
  const tank=g.boxes.find(b=>b.roadTarget&&b.min.z>14&&b.min.z<16);
  expect(pin?.enabled&&tank?.enabled&&pipes?.min.y>3,'breakable set missing');
  function shoot(box){
    const pt=box.min.clone().lerp(box.max,.5);
    for(let j=0;j<5&&box.enabled;j++){
      p.pitch=Math.atan2(pt.y-p.eye.y,Math.hypot(pt.x-p.eye.x,pt.z-p.eye.z));
      p.yaw=Math.atan2(p.eye.x-pt.x,p.eye.z-pt.z);
      i.lmb=i.lmbPressed=true;advance(.09);i.lmb=false;advance(.1);
    }
    expect(!box.enabled,'impact ignored');
  }
  shoot(pin);advance(.73);
  expect(pipes.min.y<.03&&pipes.max.y>1.29,'moving cover did not reach grade');
  shoot(tank);
  pose(7.7,-6.21);phase('winch');
  pose(7.5,-8.36);
  down('KeyF',.37);phase('winch');
  down('KeyF',1.23);phase('lift');
  for(let j=0;j<28;j++){
    __killAll();advance(.966);
  }
  phase('board');
  pose(.34,-28.97);
  down('KeyF',.84);phase('escape');
  advance(4.91);phase('rollout');
  expect(!!g.coldRoad.gunner&&!__T.dshk.gloves.visible,'exterior gunner');
  advance(4.47);phase('chase');
  expect(p.mounted&&!p.canDismount&&!g.coldRoad.gunner&&__T.dshk.gloves.visible,'missing DShK');
  const ride=g.coldRoad.ride;
  const lanes=[-1,1,0,0,-1,0,-1,1,1,-1,1,0];
  let seenGunship=false,seenCar=false,presses=0;
  let n=0,active=-1;
  const was=g.stats.shots;
  while(g.lvl===40&&g.coldRoad.phase==='chase'&&n++<2450){
    const cur=ride.next;
    if(active!==cur){active=cur;i.lmb=false;}
    if(g.hind)seenGunship=true;
    if(g.sleds.some(e=>e.kind==='suv'||e.rig))seenCar=true;
    if(cur<lanes.length&&ride.lane!==lanes[cur]){
      const k=ride.lane>lanes[cur]?'KeyA':'KeyD';
      i.pressed.add(k);presses++;
    }
    if(cur===5||cur===11){
      const metres=(cur===5?1300:2710)-g.s;
      i.lmb=metres<87&&metres>19;
      if(i.lmb){
        p.pitch=Math.atan2(1.23-p.eye.y,metres+p.eye.z-1);
        p.yaw=Math.atan2(p.eye.x,metres+p.eye.z-1);
      }
    }
    advance(.06666);
  }
  i.lmb=false;
  phase('ridge');
  expect(!!g.coldRoad.gunner&&!__T.dshk.gloves.visible,'missing gunner on arrival');
  expect(ride.hp>0&&ride.missed<=1,'too many collisions');
  expect(ride.broken>=1&&ride.kits===2&&presses>=8&&g.stats.shots>was,'routes or fire control');
  expect(seenGunship&&seenCar,'pursuit did not enter');
  const result={checks,missed:ride.missed,cleared:ride.broken,kits:ride.kits,hp:ride.hp,rounds:g.stats.shots-was};
  advance(5.51);
  expect(!g.coldRoad&&!p.mounted&&g.lvl===5&&d.ck===4&&d.phase==='p5','station handoff');
  expect(checks.join(',')==='30,31,40,41,4','checkpoints');
  return result;
}
