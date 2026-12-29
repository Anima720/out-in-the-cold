// Display hooks are appended after the sealed R2 source is read. The existing
// bundle builder verifies that every insertion matches its target exactly once.
module.exports=function motorpool(patches){
  function add(file,items){(patches[file]??=[]).push(...items);}
  const mount=(path,names,marker)=>[marker,"import { "+names+" } from '../../Native/"+path+".js';\n"+marker];
  add('motor-vehicles.js',[
    mount('motorpool','roadFinish','export function roadRig(kind) {'),
    ["  shadeFleet(group,suv?'suv':parked?'mine':'truck');","  shadeFleet(group,suv?'suv':parked?'mine':'truck');\n  roadFinish(rig,kind);"]
  ]);
  add('road-truck.js',[
    mount('motorpool','beam,riverFinish','function headlamps(group,body,owned){'),
    [/  build\(body,'headlamp haze',15,18,\(s,u,v\)=>\{[\s\S]*?\n  \}\);/,"  build(body,'headlamp haze',15,38,beam);"],
    ["  headlamps(group,body,owned);","  headlamps(group,body,owned);\n  riverFinish(body);"]
  ]);
  add('fleet-shade.js',[
    // Only R2 geometry carries a valid baked fleet lookup. New parts have their
    // own ambient grading and must never consume a matching legacy hash.
    ["if(m.name==='vehicle label'||o.name==='id')return;","if(m.userData?.motorStock||m.name==='vehicle label'||o.name==='id')return;"]
  ]);
  add('motor-kit.js',[
    mount('motor-metal','isolated as motorID','export function darken(rig) {'),
    // One shared extra material on a wreck. Material.clone also draws a UUID.
    ['const m=scorched(o.material,.2);m.roughness=.96;',
     'const m=o.material.userData?.motorStock?motorID(()=>scorched(o.material,.2)):scorched(o.material,.2);m.roughness=.96;']
  ]);
  add('train.js',[
    mount('motor-rail','trainFinish','export function buildTrain(scenery=false) {'),
    ['  T.wheels.add(T.batch);','  T.wheels.add(T.batch);\n  trainFinish(T.cars,T.cab,scenery);']
  ]);
};
