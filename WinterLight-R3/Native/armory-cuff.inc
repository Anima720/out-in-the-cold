// A stitched web keeper and bound edges are batched with the existing cuff.
// Build in the wrist's tangent frame to follow pronation without a second rig.
function polarBind(b,key,frame,angle,left){
 const s=sin(angle),c=cos(angle),rx=36.65,rz=29.18,h=Math.hypot(rx*s,rz*c);
 const basis=new THREE.Matrix4().makeBasis(V3(c,0,-s),V3(0,1,0),V3(s,0,c));
 basis.setPosition(rx*rx*s/h,24,rz*rz*c/h).premultiply(frame);
 const put=(x,y,z,w,d,t,color,turn=0)=>{
   const radius=Math.min(1.28,Math.min(w,d,t)*.24);
   const geo=rbox(w*.017,d*.017,t*.017,radius*.017).scale(1/.017,1/.017,1/.017);
   const p=geo.attributes.position,u=new Float32Array(p.count*2),col=new Float32Array(p.count*3);
   const ink=new THREE.Color(color);
   for(let i=0;i<p.count;i++){
     const q=i*2,c=i*3;
     u[q]=.322+.0033*p.getX(i);u[q+1]=.74-.0102*p.getY(i);
     col[c]=ink.r;col[c+1]=ink.g;col[c+2]=ink.b;
   }
   geo.setAttribute('uv',new THREE.BufferAttribute(u,2));
   geo.setAttribute('color',new THREE.BufferAttribute(col,3));
   b.add(geo,key,'keep',basis.clone().multiply(mat4(x,y,z,0,0,turn)),0);
 };
 put(0,0,.4,17.5,21.1,3.36,0x978d7d);
 put(1.2,0,2.15,12.7,18.8,1.79,0x5c6166);
 for(const side of [-1,1]){
   put(7.1*side,0,2.89,2.31,22.6,2.29,0xb9b7ac);
   put(0,side*10.8,2.89,12.55,1.9,2.29,0xa9a99f);
 }
 put(0,0,3.02,9.8,16.9,1.65,0x747465);
 for(let j=-2;j<=2;j++)put(0,j*2.94,3.89,8.92,.79,.7,j===2&&left?0xffbd61:0xa09e8d);
}
function polarWeb(g,w,h){
 // Bound web edges, box stitches and double-colour pull tabs.
 for(const y of [38,153,232,333]){
   g.fillStyle=y<190?'#584636':'#202524';g.fillRect(0,y-3,w,8);
   stitch(g,0,y+1,w,y+1,1.68);
 }
 for(let x=0;x<w;x+=192){
   g.fillStyle='#1016159b';g.fillRect(x+42,234,83,96);
   stitch(g,x+47,238,x+120,325,1.93);
   stitch(g,x+47,325,x+120,238,1.93);
   for(let i=0;i<3;i++){
     g.fillStyle=i===2?'#be7f44':'#a39e7b';
     g.fillRect(x+137+i*8,253,4.6,45);
   }
   for(let j=0;j<4;j++){
     g.fillStyle='#55442ff0';g.fillRect(x+54+j*29,63,21,61);
     g.fillStyle='#776449';g.fillRect(x+55+j*29,64,18,58);
   }
 }
}
function polarStitches(g,w,h){
 // Sewn gaiter visible where the gathered hem folds back.
 g.fillStyle='#242821a6';g.fillRect(0,934,w,20);
 for(const y of [935,952])stitch(g,0,y,w,y,1.82);
 for(let i=52;i<w;i+=256){
   g.fillStyle='#1c211bd2';g.fillRect(i-12,922,60,50);
   g.fillStyle='#797454';g.fillRect(i-9,925,54,44);
   stitch(g,i-7,928,i+43,966,1.71);stitch(g,i-7,966,i+43,928,1.71);
   g.fillStyle='#bf8f54';g.fillRect(i-7,923,49,5);
 }
 // A diffuse, sparse twill check stays in register with the original seams.
 g.save();g.globalAlpha=.13;
 for(let k=0;k<1024;k+=32){
   g.fillStyle='#192017';g.fillRect(k+4,0,1.5,1024);g.fillRect(0,k+4,1024,1.5);
   g.fillStyle='#f4e2c4';g.fillRect(k+6,0,1,1024);g.fillRect(0,k+6,1024,1);
 }
 g.restore();
}
