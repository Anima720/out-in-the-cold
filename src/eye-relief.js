// The world camera already supplies the zoomed image. The eyepiece only
// shades the housing, the peripheral coating and the etched/illuminated marks.
// Its open centre neither writes depth nor samples a second render target.
import { THREE, smooth, G } from './core.js';

const OPEN_RADIUS=.02215, OUTER=1.15;
export const SEAL=.716;
export const alignPrism=ads=>smooth((ads-.21)/(SEAL-.21));

export function makeEyepiece(eye){
  const g=new THREE.Group();
  g.name='2x / eye relief';g.visible=false;
  const settle={value:1};
  const shader=new THREE.ShaderMaterial({
    name:'2x / open optical path',
    transparent:true,depthWrite:false,depthTest:false,fog:false,
    uniforms:{settle,frost:{value:0}},
    vertexShader:`varying vec2 lens;
      void main(){
        lens=(uv-.5)*2.*${OUTER};
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`varying vec2 lens;uniform float settle, frost;
      float rect(vec2 p,vec2 s,float a){
        vec2 z=abs(p)-s;
        return 1.-smoothstep(-a,a,max(z.x,z.y));
      }
      void main(){
        vec2 p=lens;
        float radius=length(p),pix=max(.0003,fwidth(p.x)),aa=pix*.74;
        float rim=1.-smoothstep(1.133-aa,1.133+aa,radius);
        if(rim<=.0)discard;
        float aperture=mix(.648,1.,settle);
        float edge=smoothstep(aperture-aa,aperture+aa,radius);
        float haze=smoothstep(aperture*.79,aperture,radius);
        float top=clamp(.56+.33*p.y-.21*p.x,0.,1.);
        float score=1.-smoothstep(.001,.0038+aa,abs(radius-1.067));
        float cut=1.-smoothstep(.004,.006+aa,abs(radius-1.006));
        float light=pow(top,5.);
        float knurl=.5+.5*cos(atan(p.y,p.x)*96.);
        vec3 base=mix(vec3(.004,.004,.005),vec3(.019,.022,.029),top);
        base+=vec3(.024,.026,.028)*knurl*smoothstep(1.087,1.122,radius)*top;
        base+=vec3(.18,.154,.112)*cut*(.11+.89*light);
        base+=vec3(.056,.062,.074)*score*(.2+.8*light);
        base*=.38+.62*smoothstep(.98,1.044,radius);
        float etched=.0;
        vec2 a=vec2(abs(p.x),p.y);
        float l=max(.0028,pix*.52);
        etched=max(etched,rect(a-vec2(.537,0.),vec2(.448,l),aa));
        etched=max(etched,rect(a-vec2(.869,0.),vec2(.131,.011),aa));
        etched=max(etched,rect(a-vec2(.0,-.54),vec2(l,.46),aa));
        etched=max(etched,rect(a-vec2(.0,.91),vec2(.009,.09),aa));
        for(int j=1;j<=4;++j){
          float k=float(j);
          etched=max(etched,rect(a-vec2(0.,-.092-.081*k),vec2(.075-k*.011,l),aa));
          etched=max(etched,rect(a-vec2(.14+.074*k,0.),vec2(l,.018),aa));
        }
        // The point of the chevron is at the camera ray, even under recoil.
        float slope=abs(a.y+1.47*a.x+.009);
        float chevron=(1.-smoothstep(.009-aa,.009+aa,slope))
          *(1.-smoothstep(.038-aa,.038+aa,a.x));
        float border=(1.-smoothstep(.016-aa,.016+aa,slope))
          *(1.-smoothstep(.042-aa,.042+aa,a.x));
        float alpha=mix(.176*haze*haze,1.,edge);
        vec3 col=mix(vec3(.013,.039,.052),base,edge);
        if(frost>.02&&radius>.65&&radius<1.01){
          vec2 uv=p*19.;
          vec2 tile=floor(uv);
          float seed=fract(sin(dot(tile,vec2(63.19,135.6)))*4572.);
          vec2 drop=fract(uv)-vec2(.25+.5*seed,.46);
          float speck=(1.-smoothstep(.045,.26,length(drop)))*smoothstep(.61,.94,seed);
          float ice=frost*smoothstep(.68,.98,radius)*(.036+speck*.72);
          col=mix(col,vec3(.56,.78,.95),min(1.,ice*2.8));
          alpha+=ice*(1.-alpha);
        }
        float mark=max(border,etched)*(1.-edge);
        col=mix(col,vec3(.003,.003,.004),mark);
        col=mix(col,vec3(3.18,.275,.035),chevron);
        alpha=max(alpha,max(.96*mark,chevron));
        if(alpha<.002)discard;
        gl_FragColor=vec4(col,alpha*rim);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const width=OPEN_RADIUS*OUTER*2;
  const surface=new THREE.Mesh(new THREE.PlaneGeometry(width,width),shader);
  surface.position.z=-eye;surface.renderOrder=24;
  surface.name='2x / camera-centred reticle';
  g.add(surface);
  g.userData.settle=settle;
  return g;
}

export function focusEyepiece(g,ads){
  const k=smooth((ads-SEAL)/(1-SEAL));
  g.userData.settle.value=k;
  g.children[0].material.uniforms.frost.value=G.storm||0;
  const scale=.893+.107*k;
  g.scale.set(scale,scale,1);
}

export function openingPx(cam,height,eye){
  return OPEN_RADIUS*height*.5/(eye*Math.tan(cam.fov*Math.PI/360));
}
