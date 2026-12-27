// A retired pipe gantry, west of the north vehicle lane. The straps,
// catch and bundle move together, leaving the crane frame open on release.
import { G, THREE as T, V3 } from './core.js';
import { Builder } from './geom.js';
import { beam } from './industry.js';
import { groundY, rayBoxes } from './physics.js';
import { insideBody } from './mobile-collision.js';
import { play } from './audio.js';

// Leave the western tripod pad at (-14, -21) and its north-facing arc
// clear even after the pipe bundle lands behind it.
const x=-15.8,z=-20,height=2.9,half=Math.PI/2;
const steel=0x4e5452,ochre=0x895428,black=0x161b1e;
export function makeHoist(root,mats){
  const frame=new Builder(),pipes=new Builder(),hook=new Builder(),wire=new Builder();
  const load=new T.Group(),pin=new T.Group(),sling=new T.Group();
  sling.position.y=1.172;load.add(sling);
  load.name='Storm / tied pipes';pin.name='Storm / orange latch';
  root.add(load,pin);
  for(const side of [-1,1]){
    const px=x+side*2.21;
    frame.boxC(px,2.341,z,.19,4.826,.258,'steel',ochre);
    frame.boxC(px,.083,z,.33,.246,.48,'steel',steel);
    for(let i=0;i<6;i++)frame.boxC(px,.32+i*.145,z,.207,.111,.27,'steel',i%2?black:ochre);
    for(const dz of [-.13,.13])frame.boxC(px,2.71,z+dz,.234,4.001,.044,'steel',steel);
    beam(frame,[px,3.765,z],[px-side*.75,4.601,z],.127,.126,'steel',ochre);
    // Open tube ends. A recessed dark bore reads from either flank.
    for(const dy of [.177,.526,.875])for(const dz of [-.177,.177]){
      pipes.cyl(side*1.787,dy,dz,.141,.141,.006,'steel',black,0,0,half,12);
      pipes.cyl(side*1.533,dy,dz,.18,.18,.059,'steel',steel,0,0,half,12);
    }
    const at=side*1.241;
    for(const dz of [-.357,.357]){
      pipes.boxC(at,.521,dz,.091,1.027,.023,'steel',ochre);
      beam(pipes,[at,1.019,dz],[at,1.182,0],.06,.044,'steel',ochre);
      beam(frame,[x+side*1.24,4.698,z+dz*.24],[x+side*.116,4.306,z+dz*.24],.023,.023,'steel',black);
    }
    beam(wire,[at,.004,0],[side*.144,.255,0],.036,.038,'steel',black);
    pipes.boxC(at,.023,0,.094,.046,.738,'steel',ochre);
  }
  for(const [j,y] of [.177,.526,.875].entries())for(const dz of [-.177,.177]){
    pipes.cyl(0,y,dz,.176,.176,3.568,'steel',j===0?0x53545a:0x706359,0,0,half,12);
    if(j===2)pipes.boxC(0,1.034,dz,3.517,.056,.196,'snow',0xffffff,0,0,0,.019);
  }
  frame.boxC(x,4.716,z,4.811,.285,.197,'steel',ochre);
  frame.boxC(x,4.852,z,4.819,.094,.435,'steel',steel);
  frame.boxC(x,4.926,z,4.783,.082,.421,'snow',0xffffff,0,0,0,.027);
  frame.boxC(x,4.49,z,.216,.34,.203,'steel',black);
  const orange=new T.MeshStandardMaterial({color:0xff6914,emissive:0xe43f04,emissiveIntensity:.93,roughness:.45});
  hook.boxC(0,0,0,.48,.327,.286,'catch',0xffffff,0,0,0,.033);
  for(const side of [-1,1]){
    hook.cyl(0,0,side*.164,.102,.102,.038,'steel',black,half,0,0,12);
    hook.cyl(0,0,side*.205,.049,.049,.058,'catch',0xffffff,half,0,0,8);
  }
  frame.build(mats,root);pipes.build(mats,load);hook.build({...mats,catch:orange},pin);
  wire.build(mats,sling);
  return {load,pin,sling};
}

export function rigHoist(scene,add,paths){
  const {load,pin,sling}=scene;
  sling.rotation.x=0;
  const pos=V3(x,height+1.427,z);
  load.visible=pin.visible=true;
  load.position.set(x,height,z);load.rotation.set(0,0,0);
  pin.position.copy(pos);
  for(const side of [-1,1]){
    const px=x+side*2.21;
    add(px-.114,0,z-.148,px+.114,4.704,z+.148,'metal','gantry');
  }
  add(x-2.402,4.579,z-.148,x+2.402,4.921,z+.148,'metal','gantry');
  const latch=add(x-.24,pos.y-.164,z-.194,x+.24,pos.y+.164,z+.194,'metal','latch');
  const box=add(x-1.784,height,z-.353,x+1.784,height+1.05,z+.353,'metal','pipeLoad');
  let state='raised',elapsed=0,velocity=0,base=0,wear=0;
  function release(){
    if(state!=='raised')return false;
    state='falling';latch.enabled=pin.visible=false;
    play('metal',{pos,vol:.9,ref:13});
    G.fx?.debrisBurst?.(pos,7,{mat:'metal',speed:3.2,size:.093,min:.022});
    return true;
  }
  function scatter(){
    if(state==='scattered')return false;
    box.enabled=load.visible=false;state='scattered';
    for(const offset of [-1.2,0,1.2]){
      const p=V3(x+offset,base+.41,z);
      G.fx?.debrisBurst?.(p,14,{mat:'metal',speed:4,size:.21,min:.043});
      G.fx?.smoke?.(p,{size:.5,grow:2.53,life:1.19,color:0xa2a9a1,alpha:.41,vy:1.1});
    }
    paths();return true;
  }
  latch.stormHit=amount=>amount>0&&release();
  box.stormHit=amount=>state==='landed'&&(wear+=amount)>=1100&&scatter();
  function blast(p,size){
    if(state==='raised'){
      const dir=pos.clone().sub(p),d=dir.length();
      if(d>3.45*size+.41)return;
      const h=rayBoxes(p,dir.normalize(),d);
      if(!h||h.box===latch||h.box===box)release();
    }else if(state==='landed'){
      const d=p.distanceTo(p.clone().clamp(box.min,box.max));
      if(d<1.67*size&&(wear+=size*740)>=1100)scatter();
    }
  }
  function land(){
    state='landed';elapsed=0;
    box.min.y=base;box.max.y=base+1.05;
    load.position.y=base;load.rotation.z=0;
    const point=V3(x,base+.09,z);
    play('crash',{pos:point,vol:.97,ref:21,rate:.77});
    for(const k of [-1.3,0,1.3]){
      const p=point.clone();p.x+=k;
      G.fx?.smoke?.(p,{size:.61,grow:2.37,life:1.18,color:0xd2dbe0,alpha:.53,vy:1.6});
      G.fx?.debrisBurst?.(p,7,{color:0xd2dbe0,speed:3.9,size:.113,min:.025,life:.74});
    }
    // If the bundle hits a truck or an existing fortification its straps
    // give way. Never embed a solid collider in an allied defence.
    if(G.boxes.some(b=>b!==box&&b.enabled&&b.max.y>base+.18&&b.min.y<base+1.1&&
       b.max.x>box.min.x&&b.min.x<box.max.x&&b.max.z>box.min.z&&b.min.z<box.max.z)||
       [-1.3,-.51,.51,1.3].some(k=>insideBody(x+k,z,.58,base,base+1.14))){
      scatter();return;
    }
    // A soldier in the footprint is carried out on the upper layer.
    function free(h){
      if(!h?.alive||h.hidden||h.removed||h.sit||h.pos.y>=box.max.y)return;
      if(Math.abs(h.pos.x-x)<2.11&&Math.abs(h.pos.z-z)<.69){
        h.pos.y=box.max.y+.015;
        if(h.vel)h.vel.y=Math.max(h.vel.y,0);
      }
    }
    free(G.player);
    for(const h of G.humans)free(h);
    paths();
  }
  function update(dt){
    if(state==='falling'){
      elapsed+=dt;
      base=Math.max(groundY(x-1.49,z),groundY(x,z),groundY(x+1.49,z));
      load.position.y-=velocity*dt+9.5*dt*dt;velocity+=19*dt;
      load.rotation.z=.028*Math.sin(elapsed*8.1);
      sling.rotation.x=1.997*Math.min(1,elapsed*elapsed*5.9);
      box.min.y=load.position.y;box.max.y=box.min.y+1.05;
      if(box.min.y<=base)land();
    }else if(state==='landed'&&elapsed<.31){
      elapsed=Math.min(.31,elapsed+dt);
      sling.rotation.x=1.997-.45*Math.sin(Math.PI*elapsed/.31);
      load.position.y=base+.121*Math.abs(Math.sin(elapsed*2*Math.PI/.31))*(1-elapsed/.31);
    }
  }
  return {latch,box,pos,blast,update,get state(){return state;}};
}
