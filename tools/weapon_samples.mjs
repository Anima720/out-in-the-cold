import * as T from 'three';
import {heavyReceiver} from '../src/pintle.js';
import {Builder} from '../src/geom.js';
import {carbine} from '../src/carbine.js';
import {kalashnikov} from '../src/model-ak.js';
import {machineGun} from '../src/model-pkm.js';
import {servicePistol} from '../src/model-1911.js';
import {airDefenceTube,grenadeTube,rocketBody} from '../src/model-launcher.js';
import {workshop} from '../src/model-kit.js';
import {microSight,windowSight,prismSight} from '../src/optic-shop.js';
import {buildM203,buildMasterkey} from '../src/model-underbarrel.js';

// Rest geometry only. The sights and removable foregrips are separate
// bakes, so replacing them does not darken the exposed upper rail.
export function weaponSamples(){
  globalThis.document??={createElement(){return {getContext(){return {
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){},fillRect(){},fillText(){}
  }}}}};
  const VM={};
  for(const key of ['anodized','chrome','grip','ink','fiber','bore','dull','shell','default','gun','poly','black','lens','lensA','light']){
    const mat=new T.MeshStandardMaterial();mat.name=key;VM[key]=mat;
  }
  const R=workshop(VM);
  R.stamp.name='stamp';R.laminate.name='laminate';
  const groups={},add=id=>groups[id]=new T.Group();
  carbine(VM,add('m4'));
  for(const [key,spec] of Object.entries({
    ak:{ub:true},ak12:{rail:true,ub:true},smg:{smg:true},svd:{ext:.24,barrel:.009,mag:'short',scope:true},
    saiga:{ext:-.06,barrel:.016,muzR:.022,mag:'box'}})){
    kalashnikov(VM,add(key),spec);
  }
  machineGun(VM,add('pkm'),[0,.036,-.02],.15,.066);
  servicePistol(VM,add('pistol'));
  airDefenceTube(VM,add('igla'),.13,.04);
  grenadeTube(VM,add('rpg'),.06,.068,-.53);
  const rocket=new Builder();
  rocketBody(rocket,.06,-.53,false);rocket.build(R,groups.rpg);
  for(const [key,group] of Object.entries({gl:buildM203(VM,false),gp:buildM203(VM,true),shotgun:buildMasterkey(VM)}))
    groups[key]=group.g;
  const ret=()=>new T.Object3D();
  for(const [key,{g}] of Object.entries({reddot:microSight(VM,ret(),.066),holo:windowSight(VM,ret(),.07),x2:prismSight(VM,ret(),ret(),.15)})){
    groups[key]=g;
  }
  heavyReceiver(add('mounted'),VM);
  return groups;
}
