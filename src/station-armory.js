// The supply rack uses the same geometry, finish and optics as loose guns.
// All distances in metres. Leave the right window open above the latch rail.
import { G, THREE } from './core.js';
import { fieldGeometry } from './field-geometry.js';
import { armBounds } from './arm-bounds.js';
import { armMaterial } from './carried-arms.js';
import { canvasTex } from './geom.js';
import { RACK,canTake,nearestSlot,rifleGlyph } from './rack-guide.js';
import { WP } from './weapon.js';
import { block, face } from './industry.js';

const stock=[['pkm','ПКМ'],['svd','СВД'],['saiga','САЙГА'],['rpg','РПГ-7']];
const {first:x0,gap:step,x:mid}=RACK;
function guide(root){
  // The painted strip sits on the concrete between door and window. The marker
  // is depth-tested and shares no material with guns carried by soldiers.
  const map=canvasTex(512,112,(c,w,h)=>{
    c.fillStyle='#0d1a21';c.fillRect(0,0,w,h);
    c.strokeStyle='#ffd477';c.lineWidth=5;c.strokeRect(4,4,w-8,h-8);
    c.fillStyle='#ffd477';rifleGlyph(c,75,55,5);
    c.font='bold 52px "Microsoft YaHei",sans-serif';c.textAlign='left';c.textBaseline='middle';
    c.fillText('枪架',155,58);c.fillRect(285,25,56,61);
    c.fillStyle='#13212b';c.font='bold 46px Arial';c.fillText('F',298,59);
    c.fillStyle='#fff2d4';c.font='bold 47px "Microsoft YaHei",sans-serif';c.fillText('拿取',363,58);
  },{repeat:false});
  const g=new THREE.Mesh(new THREE.PlaneGeometry(1.26,.276),
    new THREE.MeshBasicMaterial({map,toneMapped:false,transparent:true,depthWrite:false}));
  g.position.set(2.37,1.985,4.419);g.rotation.y=Math.PI;g.scale.setScalar(1.38);
  g.name='Relay / armory sign';root.add(g);
  return g;
}
function rackMetal(){
  const base=armMaterial(),m=base.clone();
  m.onBeforeCompile=sh=>{
    base.onBeforeCompile(sh);
    sh.fragmentShader=sh.fragmentShader
      .replace('#include <emissivemap_fragment>','totalEmissiveRadiance *= .038;')
      .replace('#include <opaque_fragment>',`
      float glint=1.-abs(dot(normal,normalize(vViewPosition)));
      outgoingLight+=emissive*(.04+.95*glint*glint*glint);
      #include <opaque_fragment>
    `);
  };
  m.customProgramCacheKey=()=> 'rack-supply-metal';
  m.emissive.set(0xffc15e);return m;
}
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
    const gun=new THREE.Mesh(views[0],rackMetal());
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
    rack.push({id,pos:new THREE.Vector3(x,.15,RACK.z),gun,views});
  }
  // A shallow enclosure projects in front of the upright cable trunk.
  block(b,2.37,1.985,4.546,1.79,.421,.236,'steel',0x374248);
  labels(root);rack.guide=guide(root);
  return rack;
}
export function updateRack(rack){
  const cam=G.camera.position;
  const range=(cam.x-mid)**2+(cam.z-4.35)**2+cam.y**2;
  const level=range<48?0:range<180?1:2;
  const nearest=G.player?nearestSlot(rack,G.player.pos):null;
  const claimed=G.survival?.claimed;
  const beat=.5+.5*Math.sin(G.t*2.52);
  let any=false;
  for(const slot of rack){
    slot.available=canTake(slot.id,WP,claimed);
    any||=slot.available;
    slot.gun.material.emissiveIntensity=slot.available?
      (nearest===slot?.46+.12*beat:.125+.053*beat):0;
    slot.gun.visible=range<1089&&!G.survival?.claimed?.has(slot.id);
    slot.gun.geometry=slot.views[level];
  }
  rack.guide.visible=any&&range<160&&!G.sortie&&G.state==='play';
  rack.guide.material.opacity=.956+.044*beat;
}
