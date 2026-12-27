// The hand target, sight glass and ballistic plate share a single frame.
// Local -Z faces the threat. The lower legs and gun arm remain exposed.
import {G,THREE as T,V3,UP,clamp,angDiff,yawOf,fwdYaw,rightYaw} from './core.js';
import {J} from './humans.js';
import {armBounds} from './arm-bounds.js';
import {Panels} from './motor-kit.js';
import {play} from './audio.js';

const half=.345,height=.665,corner=.083,handleX=-.078,handleY=.048,handleZ=.118;
const view=.445,vw=.206,vh=.091;
const direction=V3(),center=V3(),delta=V3();
let stock;
function model(){
  const group=new T.Group(),b=new Panels();
  const coat=0x37494e,rubber=0x151d24,rim=0x58686d,steel=0x9da5a3,tape=0x55dac7;
  const outline=new T.Shape();
  const a=half-corner,l=height-corner;
  outline.moveTo(-a,-height);
  for(const [x,y] of [[a,-height],[half,-l],[half,l],[a,height],[-a,height],[-half,l],[-half,-l]])outline.lineTo(x,y);
  outline.closePath();
  const slot=new T.Path();
  slot.moveTo(-vw,view-vh);slot.lineTo(-vw,view+vh);
  slot.lineTo(vw,view+vh);slot.lineTo(vw,view-vh);slot.closePath();
  outline.holes.push(slot);
  const plate=new T.ExtrudeGeometry(outline,{depth:.044,bevelSegments:1,bevelThickness:.004,bevelSize:.004});
  b.add(plate,0,0,-.022,1,1,1,coat);plate.dispose();
  // Thick recessed armoured glass with a rubber gasket on each face.
  b.block(0,view,0,vw*2,vh*2,.037,0xbad2d9,0,0,0,0,'glass');
  for(const side of [-1,1]){
    const s=side;
    b.block(0,s*height,0,2*a,.023,.064,rubber);
    b.block(s*half,0,0,.023,2*l,.064,rubber);
    for(const k of [-1,1]){
      b.block(s*(half-corner*.5),k*(height-corner*.5),0,.122,.023,.064,rubber,0,0,-s*k*.785);
      b.block(0,view+k*(vh+.013),s*.031,2*vw+.079,.038,.025,rubber);
      b.block(k*(vw+.016),view,s*.031,.04,vh*2,.025,rubber);
      b.block(0,view+k*(vh+.023),s*.044,2*vw+.079,.017,.008,rim);
    }
    // Edge skids and a replaceable lower plate. Bolt heads are proud of
    // the front face. Recognition tape wraps onto the back for friendlies.
    b.block(s*.288,-.093,-.035,.042,.886,.022,rim,0,0,0,.005);
    for(const y of [-.564,-.298,-.013,.271,.42,.56]){
      b.rod(s*.288,y,-.046,.012,.012,steel,Math.PI/2,0,6);
    }
    b.block(s*.302,.212,0,.084,.05,.077,tape);
    b.block(s*.302,.154,0,.084,.017,.077,tape);
    for(const [y,col] of [[.109,tape],[.027,0xd4dbcc]]){
      b.block(s*.079,y,-.035,.18,.042,.009,col,0,0,-s*.48);
    }
    b.block(0,-.433,s*.032,.506,.276,.021,rubber,0,0,0,.005);
    for(let i=0;i<3;i++)b.block(0,-.501+i*.071,s*.047,.46,.028,.012,coat);
    b.block(handleX,handleY+s*.119,.071,.064,.047,.125,rim);
    b.block(-.235,handleY+s*.171,.034,.094,.028,.018,rubber);
  }
  b.rod(handleX,handleY,handleZ,.022,.238,rubber);
  for(let i=0;i<7;i++)b.rod(handleX,handleY-.083+i*.028,handleZ,.024,.006,coat);
  b.block(-.215,handleY,.047,.134,.257,.04,0x263036,0,0,0,.008);
  b.build(group,'Ballistic shield');
  return group;
}

export function issueShield(h,weapon,onBreak){
  const fit=armBounds(weapon),pistol=weapon==='pistol';
  h.gunKind=weapon;
  if(pistol)h.sidearm=1;
  else h.dropWeapon=weapon;
  const group=(stock??=model()).clone(),normal=V3(),right=V3();
  group.name='Watch shield';group.visible=false;G.scene.add(group);
  // Keep the shield upright through the recoil cycle. Independent right
  // arm extension brings the muzzle past the shooter's right-hand edge.
  function pose(leftShoulder,rightShoulder,leftPalm,rightPalm){
    const turn=clamp(angDiff(h.yaw,yawOf(h.aim)),-.31,.31);
    const yaw=h.yaw+.74*turn;
    fwdYaw(yaw,normal);rightYaw(yaw,right);
    center.lerpVectors(leftShoulder,rightShoulder,.5);
    const lift=Math.max(h.pos.y+height+.036,center.y-.269);
    group.position.copy(center).addScaledVector(normal,.443).addScaledVector(right,-.102).setY(lift);
    group.rotation.y=yaw;
    leftPalm.copy(group.position).addScaledVector(normal,-handleZ)
      .addScaledVector(right,handleX).addScaledVector(UP,handleY);
    const at=h.aimT,kick=h.recoil;
    rightPalm.copy(center).addScaledVector(right,.338)
      .addScaledVector(normal,.301+at*(pistol?.15:.087)-.047*kick)
      .addScaledVector(UP,-.212+.236*at+.027*kick);
    // Rotate the whole rig through large changes of bearing. Letting the
    // gun snap to the new target first would sweep it through the shield.
    direction.copy(normal).addScaledVector(UP,-.67).normalize();
    const pitch=Math.asin(clamp(h.aim.y,-.97,.97));
    fwdYaw(yaw+clamp(angDiff(yaw,yawOf(h.aim)),-.12,.12),delta)
      .multiplyScalar(Math.cos(pitch)).setY(Math.sin(pitch));
    direction.lerp(delta,at).addScaledVector(UP,(pistol?.22:.075)*kick).normalize();
    h.weaponUp.copy(UP).addScaledVector(direction,-direction.y).normalize();
    const rear=h.j[J.W0].copy(rightPalm).addScaledVector(direction,-fit.grip)
      .addScaledVector(h.weaponUp,fit.gripDrop);
    h.j[J.W1].copy(rear).addScaledVector(direction,fit.length);
  }
  function rayTest(o,d,max){
    if(h.shield!==shield||!h.alive||h.hidden||h.removed||h.sit||h.grips||h.noWeapon||h.firstPose)return null;
    const facing=d.dot(normal);
    if(facing>=-1e-6)return null;
    delta.subVectors(o,group.position);
    const t=(.026-delta.dot(normal))/facing;
    if(t<0||t>=max)return null;
    delta.addScaledVector(d,t);
    const x=Math.abs(delta.dot(right)),y=Math.abs(delta.y);
    if(x>half||y>height||x+y>half+height-corner)return null;
    return {t,mat:'metal',part:'shield',shield,normal:normal.clone(),point:o.clone().addScaledVector(d,t)};
  }
  // Radial damage is reduced only when the segment from the source to the
  // casualty actually passes through this plate. There is no rear armour.
  function covers(from,to){
    direction.subVectors(to,from);
    const length=direction.length();
    return length>.01&&!!rayTest(from,direction.divideScalar(length),length);
  }
  // Ray queries also run for target selection and crossfire checks. Only
  // the winning hit of an actual shot, blow or blast spends durability.
  function hurt(damage){
    if(h.shield!==shield||!h.alive||h.removed||!Number.isFinite(damage)||damage<=0)return;
    shield.hp=Math.max(0,shield.hp-damage);
    if(shield.hp>0)return;
    group.visible=false;
    group.removeFromParent();
    h.shield=null;
    if(pistol)h.sidearm=2;
    const pane=group.position.clone().addScaledVector(UP,view);
    G.fx.debrisBurst?.(group.position,7,{mat:'metal',speed:2.9,min:.063,size:.23,shape:'shard',life:1.77});
    G.fx.debrisBurst?.(pane,11,{mat:'glass',speed:3.7,min:.018,size:.072,shape:'shard',life:1.21});
    play('metal',{pos:group.position,vol:.95,ref:6,rate:.69});
    play('glass',{pos:pane,vol:.8,ref:6,rate:.86});
    onBreak?.();
  }
  function block(from,to,absorbed){
    if(!covers(from,to))return false;
    hurt(absorbed);
    return true;
  }
  const maxHp=pistol?150:120;
  const shield={group,pose,rayTest,covers,right,normal,hp:maxHp,maxHp,hurt,block};
  h.shield=shield;
}
