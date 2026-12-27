// Contact symbols only. Projection, the radar's orientation and rim clamping
// use the same transform as infantry. Positions come from the live simulation.
const friend='#73f4ce', hostile='#ff6d50';
export function watchContacts(ctx,s,project,k,yaw,t){
  ctx.save();
  ctx.lineCap='round';ctx.lineJoin='round';
  function mark(pos,kind,angle=0,enemy=false,hp=1){
    const pt=project(pos);
    if(!pt)return;
    const {x,y,edge}=pt;
    const air=kind==='hind'||kind==='heli',armor=kind==='btr',post=kind==='sentry';
    const color=enemy?hostile:friend;
    const scale=edge?.76:1;
    ctx.save();ctx.translate(x,y);ctx.scale(k*scale,k*scale);
    ctx.fillStyle='#061417e0';ctx.strokeStyle=color;ctx.lineWidth=1.4;
    if(air){
      ctx.beginPath();ctx.arc(0,0,6.4,0,Math.PI*2);ctx.fill();ctx.stroke();
      ctx.rotate(t*3.7);ctx.lineWidth=1.8;
      ctx.beginPath();ctx.moveTo(-4.1,0);ctx.lineTo(4.1,0);ctx.moveTo(0,-4.1);ctx.lineTo(0,4.1);ctx.stroke();
    }else if(post){
      ctx.fillRect(-3,-2,6,5);ctx.strokeRect(-3,-2,6,5);
      ctx.beginPath();ctx.moveTo(0,-2);ctx.lineTo(0,-5.3);ctx.stroke();
    }else{
      ctx.rotate(yaw-angle);
      const w=armor?4.3:kind==='bike'?1.8:3.3,l=armor?5.7:4.5;
      ctx.beginPath();ctx.moveTo(0,-l-1.3);ctx.lineTo(w,-l+1.5);ctx.lineTo(w,l);
      ctx.lineTo(-w,l);ctx.lineTo(-w,-l+1.5);ctx.closePath();ctx.fill();ctx.stroke();
      ctx.fillStyle=color;
      if(armor){
        ctx.fillRect(-2,-2,4,4);ctx.fillRect(-.85,-6,1.7,5);
      }else ctx.fillRect(-w*.62,-l*.56,w*1.24,2);
    }
    ctx.restore();
    if(hp<.995&&hp>0&&!edge){
      ctx.fillStyle='#04151df5';ctx.fillRect(x-6*k,y+7*k,12*k,3*k);
      ctx.fillStyle=hp<.32?'#ffbf71':color;ctx.fillRect(x-5*k,y+7.75*k,10*hp*k,1.5*k);
    }
  }
  if(s.facility){
    for(const u of Object.values(s.facility.units)){
      const jam=u.id==='jammer';
      if(!u.active||(jam?u.broken:!u.broken))continue;
      const p=project(u.pos);if(!p)continue;
      ctx.save();ctx.translate(p.x,p.y);ctx.scale(k,k);
      ctx.fillStyle='#111b23';ctx.fillRect(-5,-5,10,10);
      ctx.strokeStyle=jam?'#ff7351':'#ffcf7d';ctx.lineWidth=1.5;
      ctx.strokeRect(-5,-5,10,10);
      ctx.beginPath();ctx.moveTo(-2.6,0);ctx.lineTo(2.6,0);
      ctx.moveTo(0,-2.6);ctx.lineTo(0,2.6);ctx.stroke();
      ctx.restore();
    }
  }
  for(const a of s.transports){
    if(!a.dead&&a.group?.visible&&a.t>=0)mark(a.group.position,a.type,a.group.rotation.y);
  }
  for(const c of s.sentries)mark(c.pos,'sentry',0,false,c.hp/c.maxHp);
  // Clockwise amber countdown on the next incoming shell, using the
  // same projection and edge clamp as any other contact.
  for(const order of s.battery?.missions||[]){
    const shell=order.shells[order.next];
    if(!shell)continue;
    const pt=project(shell.pos);
    if(!pt)continue;
    const {x,y}=pt,r=(pt.edge?5.5:8)*k;
    ctx.strokeStyle='#ffd37b';ctx.lineWidth=1.6*k;
    ctx.beginPath();
    ctx.arc(x,y,r,-Math.PI/2,Math.PI*(2*Math.min(1,(shell.at-order.t)/1.5)-.5));
    ctx.stroke();ctx.beginPath();
    ctx.moveTo(x-r*.61,y);ctx.lineTo(x+r*.61,y);
    ctx.moveTo(x,y-r*.61);ctx.lineTo(x,y+r*.61);ctx.stroke();
  }
  const heli=s.wing.helo;
  if(heli?.alive)mark(heli.pos,'heli',0,false,heli.hp/heli.maxHp);
  for(const v of s.hostiles.active)mark(v.pos,v.kind,v.yaw,true,v.hp/v.maxHp);
  ctx.restore();
}
