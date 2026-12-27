import { THREE as T, G, V3, clamp, dirFromYawPitch } from './core.js';
import { P } from './player.js';
import { WP, busy } from './weapon.js';
import { HUD } from './hud.js';
import { hit, key, input } from './input.js';
import { play } from './audio.js';
import { groundY } from './physics.js';
import { canBuildCover, buildCover } from './relief-cover.js';
import { deploySentry } from './watch-sentry.js';
import { SHOP, fieldCount, callSupport } from './survival-rules.js';

function outline(){
  const group=new T.Group();
  group.name='Field placement';
  const mat=new T.LineBasicMaterial({color:0x5cffda,transparent:true,opacity:.8,depthWrite:false});
  for(const id of [11,12]){
    const cube=new T.BoxGeometry(id===11?2.32:.81,id===11?1.07:1.19,id===11?.68:.81);
    const marker=new T.LineSegments(new T.EdgesGeometry(cube),mat);
    cube.dispose();marker.position.y=id===11?.541:.6;group.add(marker);
  }
  G.scene.add(group);group.visible=false;
  return group;
}
export function engineers(s){
  s.sentries=[];
  let guide=null,wait=false;
  const forward=V3(),point=V3();
  const fore=1.52;
  function cancel(){
    if(!s.building)return;
    s.building=null;
    if(guide)guide.visible=false;
    HUD.setHold(null);HUD.setPrompt(null);G.otherPrompt=false;
    if(WP.fieldTool)WP.fieldTool.visible=false;
  }
  function update(dt){
    for(let i=s.sentries.length-1;i>=0;i--)s.sentries[i].update(dt);
    const id=key('KeyJ')||hit('KeyJ')?11:key('KeyK')||hit('KeyK')?12:0;
    if(!id || !P.alive || G.sortie || s.shopping || s.treat || s.repair){
      wait=false;cancel();return false;
    }
    if(wait)return false;
    const item=SHOP[id-1];
    const obstruct=P.mounted||P.scriptMove||WP.hidden||busy()||input.lmb||input.rmb||P.sprinting;
    if(obstruct||!s.stock[id]||fieldCount(s,id)>=item.limit){
      if(!obstruct||!input.lmb&&!input.rmb)HUD.toast(obstruct?'双手被占用，先结束当前动作':
        !s.stock[id]?'按 B 购买'+item.name+' · '+item.price+' 军费':item.name+' · 已达上限');
      cancel();wait=true;return false;
    }
    dirFromYawPitch(P.yaw,0,forward);
    point.copy(P.pos).addScaledVector(forward,fore);
    const roof=Math.abs(P.pos.y-4.3)<.34;
    point.y=roof?4.3:groundY(point.x,point.z);
    const valid=Math.abs(point.y-P.pos.y)<.56&&canBuildCover(s,point,forward);
    if(s.building?.id!==id){
      cancel();s.building={id,valid,u:0,pos:point.clone(),stage:0};WP.checkT=-1;
    }
    const work=s.building;
    const moved=work.pos.distanceToSquared(point)>.19;
    if(!valid||moved){work.u=0;work.stage=0;work.pos.copy(point);}
    work.valid=valid;
    guide??=outline();guide.visible=true;
    guide.position.copy(point);guide.rotation.y=Math.abs(forward.x)>Math.abs(forward.z)?Math.PI/2:0;
    guide.children[0].visible=id===11;guide.children[1].visible=id===12;
    guide.children[0].material.color.set(valid?0x58edc9:0xff7249);
    G.otherPrompt=true;
    if(!valid){
      HUD.setHold(null);
      HUD.setPrompt('位置受阻　·　移至屋顶或室外空地，避开补给车道');return true;
    }
    work.u=clamp(work.u+dt/item.duration,0,1);
    const now=Math.floor(work.u*5);
    if(now!==work.stage){
      work.stage=now;
      if(id===11&&(now===1||now===3)){
        play(roof?'stock':'spade',{vol:.42,rate:now===1?1.13:1.29,rev:.14});
        const loc=point.clone().addScaledVector(forward,-.86);loc.y+=.16;
        G.fx.smoke?.(loc,{color:0xccd8dd,grow:1.48,alpha:.38,life:.46,vy:1.04,size:.67});
      }else if(id===12&&now<5)play(now%2?'tap':'clasp',{vol:.29,rate:.71+now*.11,rev:.08});
    }
    HUD.setPrompt((id===12?'架设哨戒机枪':roof?'码放沙袋':'构筑野战掩体')+'　·　松开 <kbd>'+item.hotkey+'</kbd> 取消');
    HUD.setHold(work.u);
    guide.children[0].material.opacity=.71-work.u*.33;
    if(work.u<1)return true;
    let result;
    const ok=callSupport(s,id,()=>{
      result=id===12?deploySentry(s,point,P.yaw):buildCover(s,point,forward,{owner:'player',hp:480,progress:1,dig:true});
      return !!result;
    });
    if(ok){
      play(id===12?'gatebolt':'thud',{pos:result.pos,ref:4,vol:.71,rate:.82});
      HUD.toast(id===12?'哨戒机枪就绪 · 自动跟踪地面目标':result.pit?'单兵掩体就绪 · 按 C 蹲下避弹':'沙袋就绪 · 按 C 蹲下避弹');
      s.radio?.(id===12?'sentry':'fortify');
    }
    wait=true;cancel();return false;
  }
  function blast(p,r,damage){
    if(s.phase!=='combat'||!(r>0))return;
    for(const field of [s.covers,s.sentries]){
      for(let i=(field?.length||0)-1;i>=0;i--){
        const post=field[i],d=p.distanceTo(post.pos);
        if(d<r)post.hurt(damage*1.71*(1-d/r));
      }
    }
  }
  function dispose(){
    cancel();
    if(guide){
      for(const child of guide.children)child.geometry.dispose();
      guide.children[0].material.dispose();guide.removeFromParent();guide=null;
    }
    for(const post of [...s.sentries])post.dispose();
  }
  return {update,cancel,dispose,blast};
}
