// One preallocated instance row describes a whole fan of tumbling grit.
// It carries the actual impact frame, elapsed simulation time and an
// independent phase. No new Three objects, physics bodies, lights or timers.
const surfaceClass=Object.freeze({metal:1,snow:2,concrete:3,rock:4,ore:4,gravel:5,wood:6,ice:7});
const gritTints=[
 null,[.24,.21,.172],[.81,.88,.96],[.36,.34,.309],[.182,.165,.147],
 [.24,.184,.135],[.45,.26,.108],[.49,.695,.86]
];
function impactClusters(){
 const rows=new Float32Array(24*20);
 // The radio racks are recessed in their non-interactive shells. Cache the
 // actual positive-X skins once per station build, including the backplates
 // between the drawers. Foreground controls still occlude the impression.
 const panels=[];
 let rack=null,back=0;
 let rand=mulberry32(1572731);
 return {
  rows,n:0,
  panel(root,x,y,z,w,h,d){
   if(rack!==root){rack=root;panels.length=0;back=x-w*.5;}
   back=Math.min(back,x-w*.5);
   panels.push({face:x+w*.5,y,z,halfY:h*.5,halfZ:d*.5});
  },
  relief(p,n,mat){
   if(mat!=='metal'||n.x<.999||!rack?.visible||Math.abs(p.x-back)>.006||G.coldRoad?.riding)return 0;
   let delta=0;
   for(const plate of panels){
    if(Math.abs(p.z-plate.z)>plate.halfZ||Math.abs(p.y-plate.y)>plate.halfY)continue;
    // The original mark already sits 9 mm above its contact plane.
    delta=Math.max(delta,plate.face-p.x-.007);
   }
   return delta;
  },
  emit(p,n,mat){
   const kind=surfaceClass[mat];
   if(!kind||!n||!G.camera)return 0;
   const q=G.renderQuality||G.quality,low=q==='low',high=q==='high';
   const r2=G.camera.position.distanceToSquared(p);
   const range=low?9:high?24:17;
   // Distant screen-space flecks would alias. Keep the original R2 plume
   // and spark budget for them, as well as all camera-adjacent contacts.
   if(!(r2<range*range&&r2>.32))return 0;
   const size=Math.sqrt(r2),fade=clamp(1.33-size*1.32/range,0,1);
   const limit=low?8:high?24:16;
   if(this.n>limit)this.n=limit;
   let slot=this.n;
   if(slot>=limit){
     slot=0;
     for(let j=1;j<this.n;j++)if(rows[j*20+17]>rows[slot*20+17])slot=j;
   }else this.n++;
   const i=slot*20;
   const inv=1/Math.max(1e-6,Math.hypot(n.x,n.y,n.z));
   const x=n.x*inv,y=n.y*inv,z=n.z*inv;
   let u=-z,v=0,w=x;
   if(Math.abs(y)>.9){u=0;v=z;w=-y;}
   const r=1/Math.max(.000001,Math.hypot(u,v,w));
   u*=r;v*=r;w*=r;
   rows[i]=u;rows[i+1]=y*w-z*v;rows[i+2]=x;rows[i+3]=p.x+x*.009+this.relief(p,n,mat);
   rows[i+4]=v;rows[i+5]=z*u-x*w;rows[i+6]=y;rows[i+7]=p.y+y*.009;
   rows[i+8]=w;rows[i+9]=x*v-y*u;rows[i+10]=z;rows[i+11]=p.z+z*.009;
   const rgb=gritTints[kind],shelter=1-.31*indoorAt(p);
   rows[i+12]=rgb[0]*shelter;rows[i+13]=rgb[1]*shelter;rows[i+14]=rgb[2]*shelter;
   rows[i+15]=frostView.steady?.86:1;
   const ratio=kind===1?.64:kind===6?.8:1;
   rows[i+16]=kind;rows[i+17]=0;
   rows[i+18]=Math.ceil((low?13:high?44:32)*ratio*fade*(frostView.steady?.91:1));
   rows[i+19]=rand();
   return kind;
  },
  update(dt){
   let live=0;
   for(let k=0;k<this.n;k++){
    const i=k*20,kind=rows[i+16];
    const t=rows[i+17]+=dt;
    if(t>=.68)continue;
    if(kind===2||kind===5||kind===7)rows[i+11]+=G.v*dt*.78;
    if(live!==k)rows.copyWithin(live*20,i,i+20);
    live++;
   }
   this.n=live;
  },
  reset(){this.n=0;rand=mulberry32(1572731);}
 };
}

// Preserve the original shard transforms and pool. A fractured, sloping
// core with a pair of broken ends replaces the six planar box faces.
function chippedShape(g){
 const ring=[[-.45,-.31,.25],[-.25,-.34,-.37],[.17,-.19,-.49],
             [.46,-.12,-.21],[.38,-.27,.36],[-.06,-.24,.5]];
 const crown=[[-.35,.18,.13],[-.19,.34,-.17],[.085,.23,-.37],
              [.36,.27,-.19],[.21,.47,.18],[-.085,.29,.41]];
 const pts=[];
 const face=(a,b,c)=>{
   const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],u=c[0]-a[0],v=c[1]-a[1],w=c[2]-a[2];
   if((dy*w-dz*v)*a[0]+(dz*u-dx*w)*a[1]+(dx*v-dy*u)*a[2]>0)pts.push(...a,...b,...c);
   else pts.push(...a,...c,...b);
 };
 for(let i=0;i<6;i++){
   const k=(i+1)%6;
   face(ring[i],ring[k],crown[k]);face(ring[i],crown[k],crown[i]);
   if(i>0&&i<5){face(crown[0],crown[i],crown[k]);face(ring[0],ring[i],ring[k]);}
 }
 g.clearGroups();g.deleteAttribute('uv');g.deleteAttribute('normal');
 g.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));
}

