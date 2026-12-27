// Short-range ambient contact on the snow and station floor. The deeper
// directional shadow remains the renderer's job. One draw covers the whole
// skirmish, including the preset without a shadow map.
import { G,THREE as T,clamp } from './core.js';
import { J } from './humans.js';

const capacity=112,vertices=9,indices=24;
export function groundContacts(parent,ground){
  const geometry=new T.BufferGeometry();
  const pos=new T.BufferAttribute(new Float32Array(capacity*vertices*3),3).setUsage(T.DynamicDrawUsage);
  const shade=new T.BufferAttribute(new Float32Array(capacity*vertices*4),4).setUsage(T.DynamicDrawUsage);
  const index=[];
  for(let n=0;n<capacity;n++)for(let j=0;j<2;j++)for(let i=0;i<2;i++){
    const k=n*vertices+j*3+i;
    index.push(k,k+3,k+1,k+3,k+4,k+1);
  }
  geometry.setAttribute('position',pos);geometry.setAttribute('shade',shade);
  geometry.setIndex(index);
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
    vertexShader:`
      attribute vec4 shade; varying vec4 vContact;
      void main(){
        vContact=shade;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec4 vContact;
      void main(){
        vec2 uv=abs(vContact.xy);
        float r=mix(dot(uv,uv),max(uv.x,uv.y),vContact.w);
        float fade=1.-smoothstep(.018+.31*vContact.w,1.,r);
        gl_FragColor=vec4(.007,.013,.024,vContact.z*fade*fade);
      }`
  });
  const mesh=new T.Mesh(geometry,material);
  mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=-3;
  mesh.name='Watch / ground contacts';parent.add(mesh);
  let used=0;
  function mark(x,z,deck,rx,rz,tx,tz,density,box=0){
    if(used>=capacity||density<.012)return;
    let n=used++*vertices;
    const floor=deck||ground(x,z);
    for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++,n++){
      const u=x+i*rx*tz+j*rz*tx,v=z-i*rx*tx+j*rz*tz;
      const level=deck||ground(u,v);
      // Never project a strip of shade up a cliff or a trench wall.
      const k=clamp(1.45-Math.abs(level-floor)*2.72,0,1);
      pos.setXYZ(n,u,level+(deck?.004:-.003),v);
      shade.setXYZW(n,i,j,density*k,box);
    }
  }
  function boot(a,t,deck,weight){
    if(!a||!t)return;
    const x=.6*a.x+.4*t.x,z=.6*a.z+.4*t.z;
    const height=Math.min(t.y,a.y-.04)-(deck||ground(x,z));
    if(height>.29||height<-.17)return;
    const dx=t.x-a.x,dz=t.z-a.z,len=Math.hypot(dx,dz);
    if(len<.025)return;
    const speed=clamp((.295-height)*4.7,0,1);
    mark(x,z,deck,.183,.274,dx/len,dz/len,.46*speed*weight);
  }
  return function refresh(run){
    used=0;
    if(run){
      const eye=G.camera.position;
      for(const h of G.humans){
        if(!h.pos||!h.j||h.hidden||h.removed||h.sit||h.firstPose)continue;
        const p=h.pos,d2=eye.distanceToSquared(p);
        if(d2>47*47)continue;
        const onSlab=Math.abs(p.x)<8.21&&Math.abs(p.z)<5.21;
        const floor=onSlab?(p.y>3?4.3:.15):0;
        const lift=p.y-(floor||ground(p.x,p.z));
        if(lift>.21||lift<-.26)continue;
        const strength=clamp((2209-d2)/1326,0,1);
        if(h.alive)mark(p.x,p.z,floor,.48,.61,0,1,.176*strength);
        if(d2<24*24){
          boot(h.j[J.AL],h.j[J.TL],floor,strength);
          boot(h.j[J.AR],h.j[J.TR],floor,strength);
        }
      }
      for(const items of [run.covers,run.sentries])for(const c of items||[]){
        if(c.dead||!c.box?.enabled||eye.distanceToSquared(c.pos)>48*48)continue;
        const {min,max}=c.box;
        mark(c.pos.x,c.pos.z,c.pos.y>3?4.3:0,(max.x-min.x)/2+.38,(max.z-min.z)/2+.38,0,1,.46,1);
      }
      const hardware=run.facility;
      if(hardware?.rig&&!hardware.disposed){
        const {rig,units}=hardware;
        const {x,z}=rig.pos;
        for(const side of [-1,1])mark(x+2.21*side,z,0,.445,.489,0,1,.54,1);
        if(rig.box.enabled){
          const h=clamp(rig.box.min.y-ground(x,z),0,3);
          mark(x,z,0,2.04+h*.32,.77+h*.34,0,1,.57/(1+h*1.6),1);
        }
        const j=units.jammer;
        if(j.active&&!j.broken)mark(j.pos.x,j.pos.z,0,1.027,.82,0,1,.59,1);
      }
    }
    mesh.visible=used>0;
    geometry.setDrawRange(0,used*indices);
    if(used)for(const attr of [pos,shade]){
      attr.clearUpdateRanges();attr.addUpdateRange(0,used*vertices*attr.itemSize);attr.needsUpdate=true;
    }
  };
}
