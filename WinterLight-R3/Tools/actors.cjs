'use strict';
// Source fragments are compiled in their owner's scope. No edits to the R2 tree.
// Add require('./actors.cjs')(patches); immediately before bundle.cjs's apply().
const fs = require('node:fs'), path = require('node:path');
module.exports = function installActors(patches) {
  const load = name => fs.readFileSync(path.join(__dirname,'../Native',name),'utf8').replace(/\r/g,'');
  const hook = (file,...rows) => (patches[file] ||= []).push(...rows);
  const code = load('actors.inc')
    .replace('/*portrait*/',()=>load('actors-portrait.inc'))
    .replace('/*gloves*/',()=>load('actors-gloves.inc'))
    .replace('/*outfit*/',()=>load('actors-outfit.inc'))
    .replace('/*motion*/',()=>load('actors-motion.inc'));
  hook('avatars.js',
    ['export function makeAvatar(variant, fac, name) {',code+'\nexport function makeAvatar(variant, fac, name) {'],
    ['  AV.live.add(av);','  winterActors.install(av,lk.pal||fac,watch,name);\n  AV.live.add(av);']
  );
  // Keep the original audio analyser and contact times. Couple the cheek and
  // chin to those same jaw/round/wide channels. A camera-facing conversational
  // partner can hold eye contact while the other people continue to scan.
  hook('soldier-face.js',
    ['const sx = 1 - .29 * round + .16 * wide, forward = .0055 * round - .0014 * wide;',
     'const sx = 1 - .32 * round + .184 * wide, forward = .0058 * round - .0016 * wide;'],
    ['const lift = open * (.0026 - .00078 * round + .0005 * wide);',
     'const lift = open * (.00224 - .00082 * round + .00069 * wide);'],
    ['- .34) / .66);','- .285) / .715);'],
    ['0,1,0,-.0036*open+.0025*wide,','0,1,0,-.003*open+.0031*wide-.00041*round,'],
    ['const closed=h.alive===false?.897:Math.min(1,.038+blink+.082*focus+.914*hit);',
     'const closed=h.alive===false?.984:Math.min(1,.068+blink+.113*focus+.914*hit+.042*unit(h.recoil)+.016*Math.sin(2.14*t));'],
    ['const dart=Math.tanh(7*Math.sin(t*1.347+Math.sin(t*1.173)));',
     `const fix=.52*Math.tanh(12*Math.sin(t*1.431+1.02*Math.sin(t*1.28)))+.37*Math.tanh(8*Math.sin(t*2.134+.83));
  const dart=.63*fix+.225*Math.sin(t*1.63)+.012*Math.sin(t*29.2);
  let lead=0,up=0,lock=0;
  if(h.faction==='us'&&cam&&h.headFwd&&!h.sit&&h.alive){
    const pos=cam.position,F=h.headFwd,o=av.mesh.position;
    const dx=pos.x-o.x,dz=pos.z-o.z,r=Math.hypot(dx,dz);
    if(r>.26&&r<4.26){
      lock=smooth((4.26-r)/1.47)*smooth(((dx*F.x+dz*F.z)/r-.771)/.197);
      lead=clamp((dx*F.z-dz*F.x)*4.66/r,-1.67,1.67);
      up=clamp(((pos.y-o.y-.759)/r-F.y)*.009,-.0014,.0014);
    }
  }`],
    ['inv[EYE]=m[1].makeTranslation(.00146*dart*free,.00049*Math.sin(t*3.51)*free,',
     `const glance=dart*(1-.78*lock)+lead*lock;
  const height=up*lock-.00024+.00037*Math.tanh(7*Math.cos(t*2.67+.61))*(1-lock*.81);
  inv[EYE]=m[1].makeTranslation(.00152*glance*free,height*free,`]
  );
  hook('worker-face.js',
    ['jaw.push(0,.00245*upper-.0124*lower,-.0032*lower-.0003*upper);',
     'jaw.push(0,.00221*upper-.0124*lower,-.00365*lower-.00033*upper);'],
    ['wide.push(x*.20*lip,.0013*lip*smooth(ax/half),-.0018*lip);',
     `const corner=smooth(ax/half)*lip;
    const cheek=role===FACE?bell((ax-.037)/.015)*bell((y-1.634)/.017)*smooth((z-.069)/.035):0;
    wide.push(x*.19*lip+.00078*Math.sign(x)*cheek,(.0025*corner+.0012*cheek)*(x>=0?1:.94),-.002*lip+.0011*cheek);`],
    ['glance.push(role === EYES ? .0012 : 0, 0, 0);',
     'glance.push(role === EYES ? .00164 : 0, role===EYES?.00026:0, 0);'],
    ['a[0] = clamp(blink + (rescuer ? .025 : operator ? .05 : .155), 0, 1);',
     'a[0] = clamp(blink + (rescuer ? .042 : operator ? .108 : .165)+.028*breath-.059*(speech?.open||0)+.043*(speech?.wide||0), 0, 1);'],
    ['a[2] = .36 * Math.sin(t * 1.78) * Math.tanh(8 * Math.sin(t * 1.26));',
     `const listen=operator&&G.north&&G.north.phase==='choice';
  const focus=Math.tanh(10*Math.sin(t*1.368+.83*Math.sin(1.632*t)));
  const dart=.71*focus+.29*Math.tanh(9*Math.cos(2.637*t));
  a[2]=(1-a[0])*(.018*Math.sin(t*21.4)+dart*(listen?.129:speech?.362:.773));`]
  );
  hook('flightdeck.js',
    ["import { AV } from './avatars.js';","import { AV,winterPilotHead } from './avatars.js';"],
    ['const source=workLayer({g:model.g,name:model.name},false),a=source.attributes;',
     'const source=winterPilotHead(workLayer({g:model.g,name:model.name},false),model.name),a=source.attributes;'],
    ['idx=[],blink=[],jaw=[],round=[],wide=[];', 'idx=[],blink=[],jaw=[],round=[],wide=[],glance=[];'],
    ['[lips,talk,,purse,spread]','[lips,talk,eyes,purse,spread]'],
    ['wide.push(-spread.getX(i),spread.getY(i),-spread.getZ(i));',
     'wide.push(-spread.getX(i),spread.getY(i),-spread.getZ(i));glance.push(-eyes.getX(i),eyes.getY(i),0);'],
    ['[blink,jaw,round,wide].map','[blink,jaw,round,wide,glance].map'],
    ['const steps=detail?26:10;', 'const steps=detail?38:10;'],
    ['function headsetTrim(head) {',load('actors-flight.inc')+'\nfunction headsetTrim(head) {'],
    ['  h.build(head,finishes(true));','  winterHelmetHardware(h);h.build(head,finishes(true));'],
    ['  h.build(g);\n}', '  winterHarness(h,p);h.build(g);\n}'],
    ['    m.build(group);return group;', '    winterAirSleeve(m,len,r,s,name);m.build(group);return group;'],
    ['radioGlove(glove);glove.build(handNode);','radioGlove(glove);winterAirHand(glove);glove.build(handNode);'],
    ["color,'cloth',9,0,TAU,true);","color,'cloth',16,0,TAU,true);"],
    ['const blink=Math.max(0,1-Math.abs((t+(pilot?.67:1.86))%3.46-1.672)/.112);',
     `const phase=(t+(pilot?.67:1.86)+.105*Math.sin(t*.873+s))%(pilot?3.46:4.14);
      const blink=smooth((phase-1.571)/.062)*(1-smooth((phase-1.662)/.118));`],
    ['a[0]=blink;a[1]=speech?.open||0;a[2]=speech?.round||0;a[3]=speech?.wide||0;',
     `const glance=.612*Math.tanh(8*Math.cos(t*1.82+s))+.22*Math.sin(1.345*t);
      a[0]=clamp(.074+blink+.09*r-.056*(speech?.open||0),0,1);
      a[1]=speech?.open||0;a[2]=speech?.round||0;a[3]=speech?.wide||0;
      a[4]=clamp((pilot?look*.978:r*.393)+glance*(1-.81*r),-1.32,1.32)*(1-a[0]);`]
  );
  // Address the same coat profile as the original operator and rescue crew.
  // The added seams follow its moving rings without modifying their AO bake.
  hook('rescue-gear.js',
    ['function coat(b, c, operator, rescuer) {',
     'export function winterCoatSurface(){return coat(null);}\nfunction coat(b, c, operator, rescuer) {'],
    ["  rings(b, 'coat', 30, [.759, .767, .779,", "  if(!b)return point;\n  rings(b, 'coat', 30, [.759, .767, .779,"]
  );
  hook('actor-detail.js',
    ['    if(!av?.mesh.visible)continue;', '    if(!av?.mesh.visible)continue;\n    if(av.portrait?.(h,camera,zoom))continue;']
  );
};
