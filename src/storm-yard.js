// Service state lives for one exercise. Its meshes are cached beside the
// shared station, but the campaign never inherits these damage hooks.
import { G, THREE as T, V3, clamp } from './core.js';
import { S, ground5, setPower } from './station.js';
import { A, play } from './audio.js';
import { addBox, rayBoxes } from './physics.js';
import { insideBody } from './mobile-collision.js';
import { invalidateYard } from './relief-cover.js';
import { serviceHardware } from './station-service.js';
import { makeHoist, rigHoist } from './storm-hoist.js';
import { catchPlates,breakableCover } from './storm-cover.js';

const specs=[
  // tag, display name, durability, repair face, ground-level service access
  ['radar','雷达',340,[-.8,5.02,1.95],[-5.7,.15,-2.3]],
  ['gen','发电机',420,[-9.3,1.07,0],[-8.79,0,0]],
  ['comms','通信',280,[-6.64,1.78,1.42],[-5.88,.15,1.4]],
  ['spot','探照灯',250,[7.45,1.5,-2.4],[6.72,.15,-2.4]],
  ['med','医疗',290,[6.45,1.51,2.346],[6.45,.15,1.74]],
  ['ammo','弹药',310,[-3.9,.53,3.637],[-3.9,.15,3.2]],
  ['jammer','干扰器',265,[12,.59,-26],[12,0,-25]]
];

function buildHardware(){
  const root=new T.Group();
  root.name='Storm / service circuits';
  S.root.add(root);
  const hardware=serviceHardware(root,S.mats);
  catchPlates(root,S.mats);
  hardware.hoist=makeHoist(root,S.mats);
  return {...hardware,root};
}

// A broad box around the reflector must not become an invisible wall.
// Confirm hits against the actual turning reflector, feed and metal stays.
// The test only runs when a ray reaches the antenna's bounding volume.
function antenna(node){
  const cast=new T.Raycaster(),hits=[];
  return {
    height:()=>-Infinity, slide:()=>1, swept:()=>false,
    ray(o,d,max,n){
      node.updateWorldMatrix(true,true);
      cast.set(o,d);cast.far=max;hits.length=0;
      const first=cast.intersectObject(node,true,hits)[0];
      if(!first)return -1;
      if(n){
        n.copy(first.face.normal).transformDirection(first.object.matrixWorld);
        if(n.dot(d)>0)n.negate();
      }
      return first.distance;
    }
  };
}

function arc(p,major){
  const fx=G.fx;
  fx?.flash?.(p,0x97d8ff,major?17:5,major?5:2,.068);
  for(let i=0;i<(major?18:6);i++){
    const a=i*2.39,d=1.37+(i%4)*.44;
    fx?.add?.spawn?.(p.x,p.y,p.z,Math.cos(a)*d,1.9+Math.sin(8*a)*2.8,Math.sin(a)*d,
      {life:.195+.055*(i%6),size:.028,c:i%3?[1,.57,.13]:[.55,.83,1],grav:12,drag:1.6});
  }
}

export function createStormYard(s){
  const scene=S.stormHardware??=buildHardware();
  scene.root.visible=true;
  const units={},all=[],added=[],attached=[];
  const grid=S.lampGrid;
  let disposed=false,time=0,glass=0,spotHP,audioRevision=S.powerRevision;
  for(const [id,name,maxHp,p,a] of specs){
    const u={id,name,pos:V3(...p),access:V3(...a),maxHp,hp:maxHp,active:id!=='jammer',
      broken:false,targets:[],boxes:[],sparkAt:0,smokeAt:0};
    units[id]=u;all.push(u);
  }
  const {radar,gen,spot,jammer}=units;
  spotHP=spot.maxHp;
  function paths(){
    s.approaches=null;
    invalidateYard(s);
  }
  function add(...args){
    const b=addBox(...args);added.push(b);return b;
  }
  function bind(u,b,target){
    b.service=u.id;
    b.stormHit=(dmg,p)=>hit(u,dmg,p);
    u.boxes.push(b);attached.push(b);
    u.targets.push(target||b.max.clone().lerp(b.min,.5));
    return b;
  }
  for(const b of G.boxes)if(b.service&&units[b.service])bind(units[b.service],b);
  function fixture(id,coords,shape,aim){
    const b=bind(units[id],add(...coords,'metal','service'),aim);
    if(shape){b.noStand=true;b.hull=shape;}
    return b;
  }
  fixture('spot',[7.41,.95,-2.84,7.72,1.85,-1.96]);
  fixture('med',[5.818,1.2,2.35,7.08,1.75,3.05]);
  fixture('med',[5.49,1.2,2.81,5.739,1.966,3.06]);
  fixture('comms',[-6.85,.24,1.036,-6.703,2.245,3.363]);
  const dish=fixture('radar',[0,0,0,0,0,0],antenna(S.dish.el),V3(-3.5,7.35,-.5));
  // The tripod planner tests box clearance all the way up to head
  // height. Use the actual tilted rim, never its entire swept volume.
  const bounds=new T.Box3(dish.min,dish.max);
  let elevation=Infinity,heading=Infinity;
  S.dish.refreshBounds=()=>{
    const {yaw,el}=S.dish;
    if(Math.abs(elevation-el.rotation.x)+Math.abs(heading-yaw.rotation.y)<.0005)return;
    elevation=el.rotation.x;heading=yaw.rotation.y;
    el.updateWorldMatrix(true,true);
    bounds.setFromObject(el,true).expandByScalar(.004);
  };
  S.dish.refreshBounds();
  fixture('radar',[12.42,14.45,-16.58,19.58,16.08,-9.42],antenna(S.radar),S.radar.position.clone());
  // The console at the foot of the west wall is a second service point.
  for(const z of [-1,-2.3,-3.6])fixture('radar',[-7.325,1.05,z-.425,-7.053,1.65,z+.425]);
  const consoleFace=V3(-6.25,1.15,-2.3);
  const jammerBoxes=[
    fixture('jammer',[-.636,0,-.462,.636,1.145,.462]),
    fixture('jammer',[-.082,1.145,-.082,.082,2.722,.082])
  ];
  for(const b of jammerBoxes)b.enabled=false;
  const rig=rigHoist(scene.hoist,add,paths);
  const cover=breakableCover(add,paths);

  function syncPower(){
    // The final-wave breaker has priority over a field repair.
    const outage=s.close?.gridAt>s.waveTime;
    setPower(!!S.requestedPower&&!outage);
    audioRevision=S.powerRevision;
    A.genLoop?.setVol(S.powered?.21:0);
  }
  function fail(u){
    if(u.broken)return;
    u.broken=true;u.hp=0;
    if(u.id==='gen')syncPower();
    if(u.id==='spot')grid.disconnect();
    if(u.id==='radar')S.dish.off=.86;
    if(u.id==='jammer'){
      for(const b of jammerBoxes)b.enabled=false;
      paths();
    }
    const p=u.pos;
    u.smokeAt=time+.42;
    arc(p,true);play('breaker',{pos:p,ref:11,vol:.82,rate:.89});
    G.fx?.debrisBurst?.(p,u===jammer?19:7,{mat:'metal',speed:3.65,size:.119,min:.021});
    G.fx?.smoke?.(p,{size:.41,grow:1.6,life:2,color:0x29251f,alpha:.58,vy:.8,wind:.6});
  }
  function checkLamps(){
    // One broken lens is repairable from the panel. Healthy lamps stay
    // bright even as adjacent fixtures go out.
    const lost=grid.power.damaged.value;
    if(lost===glass||spot.broken)return;
    glass=lost;
    spot.hp=Math.round(spotHP*(1-lost/grid.heads.length));
    if(!spot.hp)fail(spot);
  }
  function hit(u,amount,p){
    if(disposed||!u?.active||u.broken||!Number.isFinite(amount)||amount<=0)return false;
    const dmg=Math.max(1,Math.round(amount));
    if(u===spot){
      spotHP=Math.max(0,spotHP-dmg);
      spot.hp=Math.round(spotHP*(1-glass/grid.heads.length));
    }else u.hp=Math.max(0,u.hp-dmg);
    if(!u.hp)fail(u);
    else if(time>=u.sparkAt){
      u.sparkAt=time+.16;
      arc(p||u.pos,false);
    }
    scene.sync(units,time);
    return true;
  }
  function online(id){
    if(id==='spot')checkLamps();
    const u=units[id];
    return !disposed&&!!u?.active&&!u.broken;
  }
  function repair(id){
    if(disposed)return false;
    checkLamps();
    const u=units[id];
    if(!u?.active||u===jammer||u.hp>=u.maxHp)return false;
    u.hp=u.maxHp;u.broken=false;
    if(u===gen)syncPower();
    if(u===spot){glass=0;spotHP=u.maxHp;grid.restore();}
    if(u===radar)S.dish.off=0;
    scene.sync(units,time);
    play('breaker',{pos:u.pos,ref:7,vol:.67,rate:1.11});
    return true;
  }

  const eye=V3(),dir=V3();
  function nearest(pos,range=2.5){
    if(disposed||!pos)return null;
    checkLamps();
    const order=range>5;
    let near=null,best=range*range;
    if(!order)eye.copy(pos).y+=1.1;
    for(const u of all){
      if(!u.active||u===jammer||u.hp===u.maxHp)continue;
      if(order){
        const d=u.access.distanceToSquared(pos);
        if(d<=best){near=u;best=d;}
        continue;
      }
      // A technician must stand in front of the service door. The west
      // window offers a sight line, but no hand access to the diesel set.
      if(u===gen&&pos.x>-8)continue;
      const panel=u===radar&&pos.y<3?consoleFace:u.pos;
      const d=dir.subVectors(panel,eye).lengthSq();
      if(d>best||Math.abs(dir.y)>1.86)continue;
      const h=rayBoxes(eye,dir.normalize(),Math.max(0,Math.sqrt(d)-.04),true,true);
      if(h&&h.box?.service!==u.id)continue;
      near=u;best=d;
    }
    return near;
  }

  // The signal cabinet deploys in a free bay, never inside a combatant,
  // vehicle or fortification which arrived in an earlier wave.
  function freeBay(x,z){
    const y=ground5(x,z);
    if(insideBody(x,z,.86,y,y+2.76))return false;
    const near=h=>h?.alive&&!h.removed&&!h.hidden&&Math.hypot(h.pos.x-x,h.pos.z-z)<1.52;
    if(near(G.player)||G.humans.some(near))return false;
    return !G.boxes.some(b=>b.enabled&&b.min.y<y+2.71&&b.max.y>y+.08&&
      b.max.x>x-.88&&b.min.x<x+.88&&b.max.z>z-.72&&b.min.z<z+.72);
  }
  function setJammer(enable){
    if(disposed)return false;
    if(!!enable===jammer.active)return enable?jammer:null;
    if(enable){
      let bay;
      for(const z of [-26,-24,-22,-18])for(const x of [12,16,21,24,26]){
        if(!bay&&freeBay(x,z))bay=[x,ground5(x,z),z];
      }
      if(!bay)return false;
      const base=V3(...bay);
      jammer.pos.copy(base).y+=.59;
      jammer.access.copy(base).z+=1.18;
      for(let i=0;i<jammerBoxes.length;i++){
        const b=jammerBoxes[i];
        const delta=base.clone().sub(b.base||V3());
        b.min.add(delta);b.max.add(delta);b.base=base;
        jammer.targets[i].copy(b.min).lerp(b.max,.5);
      }
      jammer.hp=jammer.maxHp;jammer.broken=false;
    }
    jammer.active=!!enable;
    for(const b of jammerBoxes)b.enabled=jammer.active;
    paths();scene.sync(units,time);
    return enable?jammer:null;
  }
  const closest=V3();
  function blast(pos,size){
    if(disposed||!pos||!(size>0))return;
    const radius=3.54*size+.45;
    for(const u of all){
      if(!u.active||u.broken)continue;
      let dist=radius;
      for(let i=0;i<u.boxes.length;i++){
        const b=u.boxes[i];
        if(!b.enabled)continue;
        // Nearest point of a solid housing. A reflector's bounding box
        // encloses mostly air, so use its actual hub as the sample.
        if(b.hull)closest.copy(u.targets[i]);
        else closest.copy(pos).clamp(b.min,b.max);
        const d=dir.subVectors(closest,pos).length();
        if(d>=dist)continue;
        const block=d>.07&&rayBoxes(pos,dir.normalize(),d-.04);
        if(!block||block.box?.service===u.id)dist=d;
      }
      if(dist<radius)hit(u,(282+114*size)*(1-dist/radius)**1.36,u.pos);
    }
    checkLamps();rig.blast(pos,size);cover.blast(pos,size);
  }
  function update(dt){
    if(disposed||dt<=0)return;
    time+=dt;
    checkLamps();
    if(gen.broken&&S.powered)syncPower();
    if(audioRevision!==S.powerRevision){
      audioRevision=S.powerRevision;A.genLoop?.setVol(S.powered?.21:0);
    }
    for(const u of all){
      if(!u.broken||!u.active||u===jammer||time<u.smokeAt)continue;
      u.smokeAt=time+.45;
      G.fx?.smoke?.(u.pos,{size:.16,grow:.6,life:1.47,color:0x514840,alpha:.29,vy:.7,wind:.32});
    }
    rig.update(dt);cover.settle(s.earth);scene.sync(units,time);
  }
  function traverse(visit){if(!disposed)scene.root.traverse(o=>{if(o.isMesh)visit(o);});}
  function dispose(){
    if(disposed)return;
    disposed=true;
    cover.dispose();
    for(const b of attached)delete b.stormHit;
    for(const b of added){
      b.enabled=false;
      const index=G.boxes.indexOf(b);
      if(index>=0)G.boxes.splice(index,1);
    }
    scene.root.visible=false;
    delete S.dish.refreshBounds;
    S.dish.off=0;gen.broken=radar.broken=false;
    grid.restore();setPower(!!S.requestedPower);
    paths();
  }
  scene.sync(units,time);
  return {units,online,nearest,repair,setJammer,blast,update,traverse,dispose,rig,get disposed(){return disposed;}};
}
