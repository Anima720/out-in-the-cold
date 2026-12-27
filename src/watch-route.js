// Enemy foot routes across the three approaches. A fence is transparent
// to bullets but must be rasterized for feet. Keep this grid local to the run.
import { G, clamp } from './core.js';
import { groundY } from './physics.js';
import { S } from './station.js';

const W=153, H=109, N=W*H, offsets=[W,1,-1,-W,W+1,W-1,-W+1,-W-1];
const at=(x,z)=>Math.round(x)+76+(Math.round(z)+80)*W;
const xOf=i=>i%W-76, zOf=i=>Math.floor(i/W)-80;

export function approachMap(s) {
  const saved=s.approaches;
  const parking=s.parked||[];
  if(saved&&saved.count===G.boxes.length&&saved.parking===parking.length&&
     saved.first===G.boxes[0]&&saved.last===G.boxes.at(-1))return saved;
  const blocked=new Uint8Array(N),parent=new Int16Array(N),queue=new Int16Array(N);
  const walls=[];
  blocked.fill(1,0,W); blocked.fill(1,N-W);
  for(let i=W;i<N;i+=W)blocked[i-1]=blocked[i]=1;
  function stamp(b){
    const {min:a,max:c}=b;
    const x0=Math.max(-75,Math.ceil(a.x-.48)),x1=Math.min(75,Math.floor(c.x+.48));
    const z0=Math.max(-79,Math.ceil(a.z-.48)),z1=Math.min(27,Math.floor(c.z+.48));
    if(x0>x1||z0>z1)return;
    const y=groundY((x0+x1)*.5,(z0+z1)*.5);
    if(a.y>y+1.8||c.y<=y+.42)return;
    walls.push(b);
    for(let z=z0;z<=z1;z++)blocked.fill(1,at(x0,z),at(x1,z)+1);
  }
  for(const b of G.boxes)if(b.enabled&&!b.inv)stamp(b);
  if(S.jeep?.collider)stamp(S.jeep.collider);
  for(const car of parking)if(car.collider)stamp(car.collider);

  function free(x,z){
    for(const b of walls)if(x>b.min.x-.33&&x<b.max.x+.33&&z>b.min.z-.33&&z<b.max.z+.33)return false;
    return true;
  }
  // Connect a precise corner stance to the grid on the same side of the
  // wall. The nearest rounded cell can lie on the far side of a thin fence.
  function anchor(p){
    const x=clamp(p.x,-74,74),z=clamp(p.z,-78,26),i=at(x,z);
    if(!blocked[i])return i;
    let best=-1,dist=Infinity;
    for(const d of offsets){
      const j=i+d;
      if(blocked[j])continue;
      const dx=xOf(j)-x,dz=zOf(j)-z;
      if(dx*dx+dz*dz>=dist||!free(x+dx*.5,z+dz*.5))continue;
      dist=dx*dx+dz*dz;best=j;
    }
    return best;
  }
  function route(start,goal){
    const source=anchor(start),end=anchor(goal);
    if(source<0||end<0||!free(goal.x,goal.z))return null;
    parent.fill(-1);
    let head=0,tail=1;
    queue[0]=source;parent[source]=source;
    while(head<tail&&parent[end]===-1){
      const i=queue[head++];
      for(let k=0;k<8;k++){
        const d=offsets[k],j=i+d;
        if(blocked[j]||parent[j]!==-1)continue;
        if(k>=4){
          const row=d<0?-W:W;
          if(blocked[i+row]||blocked[j-row])continue;
        }
        parent[j]=i;queue[tail++]=j;
      }
    }
    if(parent[end]<0)return null;
    // Compress straight runs. Walking through a diagonal corner is never
    // allowed, even when the two endpoints of that step are unoccupied.
    const path=[{x:goal.x,z:goal.z}];
    let last=0;
    for(let i=end;i!==source;i=parent[i]){
      const d=i-parent[i];
      if(last!==d)path.push({x:xOf(i),z:zOf(i)});
      last=d;
    }
    if(Math.hypot(xOf(source)-start.x,zOf(source)-start.z)>.52)
      path.push({x:xOf(source),z:zOf(source)});
    return path.reverse();
  }
  return s.approaches={route,free,walls,count:G.boxes.length,parking:parking.length,
    first:G.boxes[0],last:G.boxes.at(-1)};
}
