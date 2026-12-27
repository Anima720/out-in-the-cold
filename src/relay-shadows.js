// A single union of tapered penumbras per body. Project joints after IK,
// so moving feet, tucked elbows, the barrel and a surviving ballistic
// plate can all interrupt the same pool of light without dark overlaps.
import { G,THREE as T,clamp,smooth } from './core.js';
import { J } from './humans.js';

const capacity=24,cols=24,edge=6,vertices=(edge+1)**2,triangles=2*edge*edge;
const limbs=[
  [J.Hc,J.Hc,.175,.175],[J.Ne,J.P,.215,.177],[J.SL,J.SR,.144,.144],
  [J.HPL,J.HPR,.135,.135],
  [J.SL,J.EL,.103,.079],[J.EL,J.HL,.083,.061],
  [J.SR,J.ER,.103,.079],[J.ER,J.HR,.083,.061],
  [J.HPL,J.KL,.124,.09],[J.HPR,J.KR,.124,.09],
  [J.KL,J.AL,.094,.067],[J.KR,J.AR,.094,.067],
  [J.AL,J.TL,.077,.073],[J.AR,J.TR,.077,.073],
  [J.W0,J.W1,.079,.028]
];

function shadeMaterial(atlas){
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
    uniforms:{poseSheet:{value:atlas}},
    vertexShader:`
      attribute vec3 address;
      varying vec3 vFloor;
      varying vec3 vAddress;
      void main(){
        vAddress=address;
        vFloor=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform highp sampler2D poseSheet;
      varying vec3 vFloor;
      varying vec3 vAddress;
      vec4 readPoint(int n){
        return texelFetch(poseSheet,ivec2(n,int(vAddress.x+.5)),0);
      }
      float coverage(vec2 p,vec4 a,vec4 b,float ra,float rb){
        vec2 axis=b.xy-a.xy;
        float t=clamp(dot(p-a.xy,axis)/max(.00001,dot(axis,axis)),0.,1.);
        float width=mix(ra*a.z,rb*b.z,t);
        float d=length(p-(a.xy+t*axis))-width;
        float blur=mix(a.w,b.w,t)+.006;
        return 1.-smoothstep(-blur,blur,d);
      }
      float edgeSide(vec2 p,vec2 a,vec2 b){
        vec2 v=b-a;
        return dot(p-a,vec2(-v.y,v.x))*inversesqrt(max(.00001,dot(v,v)));
      }
      void main(){
        vec4 spill=readPoint(23);
        vec2 p=vFloor.xz;
        float rho=length((p-spill.xy)*spill.z);
        if(rho>=1.02)discard;
        float alpha=0.;
        ${Array.from({length:19},(_,j)=>'vec4 p'+j+'=readPoint('+j+');').join('\n')}
        ${limbs.map(([a,b,ra,rb])=>'alpha=max(alpha,coverage(p,p'+a+',p'+b+','+ra+','+rb+'));').join('\n')}
        if(vAddress.y>.5){
          vec2 a=readPoint(19).xy,b=readPoint(20).xy,c=readPoint(21).xy,d=readPoint(22).xy;
          vec4 side=vec4(edgeSide(p,a,b),edgeSide(p,b,c),edgeSide(p,c,d),edgeSide(p,d,a));
          float lo=min(min(side.x,side.y),min(side.z,side.w));
          float hi=max(max(side.x,side.y),max(side.z,side.w));
          alpha=max(alpha,smoothstep(-.052,.052,max(lo,-hi)));
        }
        float strength=spill.w*(1.-smoothstep(.49,1.02,rho))*vAddress.z;
        gl_FragColor=vec4(.007,.013,.025,alpha*strength);
      }`
  });
  material.name='Watch / projected penumbra';
  return material;
}

export function castRelayShadows(station,ground){
  const data=new Float32Array(capacity*cols*4);
  const atlas=new T.DataTexture(data,cols,capacity,T.RGBAFormat,T.FloatType);
  atlas.name='Watch / live joint sheet';atlas.needsUpdate=true;
  const stream=()=>new T.BufferAttribute(new Float32Array(capacity*vertices*3),3).setUsage(T.DynamicDrawUsage);
  const pos=stream(),address=stream(),index=[];
  for(let k=0;k<capacity;k++)for(let i=0;i<edge;i++)for(let j=0;j<edge;j++){
    const a=k*vertices+i*(edge+1)+j,b=a+edge+1;
    index.push(a,b,a+1,a+1,b,b+1);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',pos);geo.setAttribute('address',address);geo.setIndex(index);
  const mesh=new T.Mesh(geo,shadeMaterial(atlas));
  mesh.name='Watch / cast silhouettes';
  mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=-4;
  station.root.add(mesh);
  let used=0,minX,minZ,maxX,maxZ;
  const corner=new T.Vector3();
  function point(index,p,light,floor){
    const off=(used*cols+index)*4,height=light.y-floor;
    const rise=clamp(p.y-floor,0,height*.743);
    const zoom=height/(height-rise);
    const x=light.x+(p.x-light.x)*zoom,z=light.z+(p.z-light.z)*zoom;
    data[off]=x;data[off+1]=z;data[off+2]=zoom;
    data[off+3]=.017+.14*(zoom-1);
    const margin=.179*zoom+data[off+3];
    minX=Math.min(minX,x-margin);maxX=Math.max(maxX,x+margin);
    minZ=Math.min(minZ,z-margin);maxZ=Math.max(maxZ,z+margin);
  }
  function body(h,floor,deck,light,x,z,radius,strength){
    if(strength<.007||used>=capacity)return;
    minX=minZ=Infinity;maxX=maxZ=-Infinity;
    for(let j=0;j<=J.TR;j++){
      const p=h.j[j];
      if(!p)return;
      point(j,p,light,floor);
    }
    const shield=h.shield;
    const plate=!!(shield?.group?.visible&&shield.hp>0);
    if(plate)for(let i=0;i<4;i++){
      corner.copy(shield.group.position).addScaledVector(shield.right,(i===1||i===2) ? .336 : -.336);
      corner.y+=i<2?-.653:.653;
      point(19+i,corner,light,floor);
    }
    const k=(used*cols+23)*4;
    data[k]=x;data[k+1]=z;data[k+2]=1/radius;data[k+3]=strength;
    minX=Math.max(minX,x-radius*1.025);minZ=Math.max(minZ,z-radius*1.025);
    maxX=Math.min(maxX,x+radius*1.025);maxZ=Math.min(maxZ,z+radius*1.025);
    // The indoor and outdoor receivers meet at the door threshold.
    // A silhouette cannot travel through the wall and across the roof.
    if(deck){
      minX=Math.max(minX,-7.83);maxX=Math.min(maxX,7.83);
      minZ=Math.max(minZ,-4.85);maxZ=Math.min(maxZ,4.85);
    }else if(z>4.86)minZ=Math.max(minZ,4.91);
    else if(z< -4.86)maxZ=Math.min(maxZ,-4.91);
    if(maxX<=minX||maxZ<=minZ)return;
    let n=used*vertices;
    for(let v=0;v<=edge;v++)for(let u=0;u<=edge;u++,n++){
      const X=minX+(maxX-minX)*u/edge,Z=minZ+(maxZ-minZ)*v/edge;
      const level=deck?floor:ground(X,Z);
      pos.setXYZ(n,X,level+(deck?.003:-.0026),Z);
      address.setXYZ(n,used,plate?1:0,clamp(1.37-2.98*Math.abs(level-floor),0,1));
    }
    used++;
  }
  function place(h){
    const p=h.pos,dist=p.distanceToSquared(G.camera.position);
    if(dist>=46*46)return;
    const fade=smooth((46*46-dist)/1380);
    const deck=Math.abs(p.x)<7.89&&Math.abs(p.z)<4.904;
    const floor=deck?.15:ground(p.x,p.z);
    if(p.y-floor>.47||p.y-floor<-.42)return;
    if(deck){
      const lamp=station.lamp;
      if(!lamp?.intensity)return;
      const origin=lamp.position;
      if(p.x*p.x+p.z*p.z<41)body(h,floor,true,origin,origin.x,origin.z,6.33,.395*fade);
      return;
    }
    const grid=station.lampGrid;
    if(grid?.power.value)for(let i=0;i<grid.heads.length;i++){
      const bulb=grid.pools.value[i];
      if(!bulb.w)continue;
      const d2=(p.x-bulb.x)**2+(p.z-bulb.y)**2,r=bulb.z*1.26;
      if(d2>r*r*1.7)continue;
      const source=grid.heads[i][0];
      body(h,floor,false,source,bulb.x,bulb.y,r,.59*fade*smooth((1.7-d2/(r*r))/.72));
    }
    if(G.survival&&station.apron&&Math.abs(p.z)<10){
      // Only one pool at a threshold. Over the overlapping fringe
      // the two small front lamps are diffuse fill.
      for(const lamp of station.apron.group.children){
        if(!lamp.intensity||lamp.intensity<2)continue;
        const origin=lamp.position;
        const d2=(p.x-origin.x)**2+(p.z-origin.z)**2;
        const r=lamp.distance*.79;
        if(d2<r*r)body(h,floor,false,origin,origin.x,origin.z,r,.43*fade*smooth((1-d2/(r*r))*2.1));
      }
    }
  }
  return function refresh(active){
    used=0;
    if(active&&station.powered&&G.quality!=='low'){
      for(const h of G.humans){
        if(!h.pos||!h.j||!h.alive||h.hidden||h.removed||h.sit||h.firstPose)continue;
        place(h);
        if(used===capacity)break;
      }
    }
    mesh.visible=used>0;
    geo.setDrawRange(0,used*triangles*3);
    if(used){
      for(const a of [pos,address]){
        a.clearUpdateRanges();a.addUpdateRange(0,used*vertices*3);a.needsUpdate=true;
      }
      atlas.needsUpdate=true;
    }
  };
}
