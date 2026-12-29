// Render-only hooks for R2. Keep the terrain queries and original random calls intact.
'use strict';
const fs=require('node:fs'),path=require('node:path');
module.exports=function embers(patches){
 const src=name=>fs.readFileSync(path.join(__dirname,'../Native',name),'utf8').replace(/\r/g,'');
 // Only static casework surfaces. Read their authored extents at construction,
 // leave the original scene batch, switch geometry and collisions untouched.
 (patches['relay.js']??=[]).push(
   ['  for(const z of [1.4,2.2,3.0]){',
    `  const rackPanel=(b,x,y,z,w,h,d,...finish)=>{
      G.fx?.fragments?.panel(root,x,y,z,w,h,d);
      block(b,x,y,z,w,h,d,...finish);
    };
    for(const z of [1.4,2.2,3.0]){`],
   ...['-6.83,1.24,z,.045,2,.76','-6.77,1.24,z+.34*s,.09,2.01,.04','-6.77,y,z,.08,.228,.63']
     .map(args=>['block(b,'+args,'rackPanel(b,'+args])
 );
 (patches['fx.js']??=[]).push(
   ['const ND = 320;',"import {prefs as frostView} from './preferences.js';\n"+
     src('embers-stamps.inc')+'\n'+src('embers-field.inc')+'\nconst ND = 320;'],
   ['const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;',
    "const t = new THREE.CanvasTexture(impactLayers(c)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.name='Shattered surfaces';"],
   ['    this.vectors=[this.p,this.v,this.col];',
    '    this.vectors=[this.p,this.v,this.col];\n    if(!this.hot){this.medium=new Uint8Array(cap);this.fields.push(this.medium);}'],
   ['    this.stretch[i]=o.stretch||0;',
    '    this.stretch[i]=o.stretch||0;\n    if(this.medium)this.medium[i]=o.medium||0;'],
   ['  _v.copy(point).addScaledVector(normal,ground ? .004 : .009);',
    '  _v.copy(point).addScaledVector(normal,ground ? .004 : .009);\n  _v.x+=FX.fragments.relief(point,normal,mat);'],
   ['  FX.streaks=new Streaks();','  FX.streaks=new Streaks();\n  FX.fragments=impactClusters();'],
   ['  bg.computeVertexNormals();','  chippedShape(bg);\n  bg.computeVertexNormals();'],
   ['  const k=detail(p),angle=rr(0,6.283);',
    '  const medium=FX.fragments.emit(p,n,mat);\n  const k=detail(p),angle=rr(0,6.283);'],
   ['      wind:powder ? .93 : .43,heat:metal ? .21 : 0,stretch:fine ? .14 : .1,',
    '      wind:powder ? .93 : .43,heat:metal ? .21 : 0,stretch:fine ? .14 : .1,\n      medium:medium?medium+(fine?8:i===1||i===5?16:0):0,'],
   ['  FX.snow?.update(dt);','  FX.snow?.update(dt);\n  FX.fragments.update(dt);'],
   ['  FX.snow?.reset(); FX.embers?.reset();','  FX.snow?.reset(); FX.embers?.reset(); FX.fragments?.reset();']
 );
};

