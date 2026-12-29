'use strict';
// The desktop renderer is Godot. This process runs the original simulation,
// soundtrack, authored DOM layout and Canvas2D HUD in an isolated document.
// Geometry is sent independently of the alpha interface layer.
const {app,BrowserWindow,Menu,protocol,session,ipcMain}=require('electron');
const net=require('node:net'),path=require('node:path'),fs=require('node:fs'),{Worker}=require('node:worker_threads');
const opt=k=>app.commandLine.getSwitchValue(k);
const wire=+opt('wl-wire'),key=opt('wl-key');
const token=opt('wl-token'),port=+opt('wl-port'),data=opt('wl-data');
if(!/^[a-f0-9]{32}$/.test(token)||!wire||!/^[0-9a-f]{36}$/.test(key)||!port||!path.isAbsolute(data)){app.exit(2);throw Error('Start Winter Light using Godot.');}
fs.mkdirSync(data,{recursive:true});
const carried=require('./carry.cjs')(data);
app.setPath('userData',data);
const qa=opt('wl-qa')==='1'&&process.env.WINTER_QA;
app.commandLine.appendSwitch('force-device-scale-factor','1');
app.commandLine.appendSwitch('autoplay-policy','no-user-gesture-required');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-background-networking');
app.commandLine.appendSwitch('force_high_performance_gpu');
app.commandLine.appendSwitch('disable-component-update');
if(qa)app.commandLine.appendSwitch('mute-audio');
const home='cold://game/index.html';
protocol.registerSchemesAsPrivileged([{scheme:'cold',privileges:{standard:true, secure:true, supportFetchAPI:true}}]);
let win, stopping=false, text='',lastSignal=Date.now(), pendingPaint=null,paintBusy=false,needFull=true;
const sock=new net.Socket({allowHalfOpen:false});sock.setNoDelay(true);
function log(...args){try{fs.appendFileSync(path.join(data,'runtime.log'),new Date().toISOString()+' '+args.join(' ')+'\n');}catch{}}
function packet(kind,m,bin){
 if(stopping||sock.destroyed)return;
 const j=Buffer.from(typeof m==='string'?m:JSON.stringify(m));
 const h=Buffer.allocUnsafe(12+j.length);
 h.writeUInt32LE(8+j.length+(bin?.byteLength||0));h.writeUInt32LE(kind,4);h.writeUInt32LE(j.length,8);j.copy(h,12);
 sock.write(h);if(bin?.byteLength)sock.write(bin);
}
function stop(){
 if(stopping)return;
 stopping=true;
 worker?.terminate();
 try{if(win&&!win.isDestroyed())win.webContents.session.flushStorageData()}catch(e){log('Storage',String(e))}
 try{sock.end();if(win&&!win.isDestroyed())win.destroy()}catch{}
 app.quit();
}
function fail(e){const message=String(e?.stack??e);log('ERROR',message);packet(0,{error:message.slice(0,2048)});setTimeout(stop,450)}
process.on('uncaughtException',fail);process.on('unhandledRejection',fail);
sock.on('error',stop);sock.on('close',stop);
setInterval(()=>{if(Date.now()-lastSignal>75000)stop()},3000).unref();
let worker;
function startPanels(){
 worker=new Worker(path.join(__dirname,'panels.cjs'));
 worker.on('error',fail);
 worker.on('message',out=>{
   if(stopping)return;
   if(out)packet(4,out.meta,out.bin);
   paintBusy=false;
   if(pendingPaint){const p=pendingPaint;pendingPaint=null;sendUI(...p)}
 });
}
const {PaintSurface}=require('./panels.cjs');
const surface=new PaintSurface();
function sendUI(image,r,size,reset){
 const [w,h]=size;
 const bytes=surface.copy(image.getBitmap(),w,h,r);
 if(!bytes){needFull=true;return}
 paintBusy=true;
 worker.postMessage({...r,reset,size,bytes});
}
function paint(ev,dirty,image){
 if(stopping||image.isEmpty())return;
 const {width:w,height:h}=image.getSize();
 if(w<32||h<32||w>8192||h>8192)return;
 let reset=needFull;
 let r=needFull?{x:0,y:0,width:w,height:h}:dirty;needFull=false;
 if(r.width<1||r.height<1||r.x<0||r.y<0||r.x+r.width>w||r.y+r.height>h)r={x:0,y:0,width:w,height:h};
 if(paintBusy){
  if(pendingPaint){
   const prev=pendingPaint[1];reset=reset||pendingPaint[3];
   if(w!==pendingPaint[2][0]||h!==pendingPaint[2][1])r={x:0,y:0,width:w,height:h};
   else {const x=Math.min(prev.x,r.x),y=Math.min(prev.y,r.y);r={x,y,width:Math.max(prev.x+prev.width,r.x+r.width)-x,height:Math.max(prev.y+prev.height,r.y+r.height)-y}}
  }
  pendingPaint=[image,r,[w,h],reset];return
 }
 sendUI(image,r,[w,h],reset);
}
function incoming(o){
 if(o.quit)return stop();
 if(!win||win.isDestroyed())return;
 if(o.size){
  needFull=true;win.setContentSize(o.size[0],o.size[1],false);win.webContents.invalidate();
 }
 if(o.fresh){needFull=true;win.webContents.invalidate()}
 if(o.input)for(const e of o.input)win.webContents.sendInputEvent(e);
 if(o.tick&&qa)o.rx=Date.now();
 if(o.tick||o.motion||o.blur||o.focus||o.pointer||o.photo||o.key||o.diagnostic||o.fill)win.webContents.send('winter-input',o);
}
sock.on('data',bin=>{
 lastSignal=Date.now();
 text+=bin.toString('utf8');
 const lines=text.split('\n');text=lines.pop();
 for(const s of lines)if(s)incoming(JSON.parse(s));
});
async function main(){
 Menu.setApplicationMenu(null);
 const ses=session.defaultSession;
 const file=path.join(__dirname,'game.html');
 await ses.protocol.handle('cold',async request=>{
   if(request.method!=='GET'||request.url!==home)return new Response('',{status:404});
   return new Response(await fs.promises.readFile(file),{headers:{
    'Content-Type':'text/html; charset=utf-8',
    'Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; worker-src blob:; connect-src ws://127.0.0.1:"+wire+"; object-src 'none'; base-uri 'none'; form-action 'none'"}});
 });
 ses.setPermissionRequestHandler((_,p,reply)=>reply(false));ses.setPermissionCheckHandler(()=>false);
 ses.on('will-download',e=>e.preventDefault());
 win=new BrowserWindow({width:+opt('wl-width')||1440,height:+opt('wl-height')||810,
  frame:false,show:false,transparent:true,backgroundColor:'#00000000',useContentSize:true,skipTaskbar:true,
  webPreferences:{offscreen:true,backgroundThrottling:false,contextIsolation:true,sandbox:true,nodeIntegration:false,webSecurity:true,
   preload:path.join(__dirname,'isolate.cjs')}});
 const wc=win.webContents;
 wc.setWindowOpenHandler(()=>({action:'deny'}));wc.on('will-navigate',e=>e.preventDefault());
 wc.setFrameRate(60);
 wc.on('render-process-gone',(_,d)=>{if(!stopping)fail('Simulation stopped '+JSON.stringify(d))});
 wc.on('console-message',(_,details)=>{
   if(details.level==='error'||details.message?.startsWith('[Winter]')){
    const m=details.message.slice(0,1500);
    log('Console',m);packet(0,details.level==='error'?{warn:m}:{log:m});
   }
 });
 ipcMain.handle('winter-channel',e=>{
   if(e.sender!==wc||e.senderFrame!==wc.mainFrame)throw Error('Invalid window');
   return {wire,key};
 });
 ipcMain.on('winter-send',(e,k,json,bin)=>{
   if(e.sender!==wc||e.senderFrame!==wc.mainFrame||![0,1,2,3,5,6].includes(k))return;
   if(qa&&k===3)json='{"ret":'+Date.now()+','+json.slice(1);
   packet(k,json,bin&&Buffer.from(bin));
 });
 startPanels();wc.on('paint',paint);
 await win.loadURL(home);
 wc.focus();wc.invalidate();
 log('DOM and simulation loaded',wc.getFrameRate());
}
app.on('window-all-closed',stop);
app.whenReady().then(()=>{
  fs.writeFileSync(path.join(data,'runtime.log'),'');
  log('Campaign storage',carried);
  sock.connect(port,'127.0.0.1',()=>{
    packet(0,{token,pid:process.pid});
    main().catch(fail);
  });
});

