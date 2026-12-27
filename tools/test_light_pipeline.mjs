// CPU checks of the actual composer and its target assignments. Run
// check_light_frames.py separately for shader compilation and pixel tests.
import assert from 'node:assert/strict';
import { THREE as T, G, mulberry32 } from '../src/core.js';
import { BattleClouds } from '../src/combustion.js';
import { PP, initPost, applyPost, resizePost, renderPost } from '../src/post.js';
import { W, QUALITY, updateWorld } from '../src/world.js';
import { IN } from '../src/indoor.js';
import { cloudLattice } from '../src/atmosphere.js';
import { placeRange } from '../src/alpine.js';

globalThis.innerWidth=1367;
globalThis.innerHeight=769;
const camera=G.camera=new T.PerspectiveCamera(72,innerWidth/innerHeight,.05,2500);
camera.position.set(-2,1.7,0);
const world=G.scene=new T.Scene();
world.background=new T.Color(0x8193a2);
world.fog=new T.FogExp2();
G.groundFn=()=>0;
const gas=()=>({n:0,mesh:{material:{uniforms:{sceneDepth:{value:null}}}}});
const vapor=new T.Scene(),vm={scene:new T.Scene(),cam:new T.PerspectiveCamera()};
G.fx={alpha:gas(),add:gas(),vapor,clouds:new BattleClouds(),lights:[]};
W.root=new T.Group();
W.sun=new T.DirectionalLight();
W.hemi=new T.HemisphereLight(0xc3dcff,0x5a6e85,1);
W.sunDir=new T.Vector3(.63,.36,-.84).normalize();
W.fogColor=new T.Color(0x9aabcf);
W.snowOffset=new T.Vector3();
W.snowWind=new T.Vector3(-2,-3,0);
W.crystals={value:1};
W.sky=new T.Mesh(undefined,new T.ShaderMaterial({
  uniforms:{uT:{value:0},uNight:{},uPolar:{},uFog:{},uDawn:{},uStormSky:{}},
}));
W.snow={material:{uniforms:{uCam:{value:new T.Vector3()},uSway:{value:0},
  uOffset:{value:new T.Vector3()},uAlpha:{},uStorm:{value:0},uVelocity:{value:new T.Vector3()}}}};
IN.u.uSnowCov.value=.6;

// Track every attachment, including after scale/preset changes. Treat
// reading either the colour or depth currently bound for writing as a bug.
const passes=[],outer=new T.WebGLRenderTarget();
let target=outer;
const gl={R11F_G11F_B10F:1,DEPTH_COMPONENT24:2,
  getInternalformatParameter(){return [4,2];}};
const renderer=G.renderer={
  domElement:{width:innerWidth,height:innerHeight},
  toneMappingExposure:1.06,autoClear:false,
  getPixelRatio:()=>1.5, getContext:()=>gl, extensions:{has:()=>true},
  setRenderTarget(t){target=t;},getRenderTarget(){return target;},
  compile(o){assert.equal(o,vapor);assert.equal(target.width,4);},
  clearDepth(){assert.ok(target.depthBuffer);},
  render(o){
    if(o===vm.scene)assert.equal(IN.u.uSnowCov.value,0);
    if(target)for(const u of Object.values(o.material?.uniforms||{})){
      if(!u.value?.isTexture)continue;
      assert.notEqual(u.value,target.texture);
      assert.notEqual(u.value,target.depthTexture);
    }
    passes.push({draw:o.material||o,target});
  },
};
G.state='play';
let draws=0;
for(const packed of [false,true]){
  renderer.extensions.has=()=>packed;
  initPost(renderer,QUALITY.high,()=>G.state==='play'?vm:null);
  assert.equal(target,outer);
  const {scene,composer,gtao,bloom}=PP;
  assert.equal(gtao.normalMaterial,undefined);
  assert.equal(gtao.filtered.texture.format,packed?T.RGFormat:T.RGBAFormat);
  assert.equal(gtao.raw.depthBuffer,false);
  assert.equal(gtao.filtered.depthBuffer,false);
  for(const q of [QUALITY.high,QUALITY.low,QUALITY.medium,QUALITY.high]){
    applyPost(q);
    assert.equal(scene.rt.texture.format,packed&&q.name==='medium'?T.RGBFormat:T.RGBAFormat);
    assert.equal(composer.renderTarget2.depthBuffer,false);
    assert.equal(composer.renderTarget1.depthBuffer,true);
    for(const scale of [1,.76,.6,1]){
      resizePost(scale);
      const w=Math.floor(innerWidth*scale),h=Math.floor(innerHeight*scale);
      assert.deepEqual([scene.width,scene.height],[w,h]);
      assert.deepEqual([scene.rt.width,scene.rt.height],[innerWidth,innerHeight]);
      const down=q.name==='high'?2:3;
      assert.equal(gtao.factor,down);
      for(const rt of [gtao.raw,gtao.filtered]){
        assert.equal(rt.textures.length,q.name==='high'?2:1);
        if(q.name==='high'){
          const bounce=rt.textures[1];
          assert.equal(bounce.type,T.UnsignedByteType);
          assert.equal(bounce.format,T.RGBAFormat);
          assert.equal(bounce.image.width,rt.width);
          assert.equal(bounce.image.height,rt.height);
        }
      }
      assert.equal(gtao.gtaoMaterial.uniforms.lit.value,scene.rt.texture);
      assert.equal(gtao.pdMaterial.uniforms.rawLight.value,gtao.raw.textures[1]||null);
      assert.deepEqual([gtao.raw.width,gtao.raw.height],[Math.ceil(w/down),Math.ceil(h/down)]);
      assert.deepEqual([gtao.filtered.width,gtao.filtered.height],[gtao.raw.width,gtao.raw.height]);
      const light=q.name==='high'?4:6;
      assert.deepEqual([scene.volume.rt.width,scene.volume.rt.height],[Math.ceil(w/light),Math.ceil(h/light)]);
      assert.equal(gtao.gtaoMaterial.uniforms.zBuf.value,scene.rt.depthTexture);
      assert.deepEqual(gtao.gtaoMaterial.uniforms.scenePixels.value.toArray(),[w,h]);
      for(const [lvl,smoke,shock] of [[2,0,false],[1,0,false],[5,1,false],[2,1,true],[2,0,true],[9,0,false]]){
        G.lvl=lvl; G.state=lvl===9?'cine':'play';
        G.fx.alpha.n=smoke;
        G.fx.wave=shock?{p:new T.Vector3(-2,1.7,-6),size:1,age:.1}:null;
        passes.length=0;
        renderPost(1/60,0,.2);
        assert.equal(target,outer);
        assert.equal(IN.u.uSnowCov.value,.6);
        const air=scene.resolve.uniforms;
        assert.equal(air.bounce.value,q.name==='high');
        assert.equal(air.reflected.value,gtao.filtered.textures[1]||null);
        assert.equal(composer.writeBuffer,composer.renderTarget1);
        assert.equal(composer.readBuffer,composer.renderTarget2);
        const needDepth=!!(q.ao||smoke||(q.name!=='low'&&(lvl===1||shock)));
        const direct=!q.msaa&&!needDepth;
        assert.equal(scene.rt.resolveDepthBuffer,needDepth);
        assert.equal(passes[0].target,direct?composer.renderTarget1:scene.rt);
        const expected=[world];
        if(q.ao)expected.push(gtao.gtaoMaterial,gtao.pdMaterial);
        if(!direct)expected.push(scene.resolve);
        if(smoke)expected.push(vapor);
        if(G.state==='play')expected.push(vm.scene);
        if(q.bloom)expected.push(...Array(q.name==='medium'?7:9).fill(bloom.step));
        expected.push(PP.output.material,PP.film.material);
        assert.equal(passes.length,expected.length);
        for(let i=0;i<passes.length;i++)assert.equal(passes[i].draw,expected[i]);
        assert.equal(passes.at(-1).target,null);
        assert.equal(passes.at(-2).target,composer.renderTarget2);
        if(smoke)assert.equal(G.fx.alpha.mesh.material.uniforms.sceneDepth.value,scene.rt.depthTexture);
        assert.equal(PP.output.uniforms.toneMappingExposure.value,renderer.toneMappingExposure);
        assert.equal(PP.film.uniforms.tDiffuse.value,composer.renderTarget2.texture);
        draws++;
      }
    }
  }
}
console.log('PASS composer order, attachments, adaptive bounds and formats',draws);

// A longitude wrap must keep the derivative continuous. The 512px field
// stores SW, SE, NW and NE values in one RGBA texel, including both seams.
const lattice=cloudLattice(),a=lattice.image.data;
assert.equal(a.length,512*512*4);
const offset=(x,y)=>4*((x&511)+512*(y&511));
for(let y=0;y<512;y++)for(let x=0;x<512;x++){
  const k=offset(x,y);
  assert.equal(a[k+1],a[offset(x+1,y)]);
  assert.equal(a[k+2],a[offset(x,y+1)]);
  assert.equal(a[k+3],a[offset(x+1,y+1)]);
}
const range=new T.Object3D(),eye=new T.Vector3(0,1.6,0);
let last=-1;
for(let i=0;i<4000;i++){
  placeRange(range,eye,i*8);
  assert.ok(range.position.z>last && range.position.z<128);
  last=range.position.z;
}
W.mtn={material:{uniforms:{vis:{},night:{}}}};
for(const [north,survival,coldRoad,expected] of [
  [null,null,null,0],[null,null,{night:.53},.53],
  [null,{night:.7},{night:.3},.7],[{night:0},{night:.7},{night:.3},0],
]){
  Object.assign(G,{north,survival,coldRoad,state:'play'});
  updateWorld(1/60);
  assert.equal(W.sky.material.uniforms.uNight.value,expected);
  assert.equal(W.mtn.material.uniforms.night.value,expected);
}
console.log('PASS lattice corners, bounded parallax, dusk and dawn');

// Compare clipped and full mine integration sample by sample. The bounds
// must enclose the maximum radius at all 12 fixtures, even for axial rays.
const random=mulberry32(545),min=[-.75,-.5,-120],max=[3.75,4.05,-2];
let saved=0,lit=0,total=0;
for(let i=0;i<10000;i++){
  const eye=[random()*7-3.5,random()*4,-random()*125];
  const dir=new T.Vector3(random()-.5,random()-.5,random()-.5);
  if(i%3===0)dir.set(0,0,-1);
  if(i%5===0)dir.set(1,0,0);
  const ray=dir.normalize().toArray(),dist=.1+random()*18.9;
  let start=0,end=dist;
  for(let axis=0;axis<3;axis++){
    const inv=(ray[axis]<0?-1:1)/Math.max(.00001,Math.abs(ray[axis]));
    const a=(min[axis]-eye[axis])*inv,b=(max[axis]-eye[axis])*inv;
    start=Math.max(start,Math.min(a,b));
    end=Math.min(end,Math.max(a,b));
  }
  const stride=dist/26,phase=random();
  const first=Math.ceil(start/stride-phase),last=Math.floor(end/stride-phase);
  for(let j=0;j<26;j++){
    const [x,y,z]=eye.map((v,k)=>v+ray[k]*(phase+j)*stride);
    const hit=(x-1.5)**2+(((z+11)%10+10)%10-5)**2 < (.2+Math.max(0,Math.min(4,4-y))*.51)**2;
    const inside=j>=first&&j<=last;
    if(hit&&y>-.5&&y<4.05&&z>=-120&&z<=-2){assert.ok(inside);lit++;}
    saved+=+!inside; total++;
  }
}
assert.ok(lit>1000&&saved>total/4);
console.log('PASS clipped mine volume', {lit,saved,total});
