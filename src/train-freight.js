// Static meshes in the train's own coordinates. No extra scene nodes, collision
// shapes or per-frame lighting work. Vertex tint supplies soft occlusion where
// timber meets cargo and snow, including on presets without screen-space AO.
import { THREE as T, clamp, smooth } from './core.js';
import { block } from './industry.js';

const {abs,sin,cos,pow,PI}=Math;
function skin(b,material,g,sample,wrap=false){
  const p=g.attributes.position;
  const c=new T.BufferAttribute(new Float32Array(3*p.count),3);
  for(let i=0;i<p.count;i++){
    const [x,y,z,k=1]=sample(p.getX(i),p.getY(i),p.getZ(i),i);
    p.setXYZ(i,x,y,z);c.setXYZ(i,k,k,k);
  }
  g.setAttribute('color',c);g.computeVertexNormals();
  if(wrap){
    const uv=g.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*2,uv.getY(i)*1.82);
  }
  b.add(g,material,'keep',null,wrap?0:null);
}
function patch(b,material,n,m,sample){
  skin(b,material,new T.PlaneGeometry(1,1,n,m), (x,y,z,i)=>sample(x+.5,.5-y,i%(n+1),Math.floor(i/(n+1))));
}
function shade(x,z,c) {
  // Looser, shallower deposits on the wind-scoured centre planks.
  const edge=abs(x)/1.5;
  let k=1.17-.44*edge*edge+.065*cos(z*1.74-x*4)+.06*sin(z*4.41+x*2.8);
  const cargo=c.crates||(c.type==='rear'?[[-1.45,-.35,21.8,23.2]]:[[-1.45,-.5,-41.4,-40.2]]);
  for(const [x0,x1,z0,z1] of cargo){
    const d=Math.max(0,x0-x,x-x1,z0-z,z-z1);
    k*=.36+.64*smooth(d/.27);
  }
  if(c.type==='gun'){
    const r=Math.hypot(x,z+46.6);
    k*=.28+.72*smooth((r-.44)/.27);
    if(x<.6||z<-47.25)k*=.5+.5*smooth(abs(r-1.23)/.35);
  }
  return k;
}
export function timberDeck(b,c,y){
  const L=c.z1-c.z0,mid=(c.z0+c.z1)/2;
  b.boxC(0,y-.045,mid,3,.07,L-.028,'wood',0x8f7a5f,0,0,0,.008);
  const xs=[-1.5,-1.4,-1.12,-.72,-.51,-.41,-.28,0,.28,.41,.51,.72,1.12,1.4,1.5];
  const rows=[c.z0,c.z0+.05,c.z1-.05,c.z1];
  for(let z=c.z0+.47;z<c.z1-.3;z+=.61)rows.push(z);
  for(const [,,a,d] of c.crates||[])rows.push(a-.21,a,d,d+.21);
  if(c.type==='rear')rows.push(21.57,21.8,23.2,23.43);
  if(c.type==='gun')rows.push(-48.14,-47.75,-47.34,-47.1,-46.1,-45.83,-45.32,-45.05,-41.4,-40.2);
  rows.sort((a,d)=>a-d);
  const zs=rows.filter((z,i)=>!i||z-rows[i-1]>.025);
  patch(b,'wood',xs.length-1,zs.length-1,(u,v,i,j)=>{
    const x=xs[i],z=zs[j],border=i===0||i===xs.length-1||!j||j===zs.length-1;
    return [x,y-(border?.016:0),z,shade(x,z,c)*(border?.56:1)];
  });
  // Thin ragged ridges gather against the stanchions.
  for(let i=0;i<7;i++){
    const sz=c.z0+.9+i*(L-1.8)/6,side=i%2?1:-1;
    patch(b,'crust',4,7,(u,v,ix,iz)=>{
      const a=2*u-1,d=2*v-1,t=sin(13*v+i*5.9),bar=ix===0||ix===4||iz===0||iz===7;
      return [side*1.325+a*(.207+.024*t),y+(bar?-.013:(1-d*d)*(.043+.013*t)*(1-a*a)),
        sz+d*(.82+(i%3)*.133)+sin(5*u+i)*.05,.86+.12*t-.19*d*d];
    });
  }
}

// A tarpaulin hangs lower between the straps. Its hem and the snow ridge
// follow the same two pressure lines, so steel webbing reads through the drift.
export function cargoCover(b,cx,y,cz,w,h,d,tarp){
  const top=y+h;
  if(tarp){
    block(b,cx,top+.008,cz,w+.046,.065,d+.046,'tarp');
    for(let f=0;f<4;f++){
      const a=f*PI/2,s=sin(a),c=cos(a),width=(f%2?d:w)+.07,depth=(f%2?w:d)+.07;
      patch(b,'tarp',10,3,(u,v)=>{
        const q=(u-.5)*width,fold=sin(u*29+v*1.8+f*2.9)*.67+.33*sin(43*u-2.1*v);
        const tight=f%2?0:1-smooth((abs(abs(q)-w*.303)-.024)/.096);
        const r=depth/2+(1-tight)*sin(u*PI)*(.004+fold*.013+.016*v)-tight*.004;
        return [cx+c*q+s*r,top+.035-v*(h*.509+.017+fold*.036-.039*tight),
          cz-s*q+c*r,.82+.23*fold-.17*tight+.22*(1-v)];
      });
    }
  }
  const lid=top+(tarp?.042:0);
  patch(b,'crust',10,7,(u,v,i,j)=>{
    const x=(u-.5)*w,z=(v-.5)*d,gust=sin(11*u+7*v+cz)+.5*cos(16*v-7*u);
    const press=1-smooth((abs(abs(x)-w*.303)-.023)/.083);
    const edge=!i||i===10||!j||j===7;
    const height=cz>16&&abs(x)<.19&&abs(z)<.23?.076:.054+.023*gust-.044*press;
    return [cx+x*(.954+.029*sin(12*v+cz)),lid+(edge?-.012:Math.max(.004,height)),
      cz+z*(.925+.051*sin(11*u+cz)),.92-.23*press+.054*gust-(edge?.17:0)];
  });
}

const sack=new T.SphereGeometry(1,11,7);
const rounded=(v,k)=>Math.sign(v)*pow(abs(v),k);
export function barricade(b,y,z0){
  // Flatten the contact surfaces of the sacks. Align the long axis with
  // the rim, with staggered joints and a shorter run beside the footboard.
  for(const i of [0,1,2,3,4,5,8])for(const layer of [0,1]){
    const a=(i-4)*PI*.2125+(layer?(i===5?-.027:i===8?.036:.132):0);
    const s=sin(a),c=cos(a),x=1.24*s,z=z0-1.167*c;
    const tint=.83+.108*sin(i*5.8+layer*3);
    skin(b,'burlap',sack.clone(),(p,q,r)=>{
      const t=.408*rounded(q,.67);
      const pinch=1-.16*pow(abs(q),5);
      const w=.176*rounded(p,.68)*pinch;
      const h=.137*rounded(r,.56)*pinch;
      return [x+t*c-w*s,y+.119+layer*.227+h+t*.049*sin(i*1.61),z+t*s+w*c,
        (tint+.06*sin(24*p+q*9)+.056*cos(q*18))*(r>0?1:.63)*(layer?1:.76)];
    },true);
  }
}
