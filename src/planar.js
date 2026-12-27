// A camera reflected in a plane. The oblique near plane prevents the
// submerged side of the hull (and the floor below a puddle) leaking into
// the mirror. Project actual world positions, no screen-space history.
import { THREE as T } from './core.js';

export class Planar {
  constructor(){
    this.camera=new T.PerspectiveCamera();
    this.camera.name='Reflected view';
    this.normal=new T.Vector3();
    this.at=new T.Vector3();
    this.plane=new T.Plane();
    this.clip=new T.Vector4();
    this.far=new T.Vector4();
    this.vp=new T.Matrix4();
  }
  project(source,origin,up){
    const {camera,normal,at,plane,clip,far,vp}=this;
    normal.copy(up).normalize();
    const dist=plane.setFromNormalAndCoplanarPoint(normal,origin).distanceToPoint(source.position);
    if(dist<=.025)return false;
    camera.position.copy(source.position).addScaledVector(normal,-2*dist);
    at.setFromMatrixColumn(source.matrixWorld,2).negate().reflect(normal).add(camera.position);
    camera.up.setFromMatrixColumn(source.matrixWorld,1).reflect(normal);
    camera.lookAt(at);
    camera.near=source.near;camera.far=source.far;
    camera.layers.mask=source.layers.mask;
    camera.updateMatrixWorld(true);
    const projection=camera.projectionMatrix.copy(source.projectionMatrix);
    plane.applyMatrix4(camera.matrixWorldInverse);
    clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant);
    far.set(Math.sign(clip.x)||1,Math.sign(clip.y)||1,1,1).applyMatrix4(source.projectionMatrixInverse);
    const dot=far.dot(clip);
    if(dot<=.0001)return false;
    clip.multiplyScalar(2/dot);
    const m=projection.elements;
    m[2]=clip.x-m[3];m[6]=clip.y-m[7];m[10]=clip.z-m[11];m[14]=clip.w-m[15];
    camera.projectionMatrixInverse.copy(projection).invert();
    vp.multiplyMatrices(projection,camera.matrixWorldInverse);
    return true;
  }
  size(width,height){
    if(!width){this.dispose();return;}
    if(this.target?.width===width&&this.target.height===height)return;
    this.dispose();
    this.target=new T.WebGLRenderTarget(width,height,{
      type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter
    });
    this.target.texture.name='Reflected radiance';
  }
  dispose(){this.target?.dispose();this.target=null;}
}
