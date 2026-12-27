// The hoist house uses one survey for the visible reveal, bullet openings,
// interior sky fill and the shafts in the sun shadow map. Metres, Y up.
import { THREE as T } from './core.js';
import { Builder, mat4, canvasTex } from './geom.js';
import { block, beam, cable, sign } from './industry.js';
import { M } from './mats.js';

const H = Math.PI / 2, iron = 0x5b5954, soot = 0x303437, paint = 0xe3dfcc;
const walls = [
  { at:-6.25, min:-8, max:8, s:-1, base:6.12, top:8.29, front:true },
  { at:10, min:-8.5, max:8.5, s:1, base:5.36, top:8.13, rear:true },
  ...[-1,1].map(s=>({ at:s*8.25, min:-6.5, max:9.5, s, base:5.24, top:7.86, side:true }))
];
for (const f of walls) {
  const offset = f.side ? 2 : 0;
  f.bays = [-2,-1,0,1,2].map(i=>{
    const u=offset+i*3.28;
    return [u-1.185,Math.min(u+1.185,f.max-.28)];
  });
  f.thickness = f.rear ? 1 : .5;
  f.pos = (u,y,v) => f.side ? [f.at+f.s*v,y,u] : [u,y,f.at+f.s*v];
}

// Two neighbouring bays share one diffuse bounce. Stay inside the uniform budget.
export const hallLightPorts = [[0,2.05,-6,4.14]];
for (const f of walls) {
  const ports = f.side ? [-3.8,2,7.48] : [-4.68,4.68];
  for (const u of ports) hallLightPorts.push([...f.pos(u,(f.base+f.top)/2,-f.thickness*.5),f.front?2.45:3.04]);
}

export function hallShell(solid,concrete) {
  for (const f of walls) {
    const wall = (a,y0,b,y1) => {
      const t = f.s*f.thickness*.5;
      solid(...f.pos(a,y0,-t),...f.pos(b,y1,t),'concrete',concrete,'concrete');
    };
    if (f.front) {
      wall(-8,0,-3,f.base);
      wall(-3,4.2,3,f.base);
      wall(3,0,8,f.base);
    } else wall(f.min,0,f.max,f.base);
    let prev=f.min;
    for (const [a,b] of f.bays) { wall(prev,f.base,a,f.top); prev=b; }
    wall(prev,f.base,f.max,f.top);
    wall(f.min,f.top,f.max,9);
  }
}

// Sheave and drum turn together. A suspended return runs along their common
// external tangent, and the vertical leg leaves the sheave at x=0.
export const DRUM_RADIUS=1.435;
const rise=19, run=3.5, slope=Math.atan2(rise,run);
const a=slope+Math.acos((DRUM_RADIUS-1.5)/Math.hypot(run,rise));
const tangent=(x,y,r)=>[x+r*Math.cos(a), y+r*Math.sin(a)];
export const ropeEnds = [tangent(-5,3.6,DRUM_RADIUS),tangent(-1.5,22.6,1.5)];
export const roofBays = [
  [-8.5,-5.92,-6.5,10.5],[-5.92,-5.05,-6.5,5.36],[-5.92,-5.05,7.04,10.5],
  [-5.05,-2.4,-6.5,10.5],[2.4,8.5,-6.5,10.5],[-2.4,2.4,-6.5,4.1],[-2.4,2.4,8.3,10.5]
];

// Clear centres, salts and condensation along the steel putty strips.
// Flipped samples on adjacent panes keep the water trails vertical.
function frost() {
  const map=canvasTex(384,384,(c,w,h,r)=>{
    c.fillStyle='rgba(140,174,184,.21)';c.fillRect(0,0,w,h);
    for (const flip of [0,1,2,3]) {
      c.save();c.translate(w/2,h/2);c.rotate(flip*H);c.translate(-w/2,-h/2);
      const g=c.createLinearGradient(0,0,0,flip===2?114:70);
      g.addColorStop(0,'rgba(204,218,219,.85)');g.addColorStop(.43,'rgba(185,209,217,.31)');
      g.addColorStop(1,'rgba(189,211,225,0)');c.fillStyle=g;c.fillRect(0,0,w,h);
      for(let i=0;i<590;i++){
        const x=r()*w, y=Math.pow(r(),2)*65;
        c.fillStyle=r()<.4?'rgba(30,41,45,.19)':'rgba(229,245,251,.32)';
        c.fillRect(x,y,1.2+r()*3,1+r()*6);
      }
      c.restore();
    }
    for(let i=0;i<100;i++){
      c.fillStyle='rgba(70,80,82,'+(.025+r()*.15)+')';
      c.fillRect(w*r(),-22+88*r(),r()*4,r()*h);
    }
    for(let i=0;i<85;i++){
      const x=w*r(),y=h*r(),d=r()*2.8;
      c.fillStyle='rgba(211,229,239,.36)';c.fillRect(x,y,d,d*1.34);
      c.fillStyle='rgba(57,74,80,.4)';c.fillRect(x,y+d*1.34,d,1);
    }
  },{repeat:false,seed:174});
  // Transmission still lets the window collect diffuse light. The frosted
  // face stops the view ray, so outdoor fog cannot march through the pane.
  // breakPaneAt opens both the visible glass and this depth in one edit.
  const mat = new T.MeshStandardMaterial({map,roughness:.29,metalness:.16,envMapIntensity:1.24,
    vertexColors:true,transparent:true,opacity:.83,depthWrite:true,side:T.DoubleSide});
  mat.forceSinglePass=true;
  return mat;
}

export function clerestory(b,panes) {
  const frames=[]; let count=0;
  const glass=new T.PlaneGeometry(1,1);
  let index=0;
  for (const f of walls) {
    const {pos,base,top,side,thickness:t,s}=f;
    const h=top-base, mid=(base+top)/2, ry=side?s*H:s<0?Math.PI:0;
    const trim=(u,y,v,w,h,d,k='steel',c=iron)=>block(b,...pos(u,y,v),side?d:w,h,side?w:d,k,c);
    for (const [left,right] of f.bays) {
      const centre=(left+right)*.5, width=right-left, cols=width>2?3:2;
      const dx=width/cols, dy=h*.5;
      const frame={pieces:[],side};
      frame.min=pos(left,base,-s*.007);
      frame.max=pos(right,top,s*.007);
      frames.push(frame);
      trim(centre,base-.041,t*.5+.036,width+.23,.105,.34,'pGrey');
      trim(centre,base+.034,t*.5+.1,width+.16,.057,.194,'snow');
      trim(centre,top+.041,t*.5+.032,width+.08,.075,.2,'pRust');
      trim(centre,base-.026,-t*.5+.034,width+.13,.091,.23,'steel',0x696762);
      for(let i=0;i<=cols;i++){
        trim(left+i*dx,mid,0,i===0||i===cols?.119:.054,h,.122,'pGrey');
      }
      for(const y of [base,mid,top])trim(centre,y,0,width,y===mid?.064:.105,.131,'pGrey');
      for(let j=0;j<2;j++)for(let i=0;i<cols;i++){
        const n=++index,u=left+(i+.5)*dx,y=base+(j+.5)*dy;
        if(n===12||n===63||n===81||n===108)continue;
        frame.pieces.push({c:new T.Vector3(...pos(u,y,.002)),w:dx,h:dy,rotY:side,first:count++*6});
        const c=n%11===0?0x9dabae:n%4===0?0xc6d4d8:0xffffff;
        panes.add(glass,'glass',c,mat4(...pos(u,y,.002),0,ry,0,dx*(n%3?1:-1),dy,1),0);
      }
    }
    // Coping is a perimeter channel. A solid slab here used to close both rope slots.
    const outer=t*.5;
    trim((f.max+f.min)/2,9.026,outer+.065,f.max-f.min+.34,.23,.24,'pGrey');
    trim((f.max+f.min)/2,9.343,outer+.114,f.max-f.min+.33,.13,.23,'pRust');
    trim((f.max+f.min)/2,9.436,outer+.09,f.max-f.min+.32,.097,.294,'snow');
  }
  return frames;
}

// All 112 panes share a single draw call. One collider per bay chooses the
// pane behind the impact. Degenerate just its two triangles, preserving the
// bounds, normals and ordering for the rest. No mesh rebuild on a bullet.
export function breakablePanes(frames,geometry) {
  const positions=geometry.getAttribute('position'), original=positions.array.slice();
  return function reset(addBox) {
    positions.array.set(original);
    positions.clearUpdateRanges();
    positions.needsUpdate=true;
    for (const f of frames) {
      const box=addBox(...f.min,...f.max,'glass','glass');
      let intact=f.pieces.length;
      for (const p of f.pieces) p.gone=false;
      box.breakPaneAt = pt => {
        const key=f.side?'z':'x';
        const p=f.pieces.find(p=>!p.gone && Math.abs(pt[key]-p.c[key])<=p.w*.5 && Math.abs(pt.y-p.c.y)<=p.h*.5);
        if(!p)return null;
        p.gone=true;
        for(let i=0;i<6;i++)positions.setXYZ(p.first+i,p.c.x,p.c.y,p.c.z);
        positions.addUpdateRange(p.first*3,18);
        positions.needsUpdate=true;
        if(--intact===0)box.enabled=false;
        return p;
      };
    }
  };
}

function roof(b,lights) {
  for(const z of [-4.22,3.54,8.85]){
    // Flanged chords, diagonal braces and pairs of riveted gussets.
    for(const y of [7.765,8.828]){
      block(b,0,y,z,16,.176,.055,'pRust');
      for(const d of [-1,1])block(b,0,y+d*.082,z,16,.044,.224,'steel',iron);
    }
    for(let i=0;i<=12;i++){
      const x=(i-6)*(16/12), y=i%2?7.765:8.828;
      if(i<12)beam(b,[x,y,z],[x+16/12,16.593-y,z],.098,.09,'steel',0x595851);
      if(i%2===0)block(b,x,8.28,z,.084,1.04,.09,'steel',iron);
      block(b,x,y+(i%2?.105:-.105),z,.31,.174,.117,'pRust');
      for(const s of [-1,1])block(b,x+.075*s,y+(i%2?.123:-.123),z,.034,.038,.141,'steel',paint);
    }
    for(const s of [-1,1]){
      block(b,7.85*s,7.59,z,.3,.19,.384,'pGrey');
      beam(b,[s*7.99,6.53,z],[s*6.92,7.73,z],.138,.147,'pGrey',paint);
    }
  }
  // Joists stop at the open well; the smaller opening is the rope return.
  for(let i=-4;i<=4;i++){
    const x=i*1.72;
    block(b,x,8.899,-1.044,.089,.16,9.907,'steel',0x494640);
    if(Math.abs(i)>=2&&i!==-3)block(b,x,8.899,6.78,.089,.16,5.44,'steel',0x494640);
  }
  for(const [x0,x1,z0,z1] of [[-2.4,2.4,4.1,8.3],[-5.92,-5.05,5.36,7.04]]){
    for(const x of [x0,x1])block(b,x,9.176,(z0+z1)*.5,.092,.69,z1-z0,'pRust');
    for(const z of [z0,z1])block(b,(x0+x1)*.5,9.176,z,x1-x0+.095,.69,.101,'pRust');
  }
  // The travelling gantry has a winch carriage, festoons, exposed trolley wheels and a dual return.
  for(const z of [-1.4,1.2]){
    for(const y of [7.907,8.36])block(b,0,y,z,15.94,.076,.55,'steel',0x694b3b);
    for(let x=-7.5;x<7.9;x+=1.52)block(b,x,8.12,z,.064,.41,.496,'pGrey');
    for(const x of [-7.64,7.64]){
      block(b,x,7.79,z,.65,.172,.74,'pRust');
      beam(b,[x,7.82,z],[Math.sign(x)*7.985,6.84,z],.16,.18,'steel',iron);
    }
    for(const x of [-3.39,-2.61])b.cyl(x,7.82,z,.193,.193,.69,'steel',soot,H,0,0,14);
  }
  for(let i=0;i<5;i++){
    const x=-7.7+i*.93;
    cable(b,[[x,7.94,-1.72],[x+.24,7.05+.07*i,-1.72],[x+.64,7.15+.07*i,-1.7],[x+.93,7.94,-1.72]],.021);
  }
  for(const x of [-3.097,-2.904])block(b,x,6.518,-.1,.027,1.79,.027,'steel',0x363432);
  b.add(new T.TorusGeometry(.161,.035,5,18,4.91),'steel',0xb48e4a,mat4(-3,5.376,-.1,0,.18,1.68));
  // Use the existing warm and cool point lights instead of adding more lighting passes.
  for(const [x,z,col] of [[-4,-.5,0xffb077],[5,3.5,0xaedfff]]){
    const top=z>0?7.77:8.946;
    block(b,x,top,z,.28,.084,.24,'steel',soot);
    b.cyl(x,(top+6.483)*.5,z,.019,.019,top-6.483,'steel',soot,0,0,0,6);
    cable(b,[[x+.073,top,z],[x+.145,top-.48,z+.03],[x+.172,6.7,z-.1],[x,6.454,z]],.015);
    b.cyl(x,6.414,z,.113,.137,.225,'pGrey',paint,0,0,0,12);
    b.cyl(x,6.216,z,.139,.367,.194,'steel',iron,0,0,0,24);
    b.cyl(x,6.111,z,.376,.381,.043,'pWhite',paint,0,0,0,24);
    lights.sphere(x,6.083,z,.263,'lamp',col,1,.45,1,16);
    for(const s of [-1,1])block(b,x+s*.152,6.037,z,.019,.023,.43,'steel',iron);
  }
  // Sleeves keep the wire in the deck slot and bearings connect the
  // elevated sheave axle to the bearing pedestals.
  for(const z of [5.26,6.2,7.14]){
    block(b,-1.5,21.81,z,.265,1.43,.151,'pRust');
    block(b,-1.5,21.268,z,1.2,.175,.297,'pGrey');
    for(const d of [-1,1])beam(b,[-1.5+d*.5,21.24,z],[-1.5,22.49,z],.13,.121,'steel',iron);
    b.cyl(-1.5,22.6,z,.248,.248,.256,'pRust',paint,H,0,0,14);
  }
  for(const z of [5.7,6.7]){
    for(const x of [-5.795,-5.158])b.cyl(x,9.55,z,.106,.106,.55,'steel',iron,H,0,0,12);
    for(const x of [-3.295,0]){
      for(const s of [-1,1])block(b,x+s*.251,21.19,z,.091,.09,.72,'steel',iron);
    }
  }
}

function facade(b,g) {
  // Main entrance plate, exposed door wheels and a snow cap held by three brackets.
  block(b,0,5.344,-6.865,5.68,.873,.121,'pGrey');
  sign(g,[0,5.355,-6.937],5.48,.776,'ГЛАВНЫЙ  СТВОЛ    •    02','',Math.PI,'#23413e','#e7e1c7');
  for(const x of [-2.46,0,2.46]){
    block(b,x,5.66,-6.914,.073,.369,.593,'pRust');
    beam(b,[x,5.43,-6.82],[x,5.819,-7.267],.076,.062,'steel',iron);
  }
  block(b,0,5.84,-6.925,6.48,.086,.814,'pGrey');
  block(b,0,5.912,-6.919,6.427,.097,.72,'snow');
  for(const x of [3.88,6.13]) {
    block(b,x,4.421,-6.911,.156,.476,.094,'steel',0x494336);
    b.cyl(x,4.612,-6.976,.102,.102,.121,'pRust',paint,H,0,0,12);
    block(b,x,2.202,-6.888,.089,4.21,.055,'steel',0x535d4c);
  }
  for(const y of [.46,1.86]){
    block(b,3.835,y+.235,-6.965,.064,.464,.067,'steel',0x716d56);
    for(const dy of [0,.46])block(b,3.835,y+dy,-6.912,.065,.056,.184,'steel',iron);
  }
  block(b,-5.956,2.436,-6.537,2.39,2.436,.08,'pRust');
  sign(g,[-5.956,2.435,-6.584],2.315,2.33,'02','ПОДЪЁМ',Math.PI,'#873822','#ffecd1');
  for(const x of [-8.606,8.606])for(const z of [-6.6,10.6]){
    for(let y=.92;y<=8.7;y+=1.61)b.cyl(x,y,z,.119,.119,.053,'steel',iron);
    block(b,x,8.85,z,.31,.37,.31,'pGrey');
  }
  for(const x of [-4.012,4.012]){
    block(b,x,5.21,-6.811,.428,.29,.099,'pGrey');
    block(b,x,5.44,-6.82,.538,.072,.427,'snow');
    for(const s of [-1,1])block(b,x+.132*s,5.188,-6.894,.017,.232,.029,'dark',soot);
  }
  for(const x of [-7.77,7.77]){
    for(const z of [-2,3]){
      block(b,x,4.611,z,.258,.38,.228,'pGrey');
      block(b,x-Math.sign(x)*.112,4.55,z,.115,.237,.185,'lampOff',0xffffff);
      for(const d of [-1,1])block(b,x-Math.sign(x)*.167,4.54+.063*d,z,.018,.024,.194,'steel',iron);
      block(b,x,4.823,z,.331,.078,.298,'steel',iron);
      block(b,x+Math.sign(x)*.162,4.064,z,.039,.803,.039,'steel',iron);
    }
  }
}

export function dressHall(g,lampOff) {
  const b=new Builder(), panels=new Builder(), bulbs=new Builder();
  const frames=clerestory(b,panels);
  roof(b,bulbs);
  facade(b,g);
  b.build({...M,lampOff},g);
  const [glass]=panels.build({glass:frost()},g,{cast:false});
  glass.name='Hoist / frosted clerestory';
  const light=new T.MeshBasicMaterial({color:new T.Color(3.4,3.4,3.4),vertexColors:true});
  bulbs.build({lamp:light},g,{cast:false,receive:false});
  return breakablePanes(frames,glass.geometry);
}
