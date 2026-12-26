// 留灯人 — optional dispatches. Progress belongs to this browser, independent of save slots.
import { G, THREE } from './core.js';
import { read, save } from './preferences.js';
import { Builder, canvasTex } from './geom.js';
import { block, face } from './industry.js';
import { M } from './mats.js';
import { hit } from './input.js';
import { A, play } from './audio.js';
import { playAccent, stopAccent } from './fieldmix.js';

const dispatches = [
  {
    level:1, place:'坍塌', hint:'值班室的咖啡杯旁', time:'04:46', sender:'夜班长', subject:'点名',
    text:'维修班十七人，交灯十六。我的摔坏了，安雅把十七号灯塞给了我。东岗点完名，我就回十四号守道岔。',
    pos:[7.83,.826,-62.11], angle:.23,
  },{
    level:3, place:'升井', hint:'提升机房大门右边，绿色箱子上', time:'05:12', sender:'安雅', subject:'敲门',
    text:'马卡洛夫的人让停罐笼。我没拉闸。科利亚也折回来帮忙了。爸，听见暖气管响，记得回三下。',
    pos:[5.965,.703,-4.65], angle:-.34,
  },{
    level:2, place:'铁马', hint:'从车尾向前，第一只左侧矮木箱上', time:'06:07', sender:'货场调度', subject:'十四号道岔',
    text:'十四号，马卡洛夫的人要封北桥。货场准备发车。岔线塌了，你那头要是能放行，就用灯闪三下。',
    pos:[-.974,2.226,16.915], angle:.36,
  },{
    level:5, place:'最后阵地', hint:'雷达站内，铺着地图的木桌上', time:'07:28', sender:'报务员', subject:'捎封电报',
    text:'桥塌了，矿区中继也断了。东站还有应急信标。谁能发报，请把十四号的坐标和这封报修单一起发给山外。',
    pos:[3.879,.956,1.577], angle:2.7,
  },
];
function reply() {
  const last=read('northLast');
  if(last==='2')return '名册上补报一人。科利亚，上一班的泵站检修工。车票背面有他的签名。十八个人都已撤出矿区。北坡的灯，今晚留给你们。';
  if(last==='1')return '夜班十七个人都报过平安了。南井队看见了窗前的灯，正准备下井。我们守着电台。';
  return '替夜班十七个人谢谢你们捎出那封报修单。东站的方位已经确认。北坡的三盏灯会亮到搜救机进山。';
}
export function northMenu() {
  const resume=read('northStep'), seen=Number(read('northEndings'))&3;
  const step={
    start:'十四号道岔',cart:'检修车',signal:'三次灯号',wire:'桥断之后',power:'北线泵站',knock:'管道回声',
    choice:'信号房',window:'窗台',fuse:'绞车',intake:'地下检修廊',locker:'格栅',valve:'泄压井',
    escort1:'护送安雅',escort2:'护送两人',ridge1:'北坡',ridge2:'北坡',mast1:'中继塔',mast2:'中继塔',
    radio1:'山顶电台',radio2:'山顶电台',
  }[resume];
  return `<section class="north-brief"><small>平行战役　/　06:07　北线</small><h3>十四号道岔</h3>
    <p>你叫维克托，是这座俄罗斯矿山的机电维修班长。女儿安雅没上撤离车。她把十七号矿灯留给你，回去给 Metal 小队开了罐笼。</p>
    <div class="north-actions">${step&&resume!=='start'?`<button data-north="${resume}">继续 · ${step}</button>`:''}
    <button data-north="start">${seen||step?'从头开始':'进入支线'}　›</button>
    ${seen&&resume!=='choice'?'<button data-north="choice">回到抉择</button>':''}</div>
    <small>${received?'主线已发报 · 可在一号台核实方位':'可直接进入 · 进度单独保存'}　/　结局 ${seen===3?2:seen?1:0} / 2</small></section>`;
}
const mask=Number(read('dispatches'));
let found=Number.isInteger(mask)&&mask>=0&&mask<16?mask:0;
let received=found===15 && read('rescue')==='1';
let card=null, label='', life=0, playing=null;
const props=[];
export function countSignals() {
  return dispatches.filter((_,i)=>found & (1<<i)).length;
}
export function journal() {
  const log=dispatches.map((d,i)=>{
    const have=found&(1<<i);
    return `<li class="${have?'kept':''}"><div><time>${d.time}</time>${d.place}　/　${have?d.sender:'未收录'}</div>
      <p>${have?d.text:d.hint}</p></li>`;
  }).join('');
  return `<div class="journal">${northMenu()}<p>主线中靠近琥珀色收信机，按 <kbd>B</kbd> 收录电报。四封收齐后，在雷达站手动发送坐标，把报修单捎到山外，帮维克托确认雷达站。</p>
    <ol>${log}</ol>${received||read("northLast")?`<div class="reply"><b>08:17　北线回电</b>${reply()}</div>`:found===15?'<p>坐标已附上。等你在雷达站按下发送键。</p>':''}</div>`;
}

// Keep the completion tied to the real send key. Choosing a chapter or skipping a film cannot create it.
export function sendCoordinates() {
  if(found!==15) return;
  received=true; save('rescue',1);
}
export function rescueCard() {
  if(!received&&!read("northLast")) return '';
  playAccent(A,'ALLHOME');
  return `<div class="reply"><b>留灯人　 /　 北线回电 　 08:17</b>${reply()}</div>`;
}

function makeRadio(i) {
  const root=new THREE.Group(),b=new Builder();
  const glow=new THREE.MeshStandardMaterial({color:0x392316, emissive:0xffaf34, emissiveIntensity:2.3});
  const body=new THREE.MeshStandardMaterial({color:0xb16a23,roughness:.52,metalness:.22});
  block(b,0,.105,0,.26,.205,.105,'case');
  for(const x of [-.126,.126]) block(b,x,.105,0,.02,.21,.111,'dark',0x212324);
  block(b,0,.112,.054,.202,.138,.009,'dark',0x212224);
  for(let k=0;k<6;k++) block(b,0,.058+.011*k,.061,.165,.004,.007,'steel',0xa69e7c);
  block(b,0,.15,.06,.165,.036,.009,'lamp');
  for(let j=0;j<12;j++)block(b,-.071+j*.013,.158,.067,.002,j%3 ? .012 : .021,.005,'dark',0x232327);
  for (const x of [.044,.099]) b.cyl(x,.218,0,.022,.022,.033,'dark',0x373939,0,0,0,12);
  b.cyl(-.096,.301,-.019,.005,.009,.21,'dark',0x363a35,0,0,.08,7);
  b.cyl(-.103,.406,-.019,.007,.007,.025,'lamp',0);
  block(b,0,.212,.041,.20,.011,.008,'lamp');
  b.build({...M,case:body,lamp:glow},root);
  const map=canvasTex(256,64,(x,w,h)=>{
    x.fillStyle='#372615';x.fillRect(0,0,w,h);x.fillStyle='#ffc875';x.font='bold 42px monospace';x.fillText('РС-0'+(i+1),56,46);
  },{repeat:false});
  face(root,[0,.074,-.054],.177,.046,map,Math.PI,0,.6);
  root.userData.light=glow;root.name='dispatch-'+(i+1);
  return root;
}
export function attachRadio(parent,i,car=null) {
  const root=props[i]??=makeRadio(i);
  root.position.set(...dispatches[i].pos);
  root.rotation.y=dispatches[i].angle;
  root.userData.car=car;root.visible=!(found&(1<<i));
  parent.add(root);
}

function show(key,html) {
  if(key===label) return;
  label=key;
  if(!key) { if(card) card.hidden=true; return; }
  if(!card){
    card=document.createElement('aside');
    card.className='dispatch';card.setAttribute('role','status');
    document.getElementById('ui').append(card);
  }
  card.hidden=false;card.innerHTML=html;
}
export function resetSignal() {
  show('');life=0;
  if(playing){playing.stop();playing=null;}
  stopAccent(A);
}
function collect(i,weapon,defs){
  found|=1<<i;
  save('dispatches',found);
  props[i].visible=false;
  const info=dispatches[i], count=countSignals();
  const rounds=defs[weapon.prim]?.mag||0;
  if(rounds) weapon.st[weapon.prim].reserve+=rounds;
  life=8.5;
  show('log'+i,`<b>${info.time}　 ${info.sender} · ${info.subject}</b>
    <p>${info.text}</p><small>留灯人　${count} / 4　　主武器备弹 +${rounds}</small>`);
  playing=play('knocks',{vol:.48,rev:.11,rate:i===1?1:.88});
  playAccent(A,'DISPATCH');
}
export function updateSignal(dt,player,weapon,defs,enabled) {
  if(!enabled||!player.alive||G.state!=='play') { if(label)resetSignal();return; }
  if(life>0){
    life-=dt;
    if(life<=0)show('');
    else return;
  }
  const i=dispatches.findIndex(d=>d.level===G.lvl), prop=props[i];
  if(!prop||!prop.visible||prop.userData.car?.falling||!player.enabled||player.mounted||player.scriptMove) {
    show(''); return;
  }
  prop.userData.light.emissiveIntensity=2.65+1.45*Math.sin(G.t*4.75);
  const p=player.pos,[x,y,z]=dispatches[i].pos;
  const dist=Math.hypot(p.x-x,p.z-z);
  // Lift below the floor, roof above the table and adjacent rooms cannot collect through a wall.
  if(dist>6||Math.abs(p.y+.85-y)>1.44||
     (i===0&&p.x<3.5)||(i===1&&p.z< -5.99)||(i===3&&(p.z>4.73||p.x>7.72))) {show('');return;}
  if(dist>2.4) {
    const n=Math.ceil(dist);
    show('near'+n,`<b>微弱信号　/　${n} 米</b><span>${dispatches[i].hint}</span>`);
  } else {
    show('ready',`<b><kbd>B</kbd>　收录夜班电报</b><span>留灯人　 ${countSignals()} / 4</span>`);
    if(hit('KeyB'))collect(i,weapon,defs);
  }
}
