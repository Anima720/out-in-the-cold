// View-space point lights for the short range contact pass. Lights are
// taken from the scene just drawn, including animated lamp sockets,
// temporary blast lights and the independent opening sets.
import { Vector3,Vector4 } from 'three';

const capacity=4;
export class IncidentLights {
  constructor(){
    this.slots=Array.from({length:capacity},()=>new Vector4());
    this.limit=new Vector4();
    this.score=new Float32Array(capacity);
    this.pos=new Vector3();
    this.uniforms={lamps:{value:this.slots},rangeInv:{value:this.limit},activeLamps:{value:0}};
    this.collect=o=>{if(o.isPointLight)this.bank.push(o);};
    this.bank=[];
  }
  reset(){
    this.bank.length=0;
    this.scene=null;
    this.uniforms.activeLamps.value=0;
  }
  sample(scene,camera,section,scale=1){
    const count=this.uniforms.activeLamps;
    count.value=0;
    if(!scene)return;
    // Most lights are a fixed bank retasked every frame. Re-index on
    // transitions and occasionally for newly attached vehicle children.
    if(this.scene!==scene||this.section!==section||--this.remaining<=0){
      this.scene=scene;this.section=section;this.remaining=37;
      this.bank.length=0;
      scene.traverse(this.collect);
    }
    const p=this.pos,score=this.score;
    score.fill(0);
    for(const l of this.bank){
      if(l.intensity<.03||!l.visible||!l.layers.test(camera.layers))continue;
      let o=l.parent;
      while(o&&o!==scene&&o.visible)o=o.parent;
      if(o!==scene)continue;
      p.setFromMatrixPosition(l.matrixWorld).applyMatrix4(camera.matrixWorldInverse).multiplyScalar(scale);
      const radius=l.distance>0?l.distance*scale:64;
      if(p.z>radius||p.z<-28-radius)continue;
      // Match the emitter's decay at three metres, and discount an
      // intense, saturated red warning light compared with a work lamp.
      const c=l.color;
      const energy=l.intensity*(.25*c.r+.65*c.g+.1*c.b)*9/(3/scale)**l.decay;
      const aim=p.x*p.x+p.y*p.y+(p.z+3.9)**2;
      const s=energy/(2.1+aim)*Math.min(1,radius*radius/(aim+.1));
      if(s<.006)continue;
      let i=count.value;
      if(i===capacity){
        i=0;
        for(let j=1;j<capacity;j++)if(score[j]<score[i])i=j;
        if(score[i]>=s)continue;
      }else count.value++;
      score[i]=s;
      this.slots[i].set(p.x,p.y,p.z,energy);
      this.limit.setComponent(i,1/(radius*radius));
    }
  }
}
