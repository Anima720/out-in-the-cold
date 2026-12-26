// The same post is visible from the train and from the signalman's side of the tracks.
import { THREE, smooth } from './core.js';
import { Builder, TEX } from './geom.js';
import { M } from './mats.js';
import { block, beam, sign } from './industry.js';

export const SPAN_DISTANCE=224;
const H=Math.PI*.5;
export function makePost14(){
  const group=new THREE.Group(), b=new Builder(),arm=new THREE.Group();
  group.name='switch-14';
  const glass=()=>new THREE.MeshBasicMaterial({color:0x171c1e});
  const r=glass(),g=glass(),a=glass(),steel=0x4f5453,black=0x25272a;
  const mats={...M,stop14:r,go14:g,reply14:a};
  block(b,0,.27,0,.94,.59,.86,'concrete',0xbcbec2);
  block(b,0,.59,0,.86,.09,.84,'steel',steel);
  for(const s of [-1,1]){
    b.cyl(s*.153,3.72,0,.082,.117,6.29,'steel',steel);
    b.cyl(s*.316,.68,.26,.044,.044,.14,'dark',black,0,0,0,6);
    b.cyl(.42+s*.19,3.23,-.26,.026,.036,5.98,'pGrey');
  }
  for(let k=0;k<17;k++){
    block(b,.42,.93+.32*k,-.265,.42,.03,.045,'steel',steel);
    if(k%2)beam(b,[-.14,.62+k*.32,0],[.14,1.21+k*.32,0],.048,.052);
  }
  block(b,-.36,5.47,0,1.55,.15,.18,'steel',black);
  block(b,-.69,5.48,0,.72,1.89,.33,'dark',black);
  block(b,0,7.04,0,.47,.24,.45,'pGrey');
  for(const [i,key] of ['stop14','go14','reply14'].entries()){
    const y=6.07-i*.59;
    b.cyl(-.69,y,.21,.265,.265,.23,'dark',0x101212,H);
    b.cyl(-.69,y,.337,.208,.208,.053,key,0xffffff,H);
    b.cyl(-.69,y,.367,.186,.186,.014,key,0xffffff,H);
    block(b,-.69,y+.245,.364,.59,.038,.49,'dark',black);
    block(b,-.69,y+.27,.372,.592,.039,.48,'snow');
  }
  for(let i=0;i<5;i++)block(b,-.24,.94+i*.373,.1,.28,.365,.13,i%2?'pRed':'pWhite');
  block(b,.025,3.6,.19,1.65,1.25,.14,'pGreen');
  block(b,.025,4.26,.18,1.76,.064,.3,'snow');
  sign(group,[.025,3.6,.269],1.62,1.22,'14','СЕВЕР',0,'#132522','#ffe4a4');
  sign(group,[-.28,2.31,0],1.27,.83,'14','',-H,'#ded8b2','#232b27');
  b.build(mats,group);
  const lever=new Builder();
  block(lever,-1.33,0,0,2.8,.31,.12,'pRed');
  block(lever,-2.36,0,0,.36,.314,.125,'pWhite');
  block(lever,-1.33,.174,0,2.83,.042,.124,'snow');
  lever.cyl(0,0,.05,.24,.24,.33,'steel',black,H);
  lever.build(mats,arm);arm.position.set(0,6.98,.08);group.add(arm);
  const halo=(y,color)=>{
    const s=new THREE.Sprite(new THREE.SpriteMaterial({map:TEX.soft,color,transparent:true,blending:THREE.AdditiveBlending,opacity:.64,depthWrite:false}));
    s.scale.set(3.1,3.1,1);s.position.set(-.69,y,.49);group.add(s);return s;
  };
  const red=halo(6.07,0xf5240d),green=halo(5.48,0x45ffaf),amber=halo(4.89,0xffaa36);
  function show(unlocked,answer){
    const k=smooth(unlocked);
    arm.rotation.z=k*-.67;
    r.color.setRGB(.06+4.6*(1-k),.054,.027);
    g.color.setRGB(.025,.057+4.1*k,.08+1.2*k);
    a.color.setRGB(.047+5.8*answer,.032+2.78*answer,.015+.39*answer);
    red.material.opacity=.56*(1-k);green.material.opacity=.58*k;amber.material.opacity=.76*answer;
  }
  show(0,0);
  return { group,show };
}
export function triples(t){
  const u=t%3.12;
  return u<1.44&&u%.48<.223?1:0;
}
