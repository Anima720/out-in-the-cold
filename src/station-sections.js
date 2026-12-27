// Preserve material batching. Each destructible section remembers only the
// vertex ranges it owns in the finished mesh. Allocate a backup on the
// first hit, upload only those ranges and put the exact vertices back on exit.
export function section(builder,record){
  const start=new Map();
  for(const [key,list] of builder.parts)start.set(key,list.length);
  return ()=>{
    for(const [key,list] of builder.parts){
      for(let i=start.get(key)||0;i<list.length;i++)list[i].section=record;
    }
  };
}
export function bindSections(builder,meshes){
  let mesh=0;
  for(const [key,parts] of builder.parts){
    if(!parts.length)continue;
    const position=meshes[mesh++].geometry.attributes.position;
    let offset=0;
    for(const part of parts){
      const size=part.attributes.position.array.length,record=part.section;
      if(record){
        const list=record.ranges??=[];
        const last=list.at(-1);
        if(last&&last.position===position&&last.offset+last.size===offset)last.size+=size;
        else list.push({key,position,offset,size});
      }
      offset+=size;
    }
  }
  return meshes;
}
export function deform(record,move){
  for(const r of record.ranges){
    const {key,position,offset,size}=r,arr=position.array;
    r.backup??=arr.slice(offset,offset+size);
    for(let i=0;i<size;i+=3)move(arr,i+offset,r.backup[i],r.backup[i+1],r.backup[i+2],key);
    position.addUpdateRange(offset,size);
    position.needsUpdate=true;
  }
}
export function restoreSection(record){
  for(const r of record.ranges){
    if(!r.backup)continue;
    r.position.array.set(r.backup,r.offset);
    r.position.addUpdateRange(r.offset,r.size);
    r.position.needsUpdate=true;
    r.backup=null;
  }
}
