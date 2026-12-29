// The optic keeps R2's fixed image-plane reticle. Peripheral metal now has
// depth, bevel highlights, a mount and a gasket when the eye reaches 2x.
// No extra camera, screen readback or render target is needed.
function bezelTicks(b,r,z,count,major,accent,wide=1){
 for(let j=0;j<count;j++){
   const k=j%major===0,angle=j*Math.PI*2/count;
   const span=k?1.16:.55,dist=r+(k?0:.27);
   pLine(b,Math.sin(angle)*dist,Math.cos(angle)*dist,z,span,wide*(k?.56:.25),
     j===0||j===count*.75?accent:k?0xcbc7ae:0x929289,0,-angle);
 }
}
function pSight(b,id,field=false){
 if(id==='reddot'){
   // Rear collar and side webs. Keep the emitter and pupil entirely clear.
   pBand(b,.0302,.00081,.0167,.01759,0x736145,OX,null,30);
   for(const s of BOTH){
     pPanel(b,s*13.25,-12.8,7,5.9,6.1,15.4,0x343d45,OX,-.05,0,-s*.23,1.4);
     pSpot(b,16.25*s,-12.6,6.82,1.71,s);
     pLine(b,s*12.9,-13.7,14.86,.87,3.2,s<0?rust:ivory);
   }
   if(!field){
     bezelTicks(b,15.49,33.17,48,6,rust);
     pLine(b,0,15.42,33.2,.77,2.56,0xf1be6d);
     for(const s of BOTH)for(let j=0;j<5;j++)pLine(b,s*(6.23+j*.98),-15.58,20.1,1,.29,0x92938b);
   }
 }else if(id==='holo'){
   for(const s of BOTH){
     pPanel(b,s*22.94,-5.55,-1,.98,11.6,27.1,0x2d3030,NY,0,0,0,.21,true);
     for(let j=0;j<7;j++)pPanel(b,s*23.5,-6,-6+j*2.48,.97,8.7,1.06,j===0?0x837052:0x60615c,OX,-.29,0,0,0);
     pPanel(b,21.2*s,-24,21,1.59,8,19.3,0x373e41,OX);
     pLine(b,s*18.71,14.04,19.92,2.11,3.02,0xb8a577,0,.61*s);
     if(!field)for(let j=0;j<4;j++)pLine(b,s*(4.5+j*1.67),18.38,19.86,1.57,.6,j===0?rust:ivory);
   }
 }else if(id==='x2'){
   pBand(b,.046,.0018,.0215,.0221,0x828078,OX,null,30);
   pBand(b,.050,.003,.0215,.02234,0x8f6137,NY,null,36);
   pBand(b,.0555,.0018,.0215,.02242,0x22292d,NY,null,36);
   pPlate(b,19.67,0,22,21.5,7.3,-1,0xeeb766);
   for(const s of BOTH){
     pPanel(b,17.45*s,-11.82,15,4.7,7.4,37,0x525657,OX,0,0,-.16*s,1.01,true);
     for(const z of [2,28])pSpot(b,s*19.97,-11.75,z,1.95,s);
   }
   if(!field)bezelTicks(b,19.18,76.46,56,7,rust);
 }
}
export function polarOcular(scope,vm){
 const [,b]=assembly();
 const rear=new THREE.Group();
 rear.position.z=scope.children[0].position.z;
 rear.name='2x / ocular housing';
 const stepped=[
   [-4.6,23.86,0x212b32],[-4.6,26.3,0x505457],[-3.8,26.95,0x777f7d],[-2.4,26.95,0x283138],
   [-1.65,26.64,0x484f53],[-1.54,26.1,0x818783],[-.62,26.04,0x4a5153],[-.29,25.6,0x83847d],
   [-.29,24.92,0x4b5052],[-.57,24.66,0x1c2228],[-.60,24.33,0x1a2024],[-.28,24.14,0x989a95],
   [-.28,23.17,0x515a5f],[-.03,22.92,0x787677],[.06,22.68,0x454543],
   [.06,22.31,0x232b30],[-.7,22.55,0x10151a],[-4.6,23.86,0x15191f]];
 turned(b,stepped.map(([z,r,c])=>[toM(z),toM(r),c]),carbon,OX,null,112);
 band(b,-.00105,.00072,.02276,.02319,0x473524,NY,null,96);
 // Continuous faceted collar, each flank has independent normals to catch
 // the moving key. Keep the nominal sight edge at the original pixel radius.
 const teeth=104;
 for(let j=0;j<teeth;j++){
   const a=2*Math.PI*j/teeth;
   pPanel(b,26.31*Math.sin(a),26.31*Math.cos(a),-2.74,1.12,1.16,3.46,
      j%3?0x4b5154:0x606662,NY,0,0,-a,.24);
 }
 bezelTicks(b,23.59,-.19,80,10,0xf6a249,.85);
 for(const s of BOTH){
   // Project the entire cap behind the pupil's outer tangent. A depth
   // offset of the decorative shoulder must not eat into the clear glass.
   const scale=s<0?.68:.57;
   const m=pmat(s*28.65,-.52,-6.95,0,s*H).scale(new THREE.Vector3(scale,scale,scale));
   turned(b,[[-.0029,.007],[-.0027,.0083],[.004,.0082],[.0044,.00955],
     [.0055,.0098],[.007,.00975],[.0074,.0093],[.008,.00925],[.0086,.0098],
     [.0132,.0098],[.0138,.0095],[.0142,.0081],[.014,.0001]],0x43484c,OX,m,36);
   ribs(b,m.clone().multiply(mat4(0,0,.0108)),.00992,.00105,.00424,28,0x596267,NY,.00095);
   band(b,.00645,.00076,.00956,.00992,s===-1?0xb07840:0x858680,NY,m,36);
   for(let j=0;j<5;j++)pLine(b,s*(28.65+6*scale),-.52+scale*(-4+2*j),-6.84+9.92*scale,
      .41,j===2?1.98:1.07,j===2?rust:ivory);
 }
 // A shoulder sits under the bottom arc. Test its entire projected triangle
 // span against the pupil, including the farthest corners of the bevel.
 pPanel(b,0,-32.54,-7.8,25,10.7,9.9,0x272d32,NY,0,0,0,2.16);
 pPanel(b,0,-30.94,-4.3,24.6,7.8,6.7,0x535b61,OX,0,0,0,1.16);
 pPanel(b,0,-30.08,-.88,14.2,3.96,.58,0x191f23,NY);
 for(const s of BOTH){
   pWheel(b,s*9.37,-29.91,-.86,1.65,1.22,0x82867e,OX,H,0,18);
   pWheel(b,s*9.37,-29.91,-.12,.92,.32,carbon,NY,H,0,6);
   pPanel(b,10.48*s,-41.76,-8,6.23,20.21,11.2,0x393e42,OX,0,0,s*.14,1.25);
 }
 // A short pair of engraved bands around a centre index.
 for(let j=-4;j<=4;j++)pLine(b,j*1.19,-30.1,-.43,j?1.13:2.3,j?.39:.71,j?0xaba891:rust);
 for(const m of b.build(vm,rear,{cast:false}))m.name='2x / '+(m.material===vm.grip?'elastomer':'enamel');
 scope.add(rear);
}
