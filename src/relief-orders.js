import {G,V3,clamp,fwdYaw,rightYaw} from './core.js';

// Clockwise, with the two flanks aligned to the east and west spokes.
export const orders=[
  ['hold','守住阵地','固守各自当前位置','M5 4H19V14L12 21L5 14ZM9 10H15M12 7V13'],
  ['follow','跟随','跟随我在地面移动','M4 19L11 12L4 5M12 19L19 12L12 5'],
  ['right','右翼','向东侧防线展开','M3 12H21M13 4L21 12L13 20'],
  ['repair','维修','前往受损设施抢修','M14 5L11 8L12 12L4 20L2 18L10 10L9 6L14 2L13 6L16 9L21 7L19 12L15 13'],
  ['floor','一楼','退回站内守住一楼','M3 11L12 3L21 11M5 10V21H19V10M10 21V14H14V21'],
  ['aid','救助','近身亲救 · 远处派员','M9 3H15V9H21V15H15V21H9V15H3V9H9Z'],
  ['left','左翼','向西侧防线展开','M21 12H3M11 4L3 12L11 20'],
  ['cover','掩护','掩护我面向的方向','M3 10V4H9M15 4H21V10M3 14V20H9M15 20H21V14M9 12H15M12 9V15']
].map(([id,label,hint,icon])=>({id,label,hint,icon}));

export function issueOrder(s,id,player){
  const entry=orders.find(item=>item.id===id);
  if(!entry||!s.squad.length)return '暂无队员 · 先呼叫小队';
  const cancel=s.command?.id===id;
  if(!cancel){
    if(id==='aid'&&!s.squad.some(m=>m.wounded))return '无人重伤';
    if(id==='aid'&&!s.squad.some(m=>!m.wounded))return '无可派队员 · 靠近伤员后选择救助';
    if(id==='repair'&&!s.facility?.nearest(player.pos,100))return '暂无受损设施';
  }
  // A single rescue or repair should not pull six people out of cover.
  if(!cancel&&(id==='aid'||id==='repair')){
    s.taskOrder=id;
    s.taskAt=0;
    return '雪隼 · '+entry.hint;
  }
  s.command=cancel?null:{id,label:entry.label,origin:player.pos.clone(),yaw:player.yaw};
  s.taskOrder=null;
  for(const m of s.squad){
    m.cancelWork?.();
    m.holdAt=id==='hold'&&!cancel&&!m.h.sit&&m.h.grounded?m.h.pos.clone():null;
    if(!m.task&&!m.helper)m.goal=m.route=m.home=m.blockedPost=null;
    m.ct=.05;m.nextChoice=m.ptT=0;
  }
  return cancel?'雪隼 · 恢复自主防守':'雪隼 · '+entry.hint;
}

// Search within the *current* flood, without accepting a wrapped index on
// the other side of the yard. Used by formation posts and aid approaches.
export function nearPost(nav,at,radius,kind,penalty){
  let goal,score=Infinity;
  const cx=Math.round(at.x*2),cz=Math.round(at.z*2),r=Math.ceil(radius*2);
  for(let ix=cx-r;ix<=cx+r;ix++)for(let iz=cz-r;iz<=cz+r;iz++){
    const x=ix*.5,z=iz*.5,i=nav.index(x,z);
    if(Math.abs(x)>21.5||!(nav.parent[i]>=0))continue;
    const d=Math.hypot(x-at.x,z-at.z);
    if(d>radius||d>=score)continue;
    const value=d+penalty(x,z,d)+nav.cost[i]*.003;
    if(value<score){score=value;goal={x,z,i,kind};}
  }
  return goal;
}

const floorPosts=[[-4.5,-3],[4.5,-3],[0,-4],[-4,2],[2,-1],[5.5,1]];
const anchor=V3(),lateral=V3();
export function commandPost(s,m,nav,reserved,aim){
  const command=s.command,id=m.temporary||s.relief&&command?.id==='follow'?'floor':command?.id;
  if(!id||m.wounded)return;
  const slot=m.squadId-1,side=slot%2?1:-1,row=slot>>1;
  if(id==='hold')anchor.copy(m.holdAt??=m.h.pos.clone());
  if(id==='floor'){
    const [x,z]=floorPosts[slot];anchor.set(x,.15,z);
  }
  if(id==='left'||id==='right'){
    const sign=id==='left'?-1:1;
    anchor.set(sign*(11.5+side*1.65),0,-15+row*4);
    aim.set(sign*42,1.4,-12);
  }
  if(id==='follow'||id==='cover'){
    const follow=id==='follow',p=follow?G.player.pos:command.origin;
    const yaw=follow?G.player.yaw:command.yaw;
    const ahead=fwdYaw(yaw);
    anchor.copy(p).addScaledVector(ahead,follow?-1.7-row*1.55:2.4+row*.7)
      .addScaledVector(rightYaw(yaw,lateral),side*(follow?1.6:2+row*1.72));
    if(follow)m.followFrom=p.clone();
    else aim.copy(p).addScaledVector(ahead,38).setY(1.46);
  }
  anchor.x=clamp(anchor.x,-20,20);anchor.z=clamp(anchor.z,-32,nav.south-2);
  return nearPost(nav,anchor,5,id,(x,z)=>{
    if(id==='floor'&&(Math.abs(x)>7.1||Math.abs(z)>4.1))return Infinity;
    if(id==='follow'&&Math.abs(G.player.pos.x)<7.6&&Math.abs(G.player.pos.z)<4.5&&
       (Math.abs(x)>7.1||Math.abs(z)>4.1))return Infinity;
    const near=(p,r)=>p&&Math.hypot(p.x-x,p.z-z)<r;
    if(near(G.player.pos,1)||s.squad.some(o=>o!==m&&near(o.goal,1.15)))return Infinity;
    return (reserved(s,{x,z})?12:0)+(near(m.blockedPost,.85)?7:0);
  });
}
