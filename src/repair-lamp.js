// One portable warning light. Both sides of the cut use the very same prop.
import { THREE as T, smooth, clamp } from './core.js';
import { Panels } from './motor-kit.js';

let lamp,halo,lens;
// A short afterglow makes the signal readable even when a frame stalls.
export function threeShort(t){
  const s=((t%4)+4)%4, pulse=s%.51;
  return s<1.53 ? smooth(clamp(pulse/.095,0,1))*smooth(clamp((.395-pulse)/.175,0,1)) : 0;
}
export function signalFace(txt,base='#303a3d',ink='#f4e3b5',ratio=4){
  const canvas=document.createElement('canvas');
  canvas.width=768;canvas.height=Math.round(768/ratio);
  const ctx=canvas.getContext('2d'), w=canvas.width,h=canvas.height;
  ctx.fillStyle=base;ctx.fillRect(0,0,w,h);
  ctx.strokeStyle=ink;ctx.lineWidth=4;ctx.strokeRect(9,9,w-18,h-18);
  ctx.font=`900 ${Math.floor(h*.58)}px Arial, sans-serif`;
  ctx.textBaseline='middle';ctx.textAlign='center';ctx.fillStyle=ink;
  ctx.fillText(txt,w*.5,h*.55,w-45);
  for(let i=0;i<2400;i++){
    ctx.fillStyle=i%2?'#09111d28':'#e9e9e920';
    ctx.fillRect(17*i%w,((i*i*19)%1511)*h/1511,3,1.5);
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return new T.MeshBasicMaterial({map});
}
export function softAmber(){
  const c=document.createElement('canvas');c.width=c.height=128;
  const ctx=c.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64);
  for(const [x,a] of [[0,1],[.09,.94],[.23,.45],[.46,.16],[.7,.04],[1,0]])
    g.addColorStop(x,'rgba(255,255,255,'+a+')');
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
  return new T.CanvasTexture(c);
}
function makeLamp(){
  lamp=new T.Group();lamp.name='14 · service road';
  const b=new Panels(),rust=0x764733, iron=0x344146, snow=0xdae1e9;
  b.rod(0,.95,0,.057,2.6,iron);
  b.rod(0,.31,0,.085,.64,rust);
  for(const side of [-1,1]){
    b.link([0,.71,0],[side*.41,-.1,.29],.027,iron);
    b.link([0,.67,-.02],[side*.31,-.1,-.35],.027,iron);
    b.rod(side*.14,2.13,0,.013,.44,iron);
  }
  b.block(.05,1.41,0,1.47,.415,.08,rust);
  b.block(.05,1.622,.009,1.49,.037,.13,snow);
  b.block(-.08,.75,.08,.33,.45,.25,0x44504b);
  b.block(-.08,.9,.21,.24,.071,.03,iron);
  b.rod(0,1.98,0,.191,.1,iron);
  b.rod(0,2.32,0,.172,.062,rust);
  b.rod(-.009,2.35,0,.19,.044,snow,0,-.04,13,.79);
  for(let i=0;i<3;i++)b.rod(0,1.74+i*.074,0,.07,.045,0xffbd54);
  b.build(lamp,'lamp');
  const face=new T.Mesh(new T.PlaneGeometry(1.423,.37),signalFace('14   ·   ЗИМНИК   →','#b05422','#fff2bd'));
  face.position.set(.05,1.41,.081);lamp.add(face);
  lens=new T.Mesh(new T.CylinderGeometry(.133,.147,.28,16),new T.MeshBasicMaterial());
  lens.position.y=2.157;lamp.add(lens);
  halo=new T.Sprite(new T.SpriteMaterial({map:softAmber(),color:0xff993f,depthWrite:false,transparent:true,blending:T.AdditiveBlending}));
  halo.position.set(0,2.15,.16);lamp.add(halo);
}
export function roadLamp(parent){
  if(!lamp)makeLamp();
  parent.add(lamp);
  pulseLamp(-1);
  return lamp;
}
export function pulseLamp(t){
  const a=threeShort(t);
  halo.material.opacity=.1+.86*a;
  halo.scale.setScalar(1.08+2.08*a);
  lens.material.color.setRGB(.95+a*5.8,.21+a*2.42,.023+a*.29);
}
export function detachLamp(){lamp?.removeFromParent();}
