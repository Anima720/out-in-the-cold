// The shelter cast by a spruce can be wider than a player. Bake the ambient
// component from actual placements, independent of the directional shadow map.
// One RGBA8 lookup includes sky visibility, a snow-bank slope and needle litter.
import { THREE as T,clamp,mulberry32 } from './core.js';

const width=512,height=224,span=192;
const base=(128<<16)|(128<<8);
function field(a,b){
  const texture=new Uint8Array(width*height*4),u=width/span,v=height/(b-a);
  new Uint32Array(texture.buffer).fill(base);
  function shelter(x,d,rx,rz,amount,depth,debris){
    const px=width/2+x*u-.5,py=(d-a)*v-.5;
    const hx=rx*u,hy=rz*v;
    const i0=Math.max(0,Math.ceil(px-hx)),j0=Math.max(0,Math.ceil(py-hy));
    const i1=Math.min(width-1,Math.floor(px+hx)),j1=Math.min(height-1,Math.floor(py+hy));
    if(i0>i1||j0>j1)return;
    for(let j=j0;j<=j1;j++){
      // Fade to neutral at stream boundaries before the next map takes over.
      const dz=(py-j)/hy;
      const fade=Math.min(1,j*.31,(height-1-j)*.31);
      for(let i=i0;i<=i1;i++){
        const dx=(i-px)/hx,r2=dx*dx+dz*dz;
        if(r2>=1)continue;
        const k=(j*width+i)*4,t=1-r2;
        const m=fade*Math.min(1,i*.164,(width-1-i)*.164);
        const depression=t*t*m;
        const soil=t*depression;
        // Gentle ring of drifted snow just beyond the depressed centre.
        const grad=depth*(1.7-4.6*r2)*depression;
        texture[k]+=(255-texture[k])*amount*depression;
        texture[k+1]=clamp(texture[k+1]-dx*grad,0,255);
        texture[k+2]=clamp(texture[k+2]-dz*grad,0,255);
        texture[k+3]=Math.max(texture[k+3],soil*debris);
      }
    }
  }
  return {texture,shelter};
}

// Regrowth occurs at the edge of an existing group. Keep the main railway,
// gorge approaches and signal clearings free. A separate seed leaves the
// encounters, route and the existing matrices alone.
export function saplings(trees,seed,d0,d1,hill,blocked){
  const random=mulberry32(253+seed*17779),plant=trees[2],n0=trees[0].length,n1=trees[1].length;
  const taken=[];
  const seedling=(x,d,s,lean=0)=>{
    if(Math.abs(x)<14||d<d0+.61||d>d1-.61||blocked(x,d))return;
    for(const other of taken)if((other.x-x)**2+(other.d-d)**2<(other.s+s)**2*.89)return;
    taken.push({x,d,s});
    const q=new T.Quaternion().setFromEuler(new T.Euler(lean,random()*Math.PI*2,(random()-.5)*.116));
    const pos=new T.Vector3(x,hill(x,d)-.24*s,-d);
    plant.push(new T.Matrix4().compose(pos,q,new T.Vector3(s,s*(.884+.338*random()),s)));
  };
  for(let k=0;k<n0+n1;k++){
    const el=(k<n0?trees[0][k]:trees[1][k-n0]).elements;
    const x=el[12],d=-el[14];
    if(Math.abs(x)>162||random()>.47)continue;
    const n=1+Math.floor(random()*3.53);
    for(let j=0;j<n;j++){
      const a=random()*Math.PI*2,radius=2.15+random()*5.27;
      seedling(x+Math.cos(a)*radius,d+Math.sin(a)*radius,.246+random()*.542,(random()-.5)*.155);
    }
  }
  // A second, irregular line of trees on both slopes closes the large
  // white gaps in the distance without obscuring the playable lanes.
  for(const side of [-1,1])for(let j=0;j<6;j++){
    const x=side*(61+random()*97),d=d0+random()*(d1-d0),n=4+Math.floor(random()*7);
    for(let i=0;i<n;i++)seedling(x+random()*21-9,d+random()*27-13,.643+random()*1.35);
  }
}

export function snowShelter(d0,d1,trees,rocks,poleD,halt,hut){
  const {texture,shelter}=field(d0,d1);
  for(let i=0;i<trees.length;i++)for(const m of trees[i]){
    const e=m.elements,x=e[12],d=-e[14];
    if(Math.abs(x)>105)continue;
    const s=Math.hypot(e[0],e[1],e[2]),r=[3.8,3.51,3.12][i]*s;
    shelter(x-.34*s,d-.274*s,r,r*1.128,.415,36,49);
    shelter(x,d,s*1.279,s*1.328,.625,109,198);
  }
  for(const m of rocks){
    const e=m.elements,s=Math.hypot(e[0],e[1],e[2]);
    shelter(e[12],-e[14],s*1.891,s*1.712,.712,87,188);
  }
  for(const d of poleD)shelter(-9,d,1.12,1.175,.79,136,129);
  if(halt){
    shelter(11.25,d0+38,7.8,11.49,.742,71,175);
    for(let j=0;j<5;j++)shelter(4.81,d0+22+j*8,3.32,6.67,.677,26,117);
  }
  if(hut)shelter(8.093,d0+50,3.38,3.414,.839,34,85);
  return texture;
}

export function shadeTrackSnow(base,d0,d1,trees,rocks,poleD,halt,hut){
  const tex=new T.DataTexture(snowShelter(d0,d1,trees,rocks,poleD,halt,hut),width,height,T.RGBAFormat);
  tex.name='Taiga / ground contacts';
  tex.minFilter=tex.magFilter=T.LinearFilter;tex.needsUpdate=true;
  const material=base.clone();
  material.name='Taiga / snow and tree wells';
  material.onBeforeCompile=(sh,renderer)=>{
    base.onBeforeCompile(sh,renderer);
    sh.uniforms.taiga={value:tex};
    sh.uniforms.taigaView={value:new T.Vector3(d0,1/(d1-d0),1/span)};
    sh.fragmentShader='uniform sampler2D taiga;uniform vec3 taigaView;\n'+sh.fragmentShader
    .replace('#include <roughnessmap_fragment>',`
      vec4 stand=texture2D(taiga,vec2(vLP.x*taigaView.z+.5,(-vLP.z-taigaView.x)*taigaView.y));
      vec2 bowl=(stand.gb-128./255.)*.795;
      float mass=stand.r*(1.054+field.x*.139);
      diffuseColor.rgb*=1.-mass*vec3(.865,.793,.681);
      float grit=texture2D(snowField,vLP.xz*.079).g;
      diffuseColor.rgb*=1.-stand.a*smoothstep(.64,.833,grit)*vec3(.271,.331,.385);
      #include <roughnessmap_fragment>`)
    .replace('#include <lights_physical_fragment>',`
      normal=normalize(normal+mat3(viewMatrix)*vec3(bowl.x,0.,bowl.y));
      #include <lights_physical_fragment>`);
  };
  material.customProgramCacheKey=()=>base.customProgramCacheKey()+'-taiga';
  return {material,tex};
}
