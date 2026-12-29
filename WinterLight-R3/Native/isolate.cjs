const {ipcRenderer,contextBridge}=require('electron');
let receive;
ipcRenderer.on('winter-input',(_e,packet)=>receive?.(packet));
contextBridge.exposeInMainWorld('winterHost',{
 input(fn){receive=fn},
 endpoint(){return ipcRenderer.invoke('winter-channel')},
 send(k,json,blob){ipcRenderer.send('winter-send',k,json,blob)}
});
