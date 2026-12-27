// A single source for the painted rack, the arm's reach and the two map pins.
export const RACK={x:3.15,z:3.8,first:1.8,gap:.9};
export function canTake(id,w,claimed){
  return !claimed?.has(id)&&id!==w.prim&&id!==w.launch&&!(id==='rpg'&&w.launch==='igla');
}
export function nearestSlot(rack,pos){
  if(!rack||Math.abs(pos.y-.15)>1.16||pos.z>4.6||pos.z<2.63)return null;
  // Select the actual nearest hook before checking stock. Otherwise standing
  // in front of an empty hook could consume the adjacent single-use gun.
  let best=null,d=1.16**2;
  for(const r of rack){
    const dx=pos.x-r.pos.x,dz=pos.z-r.pos.z;
    if(Math.abs(dx)>.56)continue;
    const q=dx*dx+dz*dz;
    if(q<d){d=q;best=r;}
  }
  return best;
}
export function rackChoice(name,once){
  return '<span class="rack-choice"><kbd>F</kbd> '+(once?'领取 ':'拿取 ')+'<b>'+name+'</b>'+
    (once?'<small>本局限领一次</small>':'')+'</span>';
}
export function rifleGlyph(c,x,y,scale){
  c.save();c.translate(x,y);c.scale(scale,scale);
  c.beginPath();
  for(const [i,[a,b]] of [[-10,-1],[-6,-1],[-5,-2.25],[-1,-2.25],[-1,-3.1],[2,-3.1],
    [2,-1.9],[6,-1.9],[6,-3],[7,-3],[7,-1.25],[11,-1.25],[11,.1],[6,.1],[5,.84],
    [2,.84],[3.3,3.9],[.82,4.35],[-.19,.93],[-2.81,.93],[-3.47,3.58],[-5.13,3.58],
    [-4.61,.85],[-6.15,.85],[-10,2.41]].entries()){
    if(!i)c.moveTo(a,b);else c.lineTo(a,b);
  }
  c.closePath();c.fill();c.restore();
}
export function drawRackPin(c,x,y,k,cx,cy,caption,off=false){
  c.save();
  const dx=x-cx,dy=y-cy;
  const sx=dx>0?-1:1,sy=dy>0?-1:1;
  let px=x,py=y;
  const r=Math.hypot(dx,dy);
  if(r<23*k){
    // Keep the contact point exact while leaving the player arrow readable.
    const a=r>1?Math.atan2(dy,dx):-.87;
    px=cx+Math.cos(a)*24*k;py=cy+Math.sin(a)*24*k;
  }
  const ink=off?'#a3b5b9':'#ffd781';
  c.strokeStyle=ink;c.lineWidth=1.2*k;c.beginPath();c.moveTo(x,y);c.lineTo(px,py);c.stroke();
  c.translate(px,py);c.scale(k,k);
  c.fillStyle='#0a161cee';
  c.beginPath();c.roundRect(-10,-7,20,14,2);c.fill();c.strokeStyle=ink;c.lineWidth=1.2;c.stroke();
  c.fillStyle=ink;rifleGlyph(c,0,0,.77);
  if(caption){
    const ty=(r<26*k?-sy:sy)*13,tx=sx*1;
    c.textBaseline='middle';c.textAlign='center';c.font='bold 10.5px "Microsoft YaHei",sans-serif';
    c.lineWidth=2.8;c.lineJoin='round';c.strokeStyle='#07131e';c.strokeText(caption,tx,ty);
    c.fillText(caption,tx,ty);
  }
  c.restore();
}
