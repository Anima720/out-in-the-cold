// Executed by test_hands.py inside the loaded game. All lengths here are in mm.
// Include every UV island, weld the cut lines and ignore shared triangle corners.
// The rubber guards are sewn into the glove so overlap with the base is intentional.
({morph}) => {
  const {Vector3:V} = __THREE, rows=[], log=window.__handLog;
  const label=e=>e.o.tag || e.o.curl;
  const fail=(ok,message)=>{ if(!ok)throw Error(message); };
  fail(log?.length && log.every(e=>e.shell),'Rebuild with the ?handlog shell probe');
  const u=new V(), v=new V(), p=new V(), q=new V(), r=new V(), s=new V();
  const finite=attr=>attr.array.every(Number.isFinite);

  // Strict segment/triangle intersection. Touching an edge is allowed.
  function hits(a,b,t) {
    const d=p.subVectors(b,a), h=q.crossVectors(d,t.v), det=t.u.dot(h);
    if(Math.abs(det)<1e-10)return false;
    const rel=r.subVectors(a,t.a), x=rel.dot(h)/det;
    if(x<=1e-7 || x>=1)return false;
    s.crossVectors(rel,t.u);
    const y=d.dot(s)/det, z=t.v.dot(s)/det;
    return y>1e-7 && x+y<1-1e-7 && z>1e-7 && z<1-1e-7;
  }
  function crosses(faces,pair=false) {
    let count=0;
    faces.sort((a,b)=>a.x-b.x);
    for(let i=0;i<faces.length;i++) {
      const a=faces[i];
      for(let j=i+1;j<faces.length;j++) {
        const b=faces[j];
        if(b.x>a.X)break;
        if(pair && a.group===b.group)continue;
        if(a.Y<b.y || b.Y<a.y || a.Z<b.z || b.Z<a.z)continue;
        if(a.a===b.a || a.a===b.b || a.a===b.c ||
           a.b===b.a || a.b===b.b || a.b===b.c ||
           a.c===b.a || a.c===b.b || a.c===b.c)continue;
        if(hits(a.a,a.b,b)||hits(a.b,a.c,b)||hits(a.c,a.a,b)||
           hits(b.a,b.b,a)||hits(b.b,b.c,a)||hits(b.c,b.a,a))count++;
      }
    }
    return count;
  }

  function check(entry,name,geo=entry.shell.g,t=0) {
    const {g,armor,local,distance}=entry.shell;
    const idx=g.index.array, attr=geo.attributes, n=g.attributes.position.count;
    const targets=geo.morphAttributes, m=2*t;
    const w=[Math.min(m,2-m),Math.max(m-1,0)];
    const read=(key,i,out)=>{
      const base=attr[key];
      out.fromBufferAttribute(base,i);
      if(t)for(let j=0;j<2;j++) {
        const sample=u.fromBufferAttribute(targets[key][j],i);
        if(!geo.morphTargetsRelative)sample.sub(v.fromBufferAttribute(base,i));
        out.addScaledVector(sample,w[j]);
      }
      return out;
    };
    const vertices=[], normals=[], welded=new Map(), faces=[], edges=new Map();
    let penetration=-Infinity, flipped=0;
    fail([geo,armor].every(x=>Object.values(x.attributes).every(finite)),name+' nonfinite attribute');
    for(let i=0;i<n;i++) {
      const pos=read('position',i,new V()), norm=read('normal',i,new V());
      fail(Number.isFinite(pos.lengthSq()+norm.lengthSq()) && norm.lengthSq()>1e-8,name+' invalid vertex '+i);
      if(distance)penetration=Math.max(penetration,-1000*distance(u.copy(pos).applyMatrix4(local)));
      // Determine welds from the rest mesh only, never from coincident morph points.
      const key=v.fromBufferAttribute(g.attributes.position,i).toArray().join(',');
      if(!welded.has(key)){pos.id=welded.size;welded.set(key,pos.multiplyScalar(1000));}
      else fail(u.copy(pos).multiplyScalar(1000).distanceTo(welded.get(key))<.001,name+' split UV seam');
      vertices.push(welded.get(key)); normals.push(norm);
    }
    fail(!distance || Number.isFinite(penetration),name+' invalid distance');
    const edge=(a,b)=>{
      const key=Math.min(a.id,b.id)*n+Math.max(a.id,b.id);
      const d=a.id<b.id?1:-1;
      if(edges.has(key)) {
        fail(edges.get(key)===-d,name+' nonmanifold edge');
        edges.set(key,0);
      } else edges.set(key,d);
    };
    for(let i=0;i<idx.length;i+=3) {
      const a=vertices[idx[i]],b=vertices[idx[i+1]],c=vertices[idx[i+2]];
      edge(a,b);edge(b,c);edge(c,a);
      const du=new V().subVectors(b,a), dv=new V().subVectors(c,a);
      const normal=u.crossVectors(du,dv);
      fail(normal.lengthSq()>1e-12,name+' degenerate triangle '+i/3);
      if(normal.dot(v.copy(normals[idx[i]]).add(normals[idx[i+1]]).add(normals[idx[i+2]]))<0)flipped++;
      faces.push({a,b,c,u:du,v:dv,group:entry,
        x:Math.min(a.x,b.x,c.x),X:Math.max(a.x,b.x,c.x),
        y:Math.min(a.y,b.y,c.y),Y:Math.max(a.y,b.y,c.y),
        z:Math.min(a.z,b.z,c.z),Z:Math.max(a.z,b.z,c.z)});
    }
    fail([...edges.values()].every(d=>d===0),name+' open edge');
    const row={name,t,faces:faces.length,flipped,cross:crosses(faces),other:0,
               mm:distance ? +penetration.toFixed(3) : null};
    rows.push(row);
    return {faces,row};
  }
  const pairTags=new Set(['rifle','pistol','rpg','igla','dshk']);
  let previous;
  for(const [i,entry] of log.entries()) {
    const tag=label(entry), stem=tag.slice(0,-1), result=check(entry,i+' '+tag);
    if(pairTags.has(stem) && previous?.stem===stem && previous.side!==entry.o.side) {
      result.row.other=crosses(result.faces.concat(previous.faces),true);
      previous=null;
    } else previous={stem,side:entry.o.side,faces:result.faces};
  }
  // Sample the actual two absolute targets at half-intervals on both pieces.
  if(morph)__WP.scene.traverse(mesh=>{
    const geo=mesh.geometry, tag=geo?.userData.gripTag;
    if(!tag || !geo.morphAttributes.position?.length)return;
    const base=geo.attributes.position;
    for(const key of ['position','normal']) {
      const targets=geo.morphAttributes[key];
      fail(targets?.length===2 && targets.every(a=>a.count===base.count && finite(a)),tag+' invalid morph '+key);
    }
    const entry=log.find(e=>label(e)===tag && e.shell.g.attributes.position.array.every(
      (x,i)=>Math.abs(x-base.array[i])<1e-6));
    fail(entry,tag+' no matching base glove');
    for(const t of [.125,.25,.375,.5,.625,.75,.875,1])check(entry,log.indexOf(entry)+' '+tag,geo,t);
  });
  return rows;
}
