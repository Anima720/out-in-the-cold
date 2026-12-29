// Reuse R2's eight authored cells plus a matched relief field. The upper
// half holds sRGB + coverage. The lower half holds linear dX, dY and height.
// Baking uses a private sequence once at boot, never game or particle RNG.
function impactLayers(source){
 const size=192,half=size/2,w=4*size,h=2*size;
 const result=document.createElement('canvas'),work=document.createElement('canvas');
 result.width=result.height=w;work.width=work.height=size;
 const g=result.getContext('2d',{willReadFrequently:true});
 const b=work.getContext('2d',{willReadFrequently:true});
 g.imageSmoothingQuality='high';g.drawImage(source,0,0,w,h);
 const image=g.getImageData(0,0,w,w),out=image.data;
 const table=Float32Array.from({length:16384},mulberry32(2677387));
 const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
 const soften=(a,b,x)=>smooth((x-a)/(b-a));
 function noise(x,y){
   const i=Math.floor(x),j=Math.floor(y),u=smooth(x-i),v=smooth(y-j);
   const lx=i&127,rx=(i+1)&127,uy=(j&127)*128,by=((j+1)&127)*128;
   const upper=table[uy+lx]*(1-u)+table[uy+rx]*u;
   return upper*(1-v)+v*(table[by+lx]*(1-u)+table[by+rx]*u)-.5;
 }
 // A cut has a recessed seam, fractured edge, and small detached crumbs.
 // Keep the splinter direction coherent with the original wood artwork.
 function faultMask(id,rand,rim){
   const timber=id===4,snow=id===2,metal=id===0,stone=id===1||id===5;
   b.globalCompositeOperation='source-over';b.fillStyle='#000';b.fillRect(0,0,size,size);
   b.globalCompositeOperation='lighter';b.save();b.translate(half,half);
   const line=(points,tone,width)=>{
     b.beginPath();b.moveTo(...points[0]);
     for(let j=1;j<points.length;j++)b.lineTo(...points[j]);
     b.strokeStyle=tone;b.lineWidth=width;b.stroke();
   };
   for(let j=0;j<(snow?23:stone?11:timber?19:14);j++){
     b.save();
     b.rotate(timber?Math.PI*(j%2)+(rand()-.5)*.12:6.283*(j+rand())/(snow?23:11));
     if(timber)b.translate(0,(rand()-.5)*rim*.98);
     let x=rim*(.55+rand()*.44),y=0;
     const reach=Math.min(half*.87,x+rim*(.13+rand()*(metal?1.5:timber?2.32:1.23)));
     const path=[[x,y]],jitter=timber?1.6:stone?7:snow?3:4;
     for(let i=0;i<5;i++){
       x+=(reach-x)/(5-i);y+=(rand()-.5)*jitter;
       path.push([x,y]);
     }
     const thickness=(snow?2.3:metal?.73:1.34)*(.69+rand()*.62);
     line(path,snow?'#310000':'#c00000',thickness);
     line(path.map(([u,v])=>[u,v+thickness]),snow?'#005300':'#004600',thickness*.6);
     if(stone&&j%2===0){
       const [u,v]=path[3];
       line([[u,v],[u+3,v+5],[u+7,v+7],[u+9,v+13]],'#830000',.87);
     }
     b.restore();
   }
   const count=snow?181:metal?83:timber?96:143;
   for(let j=0;j<count;j++){
     b.save();
     b.rotate(timber?Math.PI*(j%2)+(rand()-.5)*.25:rand()*6.283);
     const u=rand(),length=rim*.82+(half*.89-rim)*u*u;
     const radius=.32+(1-.51*u)*Math.pow(rand(),2.2)*(metal?3:4.71);
     b.translate(length,timber?(rand()-.5)*rim*1.01:0);
     b.rotate((rand()-.5)*(timber?.19:2.22));
     b.scale(radius*(timber?2.44:1),radius*(timber?.29:.79));
     b.beginPath();b.moveTo(-1,-.21);b.lineTo(-.41,-.8);b.lineTo(.71,-.56);
     b.lineTo(1.26,.08);b.lineTo(.36,.64);b.lineTo(-.74,.36);b.closePath();
     b.fillStyle=j%5===1?'#0000b9':j%3?'#00db00':'#008a00';
     b.fill();b.restore();
   }
   b.restore();
   return b.getImageData(0,0,size,size).data;
 }
 // radius, interior, raised edge, outer falloff, exposed grain
 const palette=[
   [.217,[17,14,13],[177,173,164],[48,38,31],[215,216,210]],
   [.342,[64,59,54],[157,151,143],[184,174,158],[223,210,184]],
   [.359,[68,95,122],[214,226,238],[202,222,238],[246,249,255]],
   null,
   [.273,[45,25,17],[199,151,99],[182,147,108],[238,199,139]],
   [.326,[95,94,88],[156,155,148],[121,115,102],[184,177,155]],
   [.318,[39,32,23],[105,89,72],[108,90,71],[142,121,91]],
   null
 ];
 const elevation=new Float32Array(size*size);
 for(let id=0;id<8;id++){
   const metal=id===0,stone=id===1||id===5,snow=id===2,timber=id===4;
   const col=(id%4)*size,row=(1-(id>>2))*size;
   const def=palette[id],radius=def?.[0]||.4;
   const rand=mulberry32(341299+id*7337),mask=def?faultMask(id,rand,radius*half):null;
   const warp=metal?.25:stone?.52:snow?.23:timber?.42:.41;
   for(let y=0;y<size;y++)for(let x=0;x<size;x++){
     const k=y*size+x,p=((y+row)*w+x+col)*4;
     if(!def){
       elevation[k]=-.08*out[p+3]/255;
       continue;
     }
     const u=(x-half+.5)/half,v=(y-half+.5)/half;
     const limit=(1-soften(.86,.987,Math.hypot(u,v)));
     if(limit===0){out[p+3]=0;elevation[k]=0;continue;}
     const X=x+id*41,Y=y+id*13;
     const broad=noise(X*.069,Y*.069),chip=noise(X*.142,Y*.142),silt=rand()-.5;
     const grain=timber?noise(X*.034,Y*.59):noise(X*.34,Y*.34);
     const field=broad+.52*chip+.23*grain;
     const dx=timber?u*.86:id===5?u*.82+v*.17:u,dy=timber?v*1.64:metal?v*1.13:id===5?v*1.13:v;
     const r=Math.hypot(dx,dy)*(1+warp*field)/radius;
     const score=mask[k*4]/255,clast=mask[k*4+1]/255,ash=mask[k*4+2]/255;
     const under=mask[Math.max(0,k-size-1)*4+1]/255*(1-clast);
     const wall=soften(metal?.68:snow?.18:.22,metal?.93:1.03,r);
     const ledge=soften(.63,.97,r)*(1-soften(1.01,snow?1.54:1.29,r));
     const border=1-soften(.91+(stone?.12:0),snow?1.54:1.32,r);
     const fog=1-soften(1.12,metal?2.79:2.31,r);
     const edge=clamp(.61*clast+.29*ledge+.63*Math.max(0,chip)*ledge,0,1);
     const collar=clamp((metal?.27:snow?.13:.24)*fog+border,0,1);
     const stain=clamp(.32*ash+.63*score+.31*under,0,1);
     const aa=out[p+3]/255;
     const initial=aa*(1-.83*border)*(timber?.086:stone?.36:.67);
     const strength=Math.max(collar,score*.88,clast*.94,ash*.74,under*.47);
     const cover=strength+initial*(1-strength);
     const relief=(timber?.26:stone?.31:.18)*ledge+clast*(snow?.22:.15);
     const recess=(1-wall)*(metal?.92:snow?.84:id===5?.32:stone?.52:.65);
     const grit=(stone?.31:timber?.19:snow?.105:.064)*border*(grain+.51*silt+.68*chip);
     elevation[k]=limit*(relief-recess-.126*score-.053*ash-.056*under+grit);
     const fleck=1+(metal?.18:stone?.52:.31)*field+.19*grain+(snow?.11:.18)*silt;
     for(let c=0;c<3;c++){
       const main=def[1][c]*(1-wall)+def[2][c]*wall;
       const fall=main*border+def[3][c]*(1-border);
       const paint=(fall*(1-edge)+def[4][c]*edge)*fleck*(1-stain);
       out[p+c]=(paint*strength+out[p+c]*initial*(1-strength))/Math.max(.001,cover);
     }
     out[p+3]=255*clamp(cover*limit,0,1);
   }
   // Tangent-space slopes are baked in the original (Y-up) plane frame.
   // The lower half is opaque to avoid Canvas2D premultiplication loss.
   const gain=size*(metal?.034:stone?.027:snow?.035:.028);
   for(let y=0;y<size;y++)for(let x=0;x<size;x++){
     const k=y*size+x,p=((y+row+h)*w+x+col)*4;
     const nx=x>0&&x<size-1?(elevation[k-1]-elevation[k+1])*gain:0;
     const ny=y>0&&y<size-1?(elevation[k+size]-elevation[k-size])*gain:0;
     const z=127.5/Math.sqrt(1+nx*nx+ny*ny);
     out[p]=127.5+nx*z;out[p+1]=127.5+ny*z;
     out[p+2]=127.5+124*elevation[k];out[p+3]=255;
   }
 }
 g.putImageData(image,0,0);
 return result;
}

