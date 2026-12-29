// Render-only additions. Each match goes through bundle.cjs's checked hooks.
'use strict';
const fs=require('node:fs'),path=require('node:path');
module.exports=function armory(patches){
 const patch=(key,...items)=>(patches[key]??=[]).push(...items);
 const source=name=>fs.readFileSync(path.join(__dirname,'../Native',name),'utf8').replace(/\r/g,'');
 patch('armory.js',
  ["g.fillText(line,256,i*64+34,480);",
   "g.strokeStyle='#d9d5c9';g.lineWidth=1.9;g.strokeText(line,256,i*64+34,480);g.fillText(line,256,i*64+34,480);"],
  ["(.1+rand()*.84)","(.05+rand()*.69)"],
  ["import { Builder, mat4, canvasTex }","import { Builder, mat4, canvasTex, rbox }"],
  ["export function assembly() { return [new THREE.Group(),new Builder()]; }",
   "export function assembly() { return [new THREE.Group(),new Builder()]; }\n"+
   ["armory-frame.inc","armory-lens.inc","armory-motion.inc","armory-material.inc"].map(source).join("\n")],
  ["return {anodized:metal(.755,.445,1.08,.30),chrome:metal(.56,.73,1.20,.26),\n    grip:metal(.971,.037,.68,.58),ink};",
   "return polarPalette(maps,metal,ink);"]
 );
 patch('weapon.js',
  ["import { armoryMaterials }","import { armoryMaterials, polarDress, polarOcular, polarAction, polarRounds }"],
  ["  ubRigs(WP.attm.ub);","  ubRigs(WP.attm.ub);\n  polarRounds(WP.attm.ub,VM);"],
  ["    shadeWeapon(m.g,id);","    shadeWeapon(m.g,id);\n    polarDress(m,id,VM);"],
  ["    for(const [key,m] of Object.entries(pack))shadeWeapon(m.g,key);",
   "    for(const [key,m] of Object.entries(pack)){shadeWeapon(m.g,key);polarDress(m,key,VM);}\n  polarOcular(WP.attm.scope,VM);"],
  ["  driveHands(W,mdl,reloadPhase);","  polarAction(W,mdl,reloadPhase);\n  driveHands(W,mdl,reloadPhase);"]
 );
 patch('model-kit.js',
  ["for(let i=0;i<legends.length;i++)ctx.fillText(legends[i],w/2,i*64+34,w-16);",
   `ctx.strokeStyle='#c6bca2';ctx.lineWidth=1.87;
    for(let i=0;i<legends.length;i++){
      ctx.strokeText(legends[i],w/2,i*64+34,w-16);
      ctx.fillText(legends[i],w/2,i*64+34,w-16);
    }`],
  ["ctx.globalAlpha=rnd()*.85;","ctx.globalAlpha=rnd()*.67;"]
 );
 patch('gauntlet.js',
  ["function leather(g, w, h, rand) {",source("armory-glove.inc")+"\nfunction leather(g, w, h, rand) {"],
  ["  stroke(cutEdge, '#3a2e2489', 12);","  polarCut(g,stroke,panel,pad,seam);\n  stroke(cutEdge, '#3a2e2489', 12);"],
  ["const [x, y, theta, rx, ry] of guards","const [x, y, theta, rx, ry, reliefK=1] of [...guards,...polarPads]"],
  ["height, shade);\n        const n = base","height*reliefK, shade);\n        const n = base"],
  ["anchor(x, y, .00232, 1);","anchor(x, y, .00232*reliefK, 1);"],
  ["const count = 12, profile = [[1, -.00078, .43], [.955, .00048, .73], [.82, .00145, .99], [.52, .00212, 1.05]];",
   "const count = 16, profile = [[1,-.00071,.39],[.974,.00041,.68],[.823,.00178,.96],[.75,.00196,1.06],[.604,.00231,.98]];"],
  ["'#b19b79'","'#ab9271'"],
  ["'#8e7a5b'","'#907656'"],
  ["'#c1ad81'","'#e1c48d'"],
  ["'#413c32'","'#353831'"]
 );
 patch('sleeves.js',
  ["function trimMap() {",source("armory-cuff.inc")+"\nfunction trimMap() {"],
  ["for (const y of [12, 25, 47]) stitch(g, 0, y, w, y, 1.65);",
   "for (const y of [12, 25, 47]) stitch(g, 0, y, w, y, 1.65);\n    polarStitches(g,w,h);"],
  ["for (const y of [200, 375])", "polarWeb(g,w,h);\n    for (const y of [200, 375])"],
  ["    fieldWatch(b, frame, Math.atan2(up.dot(x), up.dot(z)));",
   "    const angle=Math.atan2(up.dot(x),up.dot(z));\n    fieldWatch(b,frame,angle);\n    polarBind(b,key,frame,angle+1.07,true);"],
  ["    // Folded end and keeper loop on the free wrist.","    polarBind(b,key,frame,1.08,false);\n    // Folded end and keeper loop on the free wrist."],
  ["}, left ? -2.3 : .8, 30);","}, left ? -2.3 : .8, 38);"]
 );
 patch('weapon.js',
  ["const GRIP_F = [.14,.02,-.98];","const GRIP_F = [-.252,.02,-.98];"],
  ["palm:carbine?[.017,-.089,.148]:[.017,-.078,.151],fwd:carbine?[.14,-.058,-.98]:GRIP_F",
   "palm:carbine?[.017,-.089,.144]:[.015,-.078,.144],fwd:carbine?[-.252,-.058,-.98]:GRIP_F"],
  ["thumb:{path:[[-r-.021,.004,z-.043],[-r-.009,.024,z-.066],[-r+.002,.035,z-.076]]}",
   `thumb:{path:carbine?[[-r-.020,.006,z-.043],[-r-.008,.023,z-.066],[-r+.017,.026,z-.076]]:
     r<.025?[[-r-.019,.008,z-.043],[-r-.010,.026,z-.066],[-r+.014,.030,z-.076]]:
     [[-r-.018,.009,z-.043],[-r-.007,.028,z-.066],[-r+.018,.032,z-.076]]}`],
  ["thumb:{path:[[-.008,-.022,.081],[-.056,-.010,.052],[-.065,-.010,.042]]}",
   "thumb:{path:[[-.008,-.022,.081],[-.029,-.003,.048],[-.028,0,.033]]}"]
 );
 patch('relief-mp5.js',[
  "  const geo=b.done();geo.name='MP5';",
  `  // One shared distant prop. Four flat strips share its existing draw.
  b.box(0,.403,.014,.056,.014,.05,0x616054);
  b.box(0,.401,.014,.057,.004,.051,0xbeb08d);
  b.box(0,.265,.184,.032,.047,.017,0x635d51,-.34);
  b.box(0,.267,.189,.033,.048,.004,0xa89c76,-.34);
  const geo=b.done();geo.name='MP5';`
 ]);
 patch('field-geometry.js',
  ["import {THREE as T}","import {polarField} from './armory.js';\nimport {THREE as T}"],
  ["  const counts=[0,0,0];",`  for(const [name,y,z] of [[key,0,0],[optic,opticY,opticZ],[under,-.03,railZ]]){
    const deco=name&&polarField(name);
    if(deco)pieces.push({part:deco,y,z,scale:1,fold:0});
  }
  const counts=[0,0,0];`]
 );
};
