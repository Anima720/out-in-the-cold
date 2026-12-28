// Only load the game packaged in app.asar. The stable origin keeps local
// checkpoints when the player unzips the next version in a different folder.
const { app, BrowserWindow, Menu, session, protocol, dialog, screen } = require('electron');
const path = require('node:path');
const fs = require('node:fs/promises');
const home = 'cold://game/index.html';
let win;

app.setAppUserModelId('Anima720.OutInTheCold');
protocol.registerSchemesAsPrivileged([{
  scheme: 'cold', privileges: { standard: true, secure: true, supportFetchAPI: true }
}]);

async function start() {
  Menu.setApplicationMenu(null);
  const ses = session.defaultSession;
  ses.protocol.handle('cold', async request => {
    if (request.url !== home || request.method !== 'GET') return new Response(null,{status:404});
    return new Response(await fs.readFile(path.join(__dirname,'index.html')), {
      headers: {
        'Content-Type':'text/html; charset=utf-8',
        'Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; worker-src blob:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
      }
    });
  });
  const allow = (wc,permission) => wc && wc === win?.webContents && wc.getURL() === home &&
    ['pointerLock','fullscreen'].includes(permission);
  ses.setPermissionCheckHandler((wc,permission) => !!allow(wc,permission));
  ses.setPermissionRequestHandler((wc,permission,reply) => reply(!!allow(wc,permission)));
  // The in-game photo tool exports locally generated PNG files only.
  ses.on('will-download',(event,item,wc) => {
    if (wc !== win?.webContents || !item.getURL().startsWith('blob:') ||
        item.getMimeType() !== 'image/png' || !item.getFilename().endsWith('.png')) event.preventDefault();
  });
  const {width,height} = screen.getPrimaryDisplay().workAreaSize;
  const w = Math.round(Math.min(1600, width*.94, (height-76)*16/9));
  win = new BrowserWindow({
    width:w, height:Math.round(w*9/16), useContentSize:true, minWidth:640, minHeight:400,
    title:'弃于寒冬 · OUT IN THE COLD', backgroundColor:'#061019', show:false,
    icon:path.join(__dirname,'icon.png'),
    webPreferences: { sandbox:true, contextIsolation:true, nodeIntegration:false, webSecurity:true }
  });
  win.webContents.setWindowOpenHandler(() => ({action:'deny'}));
  win.webContents.on('will-navigate',event => event.preventDefault());
  win.webContents.on('page-title-updated',event => event.preventDefault());
  win.webContents.on('render-process-gone',(_,details) => {
    if (details.reason === 'clean-exit') return;
    dialog.showErrorBox('弃于寒冬','游戏窗口意外关闭。请重新启动游戏。\n'+details.reason);
    app.quit();
  });
  win.once('ready-to-show',() => win.show());
  win.on('closed',() => { win = null; });
  await win.loadURL(home);
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance',() => {
    if (win?.isMinimized()) win.restore();
    win?.focus();
  });
  app.on('window-all-closed',() => app.quit());
  app.whenReady().then(start).catch(err => {
    dialog.showErrorBox('弃于寒冬','未能启动。请完整解压游戏后重试。\n'+err.message);
    app.quit();
  });
}
