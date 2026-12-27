// The sidings share one finish and one indexed draw per structure. Paint,
// bond, sheet steel, glazing and snow remain on the same rigid silhouette.
import { THREE as T } from './core.js';
import { paintWear } from './fleet-finish.js';

export const sheet=1,brick=2,glazing=3,ice=4,lantern=5,cast=6;
export function millSkin(){
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.72,metalness:.27});
  m.name='Concentrator / winter exterior';
  m.customProgramCacheKey=()=> 'Rolling stock yard | site finish 2';
  m.onBeforeCompile=sh=>{
    sh.uniforms.pitting={value:paintWear()};
    sh.vertexShader='attribute float surfaceKind;attribute vec4 apertureXY;varying vec4 work,insidePane; varying vec3 substrate;\n'+sh.vertexShader
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        work=vec4(position,surfaceKind);substrate=normal;insidePane=apertureXY;`);
    sh.fragmentShader=`
      varying vec4 work,insidePane;
      varying vec3 substrate;
      uniform sampler2D pitting;
      float millHash(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1332,.117,.1134));
        q+=dot(q,q.zxy+32.57);return fract((q.x+q.y)*q.z);
      }
    `+sh.fragmentShader.replace('#include <lights_physical_fragment>',`
      vec3 n=normalize(substrate),sg=abs(n);
      vec2 tile=sg.y>.708?work.xz:vec2(sg.x>sg.z?work.z:work.x,work.y);
      vec2 footprint=fwidth(tile);
      vec4 fine=texture2D(pitting,tile*.82);
      vec4 washed=texture2D(pitting,tile*vec2(.287,.057));
      vec4 weather=texture2D(pitting,tile*.104+vec2(.347,.55));
      float loss=clamp(.22*weather.g+.73*washed.r+.21*fine.g,0.,1.);
      float rough=.15*(fine.g-.51)+.21*(washed.g-.38);
      float wet=clamp((.66-work.y)*1.6+.88*(weather.r-.35),0.,1.);
      vec3 rgb=diffuseColor.rgb;
      float salt=.73+.22*fine.r+.18*weather.g+.19*washed.g;
      vec2 bend=fine.ba-.5;
      float rust=smoothstep(.616,.86,loss)*(.36+.69*weather.r);
      if(work.w<1.5){
        if(work.w>.5){
          // A rolled, standing seam and a small secondary rib on every sheet.
          float ph=tile.x*4.32;
          float fade=1.-smoothstep(.024,.169,footprint.x);
          float mainRib=smoothstep(.29,.446,abs(fract(ph)-.5));
          float lobe=sin(ph*6.283185);
          rgb*=1.+fade*(.078-.25*mainRib-.035*cos(ph*18.85));
          float slope=fade*(.42*lobe*mainRib+.126*sin(ph*18.85));
          normal=normalize(normal+slope*(mat3(viewMatrix)*vec3(n.z,0.,-n.x)));
        }
        rgb=mix(rgb,vec3(.174,.061,.024),rust*.79)*salt;
        roughnessFactor=clamp(.548+rough+rust*.31-wet*.116,.24,.92);
        metalnessFactor=.426-.224*rust;
      }else if(work.w<2.5){
        // Running bond with worn light mortar and dark joints at the base.
        vec2 q=tile*vec2(2.12,5.16);
        q.x+=mod(floor(q.y),2.)*.5;
        vec2 seam=abs(fract(q)-.5);
        float fade=1.-smoothstep(.038,.217,footprint.x+footprint.y);
        float line=max(smoothstep(.451,.49,seam.x),smoothstep(.416,.487,seam.y));
        rgb*=.84+.28*millHash(floor(q))*fade+.141*(1.-fade);
        rgb=mix(rgb,vec3(.232,.204,.172),.764*line*fade)*salt;
        metalnessFactor=.013;
      }else if(work.w<3.5){
        // Intersect the sight line with a room behind each window. The
        // back wall, ceiling fixtures and shadow of the service rail sit
        // at different depths. Frost is fixed to the front pane.
        vec2 size=insidePane.zw*vec2(16.,4.);
        vec2 uv=insidePane.xy;
        vec2 xy=(uv-.5)*size;
        vec2 roomID=floor(tile-xy+.371);
        float seed=millHash(roomID);
        float live=smoothstep(.24,.61,seed);
        vec3 e=normalize(work.xyz-cameraPosition);
        vec2 look=vec2(sg.x>sg.z?e.z:e.x,e.y);
        vec2 halfSize=size*.5+vec2(.27,.38);
        float glassZ=max(.026,abs(dot(e,n)));
        vec2 wall=(halfSize-sign(look)*xy)/max(vec2(.002),abs(look));
        float rear=(1.93+1.142*seed)/glassZ;
        float entry=min(rear,min(wall.x,wall.y));
        vec2 hit=(xy+look*entry)/halfSize;
        float above=smoothstep(.57,.971,hit.y);
        float fixture=1.-smoothstep(.056,.153,abs(hit.y-.791));
        fixture*=1.-smoothstep(.27,.459,abs(fract(hit.x*size.x*.298+.11)-.5));
        float conduit=abs(fract((xy.x+look.x*min(.72/glassZ,entry))*.439+seed)-.5);
        float shade=smoothstep(.016,.049,conduit)*.68+.32;
        shade*=.64+.36*smoothstep(.043,.438,1.-abs(hit.x));
        float lamp=.062+.113*above+.361*fixture+.086*washed.r+.041*weather.g;
        lamp*=mix(1.,.42,step(entry+.001,rear))*shade;
        vec2 edge=min(uv,1.-uv)*size;
        float rim=1.-smoothstep(.02,.266,min(edge.x,edge.y)+.092*(fine.r-.45));
        float glaze=clamp(.33*weather.r+.37*washed.g+.37*fine.r+.42*rim,0.,1.);
        float frost=smoothstep(.512,.932,glaze);
        vec3 light=mix(vec3(.083,.134,.176),vec3(1.31,.539,.141),live);
        totalEmissiveRadiance+=light*lamp*(1.-.57*frost);
        rgb=mix(rgb,vec3(.233,.291,.324),frost*.76);
        roughnessFactor=.196+.497*frost;metalnessFactor=.59-.283*frost;
        bend*=.23+.49*frost;
      }else if(work.w<4.5){
        rgb*=.924+.146*fine.r;
        metalnessFactor=.0;roughnessFactor=.73;
      }else if(work.w<5.5){
        totalEmissiveRadiance+=rgb*4.27;
        roughnessFactor=.228;metalnessFactor=.029;
      }else{
        rgb*=salt*(.72+.536*weather.r);
        roughnessFactor=.84;metalnessFactor=.031;
      }
      if(work.w<3.5||work.w>5.5){
        rgb*=1.-.39*wet;
        float crust=smoothstep(.794,.988,n.y+.234*(weather.g-.471)+.19*(fine.r-.4));
        rgb=mix(rgb,vec3(.78,.856,.928),.68*crust);
        metalnessFactor*=1.-.9*crust;
      }
      normal=normalize(normal+vec3(bend,0.)*.083);
      diffuseColor.rgb=rgb;
      #include <lights_physical_fragment>`);
  };
  return m;
}

const up=new T.Vector3(0,1,0),delta=new T.Vector3(),mid=new T.Vector3();
const q=new T.Quaternion(),p=new T.Vector3(),n=new T.Vector3(),rgb=new T.Color();
const box=new T.BoxGeometry(1,1,1),tubes=new Map();
function tube(segments){
  if(!tubes.has(segments))tubes.set(segments,new T.CylinderGeometry(1,1,1,segments));
  return tubes.get(segments);
}
export class Fabrication {
  constructor(){
    this.p=[];this.n=[];this.c=[];this.tag=[];this.aperture=[];this.indices=[];
  }
  add(geo,x,y,z,w,h,d,c,k,rot){
    const {position,normal}=geo.attributes,offset=this.tag.length;
    rgb.setHex(c);
    for(let i=0;i<position.count;i++){
      p.fromBufferAttribute(position,i);
      if(k===glazing){
        this.aperture.push(65535*((w>d?p.x:p.z)+.5),65535*(p.y+.5),
          Math.round(65535*Math.max(w,d)/16),Math.round(65535*h/4));
      }else this.aperture.push(0,0,0,0);
      p.set(p.x*w,p.y*h,p.z*d);
      n.fromBufferAttribute(normal,i);
      n.set(n.x/w,n.y/h,n.z/d).normalize();
      if(rot){p.applyQuaternion(rot);n.applyQuaternion(rot);}
      this.p.push(x+p.x,y+p.y,z+p.z);this.n.push(n.x,n.y,n.z);
      this.c.push(rgb.r,rgb.g,rgb.b);this.tag.push(k);
    }
    for(const j of geo.index.array)this.indices.push(offset+j);
  }
  box(x,y,z,w,h,d,tint,k=0){
    this.add(box,x,y,z,w,h,d,tint,k);
  }
  rod(a,b,r,tint,k=0,segments=10){
    delta.set(...b).sub(mid.set(...a));mid.addScaledVector(delta,.5);
    const len=delta.length();
    this.add(tube(segments),mid.x,mid.y,mid.z,r,len,r,tint,k,q.setFromUnitVectors(up,delta.normalize()));
  }
  beam(a,b,r,tint,d=r){
    delta.set(...b).sub(mid.set(...a));mid.addScaledVector(delta,.5);
    const len=delta.length();
    this.add(box,mid.x,mid.y,mid.z,r,len,d,tint,0,q.setFromUnitVectors(up,delta.normalize()));
  }
  cylinder(x,y,z,t,b,h,tint,k=0,segments=32){
    if(t===b)this.add(tube(segments),x,y,z,t,h,t,tint,k);
    else{
      const geo=new T.CylinderGeometry(t,b,h,segments);
      this.add(geo,x,y,z,1,1,1,tint,k);
    }
  }
  ring(x,y,z,r,t,tint,segments=32){
    this.add(new T.TorusGeometry(r,t,4,segments),x,y,z,1,1,1,tint,0,
      q.setFromAxisAngle(new T.Vector3(1,0,0),Math.PI/2));
  }
  finish(group,name,mat){
    const geo=new T.BufferGeometry();
    geo.setIndex(this.indices);
    geo.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
    geo.setAttribute('normal',new T.Float32BufferAttribute(this.n,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(this.c,3));
    geo.setAttribute('surfaceKind',new T.Uint8BufferAttribute(this.tag,1));
    geo.setAttribute('apertureXY',new T.Uint16BufferAttribute(this.aperture,4,true));
    geo.computeBoundingSphere();
    const mesh=new T.Mesh(geo,mat);mesh.name='Concentrator / '+name;
    mesh.castShadow=mesh.receiveShadow=true;
    group.add(mesh);return mesh;
  }
}
