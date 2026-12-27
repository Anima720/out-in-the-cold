import { G, THREE as T, rr, clamp, smooth } from './core.js';
import { addBox } from './physics.js';
import { Panels } from './motor-kit.js';
import { play } from './audio.js';
import { HUD } from './hud.js';
import { COURSE, TRACK } from './ice-course.js';
import { softAmber, threeShort } from './repair-lamp.js';

const vec=(x,y,z)=>new T.Vector3(x,y,z);
const steel=0x676e6c,black=0x1f282a,frost=0xe1e8e8,yellow=0xe2a53c,rust=0x8b5132,H=Math.PI/2;
function hazardArms(b,x,full){
  b.block(x,.76,0,4.33,.68,.19,rust);
  for(let k=0;k<9;k++)b.block(x+(k-4)*.47,.76,.138,.38,.72,.063,k%2?black:yellow,0,0,-.35);
  b.block(x,1.13,0,4.39,.085,.24,frost);
  for(const s of [-1,1]){
    const p=x+s*1.77;
    b.rod(p,.85,0,.096,1.7,steel);
    b.block(p,.069,0,.36,.13,1.41,black);
    b.rod(p,1.73,0,.13,.259,0xff6221,0,0,8,1,'light');
    b.link([p,.11,-.63],[p,.85,-.09],.061,steel);
    if(full){
      b.link([x+s*.19,0,-1.05],[x-s*.25,1.5,-2.44],.155,black,5);
      b.link([x-s*.19,0,-2.44],[x+s*.25,1.56,-1.05],.155,steel,5);
    }
  }
}
function charge(b,x){
  const c=0xe35521;
  b.block(x,.23,.71,2.15,.46,1,black);
  for(const s of [-1,1]){
    const px=x+s*.453;
    b.rod(px,1.18,.75,.446,1.43,c,0,0,13);
    for(const y of [.51,1.85])b.rod(px,y,.75,.471,.104,black,0,0,13);
    b.rod(px,1.17,.75,.457,.345,0xff7927,0,0,13,1,'light');
    b.rod(px,1.91,.75,.376,.075,frost);
    b.block(px,1.14,1.226,.15,.57,.03,0xffe58a,0,0,s*.51,0,'light');
  }
  b.rod(x,2.03,.75,.085,.32,black);
  b.rod(x,2.28,.75,.169,.24,0xff5317,0,0,9,1,'light');
}
function iceGap(b,lanes){
  for(const l of lanes){
    const x=l*TRACK;
    b.block(x,.037,0,4.69,.044,10.01,0x163342,0,0,0,0,'cloth');
    for(let i=0;i<52;i++){
      const z=Math.sin(i*12.773)*5.14;
      b.rod(x+Math.sin(i*17.522)*2.19,.11,z,.219+.16*(i%3),.125,
        i%5?0x8daeba:0x4d7581,.42*Math.sin(i),i*.26%1-.5,5,.79);
    }
    for(const side of [-1,1]){
      if(lanes.includes(l+side))continue;
      for(let i=0;i<11;i++){
        const p=x+2.34*side,z=i-5;
        b.link([p,.09,z],[p+.78*side,.05,z+Math.cos(i)],.058,0x3c5a68,4);
        if(i%5===0)b.rod(p,.62,z,.062,1.2,0xb04a32,.11,-side*.25,7);
      }
    }
  }
}
function pylon(b){
  for(const s of [-1,1])for(const q of [-1,1]){
    const corner=y=>[s*(1.05-y*.038),y,q*(1.05-y*.038)];
    b.link(corner(0),corner(16),.119,steel,5);
    for(let j=0;j<8;j++){
      const from=corner(j*2),to=corner(j*2+2);to[0]*=-1;
      b.link(from,to,.054,j%2?steel:rust,5);
      b.link([from[0],from[1],-from[2]],from,.064,black,5);
      from[2]*=-1;to[0]*=-1;
      b.link(from,to,.055,steel,4);
    }
  }
  for(const y of [11.9,14.56]){
    b.block(0,y,0,1.26,.26,7.11,steel);
    for(const s of [-1,1]){
      b.link([0,y,3.44*s],[0,y+1.41,0],.094,black);
      b.rod(0,y-.67,3.28*s,.18,1.1,rust);
      for(let j=0;j<6;j++)b.rod(0,y-.36-j*.13,3.28*s,.27,.087,black);
    }
  }
  b.rod(0,16,.05,.215,.41,0xff7336,0,0,8,1,'light');
}
function repairPack(b,x){
  const green=0x429873;
  b.block(x,.35,0,1.51,.71,1.12,green);
  b.block(x,.712,0,1.63,.16,1.21,0x375d56);
  for(const s of [-1,1]){
    b.block(x+s*.57,.39,0,.086,.8,1.23,black);
    b.rod(x+s*1.76,.87,0,.063,1.77,green);
    b.rod(x+s*1.76,1.86,0,.117,.41,0x89ffd0,0,0,8,1,'light');
  }
  for(const a of [0,H])b.block(x,.4,.594,.49,.139,.05,0xafffd8,0,0,a,0,'light');
}
function routeLamps(b,lanes){
  for(const side of [-1,1]){
    const x=lanes*TRACK+side*1.94;
    for(let j=0;j<3;j++){
      const z=10+j*11;
      b.rod(x,.64,z,.051,1.32,steel);
      b.rod(x,.95,z,.064,.35,yellow);
      b.rod(x,1.36,z,.108,.24,0xffba56,0,0,9,1,'light');
      b.rod(x,1.51,z,.119,.081,frost);
    }
  }
}
function debris(event,z){
  const p=vec(event.x,.79,z);
  const gap=event.h.type==='gap';
  if(gap)G.fx.splash(p,1.66);
  else{
    G.fx.explosion(p,1.16,{wind:1});
    G.fx.flash(p,0xff9b47,25,16,.144);
  }
  play(gap?'icecrack':'explosion',{pos:p,ref:31,vol:1,roll:.57,rev:.47});
  event.scattered=true;
  event.shards.visible=true;
  event.fall=0;
}
export function stageIceRoad(parent,start){
  const root=new T.Group(),dot=softAmber(),route=[];
  parent.add(root);
  for(const h of COURSE){
    if(h.at<start)continue;
    const body=new T.Group(),fixed=new T.Group(),g=new Panels(),b=new Panels();
    root.add(fixed);fixed.add(body);
    const safe=h.type==='supply'?h.lanes[0]:[-1,0,1].find(l=>!h.lanes.includes(l));
    if(safe!==undefined&&h.type!=='supply')routeLamps(g,safe);
    // Split barriers leave the middle lane open. Keep their charge and its
    // hit box on the left arm instead of averaging them into the safe lane.
    const x=safe===0&&h.type==='barrier'?h.lanes[0]*TRACK:
      h.lanes.reduce((a,i)=>a+i,0)*TRACK/h.lanes.length;
    const ev={h,x,fixed,body,blown:false,marker:vec(x,1.18,0),scattered:false,fall:0};
    const colour=h.type==='supply'?0x82ffc1:0xff7742;
    const lamp=new T.SpriteMaterial({blending:T.AdditiveBlending,transparent:true,depthWrite:false,color:colour,map:dot});
    const halo=new T.Sprite(lamp);halo.scale.setScalar(3.9);body.add(halo);
    halo.position.set(x,2.26,1.04);
    ev.light=lamp;
    if(h.type==='supply'){
      repairPack(b,x);halo.position.set(x,.84,.69);
    }else if(h.type==='gap'){
      iceGap(b,h.lanes);halo.visible=false;
    }else if(h.type==='pylon'){
      pylon(b);halo.position.set(0,16,.12);body.position.x=13.93;
    }else{
      for(const lane of h.lanes)hazardArms(b,lane*TRACK,h.type==='barricade');
      charge(b,x);
      const box=ev.box=addBox(x-1.28,.18,-14,x+1.28,2.49,-12,'metal');
      box.enabled=false;
      ev.maxHp=ev.hp=h.type==='barricade'?230:105;
      box.roadTarget=dmg=>{
        if(ev.blown)return false;
        ev.hp-=dmg;
        G.stats.hits++;
        if(ev.hp>0){play('hit',{vol:.36});return false;}
        ev.blown=true;box.enabled=false;
        body.visible=false;
        debris(ev,fixed.position.z);
        HUD.toast('路障已清除');
        return true;
      };
    }
    const shards=new T.Group();
    fixed.add(shards);shards.visible=false;ev.shards=shards;
    for(let j=0;j<2;j++){
      const q=new T.Group(),bits=new Panels();
      for(let k=0;k<8;k++)bits.block(Math.sin(k*5)*1.43,.4*k,k*.48,.136,.172,1.03,
        h.type==='gap'?0xa4c7d4:k%2?black:rust,j+k,k*.45,k*3);
      bits.build(q,'shards');shards.add(q);
    }
    b.build(body,'obstacle');g.build(fixed,'lamp posts');
    fixed.visible=false;
    route.push(ev);
  }
  function update(distance,time,dt){
    for(const e of route){
      const z=distance-e.h.at;
      e.fixed.visible=z>-235&&z<110;
      if(e.box)e.box.enabled=!e.blown&&z>-185&&z<-3;
      if(!e.fixed.visible)continue;
      e.fixed.position.z=z;e.marker.z=z+1;
      if(e.box){e.box.min.z=z-.45;e.box.max.z=z+1.5;}
      e.light.opacity=.33+.66*threeShort(time+.43);
      if(e.h.type==='pylon')e.body.rotation.z=smooth((z+112)/69)*1.508;
      if(e.scattered){
        e.fall+=dt;
        const f=e.fall;
        for(let i=0;i<2;i++){
          const k=e.shards.children[i],s=i?1:-1;
          k.position.set(e.x+f*6.42*s,Math.max(-3,f*(6.62-4.9*f)),f*1.47);
          k.rotation.set(f*1.57,f*1.6,f*s*3);
        }
        if(f>1.65)e.shards.visible=false;
      }
    }
  }
  return {update,traverse:visit=>root.traverse(visit),at:h=>route.find(e=>e.h===h),collision(e){
    if(e.h.type==='gap'){G.fx.splash(vec(e.x,.32,-1.26),1.42);return;}
    if(e.h.type!=='pylon'){
      e.body.visible=false;debris(e,e.fixed.position.z);
    }
  },dispose(){
    root.removeFromParent();dot.dispose();
    for(const e of route){e.light.dispose();if(e.box)e.box.enabled=false;}
    root.traverse(o=>{if(o.isMesh)o.geometry.dispose();});root.clear();
  }};
}
