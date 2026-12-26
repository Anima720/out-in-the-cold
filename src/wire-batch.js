// Subpixel cables. A round mesh only covers intermittent samples when the
// line projects to less than one pixel. Keep a one-pixel filter around the
// projected centre and integrate the actual width across that pixel.
import { THREE } from './core.js';

let material;
function wireMaterial(){
  return new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true,
    uniforms:{targetHeight:{value:720},mist:{value:.01}},
    vertexShader:`
      attribute vec3 along;
      attribute vec2 wire;
      uniform float targetHeight;
      varying vec3 band;
      varying float depth;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        vec3 t=mat3(modelViewMatrix)*along;
        depth=-p.z;
        vec2 dir=t.xy*depth+t.z*p.xy;
        vec2 normal2=vec2(-dir.y,dir.x)*inversesqrt(max(1.e-9,dot(dir,dir)));
        float scale=.5*targetHeight*projectionMatrix[1][1]/max(.05,depth);
        float radius=min(scale*wire.y,32.);
        float edge=(radius+.82)*wire.x;
        p.xy+=normal2*edge/scale;
        gl_Position=projectionMatrix*p;
        // Undo the perspective division for the pixel distances only.
        band=vec3(edge,radius,1.)*gl_Position.w;
      }`,
    fragmentShader:`
      varying vec3 band;
      varying float depth;
      uniform float mist;
      void main(){
        vec2 b=band.xy/max(.0001,band.z);
        float d=abs(b.x);
        float coverage=clamp(.5+b.y-d,0.,1.)-clamp(.5-b.y-d,0.,1.);
        float haze=depth*mist;
        gl_FragColor=vec4(.017,.022,.026,.95*coverage*exp(-haze*haze));
      }`
  });
}
function setScale(renderer,scene,camera,geometry,m){
  if(m!==material)return;
  // Dynamic resolution can draw into a sub-rectangle of a larger target.
  const target=renderer.getRenderTarget();
  m.uniforms.targetHeight.value=target?.viewport?.w || target?.height || renderer.domElement.height;
  m.uniforms.mist.value=scene.fog?.density || 0;
}
export class WireBatch {
  constructor(){
    this.pos=[];this.tan=[];this.sides=[];this.index=[];
  }
  path(points,radius=.018,steps=0) {
    const input=points.map(p=>new THREE.Vector3(...p));
    const pts=steps?new THREE.CatmullRomCurve3(input).getPoints(steps):input;
    const dir=new THREE.Vector3();
    for(let i=0;i<pts.length;i++) {
      const p=pts[i],base=this.pos.length/3;
      dir.subVectors(pts[Math.min(i+1,pts.length-1)],pts[Math.max(0,i-1)]).normalize();
      for(const sign of [-1,1]){
        this.pos.push(p.x,p.y,p.z);this.tan.push(dir.x,dir.y,dir.z);
        this.sides.push(sign,radius);
      }
      if(i)this.index.push(base-2,base-1,base,base,base-1,base+1);
    }
    return this;
  }
  build(parent){
    if(!this.index.length)return null;
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(this.pos,3));
    geo.setAttribute('along',new THREE.Float32BufferAttribute(this.tan,3));
    geo.setAttribute('wire',new THREE.Float32BufferAttribute(this.sides,2));
    geo.setIndex(this.index);
    geo.computeBoundingSphere();geo.boundingSphere.radius+=.35;
    const mesh=new THREE.Mesh(geo,material??=wireMaterial());
    mesh.name='Overhead wires';mesh.onBeforeRender=setScale;
    parent.add(mesh);return mesh;
  }
}

// Existing lines authored as independent xyz / xyz segments. Join matched
// endpoints so a sagging line does not get darker at the knots.
export function drawWires(parent,segments,radius=.018){
  const b=new WireBatch();
  let path=[];
  for(let i=0;i+5<segments.length;i+=6){
    const tail=path[path.length-1];
    if(!tail||tail[0]!==segments[i]||tail[1]!==segments[i+1]||tail[2]!==segments[i+2]){
      if(tail)b.path(path,radius);
      path=[[segments[i],segments[i+1],segments[i+2]]];
    }
    path.push([segments[i+3],segments[i+4],segments[i+5]]);
  }
  if(path.length)b.path(path,radius);
  return b.build(parent);
}
