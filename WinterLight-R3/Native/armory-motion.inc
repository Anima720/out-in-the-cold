// All poses below are visual offsets in the view-model pass. The original
// action timeline, ammo state, hit tests, and interaction logic own timing.
const polarPose={
 m4:[.035,.045,-.032,.002,.003,-.012],
 ak:[.032,.082,.018,-.007,.007,-.016],
 ak12:[.058,.095,-.046,-.003,.004,-.024],
 smg:[.008,.095,.104,.002,.006,.001],
 svd:[.024,.123,.052,-.031,.016,-.035],
 saiga:[.027,.082,-.097,-.004,.007,-.033],
 pkm:[.023,.076,.084,-.026,.026,-.051],
 pistol:[.011,.067,-.062,.003,.008,-.024],
};
// A narrow enamel band and a leaf of brass ride on the same original
// animation parent throughout each secondary equipment sequence.
export function polarRounds(pack,vm){
 for(const [key,u] of Object.entries(pack)){
   if(!u.rig)continue;
   const compact=key==='shotgun',rear=key==='gl',b=new Builder();
   const z=compact?.045:rear?u.Z+u.L/2-.05:u.Z-u.L/2+.06;
   const r=compact?.01074:rear?.01977:.02004;
   const m=mat4(0,compact?-.042:u.Y,z);
   const thin=compact?.0018:.0027;
   const color=compact?0xd59258:rear?0xd6ae61:0x939977;
   const base=compact?-.022:rear?-.036:-.014;
   for(const [offset,width,c] of [[0,thin*1.93,color],[thin*1.66,thin*.53,ivory],[.016,thin*.73,0x37352a]]){
      band(b,base+offset,width,r-.00063,r,c,OX,m,18);
   }
   const end=compact?.03512:rear?.05012:.04712;
   const range=compact?.0065:.0136;
   band(b,end,.00071,range*.74,range,0xb5945e,OX,m,18);
   for(let k=0;k<3;k++)pLine(b,(k-1)*2.16,compact?-42:u.Y*1000,(z+end+.0004)*1000,3.35,1.03,k===2?color:carbon,0,.41,0,OX);
   // The generic world paint does not preserve the builder's diffuse
   // colours in this view. Reuse the view-model finishes on both copies.
   for(const item of [u.rig.item,u.chambered]){
     if(!item)continue;
     for(const part of item.children){
       if(!part.isMesh)continue;
       const brass=part.material===vm.steel;
       const coating=compact?0xb43725:rear?0x747845:0x575d42;
       const color=new THREE.Color(brass?(compact?0xd9a95a:0xc19a5d):coating);
       const a=part.geometry.attributes.color;
       for(let j=0;j<a.count;j++)a.setXYZ(j,color.r,color.g,color.b);
       part.material=brass?vm.chrome:vm.grip;
     }
     addPolar(item,b,vm);
   }
 }
}
function pMagTop(id,vm){
 const moving=new THREE.Group(),b=new Builder(),insert=new Builder(),second=new Builder();
 const sidearm=id==='pistol',box=id==='saiga',long=id==='svd';
 const w=sidearm?19.1:box?41:long?32:id==='m4'?26.4:26.5,d=sidearm?31.8:box?83:long?71:id==='m4'?65:68;
 const tint=colorsByModel[id],r=sidearm?4.46:box?8.4:5.26;
 moving.name='winter / travelling lip';
 // The opening contains an inset follower and a worn lip, never a flat cap.
 pPanel(b,0,.48,0,w-2.5,1.4,d-3,0x191d20,NY,0,0,0,.43);
 pPanel(b,0,1.47,-1,w-6,.81,d-10,0x464b4b,OX);
 pPanel(b,0,1.8,-4,w*.41,.51,d*.61,0x8e7953,NY);
 for(let s of BOTH){
   pPanel(b,s*(w*.5-1.1),2.14,.2,2.53,6.32,d-.72,0x474e54,OX);
   pPanel(b,s*(w*.5-1.13),5.14,.21,2.33,1.23,d-.77,alloy,OX);
   pPanel(b,s*(w*.5-1.9),6.7,d*.16,3.54,3.57,d*.59,0x565b60,OX,0,0,.48*s);
   pPanel(b,s*(w*.5-3.21),8.25,d*.19,2.12,.97,d*.52,0x969184,OX,0,0,.28*s);
   pPanel(b,0,2.09,s*(d*.5-.88),w-2,5.6,2.61,0x394045,OX);
   pPanel(b,s*(w*.5+.04),.26,d*.12,.56,1.57,d*.52,tint,NY);
 }
 const casing=box?0xac3c27:0xb98c45,tip=box?0x9d3320:0xcf8646;
 // One silhouette for a single remaining item, two for wider magazines.
 const line=(builder,x,y,offset,spread)=>{
   const k=d*spread;
   const m=pmat(x,y,offset);
   const contour=[[-.49,.018,tip],[-.46,.54,tip],[-.39,.87,tip],[-.31,.87,tip],
    [-.289,1,casing],[.39,1,casing],[.41,.9,0x77664f],[.43,.9,0x665236],
    [.44,1.04,0xcfab6e],[.48,1.04,0xc39550],[.48,.25,0x8c7450],[.48,.01,0x685846]];
   turned(builder,contour.map(([z,s,c])=>[toM(z*k),toM(s*r),c]),casing,BR,m,12);
 };
 if(!box&&!sidearm)line(second,w*.188,4.85,-.65,.87);
 line(insert,sidearm||box?0:-w*.17,box?8.29:5.83,.12,sidearm?.8:.89);
 const group=new THREE.Group();
 group.name='winter / visible insert';
 b.build(vm,moving,{cast:false});insert.build(vm,group,{cast:false});moving.add(group);
 const pair=second.build(vm,group,{cast:false})[0];
 const angle=sidearm?-.25:family.has(id)&&!long&&!box?.052:0;
 moving.rotation.x=angle;
 const top=sidearm?[0,-25.61,22.92]:id==='m4'?[0,-58.3,-58.5]:box||long?[0,-21.12,-66]:[0,-2.17,-60];
 moving.position.fromArray(top.map(toM));
 return {moving,group,pair};
}
function preparePolarMotion(m,id,vm){
 const r=m.rl;
 if(!r)return;
 if(id==='pkm'){
   const top=new Builder();
   for(const s of BOTH){
     pPanel(top,s*15.8,-6,76,2,1.9,106,0x777c7d,OX,0,0,0,.33);
     pPanel(top,s*12.7,-6.4,92,2,1.9,66,0x474c4b,OX,0,0,0,.33);
     for(let j=0;j<7;j++)pPanel(top,s*14.1,-7,56+j*9.2,5.1,1.48,2.2,0x626a66,OX);
   }
   addPolar(m.pk.cover,top,vm);
   return;
 }
 const lip=pMagTop(id,vm);r.clone.add(lip.moving);r.polar=lip;
 if(id==='pistol'){
   // The old pistol magazine used to show only a small base plate during
   // the fall. Share the same shell as the incoming one until below frame.
   const old=new THREE.Group();
   for(const p of r.clone.children)old.add(p.clone());
   r.fallingInsert=old.getObjectByName(lip.group.name);
   old.visible=false;old.name='winter / released shell';m.g.add(old);r.falling=old;
 }
}
export function polarAction(w,m,u){
 const r=m.rl;
 if(!r)return;
 const active=u>0&&u<1&&!(w.ubOn&&w.cur===w.prim);
 // The small carrier's palm follows the object until it reaches the
 // underside. Keep the bent fingertips below the rim as the prop departs.
 if(u>0&&u<1&&w.ubOn&&w.cur===w.prim&&m.ub?.kind==='sg'){
   const {outer,item}=m.ub.rig;
   const lifted=Math.max(0,.044+outer.position.y);
   const phase=(u-.2)*(w.ubNeed||1)/.56;
   const s=Math.min(1,Math.max(0,(phase-Math.floor(phase)-.54)/.26));
   outer.position.y-=lifted;
   item.position.y=lifted*s*s*(3-2*s);
 }
 const dropped=active&&u>.08&&u<.33;
 if(r.falling){
   r.falling.visible=dropped;
   if(dropped){
     const dt=(u-.08)*w.reloadDur;
     const free=Math.max(0,dt-.135),z=Math.min(.029,-m.mag.position.y*.255);
     r.falling.position.set(-.03*free,m.mag.position.y,z+.158*free);
     r.falling.rotation.set(-free*2.34,free*1.8,.72*free);
     r.fallingInsert.visible=w.ammo>0;
     m.mag.visible=false;
   }
 }
 if(r.polar){
   const count=w.ammo+(u>=.45?w.reserve:0);
   r.polar.group.visible=count>0;
   if(r.polar.pair)r.polar.pair.visible=count>1;
 }
 if(!active||w.inspect)return;
 const k=polarPose[w.cur];
 if(!k)return;
 const ramp=x=>{x=Math.min(1,Math.max(x,0));return x*x*(3-2*x);};
 const mask=ramp(u/.16)*ramp((1-u)/.18);
 const seat=m.pk?.555:w.reloadEmpty?.63:.7;
 const pistol=w.cur==='pistol';
 const swing=Math.sin(Math.PI*2*(u-.23))*.017;
 const after=Math.max(0,u-seat);
 const settle=Math.sin(after*71)*Math.exp(-after*24);
 const r0=m.g.rotation,p=m.g.position;
 r0.x+=mask*(k[0]-.021*settle);
 r0.y+=mask*(k[1]+swing);
 r0.z+=mask*(k[2]+swing*1.4+.024*settle);
 p.x+=mask*(k[3]-.25*swing);
 p.y+=mask*(k[4]+.0023*settle);
 p.z+=mask*k[5];
 if(pistol){
   const level=mask*(.65+.35*Math.sin((u-.19)*8.2));
   p.x-=.0095*level;p.y+=.038*level;
   // Round the grip while the leading edge is still clear. Only after the
   // wrist aligns does the shell enter the handle. Both hands, the sleeve
   // and the prop keep the original timing, including a partial reload.
   if(u>=.45&&u<seat){
     const f=(u-.45)/(seat-.45);
     const turn=1-ramp(f/.57),sweep=1-ramp(f/.52);
     const travel=(.133+.107*(1-ramp(f/.355)))*(1-ramp((f-.56)/.44));
     const lateral=(.07+.025*Math.sin(f*8.2))*sweep;
     r.outer.position.set(r.c.x-lateral,r.c.y-travel,r.c.z+travel*.25534-.01128*sweep);
     r.outer.rotation.set(-.4*turn,.3*turn,.5*turn);
   }
 }
}
