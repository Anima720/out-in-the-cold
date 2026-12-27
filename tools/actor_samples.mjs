// Enumerate the bind meshes using the same constructors as the game. No
// renderer or texture decode is needed for the local visibility pass.
import { readFileSync } from 'node:fs';
import { AV,initAvatars } from '../src/avatars.js';
import { fineKit } from '../src/soldier-trim.js';
import { soldierKit } from '../src/soldier-kit.js';
import { workLayer } from '../src/worker-face.js';
import { rescueGear } from '../src/rescue-gear.js';
import { shapeKey } from '../src/actor-shade.js';

export function actorSamples(){
  const table=new Map();
  globalThis.Image=class {};
  globalThis.window={__AV:{}};
  for(const name of ['mm01','mm03','mm04','jugg','kras','price','yuri']){
    window.__AV[name]={mesh:readFileSync(new URL('../assets/avatars/'+name+'.json',import.meta.url),'utf8')};
  }
  if(!initAvatars())throw Error('Missing actors');
  function record(model,g,body=null){
    const id=shapeKey(model.name,g);
    if(!table.has(id))table.set(id,{id,g,body});
  }
  for(const m of Object.values(AV.models))record(m,m.g);
  for(const name of ['mm01','mm03','mm04','jugg','price','yuri']){
    const m=AV.models[name],sets=[];
    if(name.startsWith('mm'))sets.push(['us'],['ru','watch'],['us','watch']);
    if(name==='mm01')sets.push(['us','gaiter']);
    if(name==='mm04')sets.push(['gr','shemagh']);
    if(name==='jugg')sets.push(['jg','watch']);
    if(name==='price')sets.push(['pr','beanie']);
    if(name==='yuri')sets.push(['yu','ushanka']);
    for(const [side,style] of sets){
      const g=soldierKit(m,side,style);
      record(m,g,m.g);
      record(m,fineKit(m,side,style),[m.g,g]);
    }
  }
  for(const [name,operator,rescuer] of [['mm01',false,true],['mm03',false,false],['mm04',true,false]]){
    const m=AV.models[name],body=workLayer(m,operator);
    record(m,body);
    record(m,rescueGear(m,operator,rescuer),body);
  }
  return table;
}
