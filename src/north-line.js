import { G, V3, smooth, clamp, damp } from './core.js';
import { P } from './player.js';
import { Human } from './humans.js';
import { HUD } from './hud.js';
import { input, hit, key } from './input.js';
import { A, play, musicMode } from './audio.js';
import { playAccent } from './fieldmix.js';
import { FX } from './fx.js';
import { RAIL as R, finishPass } from './north-rail.js';
import { talk, prompt, near, objective, hold, panel, transition, lock, hush, remember, strike, code } from './north-action.js';
import { dial, writeRoute } from './north-ui.js';

export function startLine(n,step){
  n.clock='06:07';n.signed=step==='wire'||step==='signal';n.cart=0;n.route=0;n.point=0;n.knocks=0;n.flash=0;
  n.blackout=n.isolated=false;
  // Reserve the three non-combatants before lighting preparation, so
  // the first glimpse of the crew does not link a skinning program.
  if(step!=='wire')n.jumpers=Array.from({length:3},()=>{
    const h=new Human('us',{head:'head_helmet',invuln:true});
    h.noWeapon=true;h.noCrowd=true;h.hidden=true;h.yaw=-1.36;
    return h;
  });
  musicMode('p2ride');
  if(step==='wire'){
    n.cart=1;n.point=1;broken(n);
  }else if(step==='signal'){
    n.cart=n.point=n.route=1;signal(n);
    talk('N_L01');
  }else if(step==='cart'){
    cart();
  }else{
    remember('start');
    HUD.locCard(['留灯人','北线　/　十四号道岔　06:07','俄罗斯　·　矿山机电维修班　/　夜班长维克托']);
    talk('N_L02',
      'N_L03',
      'N_L04');
    objective('desk','到值班室接电话，查看安雅的留言',R.desk,'值班室');
  }
}
function cart(){
  remember('cart');objective('cart','检修车还压着道岔，去松开后面的制动轮',R.wagon,'检修车');
  talk('N_L05',
    'N_L06','N_L20');
}
function signal(n){
  n.clock='06:21';remember('signal');
  objective('signal','站进避车棚，用十七号灯向车头闪三下',R.shelter,'避车棚');
}
function pass(n){
  remember('signal');n.clock='06:23';
  // Keep the current line intact. A fast player can already be flashing
  // the lamp while the dispatcher is finishing the instructions.
  n.lines.length=0;lock(true);HUD.show(false);HUD.root.classList.add('letterbox');
  objective('passing',null);n.light=true;
  bridgeFog(.0048);
  musicMode('bridge');
  talk('N_L07');
  if(n.subtitle<.55)talk('N_L08');
}
function bridgeFog(density){
  const w=G.north.world;w.fogTarget=w.fogDensity=density;
}
function during(n,dt){
  const t=n.elapsed;
  const nose=104-22*t+.75*Math.pow(Math.max(t-11,0),2);
  for(let i=0;i<3;i++){
    const h=n.jumpers[i],a=t-14.48-.39*i;
    h.hidden=t<3.65||t>17.02;
    if(h.hidden)continue;
    const j=clamp(a,0,1);
    const leave=14.48+.39*i,point=104-22*leave+.75*(leave-11)*(leave-11)+23.4+i*2.1;
    h.pos.set(1.06+.36*smooth((a+.65)/.65)+j*5.58,1.24*(1-j)+j*(1-j)*3.2,
      a<0?nose+23.4+i*2.1:point-11.26*j);
    h.vel.set(a<0||a>1?0:5.6,0,a<0||a>1?0:-7.4);
    h.crouchT=a<0?.64-.41*smooth((a+.6)/.5):smooth((j-.61)/.39);
    h.aim.set(.63,-.11,-.77);
  }
  if(t>=6.87&&t-dt<6.87)talk('N_L09');
  if(t>=10.5&&t-dt<10.5)talk('N_L10');
  if(t>=14&&t-dt<14)talk('N_L11');
  // The cut can be skipped without leaving a dangling vehicle, loop or camera.
  if(t>=19.68||(hit('Space')&&t>.7)){
    finishPass(n);
    for(const h of n.jumpers)h.hidden=true;
    n.jumpers=null;
    broken(n);
  }
}
function broken(n){
  n.blackout=true;n.clock='06:26';remember('wire');
  hush();lock(false);n.shot=null;
  bridgeFog(.0148);P.yaw=-.18;P.pitch=.015;
  HUD.root.classList.remove('letterbox');HUD.show(true);
  objective('wire','桥上的供电线断了，查看通往泵站的线路箱',R.wire,'线路箱');
  talk('N_L12',
    'N_L13',
    'N_L14');
  musicMode('p1dark');
}
export function lineStep(n,dt){
  switch(n.phase){
    case 'desk':{
      const at=near(R.desk,2.47)&&P.pos.z>17.8;
      prompt(at?'按 <kbd>F</kbd> 接电话，翻开交班簿':null);
      if(at&&hit('KeyF')){
        n.lines.length=0;panel('ledger');objective('ledger',null);
        playAccent(A,'DISPATCH');
      }
      break;
    }
    case 'ledger':
      if(hit('KeyF')||hit('Space')){
        panel();cart();
      }break;
    case 'cart':{
      const pos=n.cart?V3(-1.4-n.cart*3.53,1.3,6.34-14.6*n.cart):R.wagon;
      const at=near(pos,2.66);
      prompt(at?'按住 <kbd>F</kbd> 松开制动轮，握住推杆':null);
      if(hold(dt,at,'KeyF',.77)){
        strike(pos);play('rustle',{vol:.49});
        objective('push','把检修车推过白色标记');
        lock(true);n.using=true;
        // The train leaves the yard before it reaches the points. Let the
        // driver report while the crew clears them, not over the bridge cut.
        // A player already on the push bar no longer needs the cart hint.
        const hint=n.lines.indexOf('N_L06');
        if(hint>=0)n.lines.splice(hint,1);
        n.clock='06:12';talk('N_L15','N_L16','N_L21');
        n.x0=P.pos.x;n.z0=P.pos.z;
      }
      break;
    }
    case 'push':{
      const moving=key('KeyW')||key('ArrowUp');
      n.cart=clamp(n.cart+(moving&&n.elapsed>.41?dt/5.62:0),0,1);
      const u=smooth(n.elapsed/.45),z=5.14-14.6*n.cart;
      P.pos.x=n.x0+(-.94-3.53*n.cart-n.x0)*u;P.pos.z=n.z0+(z+2.03-n.z0)*u;
      P.autoLook={target:V3(-1.92-3.53*n.cart,1.24,z-.94),rate:8};
      P.bobAmt=moving?.84:0;
      if(moving){
        P.bobPhase+=dt*1.33;
        if((n.rattle-=dt)<=0){play('roller',{vol:.27,rate:1.04,vary:.15});n.rattle=.48;}
      }
      dial('检修车　'+Math.round(n.cart*100)+'%','按住 <kbd>W</kbd> 推车　·　松开停下',n.cart);
      if(n.cart>=1){
        lock(false);strike(V3(P.pos.x,1,P.pos.z-1.4));
        objective('switch','回到十四号扳道器，确认出站方向',R.switch,'扳道器');
      }break;
    }
    case 'switch':{
      const at=near(R.switch);
      prompt(at?'按 <kbd>F</kbd> 检查道岔位置':null);
      if(at&&hit('KeyF')){
        panel('route');objective('route',null);play('ui',{vol:.46});
      }break;
    }
    case 'route':{
      if(hit('KeyA')||hit('ArrowLeft')){n.route=0;writeRoute(false);play('ratchet',{vol:.29,rate:.92});}
      if(hit('KeyD')||hit('ArrowRight')){n.route=1;writeRoute(true);play('ratchet',{vol:.37,rate:1.08});}
      n.point=damp(n.point,n.route,8,dt);
      if(hit('KeyF')){
        if(n.route){
          panel();n.point=1;strike(R.switch);
          n.signed=true;
          signal(n);talk('N_L17');
        }else{play('tap',{vol:.48});writeRoute(false);}
      }
      break;
    }
    case 'signal':{
      const at=near(R.shelter,1.77);
      prompt(at?`<kbd>B</kbd> 向列车闪灯　${code(n.knocks)}`:null);
      if(at&&(hit('KeyB')||input.lmbPressed)){
        n.pulse=.235;n.knocks++;play('ui',{vol:.43,rate:1+.08*n.knocks});
        if(n.knocks===3){play('knocks',{vol:.6});pass(n);}
      }break;
    }
    case 'passing':during(n,dt);break;
    case 'wire':{
      const at=near(R.wire,2.65);
      prompt(at?'按住 <kbd>F</kbd> 隔离断线，解除东门联锁':null);
      if(hold(dt,at,'KeyF',1.26)){
        n.isolated=true;strike(R.wire);FX.flash(R.wire,0x64bcff,7,6,.119);
        objective('road','走东侧检修路，去泵站找安雅',R.road,'东门');
        talk('N_L18','N_L19');
      }
      break;
    }
    case 'road':{
      const at=near(R.road,3.76);
      prompt(at?'按 <kbd>F</kbd> 沿检修路去泵站':null);
      if(at&&hit('KeyF'))transition('span','06:26　/　北桥','断线','桥上的电缆断了，积水倒灌进检修廊。维克托沿着检修路往东跑，手里的十七号灯还亮着。','power',7.4);
      break;
    }
  }
}
