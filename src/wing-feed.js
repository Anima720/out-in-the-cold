// The inset observes the same aircraft, stores and impact particles as the
// main pass. The observer owns only its camera and its small cached frame.
import { G, THREE as T, smooth, clamp, mulberry32 } from './core.js';
import { input } from './input.js';

const end=5.86;
const vertex=`
  uniform vec4 tile;
  varying vec2 uv0;
  void main(){
    uv0=uv;
    gl_Position=vec4(tile.xy+position.xy*tile.zw,0.,1.);
  }
`;
const fragment=`
  varying vec2 uv0;
  uniform float time,opacity;
  uniform sampler2D scout,mask,grains;
  float field(vec2 p){
    mat2 m=mat2(1.8,.89,-.89,1.8);
    float a=.546*texture2D(grains,p).r;
    p=m*p;a+=.27*texture2D(grains,p).r;
    p=m*p;a+=.141*texture2D(grains,p).r;
    return a+.043*texture2D(grains,m*p).r;
  }
  void main(){
    vec2 q=uv0-.5;
    vec3 rgb=texture2D(scout,uv0).rgb;
    if(time<1.613){
      // Lateral wisps break at different distances as the wing clears
      // the low cloud bank. Hold an open patch on the flight line.
      vec2 p=q*vec2(.23,.197);
      float a=field(p*(1.31-.48*time)+vec2(.29-.38*time,.08+.035*time));
      float b=field(p*(.71-.31*time)+vec2(.239-.154*time,.217-.021*time));
      float edge=smoothstep(.046,.369,dot(q,q));
      float veil=.46*smoothstep(.27,.72,a+.19*edge)+.47*smoothstep(.349,.734,b+.193*edge);
      vec2 lane=(q+vec2(.071,.013))*vec2(1.,1.97);
      float clear=mix(.37,1.,smoothstep(.017,.243,dot(lane,lane)+.11*(a-.5)));
      veil*=clear*(1.-smoothstep(.27,1.49,time));
      rgb=mix(rgb,vec3(.318,.45,.571)*(.67+.69*a),veil);
    }
    rgb*=1.096-.61*dot(q,q);
    gl_FragColor=vec4(rgb,opacity);
    #include <tonemapping_fragment>
    vec4 hud=texture2D(mask,uv0);
    gl_FragColor.rgb=mix(gl_FragColor.rgb,hud.rgb,hud.a);
    #include <colorspace_fragment>
  }
`;

function chart(){
  const canvas=globalThis.document?.createElement?.('canvas'),ctx=canvas?.getContext?.('2d');
  if(!ctx){
    const tex=new T.DataTexture(new Uint8Array(4),1,1);
    tex.needsUpdate=true;return {texture:tex,show(){}};
  }
  canvas.width=768;canvas.height=432;
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;texture.generateMipmaps=false;texture.minFilter=T.LinearFilter;
  let last='';
  function show(t,released,landed,compact,escort){
    const title=escort?(t<1.95?'低空接近':t<3.85?'进入防区':'掩护就位'):landed?'着弹  '+landed+'/5':released?'投放  '+released+'/5':t<1.541?'穿云进场':'攻击航线';
    const key=title+(t>=3.354?' •':'')+(compact?' s':'');
    if(key===last)return;
    last=key;
    const ice='#d9f5f5',amber='#ffd180',teal='#92efde';
    ctx.clearRect(0,0,768,432);
    ctx.fillStyle='rgba(5,17,26,.86)';ctx.fillRect(0,0,768,61);
    ctx.fillStyle='#f68954';ctx.fillRect(1,1,10,59);
    ctx.fillStyle='#ffe6b3';ctx.font=compact?'bold 42px Arial':'bold 31px Arial';ctx.fillText(escort?'07':'05',29,compact?46:42);
    ctx.fillStyle=ice;ctx.font='bold '+(compact?42:30)+'px "Microsoft YaHei",sans-serif';
    ctx.fillText(escort?'武装直升机':'舰载空袭',compact?102:91,compact?46:42);
    if(!compact){
      ctx.fillStyle='#e06245';ctx.beginPath();ctx.arc(escort?285:258,31,7,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#b5ccd4';ctx.font='bold 24px Arial';ctx.fillText('LIVE',escort?307:278,40);
    }
    ctx.textAlign='right';ctx.fillStyle=landed?amber:teal;
    ctx.font='bold '+(compact?42:29)+'px "Microsoft YaHei",sans-serif';
    ctx.fillText(title,741,compact?46:42);ctx.textAlign='left';
    ctx.strokeStyle='rgba(208,240,241,.57)';ctx.lineWidth=3;ctx.strokeRect(1.5,1.5,765,429);
    ctx.shadowColor='#03101b';ctx.shadowBlur=4;
    for(const s of [-1,1])for(const y of [-1,1]){
      const x0=s<0?27:741,y0=y<0?86:405;
      ctx.beginPath();ctx.moveTo(x0-39*s,y0);ctx.lineTo(x0,y0);ctx.lineTo(x0,y0-29*y);
      ctx.strokeStyle='rgba(210,241,250,.78)';ctx.lineWidth=3;ctx.stroke();
      if(!escort&&t>=3.354){
        const x=384+s*88,h=218+y*61;
        ctx.beginPath();ctx.moveTo(x-25*s,h);ctx.lineTo(x,h);ctx.lineTo(x,h-20*y);
        ctx.strokeStyle=amber;ctx.lineWidth=4;ctx.stroke();
      }
    }
    for(let i=0;i<5;i++){
      ctx.fillStyle=escort?(i<t?'#88f2dd':'#b7d5dc8c'):i<landed?amber:i<released?teal:'#b7d5dc8c';
      ctx.fillRect(280+43*i,406,35,6);
    }
    ctx.shadowBlur=0;texture.needsUpdate=true;
  }
  return {texture,show};
}

function display(quality){
  const [w,h,hz]=quality==='high'?[512,288,27]:quality==='low'?[288,162,14]:[416,234,21];
  const target=new T.WebGLRenderTarget(w,h,{
    type:quality==='low'?T.UnsignedByteType:T.HalfFloatType,
    stencilBuffer:false,depthBuffer:true,minFilter:T.LinearFilter,magFilter:T.LinearFilter
  });
  target.texture.name='wing • live feed';
  const label=chart(),random=mulberry32(4778);
  const noise=new T.DataTexture(Uint8Array.from({length:64*64*4},()=>random()*256),64,64);
  noise.minFilter=noise.magFilter=T.LinearFilter;
  noise.wrapS=noise.wrapT=T.RepeatWrapping;noise.needsUpdate=true;
  const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const uniforms={
    scout:{value:target.texture},mask:{value:label.texture},grains:{value:noise},
    tile:{value:new T.Vector4()},time:{value:0},opacity:{value:0}
  };
  const material=new T.ShaderMaterial({
    transparent:true,depthTest:false,depthWrite:false,uniforms,vertexShader:vertex,fragmentShader:fragment
  });
  const panel=new T.Mesh(new T.PlaneGeometry(2,2),material);
  panel.name='strike monitor';panel.frustumCulled=false;scene.add(panel);
  function draw(renderer,size,t,fade,released,landed,escort){
    const x=size.x,y=size.y,pad=clamp(.017*y,9,29);
    const w=Math.min(.269*x,.477*y,436),h=w*9/16;
    const margin=pad+(.015*y+12)*(1-fade);
    uniforms.tile.value.set(-1+(2*margin+w)/x,-1+(2*pad+h)/y,w/x,h/y);
    uniforms.time.value=t;uniforms.opacity.value=fade;
    label.show(t,released,landed,w<267,escort);
    renderer.render(scene,cam);
  }
  function dispose(){
    target.dispose();label.texture.dispose();noise.dispose();
    panel.geometry.dispose();material.dispose();scene.clear();
  }
  return {target,quality,period:1/hz,draw,dispose};
}

export function strikeMonitor(world,plane,loads,target,along,across,effects){
  const camera=new T.PerspectiveCamera(42,16/9,.18,2500);
  camera.name='wing • strike observer';
  const size=new T.Vector2(),focus=new T.Vector3();
  let feed=null,last=-1,cut=-1,quiet=-1,warmed=null;
  function ensureFeed(){
    const quality=G.renderQuality||G.quality||'medium';
    if(feed?.quality===quality)return;
    feed?.dispose();feed=display(quality);last=-1;cut=-1;warmed=null;
  }
  function warm(renderer,group){
    // Submit both aircraft, tracer and smoke variants to a single pixel,
    // including the parts which are normally invisible until a hit. Keep
    // the station's light counts, fog and environment for identical programs.
    if(!renderer?.getScissor)return;
    ensureFeed();
    if(warmed===renderer)return;
    const stage=new T.Scene(),flags=[],rt=feed.target;
    stage.name='wing • preflight';
    stage.matrixWorldAutoUpdate=false;
    stage.environment=world.environment;stage.fog=world.fog;
    world.traverseVisible(o=>{if(o.isLight)stage.children.push(o);});
    stage.children.push(group); // References only; never reparent world objects.
    const scissor=renderer.getScissor(new T.Vector4()),test=renderer.getScissorTest();
    const previous=renderer.getRenderTarget(),face=renderer.getActiveCubeFace?.(),mip=renderer.getActiveMipmapLevel?.();
    const shadow=renderer.shadowMap,auto=shadow?.autoUpdate,dirty=shadow?.needsUpdate,clear=renderer.autoClear;
    try{
      group.traverse(o=>{
        flags.push([o,o.visible,o.frustumCulled,o.count]);
        o.visible=true;o.frustumCulled=false;
        if(o.isInstancedMesh&&!o.count)o.count=1;
      });
      if(shadow){shadow.autoUpdate=false;shadow.needsUpdate=false;}
      renderer.autoClear=false;
      rt.scissorTest=true;rt.scissor.set(0,0,1,1);
      renderer.setRenderTarget(rt);
      camera.position.set(0,1,25);camera.updateMatrixWorld();
      renderer.render(stage,camera);
      renderer.setRenderTarget(null);
      renderer.setScissorTest(true);renderer.setScissor(0,0,1,1);
      renderer.getSize(size);
      feed.draw(renderer,size,0,0,0,0);
      warmed=renderer;
    }finally{
      for(const [o,visible,cull,count] of flags){
        o.visible=visible;o.frustumCulled=cull;
        if(o.isInstancedMesh)o.count=count;
      }
      stage.children.length=0;
      if(shadow){shadow.autoUpdate=auto;shadow.needsUpdate=dirty;}
      rt.scissorTest=false;rt.scissor.set(0,0,rt.width,rt.height);
      renderer.autoClear=clear;
      renderer.setScissor(scissor);renderer.setScissorTest(test);
      renderer.setRenderTarget(previous,face,mip);
    }
  }
  function aim(t){
    const p=camera.position;
    let fov,bank=0,shot;
    if(t<1.541){
      const u=t/1.541;
      p.copy(plane.position).addScaledVector(along,-20.6+8.51*u).addScaledVector(across,8.71+10.46*u);
      p.y+=5.23-3.796*u;
      focus.copy(plane.position).addScaledVector(along,1.158);focus.y+=.467;
      fov=37.3;bank=.119-.153*u;shot=0;
    }else if(t<2.594){
      const u=(t-1.541)/1.053;
      p.copy(plane.position).addScaledVector(along,17.9-11.46*u).addScaledVector(across,14.06+2.94*u);
      p.y-=1.68+3.872*u;
      focus.copy(plane.position);focus.y-=.617+.877*u;
      fov=39.6;bank=.057;shot=1;
    }else if(t<3.354){
      const u=(t-2.594)/.76;
      const b=loads[2].model.position;
      p.copy(b).addScaledVector(along,-12.276-4.962*u).addScaledVector(across,5.916-2.713*u);
      p.y+=4.92+5.176*u;
      focus.copy(b).lerp(target,.054+.417*smooth(u));
      fov=44.5+4.7*u;bank=-.057+.10*u;shot=2;
    }else{
      const u=smooth((t-3.354)/(end-3.354));
      p.copy(target).addScaledVector(along,-11.05+24.01*u).addScaledVector(across,-19.98-10.87*u);
      p.y+=26.72+6.54*u;
      focus.copy(target);focus.y+=1.219;
      fov=39.34+2.381*u;bank=.019-.042*u;shot=3;
    }
    camera.far=shot===3?108:2500;
    camera.fov=fov;camera.lookAt(focus);camera.rotateZ(bank);
    camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
    return shot;
  }
  function capture(renderer,t,shot){
    const shadow=renderer.shadowMap,auto=shadow?.autoUpdate,dirty=shadow?.needsUpdate;
    const previous=renderer.getRenderTarget(),face=renderer.getActiveCubeFace?.(),mip=renderer.getActiveMipmapLevel?.();
    const update=world.matrixWorldAutoUpdate;
    try{
      // The main pass has just updated transforms and shadow maps. Avoid
      // repeating that work. Only the private strike sprites face this lens.
      world.matrixWorldAutoUpdate=false;
      if(shadow){shadow.autoUpdate=false;shadow.needsUpdate=false;}
      if(shot===3)effects.update(0,camera);
      renderer.setRenderTarget(feed.target);
      renderer.clear();renderer.render(world,camera);
      last=t;cut=shot;
    }finally{
      if(shot===3)effects.update(0);
      world.matrixWorldAutoUpdate=update;
      if(shadow){shadow.autoUpdate=auto;shadow.needsUpdate=dirty;}
      renderer.setRenderTarget(previous,face,mip);
    }
  }
  function start(){last=-1;cut=-1;quiet=-1;}
  function escortAim(t,craft){
    // Stay level with the horizon as the pilot banks. The second shot
    // moves past the chin turret, looking back under the main rotor.
    const next=t>1.95,u=next?(t-1.95)/2.85:t/1.95;
    const p=camera.position;
    if(next)p.set(15-9*u,-3.2+1.5*u,-12-7*u);
    else p.set(-16+4*u,5.7-4*u,15-8*u);
    p.applyAxisAngle(focus.set(0,1,0),craft.rotation.y).add(craft.position);
    focus.copy(craft.position);focus.y+=.86;
    camera.far=2500;camera.fov=next?41:46;
    camera.lookAt(focus);camera.rotateZ(next?-.046:.072-.09*u);
    camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
    return next?5:4;
  }
  function render(renderer,t,escort){
    const s=G.survival;
    if(s?.battery?.filming||s?.phase==='victory')return;
    const duration=escort?4.8:end;
    if(t>=duration||t<=0||G.paused||G.sortie||G.state!=='play'||s?.phase==='dead'||s?.building||input.waiting)return;
    if(input.rmb){quiet=t+.169;return;}
    if(t<quiet)return;
    renderer.getSize(size);
    if(size.x<630||size.y<420||size.x/size.y<1.09)return;
    ensureFeed();
    const fade=smooth(t/.234)*smooth((duration-t)/.449)*smooth((t-quiet)/.132);
    const clear=renderer.autoClear;
    try{
      renderer.autoClear=false;
      const shot=escort?escortAim(t,escort):aim(t);
      if(shot!==cut||t-last>=feed.period-1e-6)capture(renderer,t,shot);
      let released=0,landed=0;
      for(const b of loads){
        if(t>=b.release)released++;
        if(t>=b.impact)landed++;
      }
      feed.draw(renderer,size,t,fade,released,landed,escort);
    }finally{renderer.autoClear=clear;}
  }
  function dispose(){feed?.dispose();feed=null;warmed=null;}
  return {start,warm,render,dispose};
}
