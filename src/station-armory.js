// The supply rack uses the same geometry, finish and optics as loose guns.
// All distances in metres. Leave the right window open above the latch rail.
import { G, THREE } from './core.js';
import { fieldGeometry } from './field-geometry.js';
import { armBounds } from './arm-bounds.js';
import { armMaterial } from './carried-arms.js';
import { canvasTex } from './geom.js';
import { block, face } from './industry.js';

const stock=[['pkm','ПКМ'],['svd','СВД'],['saiga','САЙГА'],['rpg','РПГ-7']];
const x0=1.8, step=.9, mid=3.15;
function labels(root){
  const map=canvasTex(1024,64,(c,w,h,r)=>{
    c.fillStyle='#272c2b';c.fillRect(0,0,w,h);
    c.textBaseline='middle';
    c.textAlign='center';
    for(let i=0;i<4;i++){
      const x=(3-i)*256;
      c.fillStyle='#aa9c72';c.fillRect(x+17,7,222,50);
      c.fillStyle='#272e2e';c.fillRect(x+19,9,218,46);
      c.fillStyle='#ffc665';c.font='bold 28px monospace';c.fillText('0'+(i+1),x+53,34);
      c.fillStyle='#ebe4c7';c.font='bold 28px Arial,sans-serif';c.fillText(stock[i][1],x+149,34);
    }
    for(let i=0;i<880;i++){
      c.fillStyle=r()<.6?'#29282173':'#dfdec338';c.fillRect(w*r(),h*r(),3*r(),r()*2);
    }
  },{repeat:false});
  face(root,[mid,.295,4.156],3.6,.227,map,Math.PI);
}

export function stationRack(b,root){
  const paint=0x495746,brass=0xb08f54;
  const rack=[];
  block(b,mid,.297,4.395,3.74,.247,.468,'paint',paint);
  block(b,mid,.428,4.367,3.71,.022,.358,'dark',0x24272a);
  block(b,mid,1.151,4.57,3.77,.087,.113,'wood',0x825e46);
  for(const x of [1.311,3.133,4.997]){
    block(b,x,.79,4.59,.051,1.276,.104,'steel',0x434743);
    block(b,x,.17,4.416,.091,.045,.497,'steel',0x363534);
  }
  for(const [i,[id]] of stock.entries()){
    const x=x0+i*step;
    const fit=armBounds(id),{views}=fieldGeometry(fit);
    const gun=new THREE.Mesh(views[0],armMaterial());
    gun.rotation.y=(i===3?1:-1)*Math.PI*.5;
    gun.position.set(x,.441-fit.low,4.353);
    gun.name='Supply • '+id;gun.receiveShadow=true;
    // No separate shadow pass for the four close-up meshes inside the block.
    root.add(gun);
    for(const sg of [-1,1]){
      block(b,x+sg*.097,.472,4.372,.024,.064,.29,'paint',paint);
      block(b,x+sg*.11,1.151,4.428,.023,.059,.205,'steel',0x777968);
      block(b,x+sg*.11,1.151,4.315,.024,.06,.032,'dark',0x242528);
      block(b,x+sg*.217,1.15,4.508,.019,.025,.017,'steel',brass);
    }
    block(b,x,1.152,4.456,.225,.045,.131,'dark',0x292b2c);
    rack.push({id,pos:new THREE.Vector3(x,.15,3.8),gun,views});
  }
  labels(root);
  return rack;
}
export function updateRack(rack){
  const cam=G.camera.position;
  const range=(cam.x-mid)**2+(cam.z-4.35)**2+cam.y**2;
  const level=range<48?0:range<180?1:2;
  for(const slot of rack){
    slot.gun.visible=range<1089&&!G.survival?.claimed?.has(slot.id);
    slot.gun.geometry=slot.views[level];
  }
}
