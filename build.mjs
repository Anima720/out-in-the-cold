import * as esbuild from 'esbuild';
import fs from 'fs';
import { readVoicePack } from './tools/voice_pack.mjs';

const minify = !process.argv.includes('--dev');
const bank = await esbuild.build({
  entryPoints: ['src/bank-worker.js'], bundle: true, format: 'iife', minify, write: false, target: 'es2020', legalComments: 'none',
});
const r = await esbuild.build({
  define: { __BANK_SOURCE__: JSON.stringify(bank.outputFiles[0].text) },
  entryPoints: ['src/main.js'], bundle: true, format: 'iife', minify, write: false, target: 'es2020', legalComments: 'none',
  logLevel: 'warning',
});
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const cover = fs.readFileSync('assets/art/threshold.webp').toString('base64');
const lobby = fs.readFileSync('src/lobby.css', 'utf8').replace('/*COVER*/', () => cover)
  + '\n' + fs.readFileSync('src/reel.css','utf8') + '\n' + fs.readFileSync('src/north.css','utf8')
  + '\n' + fs.readFileSync('src/survival.css','utf8') + '\n' + fs.readFileSync('src/cold-road.css','utf8')+'\n'+fs.readFileSync('src/front.css','utf8')+'\n'+fs.readFileSync('src/opening.css','utf8')+'\n'+fs.readFileSync('src/photo.css','utf8');
const fieldPhotos=Object.fromEntries(['extraction','pit','ridge','shore','river','iron'].map(id=>
  [id,fs.readFileSync('assets/art/front/'+id+'.webp').toString('base64')]));
// The album is only shown when the project has actual team photographs.
const albumDir='assets/art/portraits/';
const photos=fs.existsSync(albumDir+'index.json')?JSON.parse(fs.readFileSync(albumDir+'index.json','utf8')):[];
const portraits=photos.map(({file,title,caption})=>{
  if(!/^[a-z0-9_-]+\.webp$/i.test(file)||typeof title!=='string'||!title.trim()||typeof caption!=='string')
    throw new Error('Invalid portrait record');
  const bytes=fs.readFileSync(albumDir+file);
  if(bytes.toString('ascii',8,12)!=='WEBP')throw new Error('Invalid photograph: '+file);
  return {title,caption,data:'data:image/webp;base64,'+bytes.toString('base64')};
});
const stills=Object.fromEntries(['span','desk','relay','gulf','flight','vigil','lamps','descent','extract','lanterns'].map(key=>
  [key,fs.readFileSync(`assets/art/epilogue/${key}.webp`).toString('base64')]));
const tpl = fs.readFileSync('template.html', 'utf8')
  .replace('/*FAVICON*/', fs.readFileSync('assets/art/portrait-icon.png').toString('base64'))
  .replace('/*LOBBY*/', () => lobby);
// Keep dialogue in the offline file and reject stale or truncated takes.
// Only an explicit opt-out makes a subtitle-only development build.
const {vo,durations}=process.env.WITH_VO==='0'&&!process.argv.includes('--voices')?{vo:{},durations:{}}:readVoicePack();
const titleTheme=fs.existsSync('assets/music/THRESHOLD.mp3')?fs.readFileSync('assets/music/THRESHOLD.mp3').toString('base64'):'';
const mus = {};
if (fs.existsSync('assets/music')) for (const f of fs.readdirSync('assets/music').sort()) if (f.endsWith('.mp3') && f!=='THRESHOLD.mp3') mus[f.replace('.mp3', '')] = fs.readFileSync('assets/music/' + f).toString('base64');
const bulletin = fs.readFileSync('assets/radio/bulletin.mp3').toString('base64');
const sfx = {}; // packaged effects and loops, see assets/sfx/README.md
if (fs.existsSync('assets/sfx')) for (const f of fs.readdirSync('assets/sfx').sort()) if (f.endsWith('.mp3')) sfx[f.replace('.mp3', '')] = fs.readFileSync('assets/sfx/' + f).toString('base64');
const av = {}; // skinned soldier avatars (Rocketbox, MIT), see tools/make_avatars.py
if (fs.existsSync('assets/avatars')) for (const f of fs.readdirSync('assets/avatars').sort()) if (f.endsWith('.json')) {
  const n = f.replace('.json', ''), rd = (s) => fs.readFileSync(`assets/avatars/${n}${s}`).toString('base64');
  av[n] = { mesh: fs.readFileSync(`assets/avatars/${f}`, 'utf8'), c: rd('_c.jpg'), n: rd('_n.jpg'), m: rd('_m.jpg') };
}
const tex = {}; // photo-scanned surface textures (CC0, Poly Haven / ambientCG), see tools/make_textures.py
if (fs.existsSync('assets/tex')) for (const f of fs.readdirSync('assets/tex').sort()) if (f.endsWith('_c.jpg')) {
  const n = f.replace('_c.jpg', ''), rd = (s) => fs.readFileSync(`assets/tex/${n}${s}`).toString('base64');
  tex[n] = { c: rd('_c.jpg'), n: rd('_n.jpg'), r: rd('_r.jpg') };
}
const anim = fs.existsSync('assets/motion/anims.json') ? fs.readFileSync('assets/motion/anims.json', 'utf8') : 'null'; // motion-capture clips (Rocketbox, MIT)
const html = tpl.replace('/*VO*/', () => 'window.__BULLETIN='+JSON.stringify(bulletin)+';window.__PORTRAITS='+JSON.stringify(portraits)+';window.__FRONT='+JSON.stringify(fieldPhotos)+';window.__TITLE_THEME='+JSON.stringify(titleTheme)+';window.__STILLS=' + JSON.stringify(stills) + ';window.__VOICE_SECONDS=' + JSON.stringify(durations) + ';window.__VO=' + JSON.stringify(vo) + ';window.__MUSIC=' + JSON.stringify(mus) + ';window.__SFX=' + JSON.stringify(sfx) + ';window.__AV=' + JSON.stringify(av) + ';window.__AVANIM=' + anim + ';window.__TEX=' + JSON.stringify(tex) + ';').replace('/*SCRIPT*/', () => js);
fs.mkdirSync('dist', { recursive: true });
// The Windows offline file and the GitHub Pages build use the same bytes,
// even when a checkout converted the template and CSS to CRLF.
const bytes=Buffer.from(html.replace(/\r\n?/g,'\n'),'utf8');
fs.writeFileSync('dist/index.html', bytes);
console.log('built dist/index.html', (bytes.length / 1048576).toFixed(2) + ' MiB');
