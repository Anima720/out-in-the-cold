// QA-only compatibility with original R2 test helpers. No listening debug port.
 if(qa&&o.uiHz!=null){
  if(o.uiHz>0){win.webContents.setFrameRate(o.uiHz);win.webContents.startPainting()}
  else win.webContents.stopPainting();
 }
 if(qa&&o.unit){
  const unit=o.unit;
  win.webContents.executeJavaScript(unit.expression,false).then(value=>{
   let reply;
   try{reply=JSON.stringify({unit:unit.i,value})}catch{reply=JSON.stringify({unit:unit.i})}
   packet(0,reply);
  },err=>packet(0,{unit:unit.i,failure:String(err.stack||err).slice(0,1100)}));
  return;
 }

