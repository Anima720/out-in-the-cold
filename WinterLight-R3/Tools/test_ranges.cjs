// Exhaustive corner-by-corner comparison against the R2 draw ranges.
const path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),origin=path.join(root,'Origin');
const esbuild=require(path.join(origin,'node_modules/esbuild'));
const build=esbuild.buildSync({absWorkingDir:origin,stdin:{contents:`
 export {armBounds} from './src/arm-bounds.js';
 export {fieldGeometry} from './src/field-geometry.js';
 export {fieldRange} from '../Native/ranges.js';`,resolveDir:origin},bundle:true,platform:'node',target:'node20',format:'cjs',write:false});
const box={exports:{}};new Function('module','exports','require',build.outputFiles[0].text)(box,box.exports,require);
const {armBounds,fieldGeometry,fieldRange}=box.exports;
const keys=new Set(),count=[0,0,0],before=[0,0,0],after=[0,0,0];
const channels=[['position',0],['normal',1],['color',3],['uv',4],['part',5]];
for(const type of ['ak','pistol','rpg','svd','smg','saiga','pkm','m4','ak12']){
 for(const optic of ['','reddot','holo','x2'])for(const under of ['','gl','shotgun']){
  const fit=armBounds(type,{optic,under});
  if(keys.has(fit.id))continue;
  keys.add(fit.id);
  for(const [k,g] of fieldGeometry(fit).views.entries()){
   const {start,count:n}=g.drawRange,a=g.attributes;
   const raw=g.index.array,span={},maps=fieldRange(g,start,n,(slot,value)=>span[slot]=value);
   const ids=span[12];assert.equal(ids.length,n);assert.ok(maps>0);
   const seen=new Set();
   for(let j=0;j<n;j++){
    const index=ids[j],source=raw[start+j+[0,1,-1][j%3]];
    assert.ok(index>=0&&index<maps);
    seen.add(source);
    for(const [name,slot] of channels){
     const ch=a[name],out=span[slot],stride=out.length/maps;
     for(let c=0;c<ch.itemSize;c++)if(out[stride*index+c]!==Math.fround(ch.getComponent(source,c)))throw Error([fit.id,k,j,name,c]);
    }
    assert.equal(span[3][4*index+3],1);
    assert.equal(span[5][2*index+1],0);
   }
   assert.equal(maps,seen.size);
   count[k]+=n;before[k]+=56*a.position.count+n*4;after[k]+=Object.values(span).reduce((n,a)=>n+a.byteLength,0);
  }
 }
}
assert.ok(after[2]<before[2]&&after[1]<before[1]);
console.log('PASS profiles',keys.size,'corners',count,'previous bytes',before,'compact bytes',after);

