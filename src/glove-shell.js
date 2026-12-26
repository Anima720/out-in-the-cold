// The WebXR mesh is a low resolution open-hand control cage. Use its original
// 25 joints for contact, then drape a continuous padded shell on that pose.
// The expensive topology work is shared. No animation-frame vertex updates.
import { THREE, V3, clamp, smooth } from './core.js';
import { HAND } from './handmesh.js';

const bell = x => Math.exp(-x*x);
const v = V3(), u = V3(), a = V3(), b = V3(), c = V3(), axis = V3(), pt = V3();
const rot = new THREE.Quaternion(), dual = new THREE.Quaternion();
let cage;

// Recover a watertight manifold. The source has different position indices
// along both leather cut lines and at the wrist closure. Do all geometric
// work welded, expanding only at the last step for the two UV islands.
function topology(H, uv, dx, dy) {
  const ids = new Map(), map = [], original = [];
  for (let i = 0; i < HAND.pos.length; i += 3) {
    const t = HAND.pos[i]+','+HAND.pos[i+1]+','+HAND.pos[i+2];
    if (!ids.has(t)) { ids.set(t, ids.size); original.push([]); }
    const k = ids.get(t); map.push(k); original[k].push(i/3);
  }
  const count = original.length, edgeIds = new Map(), edges = [], normalIndex = [];
  const near = Array.from({length:count},()=>[]);
  const edge = (i,j,w) => {
    const key = i < j ? count*i+j : count*j+i;
    let id = edgeIds.get(key);
    if (id === undefined) {
      near[i].push(j); near[j].push(i);
      id = edges.length; edgeIds.set(key,id);
      edges.push({i,j,w,k:w,len:0});
    } else edges[id].k = w;
    return count + id;
  };
  const split = (idx, i, j, k, x, y, z) => {
    idx.push(i,x,z, x,j,y, z,y,k, x,y,z);
  };
  const {idx} = HAND;
  for (let t = 0; t < idx.length; t += 3) {
    const i = map[idx[t]], j = map[idx[t+1]], k = map[idx[t+2]];
    split(normalIndex,i,j,k,edge(i,j,k),edge(j,k,i),edge(k,i,j));
  }
  const full = count + edges.length;
  const pattern = mirrored => {
    const attr = [], weld = [], indices = [], slots = new Map();
    const lookup = (id,x,y,g) => {
      let q = slots.get(id);
      if (q === undefined) {
        q = weld.length; slots.set(id,q); weld.push(g); attr.push(x,y);
      }
      return q;
    };
    const n = map.length;
    for (let t = 0; t < idx.length; t += 3) {
      const i = idx[t], j = idx[t+1], k = idx[t+2];
      const xi=uv[2*i], xj=uv[2*j], xk=uv[2*k], yi=uv[2*i+1], yj=uv[2*j+1], yk=uv[2*k+1];
      const tag = mirrored && Math.max(xi,xj,xk)>=109/1024 && Math.min(xi,xj,xk)<=193/1024 &&
        Math.max(yi,yj,yk)>=332/1024 && Math.min(yi,yj,yk)<=466/1024;
      const off = tag ? n*(n+1) : 0, ux = tag ? -dx/1024 : 0, uy = tag ? dy/1024 : 0;
      const vertex = (id,x,y) => lookup(off+id,x+ux,y+uy,map[id]);
      const middle = (l,r,x,y,q) => lookup(off+n+Math.min(l,r)*n+Math.max(l,r),x*.5+ux,y*.5+uy,normalIndex[q]);
      const z = 4*t;
      split(indices,vertex(i,xi,yi),vertex(j,xj,yj),vertex(k,xk,yk),
        middle(i,j,xi+xj,yi+yj,z+1),middle(j,k,xj+xk,yj+yk,z+5),middle(k,i,xk+xi,yk+yi,z+2));
    }
    if (mirrored) for (let i=0;i<indices.length;i+=3) {
      const p=indices[i+1]; indices[i+1]=indices[i+2]; indices[i+2]=p;
    }
    return { uv:new Float32Array(attr), weld:new Uint16Array(weld), idx:new Uint16Array(indices) };
  };
  const base = { count, original, near, edges, full, idx:new Uint16Array(normalIndex),
    pattern: [pattern(false),pattern(true)], rest:[], hinges:[], weights:[], finger:[], flex:[], shade:[],
    p: Array.from({length:full},()=>V3()), n: Array.from({length:full},()=>V3()),
    color:new Float32Array(full), move:Array.from({length:count},()=>V3()), seams:[],
    rotations:Array.from({length:count},()=>new THREE.Quaternion()),
    joints:Array.from({length:H.bind.length},()=>V3()), dq:new Float64Array(H.bind.length*8) };
  draft(base,H);
  return base;
}

function draft(M,H) {
  const n = H.bind.length, wt = [], dir = [], out = [], origin = [];
  for (let j=0;j<n;j++) {
    origin.push(V3().setFromMatrixPosition(H.bind[j]));
    dir.push(V3().setFromMatrixColumn(H.bind[j],0));
    out.push(V3().setFromMatrixColumn(H.bind[j],1));
  }
  for (let i=0;i<M.count;i++) {
    const group=M.original[i], r=group[0], bj=H.dom[r];
    const finger=bj===0 ? -1 : Math.floor(bj/5);
    const segment=finger===0 ? bj : bj%5;
    const p=V3(), normal=V3(), q=V3().fromArray(HAND.pos,3*r);
    const weights = new Float32Array(n);
    for (const k of group) {
      p.add(v.fromArray(H.pos,3*k));
      normal.add(v.fromArray(H.nrm,3*k));
      for (let z=4*k;z<4*k+4;z++) weights[HAND.jnt[z]]+=HAND.wgt[z]/group.length;
    }
    p.multiplyScalar(1/group.length); normal.normalize();
    const x=q.x,y=q.y,z=q.z;
    const thumb=weights[1]+weights[2]+weights[3];
    const palm=smooth((z+.114)/.041) * (1-smooth((z+.022)/.044));
    const dorsal=smooth((normal.y-.06)/.64), volar=smooth((-normal.y-.16)/.63);
    const web=smooth((-x-.007)/.025)*smooth((-z-.017)/.022)*smooth((z+.096)/.034);
    // Anchor the thenar pad to the palm. In the source, even the middle of
    // the palm follows the first thumb joint almost rigidly when it opposes.
    if (weights[1]>0) {
      const turn=smooth((-x-.009)/.033)*smooth((-y+.01)/.035)*smooth((-z-.019)/.038);
      const fix=weights[1]*(1-turn)*.87;
      weights[1]-=fix; weights[0]+=fix;
    }
    // Finger gussets are thin. Retain the dorsal padding over the knuckle,
    // but avoid adding two full layers of insulation between adjacent digits.
    const active = (finger>0 && segment>0) || (finger===0 && bj>1);
    const fall = active ? 1 : finger>0 ? smooth((-z-.078)/.026) : 0;
    const lateral = Math.abs(normal.dot(dir[bj]));
    const back = smooth((normal.dot(out[bj])-.17)/.75);
    const excess = fall * (.00039 + .00173*lateral*lateral + .0004*back);
    const ridges = bell((x+.022)/.008) + bell((x+.003)/.007) + bell((x-.016)/.007) + bell((x-.033)/.008);
    const tendon = dorsal * (.0016*ridges - .00065) * bell((z+.056)/.031);
    const heel = volar * ( .0021*bell((x+.022)/.017)*bell((z+.041)/.022)
      +.0014*bell((x-.023)/.015)*bell((z+.035)/.026)
      -.0011*bell(x/.018)*bell((z+.053)/.023) );
    const gusset=web*(1-smooth((thumb-.74)/.25));
    p.addScaledVector(normal,palm*(tendon+heel) + gusset*.0013 - excess);
    // Keep the pre-curve but remove hard ridges where the original guard
    // colour threshold met a triangle corner. Armour is sewn on separately.
    if (finger>0 && segment<2 && dorsal>.2) {
      const mcp=origin[finger*5+1];
      const d=Math.abs(p.z-mcp.z);
      p.addScaledVector(normal,-dorsal*.00077*(1-smooth((d-.01)/.02)));
    }
    M.finger.push(active?finger:-1);
    M.rest.push(p); wt.push(weights);
    M.flex.push(.08+.36*web+.14*fall);
    M.shade.push(.94-.138*volar+.038*dorsal-.11*gusset);
  }
  // Diffuse varying weights once over the welded graph so both sides of
  // each seam flex identically, including the saddle between thumb and index.
  for (let i=0;i<M.count;i++) {
    const data=[], f=M.flex[i], ring=M.near[i];
    let total=0;
    for (let j=0;j<n;j++) {
      let avg=0;
      for (const k of ring) avg+=wt[k][j];
      const w=wt[i][j]*(1-f)+avg*f/ring.length;
      if (w>.002) { data.push(j,w); total+=w; }
    }
    for(let k=1;k<data.length;k+=2)data[k]/=total;
    M.weights.push(data);
  }
  // At the bottom of each gusset, two opposed sides can be less than a
  // millimetre apart. Bound thickening by the original edge orientation to
  // prevent the two rows from passing through each other before posing.
  const raw=M.original.map(group=>V3().fromArray(HAND.pos,group[0]*3));
  for(let pass=0;pass<3;pass++) for(const e of M.edges) {
    axis.subVectors(raw[e.j],raw[e.i]);
    const l=axis.length();
    if(l<1e-8 || l>.007)continue;
    axis.multiplyScalar(1/l);
    const d=v.subVectors(M.rest[e.j],M.rest[e.i]).dot(axis);
    if(d<.78*l) {
      M.rest[e.i].addScaledVector(axis,.5*(d-.78*l));
      M.rest[e.j].addScaledVector(axis,.5*(.78*l-d));
    }
  }
  for(const e of M.edges)e.len=M.rest[e.i].distanceTo(M.rest[e.j]);
  for(let i=0;i<M.count;i++) {
    const finger=M.finger[i], w=wt[i];
    if (finger<0) continue;
    for(let f=1;f<5;f++) {
      if (f!==finger && w[f*5+1]>.12) M.finger[i]=-1;
    }
  }
  // Parameterise a narrow strip in rest length around each hinge. These
  // are the only samples that need a fold correction when making a fist.
  for(let f=0;f<5;f++) for(let j=f*5+(f?2:3);j<=f*5+3;j++) {
    const inside=V3(), tangent=V3();
    const forward=a.subVectors(origin[j],origin[j-1]).normalize();
    const next=b.subVectors(origin[j+1],origin[j]).normalize();
    axis.addVectors(forward,next).normalize();
    const curve=[];
    for(let i=0;i<M.count;i++) {
      if(M.finger[i]!==f)continue;
      v.subVectors(M.rest[i],origin[j]);
      const s=v.dot(axis);
      if(Math.abs(s)<.021 && v.lengthSq()<.00072)curve.push(i,s);
    }
    M.hinges.push({j,inside,tangent,curve});
  }
  for(let t=0;t<M.idx.length;t+=12) {
    const i=M.idx[t],j=M.idx[t+4],k=M.idx[t+8],f=M.finger[i];
    if(f>0 && f===M.finger[j] && f===M.finger[k])continue;
    const normal=V3().subVectors(M.rest[j],M.rest[i]).cross(v.subVectors(M.rest[k],M.rest[i]));
    const area=normal.length();
    M.seams.push({i,j,k,normal:normal.normalize(),axis:V3(),area});
  }
}

// Dual-quaternion skinning keeps the heel and finger joints round when the
// thumb crosses the palm. Linear matrix blending can collapse these areas.
function deform(M,H,S) {
  const dq=M.dq;
  for(let j=0;j<S.length;j++) {
    const m=S[j], e=m.elements, o=j*8;
    M.joints[j].setFromMatrixPosition(H.bind[j]).applyMatrix4(m);
    rot.setFromRotationMatrix(m).normalize();
    dual.set(e[12]*.5,e[13]*.5,e[14]*.5,0).multiply(rot);
    rot.toArray(dq,o);dual.toArray(dq,o+4);
  }
  for(let i=0;i<M.count;i++) {
    const w=M.weights[i], ref=w[0]*8;
    let x=0,y=0,z=0,s=0,tx=0,ty=0,tz=0,ts=0;
    for(let k=0;k<w.length;k+=2) {
      const o=w[k]*8, sign=dq[ref]*dq[o]+dq[ref+1]*dq[o+1]+dq[ref+2]*dq[o+2]+dq[ref+3]*dq[o+3];
      const q=sign<0?-w[k+1]:w[k+1];
      x+=q*dq[o];y+=q*dq[o+1];z+=q*dq[o+2];s+=q*dq[o+3];
      tx+=q*dq[o+4];ty+=q*dq[o+5];tz+=q*dq[o+6];ts+=q*dq[o+7];
    }
    const d=1/Math.sqrt(x*x+y*y+z*z+s*s);
    rot.set(x*d,y*d,z*d,s*d);
    M.rotations[i].copy(rot);
    const p=M.p[i].copy(M.rest[i]).applyQuaternion(rot);
    dual.set(tx*d,ty*d,tz*d,ts*d).multiply(rot.conjugate());
    p.x+=2*dual.x;p.y+=2*dual.y;p.z+=2*dual.z;
    M.color[i]=M.shade[i];
  }
}

// Fabric folds over the inside of a joint instead of bending back through
// itself. Keep the inner rows in arc-length order and compress only the
// folded side. The back of the finger keeps a rounded knuckle silhouette.
function fold(M) {
  for (const {j,inside,tangent,curve} of M.hinges) {
    const pivot=M.joints[j];
    a.subVectors(pivot,M.joints[j-1]).normalize();
    b.subVectors(M.joints[j+1],pivot).normalize();
    const flex=smooth((.75-a.dot(b))/.62);
    if(flex<.001)continue;
    tangent.addVectors(a,b).normalize(); inside.subVectors(b,a).normalize();
    for(let k=0;k<curve.length;k+=2) {
      const i=curve[k],q=M.p[i],s=curve[k+1],t=Math.abs(s);
      v.subVectors(q,pivot);
      const r=v.dot(inside),along=v.dot(tangent);
      const w=flex*smooth((.021-t)/.011);
      const inner=w*smooth((r-.0008)/.005);
      if(inner>0) {
        q.addScaledVector(tangent,(s*.31-along)*inner);
        q.addScaledVector(inside,-.00135*inner*bell(s/.006));
        M.color[i]*=1-.23*inner*bell(s/.005);
      } else if (r<-.004) {
        q.addScaledVector(inside,-.00068*w*bell(s/.0068));
      }
    }
  }
}

function closest(q,joints,owner,result) {
  let dist=1;
  const begin=owner?5*owner+1:1;
  for(let j=begin;j<begin+3;j++) {
    axis.subVectors(joints[j+1],joints[j]);
    const u=clamp(v.subVectors(q,joints[j]).dot(axis)/Math.max(1e-8,axis.lengthSq()),0,1);
    pt.copy(joints[j]).addScaledVector(axis,u);
    const d=pt.distanceToSquared(q);
    if(d<dist) {result.copy(pt);dist=d;}
  }
  return Math.sqrt(dist);
}

function settle(M) {
  const P=M.p, J=M.joints;
  // Keep a small amount of projected area at thumb and finger saddles.
  // When adjacent digits have very different curls, the original two
  // rows of leather can otherwise invert where the branch takes off.
  for(const e of M.seams) {
    e.axis.copy(e.normal).applyQuaternion(M.rotations[e.i])
      .add(v.copy(e.normal).applyQuaternion(M.rotations[e.j]))
      .add(v.copy(e.normal).applyQuaternion(M.rotations[e.k])).normalize();
  }
  // Limit overstretch across the thumb saddle, and give neighbouring
  // fingers a shared contact plane when the grip brings them together.
  for(let pass=0;pass<3;pass++) {
    for(let i=0;i<M.count;i++)M.move[i].set(0,0,0);
    for(const e of M.edges) {
      const d=v.subVectors(P[e.j],P[e.i]), l=d.length();
      if(l>1e-8 && (l>e.len*1.36 || l<e.len*.62)) {
        const delta=(l-clamp(l,e.len*.62,e.len*1.36))*.155/l;
        M.move[e.i].addScaledVector(d,delta); M.move[e.j].addScaledVector(d,-delta);
      }
    }
    for(const e of M.seams) {
      const i=e.i,j=e.j,k=e.k,n=e.axis;
      const g=v.subVectors(P[j],P[i]).cross(u.subVectors(P[k],P[i])).dot(n);
      if(g<e.area*.28) {
        a.subVectors(P[j],P[k]).cross(n);
        b.subVectors(P[k],P[i]).cross(n);
        c.subVectors(P[i],P[j]).cross(n);
        const d=(e.area*.28-g)*.73/(a.lengthSq()+b.lengthSq()+c.lengthSq()+1e-10);
        M.move[i].addScaledVector(a,d);
        M.move[j].addScaledVector(b,d);
        M.move[k].addScaledVector(c,d);
      }
    }
    for(let i=0;i<M.count;i++) {
      const q=P[i].add(M.move[i]), owner=M.finger[i];
      if(owner<0)continue;
      const own=closest(q,J,owner,a);
      for(let other=0;other<5;other++) {
        if(other===owner || (owner && other && Math.abs(owner-other)>1))continue;
        const dist=closest(q,J,other,b);
        if (dist>.016 || a.distanceToSquared(b)<.00009) continue;
        const gap=dist-own+(owner===0?.0015:other===0?-.0015:0);
        const clearance=owner===0||other===0?.00165:.00072;
        if(gap<clearance) q.addScaledVector(c.subVectors(a,b).normalize(),Math.min(.002,(clearance-gap)*.39));
        if(pass===2) M.color[i]*=1-.37*smooth((.005-gap)/.005);
      }
    }
  }
}

function refine(M) {
  // One subdivision step with the interior rule attenuated on thin fingers.
  // Start on the welded cage to avoid cracks through a bent finger gusset.
  const P=M.p, N=M.n;
  for(let j=0;j<M.edges.length;j++) {
    const e=M.edges[j], q=P[M.count+j];
    q.addVectors(P[e.i],P[e.j]).multiplyScalar(.395).addScaledVector(P[e.w],.105).addScaledVector(P[e.k],.105);
    M.color[M.count+j]=(M.color[e.i]+M.color[e.j])*.5;
  }
  for(let i=0;i<M.count;i++) {
    const ring=M.near[i], t=M.move[i].set(0,0,0);
    for(const k of ring)t.add(P[k]);
    t.multiplyScalar(1/ring.length);
  }
  for(let i=0;i<M.count;i++)P[i].lerp(M.move[i],M.finger[i]>=0?.275:.335);
  // Recompute area-weighted normals after bending, padding and contact.
  for(let i=0;i<M.full;i++)N[i].set(0,0,0);
  for(let k=0;k<M.idx.length;k+=3) {
    const i=M.idx[k], j=M.idx[k+1], h=M.idx[k+2];
    v.subVectors(P[j],P[i]).cross(u.subVectors(P[h],P[i]));
    N[i].add(v);N[j].add(v);N[h].add(v);
  }
  for(let i=0;i<M.full;i++)N[i].normalize();
}

export function gloveShell(H,S,uv,mirror,dx,dy) {
  const M=cage ||= topology(H,uv,dx,dy);
  deform(M,H,S);settle(M);fold(M);refine(M);
  const pat=M.pattern[mirror?1:0], n=pat.weld.length;
  const p=new Float32Array(3*n), normal=new Float32Array(3*n), color=new Float32Array(3*n);
  for(let i=0;i<n;i++) {
    const k=pat.weld[i], v=M.p[k], m=M.n[k], shade=M.color[k], j=3*i;
    p[j]=mirror?-v.x:v.x;p[j+1]=v.y;p[j+2]=v.z;
    normal[j]=mirror?-m.x:m.x;normal[j+1]=m.y;normal[j+2]=m.z;
    color[j]=shade;color[j+1]=shade*.989;color[j+2]=shade*.969;
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(p,3));
  g.setAttribute('normal',new THREE.BufferAttribute(normal,3));
  g.setAttribute('color',new THREE.BufferAttribute(color,3));
  g.setAttribute('uv',new THREE.BufferAttribute(pat.uv,2));
  g.setIndex(new THREE.BufferAttribute(pat.idx,1));
  return g;
}
