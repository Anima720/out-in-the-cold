// Local aircraft coordinates are metres, +X starboard, +Y up, -Z flight.
// Draw packets are assembled once (or cloned from the airframe cache). A
// separate packet is needed only when a part actually moves in flight.
import { THREE } from './core.js';
import { fleetFinish } from './fleet-finish.js';
import { canvasTex } from './geom.js';

export const TAU=Math.PI*2, LR=[-1,1], X=[1,0,0], Y=[0,1,0], Z=[0,0,1];
export const ink=0x141e24, seal=0x202a2e, rim=0x657177, nickel=0xb2bdba, amber=0xffaa32;
export const add=(a,b,t=1)=>[a[0]+t*b[0],a[1]+t*b[1],a[2]+t*b[2]];
export const sub=(a,b)=>add(a,b,-1);
export const times=(a,t)=>[a[0]*t,a[1]*t,a[2]*t];
export const mid=(a,b,t=.5)=>add(a,sub(b,a),t);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const unit=a=>times(a,1/(Math.sqrt(dot(a,a))||1));
function axes(n) {
  const u=unit(cross(Math.abs(n[1])<.92?Y:Z,n));
  return [u,cross(n,u)];
}
export function mount(parent,name,p=[0,0,0]) {
  const node=new THREE.Group();
  node.position.fromArray(p);node.name=name;parent.add(node);return node;
}
const colors=new Map();
function rgb(c) {
  let v=colors.get(c);
  if (!v) colors.set(c,v=new THREE.Color(c).toArray());
  return v;
}

// Oxidised, salt-speckled paint. Mips filter the small scuffs at flight
// distance. The combat airframes share the same texture and material set.
let enamel;
function paint() {
  return enamel ||= canvasTex(512,512,(ctx,w,h,rand)=>{
    const field=ctx.createImageData(w,h);
    for(let y=0,j=0;y<h;y++)for(let x=0;x<w;x++,j+=4){
      const q=.047*x+Math.cos(.061*y),s=.09*y+Math.sin(.068*x);
      const v=241+7*Math.sin(q)*Math.sin(s)+(rand()-.45)*22;
      field.data[j]=v;field.data[j+1]=v;field.data[j+2]=v;field.data[j+3]=255;
    }
    ctx.putImageData(field,0,0);
    for(let i=0;i<470;i++){
      const x=rand()*w,y=rand()*h,r=rand();
      ctx.strokeStyle=i%3?'#65543c34':'#353f5148';
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+r*12,y+(rand()-.5)*r*6);ctx.lineWidth=.4+rand();ctx.stroke();
    }
    for(let i=0;i<160;i++){
      const x=rand()*w,y=rand()*h;
      ctx.fillStyle='#42372623';ctx.fillRect(x,y,rand()*1.6,rand()*2);
    }
  });
}

// Transparent glass contains a trace of frozen spray against its seal.
// Blade visibility integrates the shutter arc, tapering out at both ends.
let glassMap,arcMap;
function condensation(){
  return glassMap ||= canvasTex(256,256,(g,w,h,r)=>{
    const im=g.createImageData(w,h),d=im.data;
    for(let j=0,i=0;j<h;j++)for(let k=0;k<w;k++,i+=4){
      const x=k/w,y=j/h,edge=Math.min(x,y,1-x,1-y);
      const ice=Math.exp(-edge*(18+4*Math.sin(41*x+53*y+3*Math.sin(x*88))))*(.172+r()*.89);
      const drip=(.5+.5*Math.cos(x*271+Math.sin(y*4)))**24;
      const tint=211+ice*36+drip*3;
      d[i]=tint*.82;d[i+1]=tint*.93;d[i+2]=tint;
      d[i+3]=96+ice*137+drip*9+(r()-.5)*12;
    }
    g.putImageData(im,0,0);
    for(let i=0;i<100;i++){
      const h=r(),x=r()*w,y=h*w,l=.35+r()*2.6;
      g.fillStyle='#cfecff56';g.fillRect(x,y,l,l*.7);
    }
  },{repeat:false});
}
function sweep(){
  return arcMap ||= canvasTex(128,64,(ctx,w,h)=>{
    const im=ctx.createImageData(w,h),d=im.data;
    for(let j=0,i=0;j<h;j++)for(let k=0;k<w;k++,i+=4){
      const t=(j+.5)/h,a=(k+.5)/w;
      d[i]=d[i+1]=d[i+2]=255;
      d[i+3]=Math.sin(a*Math.PI)**.93*(97+126*t);
    }
    ctx.putImageData(im,0,0);
  },{repeat:false});
}
let distemper;
function fieldPaint(){
  // Soft organic boundaries in projected aircraft coordinates. All of the
  // fixed panels and engine covers meet on the same pattern at their seams.
  return distemper ||= canvasTex(512,512,(ctx,w,h,r)=>{
    const im=ctx.createImageData(w,h),d=im.data;
    for(let j=0,i=0;j<h;j++)for(let k=0;k<w;k++,i+=4){
      const x=TAU*k/w,y=TAU*j/h;
      const q=x+.32*Math.sin(2*y-x),v=y+.23*Math.sin(3*x+y);
      const f=Math.sin(3*q+2*v)+Math.sin(q-4*v)+.62*Math.sin(4*q-v)+.26*Math.sin(6*x+7*y);
      const kh=Math.min(1,Math.max(0,8*(f-.58))),dk=Math.min(1,Math.max(0,7*(-.695-f)));
      const lit=230-59*dk+(r()-.5)*18+5*Math.sin(29*x+31*y);
      d[i]=lit+23*kh-16*dk;d[i+1]=lit-22*kh;d[i+2]=lit-52*kh+11*dk;d[i+3]=255;
    }
    ctx.putImageData(im,0,0);
    for(let i=0;i<520;i++){
      ctx.fillStyle=i%3?'#331b0f2a':'#d8cdc455';
      ctx.fillRect(r()*w,r()*h,r()*2.54,1);
    }
  });
}
let day, night;
export function finishes(rescue=false){
  if(rescue?night:day)return rescue?night:day;
  const sheet=(roughness,metalness,map)=>new THREE.MeshStandardMaterial({
    vertexColors:true,roughness,metalness,map,envMapIntensity:rescue?1.5:1
  });
  const coat=sheet(.66,.31,rescue?paint():fieldPaint()),metal=sheet(.48,.55,null);
  if(rescue) for(const mat of [coat,metal]){
    // Moon on the upper surfaces and the snow bouncing light up into
    // the belly. No extra scene-wide lamp or per-pixel noise function.
    mat.onBeforeCompile=sh=>{
      sh.vertexShader='varying vec3 airBounce;\n'+sh.vertexShader.replace('#include <beginnormal_vertex>',
        '#include <beginnormal_vertex>\n airBounce = vec3(.048,.075,.118)*(.44+.43*abs(normal.y)+.46*max(0.,-normal.x));');
      sh.fragmentShader='varying vec3 airBounce;\n'+sh.fragmentShader.replace('#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n totalEmissiveRadiance += airBounce * diffuseColor.rgb;');
    };
    mat.customProgramCacheKey=()=> 'polar-skin';
  }
  if(!rescue) for(const mat of [coat,metal]){
    // An upward-facing reflection gets cold skylight. A down-facing
    // panel picks up the pale snow, including under the tail and engine.
    mat.onBeforeCompile=sh=>{
      sh.fragmentShader=sh.fragmentShader.replace('#include <lights_fragment_end>',`
        #include <lights_fragment_end>
        vec3 outerN=inverseTransformDirection(normal,viewMatrix);
        float skyward=max(0.,outerN.y);
        float groundward=max(0.,-outerN.y);
        float edge=pow(clamp(1.-dot(normal,normalize(vViewPosition)),0.,1.),3.);
        totalEmissiveRadiance+=diffuseColor.rgb*(
          vec3(.21,.28,.37)*(.36+groundward*.83)+vec3(.23,.235,.25)*skyward);
        totalEmissiveRadiance+=vec3(.069,.095,.12)*edge*(.23+skyward);
      `);
    };
    mat.customProgramCacheKey=()=> 'weathered-flight-skin';
  }
  fleetFinish(coat);fleetFinish(metal);
  const pane=new THREE.MeshStandardMaterial({color:rescue?0x50616c:0x354b5b,map:condensation(),transparent:true,depthWrite:false,
    roughness:.16,metalness:.35,side:THREE.DoubleSide,envMapIntensity:rescue?4.1:2.8,opacity:rescue?.56:.827});
  pane.forceSinglePass=true;
  pane.onBeforeCompile=sh=>{
    sh.fragmentShader=sh.fragmentShader.replace('#include <opaque_fragment>',
      'float edge=pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),3.); vec3 skyRay=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix); outgoingLight+=vec3(.102,.163,.216)*(.17+edge)*smoothstep(-.22,.33,skyRay.y); outgoingLight+=vec3(.049,.097,.145)*(.16+.97*edge+1.18*max(0.,diffuseColor.a-.22)); diffuseColor.a=min(.96,diffuseColor.a+.38*edge);\n#include <opaque_fragment>');
  };
  pane.customProgramCacheKey=()=> 'polar-glass';
  const basic=(k=1,o={})=>new THREE.MeshBasicMaterial({vertexColors:true,color:new THREE.Color(k,k,k),...o});
  const m={
    coat,metal,pane,
    cabin:basic(rescue?.94:.58,{map:paint()}),
    lit:basic(rescue?3.3:1.72),
    cloth:basic(rescue?.74:.42,{map:paint()}),
    rotor:basic(rescue?.23:.70,{side:THREE.DoubleSide,transparent:true,depthWrite:false,opacity:.34}),
    smear:basic(rescue?.28:.8,{map:sweep(),side:THREE.DoubleSide,transparent:true,depthWrite:false,opacity:.29})
  };
  m.rotor.forceSinglePass=m.smear.forceSinglePass=true;
  if(rescue)night=m;else day=m;
  return m;
}

const square=[[0,0],[1,0],[1,1],[0,1]], orderA=[0,1,2,0,2,3], orderB=[0,2,1,0,3,2];
export class Skin {
  constructor(rescue=false,primary='coat') {
    this.rescue=rescue;this.primary=primary;this.parts=new Map();
  }
  // A patch can carry an outward direction to correct winding, or one
  // normal per corner for continuously curved shells across panel seams.
  patch(vertices,color,key=this.primary,out=null,uv=null) {
    const count=vertices.length;
    const a=vertices[0],face=unit(cross(sub(vertices[1],a),sub(vertices[2],a)));
    const varying=out&&Array.isArray(out[0]);
    const reverse=out&&dot(face,varying?out[0]:out)<0;
    const n=reverse?times(face,-1):face;
    const order=reverse?orderB:orderA;
    let batch=this.parts.get(key);
    if(!batch){
      batch={p:[],n:[],c:[],uv:[],index:[]};this.parts.set(key,batch);
    }
    const start=batch.p.length/3;
    const base=rgb(color),x=Math.abs(n[0]),y=Math.abs(n[1]),z=Math.abs(n[2]);
    const cabin=key==='cabin'||key==='cloth';
    for(let i=0;i<count;i++){
      const v=vertices[i],N=varying?out[i]:n;
      batch.p.push(v[0],v[1],v[2]);
      batch.n.push(N[0]*32767,N[1]*32767,N[2]*32767);
      if(cabin){
        // Local fill from the instrument panel and amber ceiling strip.
        const up=.5+.5*N[1],f=.46-.38*N[2]-.14*N[0];
        const k=this.rescue?up:.7*up;
        const fwd=this.rescue&&key==='cloth',bounced=fwd?Math.max(0,.028*N[1]-.112*N[2]):0;
        batch.c.push(
          Math.min(1,base[0]*(.14+.81*k+.06*f)+bounced*.032)*65535,
          Math.min(1,base[1]*(.099+.47*k+.45*f)+bounced*.146)*65535,
          Math.min(1,base[2]*(.121+.29*k+.53*f)+bounced*.20)*65535
        );
      }else batch.c.push(base[0]*65535,base[1]*65535,base[2]*65535);
      if(uv)batch.uv.push(uv[i][0],uv[i][1]);
      else if(key==='coat'&&!this.rescue)batch.uv.push(v[2]*.096+v[0]*.067,v[1]*.154-v[0]*.106);
      else batch.uv.push(.62*(x>z&&x>y?v[2]:v[0]),.62*(y>=x&&y>z?v[2]:v[1]));
    }
    for(let i=0;i<(count===4?6:3);i++)batch.index.push(start+order[i]);
    return this;
  }
  quad(a,b,c,d,color,key,out,uv) { return this.patch([a,b,c,d],color,key,out,uv); }
  // Centre and FULL spans. Useful for dials and printed panels on angled
  // surfaces. Positive V of a canvas texture is the top edge of the image.
  card(p,u,v,color,key,uv=square) {
    const a=add(add(p,u,-.5),v,-.5);
    return this.quad(a,add(a,u),add(add(a,u),v),add(a,v),color,key,null,uv);
  }
  box(p,size,color,key,rotation=null){
    let [u,v,w]=[X,Y,Z];
    if(rotation){
      const m=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rotation)).elements;
      u=m.slice(0,3);v=m.slice(4,7);w=m.slice(8,11);
    }
    const dirs=[u,v,w].map((e,i)=>times(e,size[i]));
    for(let i=0;i<3;i++)for(const s of LR)
      this.card(add(p,dirs[i],.5*s),times(dirs[(i+1)%3],s),dirs[(i+2)%3],color,key,null);
    return this;
  }
  tube(a,b,r,color,key,n=8,R=r,cap=true){
    const d=sub(b,a),axis=unit(d),[u,v]=axes(axis);
    if(dot(d,d)<1e-10)return this;
    const tilt=(r-R)/Math.sqrt(dot(d,d));
    let lastA,lastB,lastN;
    for(let i=0;i<=n;i++){
      const f=TAU*i/n,m=add(times(u,Math.cos(f)),v,Math.sin(f));
      const p=add(a,m,r),q=add(b,m,R),normal=tilt?unit(add(m,axis,tilt)):m;
      if(i){
        this.quad(lastA,p,q,lastB,color,key,[lastN,normal,normal,lastN]);
        if(cap){
          this.patch([lastA,a,p],color,key);
          this.patch([lastB,q,b],color,key);
        }
      }
      lastA=p;lastB=q;lastN=normal;
    }
    return this;
  }
  pipe(points,r,color,key,n=6) {
    // Parallel transport each cross section about the bend. A mitred joint
    // keeps a handrail or a cable closed even when it turns through 90°.
    let u,last,N;
    for(let i=0;i<points.length;i++){
      const p=points[i],lastEnd=i===points.length-1;
      const a=i?unit(sub(p,points[i-1])):unit(sub(points[1],p));
      const d=lastEnd?a:unit(sub(points[i+1],p));
      const axis=unit(add(a,d)),tilt=unit(sub(a,d));
      const k=Math.min(1.7,1/Math.max(.01,dot(axis,a)))-1;
      if(!u||Math.abs(dot(u,axis))>.994)u=axes(axis)[0];
      else u=unit(add(u,axis,-dot(u,axis)));
      const v=cross(axis,u),row=[],norm=[];
      for(let j=0;j<n;j++){
        const radial=add(times(u,Math.cos(TAU*j/n)),v,Math.sin(TAU*j/n));
        norm.push(radial);
        row.push(add(p,add(radial,tilt,k*dot(radial,tilt)),r));
      }
      for(let j=0;j<n;j++){
        const m=(j+1)%n;
        if(i)this.quad(last[j],last[m],row[m],row[j],color,key,[N[j],N[m],norm[m],norm[j]]);
        if(!i)this.patch([row[j],p,row[m]],color,key);
        if(lastEnd)this.patch([row[j],row[m],p],color,key);
      }
      last=row;N=norm;
    }
    return this;
  }
  // Softened rectangular covers and upholstered seat pads, with their
  // broad sides normal to Z. Chamfered borders carry the edge highlight.
  pad(p,size,r,c,key) {
    const w=size[0]*.5,h=size[1]*.5,d=size[2]*.5;
    r=Math.min(r,w*.84,h*.84);
    const curve=[[-1,0],[-.725,-.725],[0,-1]];
    const end=Math.min(d*.35,r*.34),path=(z,s)=>{
      const row=[];
      for(const [x,y] of [[1,1],[-1,1],[-1,-1],[1,-1]]){
        for(const [u,v] of x===y?curve:curve.slice().reverse())row.push(add(p,[x*(w-r-u*(r-s)),y*(h-r-v*(r-s)),z]));
      }
      return row;
    };
    const layers=[path(-d,end),path(-d+end,0),path(d-end,0),path(d,end)];
    for(let i=0;i<12;i++){
      const j=(i+1)%12;
      this.patch([add(p,Z,-d),layers[0][j],layers[0][i]],c,key);
      this.patch([add(p,Z,d),layers[3][i],layers[3][j]],c,key);
      for(let l=1;l<4;l++)this.quad(layers[l-1][i],layers[l-1][j],layers[l][j],layers[l][i],c,key);
    }
    return this;
  }
  // A profile is [axial position, radial width, optional depth]. Smooth
  // around the axis and faceted across each change of section.
  lathe(o,axis,profile,color,key,n=14,first=0,arc=TAU,curve=false) {
    const [u,v]=axes(axis);
    const rings=[],N=[];
    for(let i=0;i<=n;i++){
      const a=first+arc*i/n,x=Math.cos(a),y=Math.sin(a);
      const row=profile.map(([z,r,s=r])=>add(add(add(o,axis,z),u,r*x),v,s*y));
      rings.push(row);
      if(curve)N.push(profile.map(([z,r,s=r],j)=>{
        const t=sub(row[Math.min(row.length-1,j+1)],row[Math.max(j-1,0)]);
        const tangent=add(times(u,-s*y),v,r*x);
        return unit(cross(tangent,t));
      }));
      if(!i)continue;
      const last=rings[i-1];
      for(let j=1;j<row.length;j++){
        const a=last[j-1],b=row[j-1],c=row[j],d=last[j];
        const n0=unit(cross(sub(b,a),sub(d,a)));
        // Rotate the middle normal half a segment to each edge.
        const r=cross(axis,n0),q=Math.tan(arc/(2*n));
        const na=unit(add(n0,r,-q)),nb=unit(add(n0,r,q));
        const paint=Array.isArray(color)?color[j-1]:color;
        if(profile[j-1][1]<1e-5)this.patch([a,c,d],paint,key);
        else if(profile[j][1]<1e-5)this.patch([a,b,c],paint,key);
        else this.quad(a,b,c,d,paint,key,curve?[N[i-1][j-1],N[i][j-1],N[i][j],N[i-1][j]]:[na,nb,nb,na]);
      }
    }
    return this;
  }
  ring(p,axis,R,r,c,k,n=12,m=4) {
    const prof=[];
    for(let i=0;i<=m;i++){const t=TAU*i/m;prof.push([r*Math.sin(t),R+r*Math.cos(t)]);}
    return this.lathe(p,axis,prof,c,k,n);
  }
  ball(p,r,c,key,n=10,m=6) {
    const [w,h,d]=Array.isArray(r)?r:[r,r,r];
    let prev,prevN;
    for(let j=0;j<=m;j++){
      const t=Math.PI*(j/m-.5),y=Math.sin(t),f=Math.cos(t),row=[],normals=[];
      for(let i=0;i<=n;i++){
        const a=TAU*i/n,x=f*Math.sin(a),z=f*Math.cos(a);
        row.push([p[0]+x*w,p[1]+y*h,p[2]+z*d]);normals.push(unit([x/w,y/h,z/d]));
        if(!i||!j)continue;
        const a0=prev[i-1],a1=prev[i],b1=row[i],b0=row[i-1];
        if(j===1)this.patch([a0,b1,b0],c,key,[prevN[i-1],normals[i],normals[i-1]]);
        else if(j===m)this.patch([a0,a1,b1],c,key,[prevN[i-1],prevN[i],normals[i]]);
        else this.quad(a0,a1,b1,b0,c,key,[prevN[i-1],prevN[i],normals[i],normals[i-1]]);
      }
      prev=row;prevN=normals;
    }
    return this;
  }
  build(group,materials=finishes(this.rescue),shadows=!this.rescue) {
    for(const [key,parts] of this.parts){
      const g=new THREE.BufferGeometry();
      g.setIndex(parts.index);
      // Preserve the full local positions and UVs, and use normalized
      // shorts for directions and linear colours, including dark textiles.
      g.setAttribute('position',new THREE.Float32BufferAttribute(parts.p,3));
      g.setAttribute('uv',new THREE.Float32BufferAttribute(parts.uv,2));
      g.setAttribute('normal',new THREE.Int16BufferAttribute(parts.n,3,true));
      g.setAttribute('color',new THREE.Uint16BufferAttribute(parts.c,3,true));
      g.computeBoundingSphere();
      if(!materials[key])throw new Error('Missing aircraft finish '+key);
      const mesh=new THREE.Mesh(g,materials[key]);
      mesh.name=key;
      mesh.castShadow=shadows&&key==='coat';mesh.receiveShadow=shadows&&(mesh.castShadow||key==='metal');
      if(key==='pane')mesh.renderOrder=1;
      group.add(mesh);
    }
    this.parts.clear();return group;
  }
}
