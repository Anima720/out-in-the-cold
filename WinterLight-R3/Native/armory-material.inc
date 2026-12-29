// Separate moulded polymer from the rolled-metal scratch field. All maps
// are deterministic, mipmapped and resident across equipment changes.
function polarPalette(maps,metal,ink){
 const anodized=metal(.684,.47,1.11,.42),chrome=metal(.525,.69,1.19,.32);
 const grip=metal(.87,.025,.79,.58);
 // Keep the authored scratch network, breaking up broad, chalk-white cuts.
 const {data:albedo}=maps.map.image,{data:normal}=maps.normalMap.image;
 const {data:rough}=maps.roughnessMap.image;
 const rnd=mulberry32(619141);
 for(let i=0;i<rough.length/2;i++){
   const k=i*4,chip=rough[2*i]/255,film=(rough[2*i+1]-218)*.042;
   const acid=(rnd()-.5)*13,drift=(rnd()-.5)*8;
   for(let j=0;j<3;j++)albedo[k+j]=Math.min(255,Math.max(0,albedo[k+j]+acid+film+3-chip*(17+j*3)));
   normal[k]=Math.max(0,Math.min(255,normal[k]+drift));
   rough[2*i]=Math.round(rough[2*i]*(.66+.34*rnd()));
 }
 const n=256,t=n*n,base=new Uint8ClampedArray(t*4),bump=new Uint8ClampedArray(t*4),rub=new Uint8ClampedArray(t*2);
 const height=new Float32Array(t);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const i=x+n*y,k=i*4;
   const warp=Math.sin(x*.09817477)*.45+Math.sin(y*.04908738)*.29;
   const a=Math.cos((x+y+warp)*.78539816),b=Math.cos((y-x+warp)*.78539816);
   const tooth=Math.min(a,b)*.5+.5,pebble=rnd()-.5;
   const stain=8*Math.sin(x*.04908738+Math.cos(y*.09817477))+.61*Math.cos(y*.09817477);
   const matte=202+29*tooth+24*pebble+stain;
   height[i]=tooth*42+19*pebble;
   base[k]=matte+2;base[k+1]=matte+1;base[k+2]=matte-2;base[k+3]=255;
   rub[2*i]=0;rub[2*i+1]=240-25*tooth+pebble*19;
 }
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const i=4*(x+y*n);
   bump[i]=128+1.57*(height[((x-1)&255)+y*n]-height[((x+1)&255)+y*n]);
   bump[i+1]=128+1.57*(height[x+((y-1)&255)*n]-height[x+((y+1)&255)*n]);
   bump[i+2]=248;bump[i+3]=255;
 }
 const map=(data,format=THREE.RGBAFormat)=>{
   const t=new THREE.DataTexture(new Uint8Array(data.buffer),n,n,format);
   t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;
   t.wrapS=t.wrapT=THREE.RepeatWrapping;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;
   return t;
 };
 grip.map=map(base);grip.normalMap=map(bump);grip.roughnessMap=map(rub,THREE.RGFormat);
 return {anodized,chrome,grip,ink};
}
