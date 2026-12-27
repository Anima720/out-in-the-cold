// Wind-packed sacks in the three existing defensive positions. Build in
// local height space so the same snow line survives the uneven yard.
import { mulberry32 } from './core.js';
import { Builder,mat4 } from './geom.js';
import { M } from './mats.js';
import { clothFinish,fieldPattern,sackMarkings } from './relay-bags.js';

export function coverWorks(group,cols,ground){
  const canvas=M.burlap.clone();
  delete canvas.userData.indoor;
  canvas.name='Pithead / stitched earthworks';
  canvas.userData.snowCov=false;
  canvas.vertexColors=true;
  if(canvas.roughnessMap)clothFinish(canvas,sackMarkings(),true);
  const rng=mulberry32(8031);
  return (x,z,len,rows,alongZ)=>{
    const dx=alongZ?.3:len/2,dz=alongZ?len/2:.3;
    const g0=ground(x-dx,z-dz,x+dx,z+dz)-.06;
    const b=new Builder(),bag=fieldPattern(b);
    const n=Math.round(len/.57),pitch=len/n;
    for(let row=0;row<rows;row++){
      const odd=row%2,top=row===rows-1;
      let left=-len/2;
      for(let i=0;i<n+odd;i++){
        const w=i===n+odd-1?len/2-left:pitch*(odd&&i===0?.54:1);
        const a=left+.5*w,d=.047*(rng()-.5);
        const m=mat4(alongZ?d:a,.12+.24*row+.008*rng(),alongZ?a:d,
          .096*(rng()-.5),(alongZ?Math.PI/2:0)+.127*(rng()-.5),.081*(rng()-.5),
          w*.563,.155,.247);
        bag(m,top);left+=w;
      }
    }
    const [wall]=b.build({sacking:canvas},group);
    wall.position.set(x,g0,z);
    wall.name='Pithead / sandbags';
    cols.push([x-dx,g0-.06,z-dz,x+dx,g0+rows*.24+.05,z+dz,'soft']);
  };
}
