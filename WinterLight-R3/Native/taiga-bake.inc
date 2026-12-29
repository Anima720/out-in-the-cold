  // Three views use the original render target, projection and draw calls.
  // Keep the readback linear and premultiplied through mip generation.
  const leafRGBA=new Uint8Array(768*512*4),panel=new Uint8Array(256*512*4);
  const P=[],UV=[],I=[];
  for(let k=0;k<3;k++){
    const angle=k*Math.PI/3,x=Math.cos(angle),z=Math.sin(angle);
    cam.position.set(-12*z,-.05,12*x);cam.rotation.y=-angle;
    r.clear();r.render(scene,cam);
    r.readRenderTargetPixels(rt,0,0,256,512,panel);
    const lo=new Int16Array(512).fill(256),hi=new Int16Array(512).fill(-1);
    for(let row=0;row<512;row++){
      const off=row*1024;
      leafRGBA.set(panel.subarray(off,off+1024),(row*768+k*256)*4);
      for(let px=0;px<256;px++)if(panel[off+px*4+3]>12){
        lo[row]=Math.min(lo[row],px);
        hi[row]=px;
      }
    }
    // A band covers the union of both neighbouring strips. No part of the
    // crown is cut by a narrowed shoulder, even at oblique camera angles.
    const levels=[0,78,192,285,378,440,512];
    for(let i=0;i<levels.length;i++){
      let left=256,right=-1;
      const first=levels[Math.max(0,i-1)],last=levels[Math.min(levels.length-1,i+1)];
      for(let j=first;j<last;j++){
        left=Math.min(left,lo[j]);right=Math.max(right,hi[j]);
      }
      const a=P.length/3,t=levels[i]/512;
      if(right<left){left=120;right=135}
      for(const u of [Math.max(1,left-6)/256,Math.min(255,right+7)/256]){
        const dist=(u*2-1)*sx;
        P.push(x*dist,h*t-.05,z*dist);
        UV.push((k+u)/3,t);
      }
      if(i)I.push(a-2,a-1,a,a,a-1,a+1);
    }
  }
  r.setRenderTarget(old);r.setClearColor(clr,alpha);bark.dispose();
  const leafAtlas=new THREE.DataTexture(leafRGBA,768,512);
  leafAtlas.name='Frosted spruce';leafAtlas.generateMipmaps=true;
  leafAtlas.minFilter=THREE.LinearMipmapLinearFilter;leafAtlas.needsUpdate=true;
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(UV,2));
  g.setIndex(I);g.computeBoundingSphere();
  // Retain the planting bounds used by the R2 eye and shadow frusta.
  g.boundingBox=new THREE.Box3(new THREE.Vector3(-sx,-.05,-sx*.866025404),
    new THREE.Vector3(sx,h-.05,sx*.866025404));
