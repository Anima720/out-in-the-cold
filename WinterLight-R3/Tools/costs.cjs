// Optional CPU tracing only for the isolated QA runtime. Preserve the render and
// simulation call sequence. Slice names identify the code just completed.
module.exports=function costs(file,source){
 function mark(match,label,before=false){
  if(source.split(match).length!==2)throw Error('Timing hook '+file+' '+match);
  const sample="window.__wlMark('"+label+"');";
  source=source.replace(match,before?sample+match:match+sample);
 }
 if(file==='live.js'){
  source=source.replace('const workBegin=performance.now(),stepStart=Date.now();',`const workBegin=performance.now(),stepStart=Date.now();
  let at=workBegin;const marks=[];
  window.__wlMark=name=>{const next=performance.now(),dt=next-at;if(dt>=.6)marks.push([name,+(dt.toFixed(2))]);at=next;};`);
  mark('draw(workBegin);','end');
  mark('layers[which]=bank.capture(scene,camera,which,kind,extra);','traverse');
  mark('const camera=G.camera;','before camera',true);
  mark('const thermal=thermalActive();','prepare world');
  source=source.replace('stepStart,o.rx,o.orig];','stepStart,o.rx,o.orig,marks];');
 }
 if(file==='main.js'){
  mark('    updateDirector(dt, rdt);','director');
  mark('    if (G.lvl === 2) updateTrain(dt);','terrain');
  mark('      updateOrder(P,render);','player');
  mark('      updateCrowd(dt);','crowd');
  mark('      G.coldRoad.placeCamera(dt);','placement');
  mark('    updateHumans(dt);','people');
  mark('    if(!G.opening)ambience(dt);','effects');
  mark('  updateHUD(rdt);','HUD');
  mark('  T.dshk?.movement?.visibility(G.camera);','mount');
  mark('  updateListener(G.camera);','listener');
  mark('    if(report)report.presented=true;','secondary');
 }
 if(file==='ice-run.js'){
  mark('    r.step(\'chase\');','cut in',true);
  mark('    musicMode(\'turret\');','HUD in',true);
  mark('    musicMode(\'turret\');','music');
 }
 return source;
}

