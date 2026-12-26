// An air group owns its render resources. The campaign's environment probe,
// sprite quad, and textures used by other scenes must never be disposed here.
import { THREE as T, mulberry32 } from './core.js';
import { add, sub, unit, times, Y, TAU, LR } from './airframe-kit.js';

function texture(n, paint) {
  const data = new Uint8Array(n*n*4), rnd = mulberry32(202713);
  for (let i=0; i<n*n; i++) {
    const x=(i%n+.5)/n, y=(Math.floor(i/n)+.5)/n;
    const values=paint(x,y,rnd);
    for(let j=0;j<4;j++) data[4*i+j]=values[j];
  }
  const map=new T.DataTexture(data,n,n);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.generateMipmaps=true;
  map.magFilter=T.LinearFilter;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.needsUpdate=true;
  return map;
}

export function aircraftKit(){
  const owned=new Set(), own=item=>{owned.add(item);return item;};
  const spray=own(texture(128,(x,y,r)=>{
    const shade=215+32*r()+6*Math.sin(TAU*(5*x+y))*Math.sin(TAU*(x-2*y));
    return [shade,shade,shade,255];
  }));
  const glow=own(texture(64,(x,y)=>{
    const d=2*Math.hypot(x-.5,y-.5);
    return [255,255,255,255*Math.max(0,1-d)**2.5];
  }));
  const mist=own(texture(128,(x,y,r)=>{
    const d=2*Math.hypot(x-.5,y-.5);
    const t=4*Math.sin(23*x+15*y)*Math.sin(17*y-31*x);
    const n=.79+.09*Math.sin(18*x+9*y+t)+.07*Math.cos(37*y-12*x+t)+.05*r();
    return [255,255,255,255*n*Math.max(0,1-d*d)**1.6];
  }));
  glow.wrapS=glow.wrapT=mist.wrapS=mist.wrapT=T.ClampToEdgeWrapping;
  const steel=(roughness,metalness,extra={})=>own(new T.MeshStandardMaterial({
    vertexColors:true,roughness,metalness,...extra
  }));
  const basics=(extra={})=>own(new T.MeshBasicMaterial({vertexColors:true,...extra}));
  const mats={
    coat:steel(.58,.26,{map:spray}),metal:steel(.43,.47),rubber:steel(.82,.05),
    lit:basics({color:new T.Color(3.8,3.8,3.8)}),
    pane:steel(.14,.45,{transparent:true,opacity:.48,depthWrite:false,side:T.DoubleSide}),
    rotor:basics({transparent:true,opacity:.53,depthWrite:false,side:T.DoubleSide}),
    smear:basics({transparent:true,opacity:.13,depthWrite:false,side:T.DoubleSide}),
  };
  for(const key of ['pane','rotor','smear']) mats[key].forceSinglePass=true;
  mats.pane.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
      'float rimLight=pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),2.);'+
      'outgoingLight+=vec3(.25,.51,.65)*(.05+.74*rimLight);diffuseColor.a+=.45*rimLight;\n#include <opaque_fragment>');
  };
  mats.pane.customProgramCacheKey=()=> 'wing-canopy';
  function finish(skin,parent,shadow=false){
    const count=parent.children.length;
    skin.build(parent,mats,shadow);
    for(let i=count;i<parent.children.length;i++)own(parent.children[i].geometry);
    return parent;
  }
  function halo(parent,point,color,size,opacity=.85){
    const mat=own(new T.SpriteMaterial({
      map:glow,color,transparent:true,blending:T.AdditiveBlending,opacity,
      depthWrite:false,toneMapped:false
    }));
    const light=new T.Sprite(mat);
    light.position.fromArray(point);light.scale.setScalar(size);
    light.renderOrder=5;parent.add(light);return light;
  }
  function dispose(){
    for(const x of owned)x.dispose();
    owned.clear();
  }
  return {own,finish,halo,mats,spray,glow,mist,dispose};
}

// Elliptic airframe stations [z, centre height, half width, half height].
// Smooth transverse normals and independent dorsal / ventral panel colours.
export function shell(b,profile,top,belly,steps=18,x=0,key='coat') {
  let prev;
  for(let j=0;j<profile.length;j++){
    const [z,y,w,h]=profile[j],row=[];
    for(let i=0;i<=steps;i++){
      const a=TAU*i/steps,s=Math.sin(a),c=Math.cos(a);
      row.push([x+w*s,y+h*c,z]);
    }
    if(prev)for(let i=0;i<steps;i++){
      const normal=k=>{
        const a=TAU*k/steps;
        const nx=Math.sin(a)/w,ny=Math.cos(a)/h;
        const d=sub(row[k],prev[k]);
        return unit([nx,ny,-(nx*d[0]+ny*d[1])/d[2]]);
      };
      const ca=normal(i),cb=normal(i+1);
      const colors=Math.cos(TAU*(i+.5)/steps)<-.17?belly:top;
      b.quad(prev[i],prev[i+1],row[i+1],row[i],Array.isArray(colors)?colors[j-1]:colors,key,[ca,cb,cb,ca]);
    }
    prev=row;
  }
}

// Loft a swept, bevelled aerofoil at each span station [x, y, leading z, trailing z, half thickness].
export function foil(b,s,stations,top,underside,edge=0x647383,key='coat'){
  const seam=[[0,0],[.081,.78],[.31,1],[.77,.52],[1,.05],[1,-.16],[.38,-.68],[.08,-.59]];
  const rows=stations.map(([x,y,a,z,h])=>seam.map(([u,v])=>[s*x,y+h*v,a+(z-a)*u]));
  for(let j=1;j<rows.length;j++){
    const p=rows[j-1],q=rows[j];
    for(let i=0;i<p.length;i++){
      const next=(i+1)%p.length;
      b.quad(p[i],q[i],q[next],p[next],i===0||i===4||i===7?edge:i<4?top:underside,
        key,i<4?Y:i===4?[0,0,1]:[0,-1,0]);
    }
  }
  const out=rows[rows.length-1];
  for(let i=1;i<out.length-1;i++)b.patch([out[0],out[i],out[i+1]],edge,key,[s,0,0]);
}

export function fin(b,s,a,bottom,high,tip,thickness,color,cap=color){
  const p=[a,bottom,high,tip],u=[s*thickness,0,0];
  for(const d of LR)b.patch(p.map(pt=>add(pt,u,d)),color,'coat',times(u,d));
  for(let i=0;i<4;i++){
    const j=(i+1)%4;
    b.quad(add(p[i],u),add(p[i],u,-1),add(p[j],u,-1),add(p[j],u),i===2?cap:color,'coat',
      [[0,-1,0],[0,0,1],[0,1,0],[0,0,-1]][i]);
  }
}

// The two-digit group marking is geometry, legible without a font atlas.
export function stencil27(b,origin,right,up,size,color){
  const bar=(x,y,w,h)=>{
    const p=add(add(origin,right,x*size),up,y*size);
    b.card(p,times(right,w*size),times(up,h*size),color,'coat');
  };
  for(const y of [.442,0,-.442])bar(-.347,y,.536,.111);
  bar(-.134,.211,.112,.312);bar(-.56,-.211,.112,.312);
  bar(.339,.442,.582,.111);
  const p=(x,y)=>add(add(origin,right,x*size),up,y*size);
  b.quad(p(.063,-.497),p(.185,-.497),p(.633,.366),p(.511,.366),color);
}
