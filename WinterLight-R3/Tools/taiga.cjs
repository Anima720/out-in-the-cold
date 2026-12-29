'use strict';
// R2 content stays intact. Adapt the foliage generator and the existing
// off-screen render bridge in memory; neither branch consumes gameplay RNG.
const fs=require('node:fs'),path=require('node:path');
const text=rel=>fs.readFileSync(path.join(__dirname,'..',rel),'utf8').replace(/\r/g,'');
const source=file=>text('Origin/src/'+file);
const snippet=part=>text('Native/taiga-'+part+'.inc').trimEnd();
function piece(src,start,stop){
 const lo=src.indexOf(start),hi=src.indexOf(stop,lo+start.length);
 if(lo<0||hi<0||lo>=hi)throw Error('Missing R2 forest block '+start);
 return src.slice(lo,hi);
}
function edit(src,from,to){
 const pos=src.indexOf(from);
 if(pos<0||src.indexOf(from,pos+from.length)>=0)throw Error('Ambiguous R2 forest bridge '+from);
 return src.slice(0,pos)+to+src.slice(pos+from.length);
}
function install(patches){
 const add=(file,...rows)=>(patches[file]||=[]).push(...rows);
 const boreal=source('boreal.js'),trees=source('trees.js');
 add('boreal.js',
   [piece(boreal,'function bark(','export function boreal('),snippet('bark')+'\n\n'],
   [piece(boreal,'  function spray(','  const bottom=pine?'),snippet('branches')+'\n']
 );
 // Replace just the local R2 one-view atlas adapter, leaving unrelated
 // terrain and camera patches available to the rest of the renderer.
 const adapter=patches['trees.js']?.find(v=>v[0]==='  r.clear(); r.render(scene,cam);');
 if(!adapter||!adapter[1].includes('leafAtlas'))throw Error('Missing R2 atlas adapter');
 adapter[1]=snippet('bake');
 const shared=text('Godot/Shaders/taiga.gdshaderinc');
 add('trees.js',
   [piece(trees,'function sprayTexture()','// The same incident colours'),snippet('needles')+'\n\n'],
   [piece(trees,'  r.setRenderTarget(old);','  const mat=new THREE.MeshBasicMaterial({map:rt.texture'), ''],
   ['const canopyCommon=`','const canopyCommon=`\n'+shared],
   ['      uniform float uSnowT;',shared+'\n      uniform float uSnowT;'],
   [piece(trees,'      float wrap=max(0.,.32','      vFrost=vec3(np.y,seed,age);'),`      float age=clamp(position.y*.123,0.,1.);
      vForest=taigaLight(np,treeSun,treeSky,treeKey,edge,age,seed);
`],
   [piece(trees,'      vec2 ap=fwidth(vMapUv)','*vForest*vColor.r;')+'*vForest*vColor.r;',`      diffuseColor.a=taigaCoverage(diffuseColor.a,dFdx(vMapUv),dFdy(vMapUv));
      #include <alphatest_fragment>
      diffuseColor.rgb=taigaBough(diffuseColor,vForest,vFrost,vColor.rgb,uSnowT);`],
   ['color: 0x9a8f86, roughness: 1','color: 0xb8aca2, roughness: .951'],
   ['TREE.bark = new THREE.MeshStandardMaterial({ map: b.map,','TREE.bark = new THREE.MeshStandardMaterial({ vertexColors:true, map: b.map,'],
   ['    return {near,far:new PlantBatch(parent,parts,n,4)};',`    const distant=new PlantBatch(parent,parts,n,4);
    for(const batch of [near,distant])for(const m of batch.meshes)m._taigaTrees=true;
    return {near,far:distant};`]
 );
 // The three R2 projection planes retain their original angular placement.
 // The flight view reuses this atlas and has separate overhead infill.
 add('sortie-horizon.js',
   ['    uv.push(0,a,1,a,0,b,1,b);',`    const view=(k/4)%3;
    const uu=(view+1/256)/3,vv=(view+255/256)/3;
    uv.push(uu,a,vv,a,uu,b,vv,b);`],
   ['normal.push(.381*dx,.925,.381*dz);uv.push(u,(side+1)*.5);',
    'normal.push(.381*dx,.925,.381*dz);uv.push((.5+u*511+(i%2)*512)/1024,(.5+(side+1)*127.5+((i>>1)&1)*256)/512);']
 );
 // Resolve only the two visible skylines at triple azimuthal density.
 // Existing low and middle bands, camera-relative parallax, peaks and
 // longitude seams survive unchanged. Use the original noise, no new draws.
 add('alpine.js',
   ['const tau=Math.PI*2, positions=[],coords=[],indices=[];', 'const tau=Math.PI*2, positions=[],coords=[],indices=[],edgeRows=[];'],
   ['      for(let i=0;i<=count;++i) {',`      const cuts=j===layers?count*3:count;
      edgeRows.push([positions.length/3,cuts]);
      for(let i=0;i<=cuts;++i) {`],
   ['const a=i/count*tau;','const a=i/cuts*tau;'],
   ['        positions.push(radius*Math.cos(a),h,radius*Math.sin(a));',`        const cleft=cuts===count||!(i%3)?0:
          (.72*Math.sin(1041*a+1.73*ribs)+.41*Math.sin(863*a+.93*flank)+.26*Math.cos(1109*a+2.817*far))*(.92+.39*Math.abs(ribs));
        positions.push(radius*Math.cos(a),h+cleft,radius*Math.sin(a));`],
   ['coords.push(512*i/count,far);','coords.push(512*i/cuts,far);'],
   ['          indices.push(k,k+1,k+stride,k+1,k+stride+1,k+stride);',`          if(j===layers-1){
            const t=start+layers*stride+3*i;
            indices.push(k,k+1,t+1,k+1,t+2,t+1,k+1,t+3,t+2,k,t+1,t);
          }else indices.push(k,k+1,k+stride,k+1,k+stride+1,k+stride);`],
   ['  for(let i=0;i<normal.count;i+=stride){','  for(const [i,n] of edgeRows){'],
   ['normal,i+count','normal,i+n'],
   ['normal.setXYZ(i+count,','normal.setXYZ(i+n,']
 );
 add('foliage.js',
  ['export function prepareFoliage(camera,light){',`export function prepareFoliage(camera,light){
  // Match the off-screen inspection lens that Native/live.js substitutes
  // during QA. Eliminated entirely by the player build.
  if(typeof __WINTER_QA__!=='undefined'&&__WINTER_QA__&&window.fieldLens)camera=window.fieldLens;`],
  ['      mesh.count=index;mesh.visible=total>0;',`      mesh.count=index;mesh.visible=total>0;
      // The CPU suffix is still read for takeoff, occlusion and collision.
      // Submit the union of the existing eye and sunlight prefixes to Godot.
      if(mesh._taigaTrees)mesh._forestVisible=total;`]
 );
}
install.source=(file,src)=>{
 if(path.basename(file)!=='unpack.js'||path.basename(path.dirname(file))!=='Native')return src;
 src=edit(src,'  const color=o.instanceColor,n=o.count;',`  const color=o.instanceColor,n=o._forestVisible??o.count;
  const planted=o.material===TREE.mat||o.material?.map?.name==='Frosted spruce'||o.name==='Station spruce / crown infill';`);
 src=edit(src,'custom=!!cell||!!stamp||tire;','custom=!!cell||!!stamp||tire||planted;');
 src=edit(src,'   if(tire)output[d+base-4]=i+1;',`   if(planted){
     // The instance matrix is in its planting frame. Wait until this
     // matrix changes before recomputing seed, phase or crown habit.
     const x=src[k+12],z=src[k+14];
     const px=.137*x-Math.floor(.137*x),py=.213*z-Math.floor(.213*z),pz=.174*x-Math.floor(.174*x);
     const noise=px*(py+17.31)+py*(pz+17.31)+pz*(px+17.31);
     const habit=px*13.71+py*27.59+pz*5.48;
     output[d+base-4]=x*.137+z*.088;
     output[d+base-3]=noise-Math.floor(noise);
     output[d+base-2]=2*(habit-Math.floor(habit))-1;
     output[d+base-1]=1;
   }
   if(tire)output[d+base-4]=i+1;`);
 return src;
};
module.exports=install;
