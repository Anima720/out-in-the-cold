// Run with "node Tools/test_footing.cjs <qa folder name>" followed by
// "python Tools/gd.py <qa folder name> --script <absolute path to test_footing.gd>".
'use strict';
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const esbuild=require('../Origin/node_modules/esbuild'),out=path.resolve(__dirname,'../QA',process.argv[2]);
const moduleBody=esbuild.transformSync(fs.readFileSync(path.join(__dirname,'../Native/shadow-stream.js'),'utf8'),{format:'cjs'}).code;
const box={exports:{}};
new Function('module',moduleBody)(box);
const rows=[];
for(const [id,name,size,edge,capacity] of [[1,'Watch / ground contacts',4,2,112],[2,'Watch / cast silhouettes',3,6,24]]){
 const v=(edge+1)**2, n=capacity*v, stride=edge*edge*6;
 const attr=s=>({itemSize:s,count:n,array:new Float32Array(n*s)});
 const position=attr(3),detail=attr(size);
 const g={attributes:{position,[size===4?'shade':'address']:detail},index:{count:stride*capacity}};
 let last,round=0;
 for(const active of [1,7,5,2,capacity,3,capacity-1,1,1,9,2]){
  const live=active*v;
  position.updateRanges=[{start:0,count:live*3}];round++;
  for(let j=0;j<live*3;j++)position.array[j]=(j+round)*.25;
  for(let j=0;j<live*size;j++)detail.array[j]=-(j+round)*.125;
  const data={start:0,id,idx:0,count:stride*active,pos:position};
  let sent=false;
  const result=box.exports.footing(name,g,data,last,(type,m,raw)=>{
    sent=true;assert.equal(type,6);
    assert.equal(m.count,stride*active);
    const bytes=Buffer.from(raw.buffer);
    assert.equal(bytes.length,m.split+live*size*4);
    for(let i=0;i<m.split/4;i++)assert.equal(bytes.readFloatLE(i*4),i<live*3?position.array[i]:0);
    rows.push({m,bin:bytes.toString('base64'),n,live,size,round});
  });
  assert.equal(sent,!!last);assert.equal(result,last?-1:live);
  last=data;
 }
}
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'footing.json'),JSON.stringify(rows));
console.log('PASS dynamic shadow packets',rows.length);
