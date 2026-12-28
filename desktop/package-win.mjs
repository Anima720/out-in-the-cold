import { packager } from '@electron/packager';
import { createHash } from 'node:crypto';
import { createWriteStream, existsSync } from 'node:fs';
import { copyFile, mkdir, mkdtemp, readFile, readdir, rmdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pipeline } from 'node:stream/promises';
import yazl from 'yazl';

const desktop = path.dirname(fileURLToPath(import.meta.url));
const root = path.dirname(desktop), out = path.join(root,'dist');
const runtime = '45.8.2', version = '1.0.2', title = '弃于寒冬';
const zipDir = path.join(out,'runtime');
const runtimeZip = path.join(zipDir,`electron-v${runtime}-win32-x64.zip`);
// Optional local cache for offline repackaging, verified against Electron's SHASUMS256.txt.
if (existsSync(runtimeZip)) {
  const digest = createHash('sha256').update(await readFile(runtimeZip)).digest('hex');
  if (digest !== '995589212d0daceb6e37e828dcc565765c343aba9bf2b7acbc4f912c8b1be3b3')
    throw new Error('Unexpected runtime checksum');
}
// Strict allowlist. Never include the checkout, tests, source assets or build dependencies.
const stage = await mkdtemp(path.join(out,'win-stage-'));
await writeFile(path.join(stage,'package.json'),JSON.stringify({
  name:'out-in-the-cold', productName:'OutInTheCold', main:'main.cjs', version
}));
for (const f of ['main.cjs','icon.png']) await copyFile(path.join(desktop,f),path.join(stage,f));
await copyFile(path.join(out,'index.html'),path.join(stage,'index.html'));
let dir;
try {
  [dir] = await packager({
    dir:stage, out, name:'OutInTheCold', executableName:title, platform:'win32', arch:'x64',
    electronVersion:runtime, electronZipDir:existsSync(runtimeZip)?zipDir:undefined,
    asar:true, overwrite:true, prune:false, appVersion:version, icon:path.join(desktop,'icon.ico'),
    win32metadata:{CompanyName:'Anima720', ProductName:title, FileDescription:title+' · OUT IN THE COLD'},
    appCopyright:'Anima720 · 非官方同人作品'
  });
} finally {
  for (const file of ['main.cjs','icon.png','package.json','index.html']) await unlink(path.join(stage,file));
  await rmdir(stage);
}
const ico=await readFile(path.join(desktop,'icon.ico'));
const exe=await readFile(path.join(dir,title+'.exe'));
const sizes=[];
for(let i=0;i<ico.readUInt16LE(4);i++){
  const pos=6+i*16, start=ico.readUInt32LE(pos+12), end=start+ico.readUInt32LE(pos+8);
  if(!exe.includes(ico.subarray(start,end)))throw new Error('Missing EXE icon frame '+i);
  sizes.push(ico[pos]||256);
}
if(sizes.join()!=='16,24,32,48,64,128,256')throw new Error('Incomplete icon');
console.log('Embedded icon sizes',sizes.join(', '));
const notices = path.join(dir,'Notices');
await mkdir(notices,{recursive:true});
for (const f of ['hand','avatars','motion','tex']) {
  await copyFile(path.join(root,'assets',f,'LICENSE.md'),path.join(notices,f+'.md'));
}
await copyFile(path.join(root,'node_modules','three','LICENSE'),path.join(notices,'three.txt'));
await copyFile(path.join(root,'assets','sfx','README.md'),path.join(notices,'sfx.md'));
const readme = await readFile(path.join(root,'README.md'),'utf8');
await writeFile(path.join(notices,'credits.md'),readme.slice(readme.indexOf('## 致谢与版权')));
await copyFile(path.join(desktop,'PLAY.txt'),path.join(dir,'开始游戏.txt'));

const zip = new yazl.ZipFile();
const dest = path.join(out,'out-in-the-cold-win-x64.zip');
const done = pipeline(zip.outputStream,createWriteStream(dest));
for (const name of (await readdir(dir,{recursive:true,withFileTypes:true})).filter(f=>f.isFile())) {
  const file = path.join(name.parentPath,name.name);
  zip.addFile(file,'OutInTheCold/'+path.relative(dir,file).split(path.sep).join('/'));
}
zip.end();
await done;
console.log('Windows x64',dir,dest);
