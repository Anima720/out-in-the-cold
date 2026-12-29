'use strict';
// Same offline campaign and storage origin. Copy a closed copy of only this
// game's Local Storage. Never point two engines at a shared live directory.
const fs=require('node:fs'),path=require('node:path');
const allowed=/^(?:CURRENT|MANIFEST-\d+|\d+\.(?:ldb|sst|log))$/;
function directory(name){
 try{const d=fs.lstatSync(name);return d.isDirectory()&&!d.isSymbolicLink()}
 catch{return false}
}
function snapshot(source){
 const files=fs.readdirSync(source).filter(name=>allowed.test(name)).sort();
 if(!files.includes('CURRENT')||!files.some(n=>/^\d+\./.test(n)))throw Error('not a campaign store');
 let total=0;
 const all=files.map(name=>{
  const f=fs.lstatSync(path.join(source,name));
  total+=f.size;
  if(!f.isFile()||f.isSymbolicLink()||f.nlink!==1||total>32*1024*1024)throw Error('unexpected store');
  return [name,f.size,f.mtimeMs];
 });
 const current=fs.readFileSync(path.join(source,'CURRENT'),'utf8').trim();
 if(!/^MANIFEST-\d+$/.test(current)||!files.includes(current))throw Error('incomplete store');
 return all;
}
module.exports=function carry(logic){
 let tmp=null;
 try{
  const home=path.dirname(path.resolve(logic));
  if(path.basename(home)!=='OutInTheCold-GodotR3'||path.basename(logic)!=='Logic')return 'isolated profile';
  const old=path.join(path.dirname(home),'OutInTheCold-GodotR2');
  const base=path.join(logic,'Local Storage');
  const source=path.join(old,'Logic','Local Storage','leveldb');
  if(fs.existsSync(base))return 'existing local progress';
  if(!fs.existsSync(source))return 'new campaign';
  for(const p of [home,logic,old,path.dirname(path.dirname(source)),path.dirname(source),source]){
    if(!directory(p))return 'skipped redirected directory';
  }
  const before=snapshot(source);
  tmp=fs.mkdtempSync(path.join(logic,'.campaign-'));
  const target=path.join(tmp,'leveldb');
  fs.mkdirSync(target);
  for(const [name,size] of before){
   const here=path.join(target,name);
   fs.copyFileSync(path.join(source,name),here,fs.constants.COPYFILE_EXCL);
   if(fs.statSync(here).size!==size)throw Error('short copy');
  }
  if(JSON.stringify(before)!==JSON.stringify(snapshot(source)))throw Error('campaign in use');
  if(fs.existsSync(base))throw Error('already started');
  fs.renameSync(tmp,base);
  return 'copied local R2 campaign and preferences';
 }catch{
  // Clean only our own non-published staging files. Launching the game
  // must also work on a computer with a damaged or unavailable R2 save.
  if(tmp&&path.dirname(tmp)===path.resolve(logic)&&directory(tmp)){
   try{
    const dir=path.join(tmp,'leveldb');
    if(directory(dir)){
     for(const f of fs.readdirSync(dir))if(allowed.test(f))fs.unlinkSync(path.join(dir,f));
     fs.rmdirSync(dir);
    }
    fs.rmdirSync(tmp);
   }catch{}
  }
  return 'prior local copy unavailable';
 }
};
