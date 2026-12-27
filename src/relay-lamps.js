// Each head feeds the lens, shaft and ground pool at the same address.
// The relay and equipment have their own power, independent of broken glass.
import { G,THREE as T } from './core.js';
import { play } from './audio.js';

const warm=new T.Color(6.4,3.92,1.77),dark=new T.Color(.045,.047,.048);
export function shatterLight(at,axis,live=true){
  const fx=G.fx;
  play('glass',{pos:at,vol:.62,ref:8,rev:.31,rate:1.47});
  if(fx){
    fx.debrisBurst?.(at,13,{mat:'glass',shape:'shard',speed:3.2,size:.087,min:.019,dir:axis});
    if(live){
      fx.flash?.(at,0xacddff,17,6,.09);
      play('snap',{pos:at,ref:9,vol:.87,rate:.83});
      for(let j=0;j<19;j++){
        const a=j*3.88,d=.15+(j%5)*.55;
        fx.add?.spawn?.(at.x,at.y,at.z,axis.x+Math.cos(a)*d,2.6*Math.sin(j*2.83)-1,axis.z+Math.sin(a)*d,
          {life:.28+.23*Math.sin(j)**2,size:.037,c:j%2?[1,.61,.19]:[.67,.88,1],alpha:.96,grav:10,drag:1.4});
      }
    }
  }
}

export function lampGrid(root,power,heads){
  const n=heads.length;
  const lamps=new T.InstancedMesh(new T.BoxGeometry(.542,.298,.043),
    new T.MeshBasicMaterial({toneMapped:false}),n);
  lamps.name='Relay / sealed beams';
  const pools=power.pools={value:[]};
  const dim=power.damaged={value:0};
  for(let i=0;i<n;i++){
    const [p,target,axis,r,,matrix]=heads[i];
    const x=target.x*.91+(p.x-axis.x*.225)*.09,z=target.z*.91+(p.z-axis.z*.225)*.09;
    pools.value.push(new T.Vector4(x,z,r,1));
    lamps.setMatrixAt(i,matrix);
  }
  root.add(lamps);
  function refresh(){
    for(let i=0;i<n;i++)lamps.setColorAt(i,power.value&&pools.value[i].w?warm:dark);
    lamps.instanceColor.needsUpdate=true;
  }
  function hit(i){
    const pool=pools.value[i];
    if(!pool?.w)return false;
    pool.w=0;dim.value++;refresh();
    const [at,,axis]=heads[i];
    shatterLight(at,axis,power.value);
    return true;
  }
  function shock(p,size){
    const reach=Math.min(9,size*3.75);
    for(let i=0;i<n;i++)if(pools.value[i].w&&heads[i][0].distanceToSquared(p)<reach*reach)hit(i);
  }
  // A broken circuit takes every head down. Individual shattered lenses
  // retain their own state through a generator outage and need new glass.
  function restore(){
    dim.value=0;
    for(const pool of pools.value)pool.w=1;
    refresh();
  }
  function disconnect(){
    dim.value=n;
    for(const pool of pools.value)pool.w=0;
    refresh();
  }
  function reset(addBox){
    restore();
    for(let i=0;i<n;i++){
      const c=heads[i][4];
      // Only the fixture, over four metres above the path. The open
      // approach, wire and sides of the gate have no new walk colliders.
      const box=addBox(c.x-.326,c.y-.242,c.z-.283,c.x+.326,c.y+.242,c.z+.283,'metal','flood');
      box.breakLamp=()=>hit(i);
    }
  }
  refresh();
  return {lamps,heads,pools,refresh,reset,shock,hit,power,restore,disconnect};
}
