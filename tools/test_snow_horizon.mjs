// The sweep keeps only the upper envelope. Compare with every individual
// sample, including a lower receiver under its own conifer.
import assert from 'node:assert/strict';
import { THREE as T, mulberry32 } from '../src/core.js';
import { elevationGrid,horizonField,horizonProfile } from '../src/snow-horizon.js';
import { lunarAtlas } from '../src/polar-light.js';
const rand=mulberry32(712);
let samples=0;
for(const n of [19,46,67,123]){
  const pitch=.426,ground=Float32Array.from({length:n*n},(_,k)=>Math.sin(k*.001)*5+rand()*.086);
  const peak=ground.map(h=>h+(rand()>.94?rand()*14:0));
  const out=new Uint8Array(4*n*n);
  for(const slope of [0,.245,.395/.78,.75]){
    horizonProfile(ground,peak,n,pitch,slope,out,0);
    for(let z=0;z<n;z++)for(let x=0;x<n;x++){
      // Independent brute-force integration on both bracketing rays.
      const x0=Math.ceil(z*slope),f=x0-z*slope;
      const trace=(offset)=>{
        const origin=x+x0+offset;
        const sample=(field,r)=>{
          const u=Math.min(n-1,Math.max(0,origin-r*slope)),i=Math.floor(u),a=i+n*r;
          return field[a]+(field[Math.min(i+1,n-1)+n*r]-field[a])*(u-i);
        };
        const bottom=sample(ground,z);
        let steep=Math.max(0,.45*(sample(peak,z)-bottom));
        for(let r=z-1;r>=0;r--){
          if(origin-Math.ceil(r*slope)>=n)break;
          const h=sample(peak,r),d=(z-r)*pitch*Math.hypot(1,slope);
          steep=Math.max(steep,(h-bottom)/d);
        }
        return Math.min(255,255*steep/1.35);
      };
      const want=Math.round(trace(0)*(1-f)+f*trace(-1)),k=x+z*n;
      assert.ok(Math.abs(want-out[k*4])<=1,[x,z,want,out[k*4]]);
      samples++;
    }
  }
}
// Even under a grazing sun, an oblique slope must be one continuous
// shade with no periodic stripes from integer ray offsets.
for(const bearing of [.245,.477,.753]){
  const n=256,out=new Uint8Array(n*n*4);
  const hill=Float32Array.from({length:n*n},(_,k)=>.633*(k%n)-.068*Math.floor(k/n));
  horizonProfile(hill,hill,n,1,bearing,out,0);
  const expected=Math.round(255*(.633*bearing+.068)/Math.hypot(bearing,1)/1.35);
  for(let r=2;r<n-2;r++)for(let x=2;x<58;x++)assert.ok(Math.abs(out[(r*n+x)*4]-expected)<=1);
}
const plane=new T.PlaneGeometry(220,220,30,30).rotateX(-Math.PI/2),p=plane.attributes.position;
for(let i=0;i<p.count;i++)p.setY(i,Math.sin(p.getX(i)*.2)*Math.cos(p.getZ(i)*.32));
const terrain=elevationGrid(plane,81,-40.5,-40.5,1);
const mesh=new T.Mesh(plane,new T.MeshBasicMaterial({side:T.DoubleSide}));
const ray=new T.Raycaster();
for(let i=0;i<101;i++){
  const x=Math.floor(rand()*81),z=Math.floor(rand()*81);
  ray.set(new T.Vector3(x-40,6,z-40),new T.Vector3(0,-1,0));
  const real=ray.intersectObject(mesh)[0].point.y;
  assert.ok(Math.abs(terrain[x+z*81]-real)<1e-5);
}
for(let i=0;i<p.count;i++)p.setY(i,0);
const trees=[[new T.Matrix4().makeTranslation(.125,-.3,.125)],[],[]];
const {texture}=horizonField(plane,trees,[],{span:128,size:512,z:0});
const value=(x,z,channel)=>texture.image.data[((Math.round(x*4)+256)+(Math.round(z*4)+256)*512)*4+channel]/255*1.35;
assert.ok(value(0,0,3)>.7 && value(5,0,3)<.26);
for(const [c,slope] of [[0,.75],[1,.395/.78],[2,.245]]){
  const d=9,dx=Math.round(d*slope*4)*.25;
  // A diagonal profile filters the sharp leader between neighbouring
  // crowns. Keep it within the top half-metre, and never above the tip.
  const projected=value(-dx,d,c)*Math.hypot(dx,d);
  assert.ok(projected>7.68&&projected<8.26);
  assert.equal(value(dx,-d,c),0);
  assert.equal(value(8,d,c),0);
}
const disk=lunarAtlas(),data=disk.image.data;
let lo=255,hi=0,sum=0;
for(let k=0;k<data.length;k+=4){
  lo=Math.min(lo,data[k]);hi=Math.max(hi,data[k]);sum+=data[k];
  assert.equal(data[k+3],255);
}
const mean=4*sum/data.length;
assert.ok(hi-lo>142 && mean>110 && mean<210);
assert.equal(lunarAtlas(),disk);
console.log('PASS snow horizon',samples,'brute-force visibility samples, 101 triangle elevations, three bearings and one cached lunar map');
