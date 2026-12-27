// The river remains level as the route scrolls. Positions in the reflection
// are projected into the last captured eye. Offset only the moving bank,
// never the contact line directly underneath the player's truck.
import { THREE as T } from './core.js';
import { Planar } from './planar.js';

export class IceReflection {
  constructor(){
    this.view=new Planar();
    this.up=new T.Vector3(0,1,0);
    this.base=new T.Vector3();
    this.orientation=new T.Quaternion();
    this.eye=new T.Vector3();
    this.last=-Infinity;this.distance=0;this.frames=0;
    this.u={
      riverImage:{value:null},riverVP:{value:this.view.vp},
      iceMotion:{value:new T.Vector3()},mirrorAmount:{value:0},
    };
  }
  capture(r,scene,camera,weather,q,time,distance,prime){
    const {u,view}=this;
    if(q==='low'){
      this.dispose();return;
    }
    const high=q==='high',w=r.domElement.width,h=r.domElement.height;
    const height=Math.min(high?432:246,Math.ceil(h*(high?.432:.313)));
    const width=Math.round(height*w/h);
    const fresh=view.target?.height!==height||view.target.width!==width;
    const skip=time>=this.last&&time-this.last<(high?.0159:.034)&&
      Math.abs(camera.quaternion.dot(this.orientation))>.9996&&
      camera.position.distanceToSquared(this.eye)<.087;
    if(!prime&&!fresh&&skip){
      u.iceMotion.value.set(time,distance-this.distance,high?1:0);
      return;
    }
    u.mirrorAmount.value=0;
    if(!view.project(camera,this.base,this.up))return;
    if(fresh)view.size(width,height);
    const shadow=r.shadowMap;
    const previous=r.getRenderTarget(),clear=r.autoClear;
    const auto=shadow.autoUpdate,request=shadow.needsUpdate;
    const {ice,mist}=this,snow=weather.snow;
    const m=mist.visible,i=ice.visible,s=snow.visible;
    ice.visible=mist.visible=snow.visible=false;
    u.riverImage.value=null;
    try{
      // The ordinary sun pass still owns the shadow map. Reuse it when
      // available; the first stage draw is allowed to initialise it.
      if(this.frames&&!prime&&!fresh){
        shadow.autoUpdate=false;shadow.needsUpdate=false;
      }
      r.setRenderTarget(view.target);r.autoClear=false;
      r.clear();
      r.render(scene,view.camera);
      u.riverImage.value=view.target.texture;
      u.iceMotion.value.set(time,0,high?1:0);
      u.mirrorAmount.value=high?.88:.65;
      this.last=time;this.distance=distance;
      this.eye.copy(camera.position);
      this.orientation.copy(camera.quaternion);
      this.frames++;
    }finally{
      shadow.autoUpdate=auto;shadow.needsUpdate=request;
      r.autoClear=clear;r.setRenderTarget(previous);
      mist.visible=m;ice.visible=i;snow.visible=s;
    }
  }
  dispose(){
    this.u.riverImage.value=null;this.u.mirrorAmount.value=0;
    this.view.dispose();this.last=-Infinity;this.frames=0;
  }
}

export const riverOptics=`
  uniform vec3 iceMotion;
  uniform sampler2D riverImage;
  uniform mat4 riverVP;
  uniform float mirrorAmount;
  varying vec3 vIcePoint;
`;

export const reflectedBank=`
  if(mirrorAmount>0.){
    vec3 samplePoint=vIcePoint;
    float distanceEye=length(vViewPosition);
    samplePoint.z-=iceMotion.y*smoothstep(4.8,11.7,distanceEye);
    vec4 mirrored=riverVP*vec4(samplePoint,1.);
    vec2 loc=mirrored.xy/max(.001,mirrored.w)*.5+.5;
    vec3 tipped=normal*mat3(viewMatrix);
    vec2 stress=(mat3(viewMatrix)*vec3(tipped.x,0.,tipped.z)).xy;
    float varnish=(1.-glaze)*(.91-.36*vein.g);
    float frost=1.-varnish;
    float wave=sin(19.3*p.y+iceMotion.x*2.37+7.*drift.g)*melt;
    loc+=stress*vec2(.087,.16)+(.5-vein.a)*.0019+vec2(.0013,.0056)*wave;
    vec2 border=min(loc,1.-loc);
    float image=smoothstep(.004,.047,min(border.x,border.y));
    float lod=.481+2.87*frost+.7*vein.g+.99*melt+.326*(1.-iceMotion.z);
    vec3 surface=textureLod(riverImage,loc,lod).rgb;
    vec3 blue=vec3(.683,.837,.879);
    vec3 reflectionColor=surface*mix(blue,vec3(.986),rim);
    float spec=.097+.818*pow(rim,2.67);
    spec*=min(1.,varnish+.19*traffic+.45*melt);
    spec*=1.-.469*vein.g;
    // Retain the reflection of a dark wheel or a bridge truss against
    // bright open sky without doubling the direct glint on the ice.
    float dark=1.-smoothstep(.041,.555,dot(surface,vec3(.21,.72,.07)));
    spec+=.16*dark*(1.-glaze);
    float keep=clamp(image*mirrorAmount*spec,0.,.88);
    outgoingLight=mix(outgoingLight,reflectionColor*vRiver.w,keep);
  }`;
