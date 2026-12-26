// Coastal causeway. Road markings and carriageway are a single surface.
// Approaching a lane stripe never brings a second polygon into contact with it.
import { THREE as T, mulberry32 } from './core.js';
import { canvasTex } from './geom.js';
import { GULF_SUN, grade, noiseMap } from './cinematic-sky.js';
import { Panels, H, TAU } from './motor-kit.js';

function asphalt(g){
  const mat=new T.ShaderMaterial({
    name:'Causeway aggregate',uniforms:{grainMap:{value:noiseMap()},sun:{value:GULF_SUN}},
    vertexShader:`varying vec3 p;void main(){
      p=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
    fragmentShader:`varying vec3 p;uniform sampler2D grainMap;uniform vec3 sun;
      float line(float d,float w,float size){
        return 1.-smoothstep(w-.5*size,w+.5*size,abs(d));
      }
      void main(){
        vec3 v=normalize(p-cameraPosition);
        float d=length(p-cameraPosition);
        float pixel=max(fwidth(p.x),.006),stride=max(fwidth(p.z),.02);
        float lane=mod(p.x-51.175,3.55)-1.775;
        float end=mod(p.z+1.8,8.4)-4.2;
        float x=p.x<48.25?p.x+14.2:p.x;
        float edge=min(abs(x-51.16),abs(x-61.835));
        float rubber=smoothstep(.0,.58,abs(abs(lane)-.75));
        float panel=mod(p.z,38.)-19.;
        vec3 fine=texture2D(grainMap,p.xz*.61).xyz;
        vec3 tar=texture2D(grainMap,p.xz*vec2(.058,.0071)).xyz;
        float seam=line(panel,.047,stride);
        float ink=line(1.775-abs(lane),.081,pixel)*line(end,1.7,stride);
        ink*=smoothstep(51.24,51.4,x)*(1.-smoothstep(61.58,61.74,x));
        float side=line(edge,.094,pixel);
        vec3 n=normalize(vec3((fine.x-.5)*.052,1.,(fine.y-.5)*.064));
        float flash=pow(max(0.,dot(reflect(v,n),sun)),91.);
        vec3 grey=vec3(.081,.078,.083)*(.49+.91*fine.z+.43*tar.y)*(.79+.24*rubber);
        grey+=vec3(.39,.165,.047)*flash*(.77+tar.r);
        vec3 color=mix(grey,vec3(.68,.545,.389),ink);
        color=mix(color,vec3(.97,.538,.163),side);
        float lamp=mod(p.z+10.,33.)-16.5;
        color+=vec3(.13,.041,.02)*exp(-.052*lamp*lamp)*smoothstep(54.,62.,x);
        color*=max(.35,1.-seam*.73);
        color*=.55+.45*smoothstep(.9,4.25,abs(p.x-48.25));
        color=mix(color,vec3(.69,.29,.116),smoothstep(25.,580.,d)*.85);
        gl_FragColor=vec4(color,1.);
        ${grade}
      }`
  });
  const road=new T.Mesh(new T.PlaneGeometry(27.5,940).rotateX(-H),mat);
  road.position.set(49.4,.35,-86);g.add(road);
}

// The blade bends along the rachis and narrows to a point. Alternate strips
// share a root, so the crown keeps its silhouette as the camera passes below.
function datePalm(seed){
  const r=mulberry32(seed),xyz=[],rgb=[],idx=[];
  const trunk=6.45+r()*2.3,lean=r()*1.2-.6;
  const col=new T.Color();
  function vert(x,y,z,c){
    const i=xyz.length/3;
    xyz.push(x,y,z);rgb.push(c.r,c.g,c.b);return i;
  }
  for(let k=0;k<=26;k++){
    const u=k/26,h=trunk*u,rad=(.225-.109*u)*(1+(k%2)*.16+.26*Math.exp(-12*u));
    for(let j=0;j<9;j++){
      const a=j*TAU/8;
      col.set(k%2?0x5a402e:0x86674e).multiplyScalar(.88+.35*r());
      const i=vert(lean*u*u+Math.sin(a)*rad,h,Math.cos(a)*rad,col);
      if(k&&j)idx.push(i-10,i-1,i,i-10,i,i-9);
    }
  }
  for(let k=0;k<20;k++){
    const angle=k*2.4+r()*.34,s=Math.sin(angle),c=Math.cos(angle);
    const v=k/19,len=(2.88-1.34*v)*(.84+r()*.38);
    const fall=3.37-2.78*v;
    col.set(k<4?0x645234:k<14?0x39472e:0x727236).multiplyScalar(.73+.5*r());
    const leaf=(u,side)=>{
      const reach=len*(u+.076*side*side);
      const w=.36*Math.pow(Math.max(.001,Math.sin(u*Math.PI)),.63)*side;
      const h=(2.23+.73*v)*u-fall*u*u-.22*Math.abs(side);
      return vert(lean+c*reach+w*s,trunk+h,s*reach-w*c,col);
    };
    for(let j=0;j<16;j++){
      const a=j/16,b=(j+1)/16;
      const i=leaf(a,0),p=leaf(b,0);
      for(const sign of [-1,1]){
        const m=leaf(Math.min(1,a+.094),sign*(.7+r()*.29)),n=leaf(Math.min(1,b+.075),sign);
        idx.push(i,m,p,m,n,p);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  geo.setIndex(idx);geo.computeVertexNormals();return geo;
}
function trees(g){
  const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.82});
  const r=mulberry32(931),m=new T.Matrix4();
  for(let j=0;j<3;j++){
    const f=new T.InstancedMesh(datePalm(82+j),mat,32);
    for(let i=0;i<32;i++){
      const mid=i%2===0,z=-348+(Math.floor(i*.5)*3+j)*15.5;
      m.makeRotationY(r()*TAU).scale(new T.Vector3(1,.86+r()*.26,1));
      m.setPosition(mid?48.25:64.29,.54,z+(mid?0:7.13));
      f.setMatrixAt(i,m);
    }
    f.castShadow=true;f.receiveShadow=true;g.add(f);
  }
}

function gantry(g,b,z,far){
  const tex=canvasTex(1024,320,(c,w,h)=>{
    c.fillStyle='#12475c';c.fillRect(0,0,w,h);
    c.strokeStyle=c.fillStyle='#f5ecdb';c.lineWidth=6;
    c.strokeRect(10,10,w-20,h-20);
    c.font='bold 62px Arial';c.textAlign='center';
    c.fillText(far?'مرسى دبي':'الواحة',337,92);
    c.fillText(far?'Dubai Marina':'Oasis Hotel',337,175);
    c.fillStyle='#e8b75e';c.fillRect(694,18,312,h-36);
    c.fillStyle='#18272e';c.font='bold 51px Arial';
    c.fillText('EXIT   14',850,99);c.fillText(far?'850 m':'320 m',850,168);
    c.strokeStyle='#f5ecdb';c.lineWidth=11;c.lineJoin='round';
    c.beginPath();c.moveTo(337,268);c.lineTo(337,210);c.lineTo(309,238);c.moveTo(337,210);c.lineTo(365,238);c.stroke();
    c.strokeStyle='#18272e';c.beginPath();c.moveTo(815,267);c.lineTo(876,209);c.lineTo(837,209);c.moveTo(876,209);c.lineTo(876,247);c.stroke();
  },{repeat:false});
  const panel=new T.Mesh(new T.PlaneGeometry(7.68,2.4),new T.MeshBasicMaterial({map:tex,color:0xe9d7c3}));
  panel.position.set(56.5,7.28,z+.11);g.add(panel);
  const grey=0x887d72;
  b.block(56.5,7.28,z,7.85,2.52,.18,0x232b32);
  for(const x of [50.2,62.79])b.rod(x,4.18,z-.31,.167,7.9,grey);
  for(const y of [6.36,7.93])b.block(56.5,y,z-.27,13.16,.127,.185,grey);
  for(let i=0;i<13;i++)b.link([50.13+i,6.36,z-.28],[51.13+i,7.94,z-.28],.059,grey);
}

function traffic(g){
  const cars=[];
  function convoy(opposite){
    const b=new Panels(),r=mulberry32(opposite?91:3);
    const colors=[0xa4a8aa,0x56302a,0xd1c9b7,0x272b2e,0xc4c1b6,0x485661];
    for(let i=0;i<18;i++){
      const z=opposite?-789+49*i:-(i*38+21+r()*7);
      const x=opposite?38.75+3.55*(i%3):i%2?60.05:52.95;
      const scale=i%3===0?1.2:1,paint=colors[Math.floor(6*r())];
      const grey=0x232631,dir=opposite?1:-1;
      b.block(x,.58,z,1.88,.59,4.35,paint,0,0,0,.09);
      b.block(x,1.014*scale,z-dir*.17,1.68,.682*scale,2.58,grey,0,0,0,.124);
      b.block(x,1.36*scale,z-dir*.2,1.61,.089,2.31,paint);
      for(const side of [-1,1]){
        b.block(x+.83*side,1.11,z-dir*.2,.078,.521,.124,paint);
        for(const end of [-1,1]){
          b.rod(x+side*.85,.35,z+end*1.416,.344,.25,0x202122,0,H,10);
          b.rod(x+side*.984,.35,z+end*1.416,.196,.016,0x737678,0,H,8);
          b.block(x+.655*side,.727,z+2.18*end,.395,.135,.034,
            end===dir?0xfff0bd:0xf63b0c,0,0,0,0,'light');
        }
      }
    }
    const row=new T.Group();g.add(row);b.build(row,'coastal traffic');cars.push(row);
  }
  convoy(false);convoy(true);
  return (t,z)=>{cars[0].position.set(0,.35,z-1.75*Math.max(0,t-14));cars[1].position.set(0,.35,(t-16)*16);};
}
export function causeway(g){
  asphalt(g);trees(g);
  const b=new Panels(),sand=0xa99b88,grey=0x646569,steel=0x8e908b;
  b.block(50.6,-.211,-86,31.62,1.07,940,sand);
  for(const [x,w] of [[48.25,3.18],[36.125,1.01],[64.94,3.09]]){
    b.block(x,.42,-86,w,.27,940,grey);
    for(const sign of [-1,1])b.block(x+sign*(w/2-.093),.532,-86,.19,.18,940,sand);
  }
  for(const x of [35.35,65.97]){
    b.block(x,1.19,-86,.13,.096,940,steel);
    b.block(x,.889,-86,.093,.074,940,steel);
    for(let i=-94;i<=75;i++)b.block(x,.82,5*i,.113,.785,.112,steel);
  }
  for(let i=-14;i<12;i++){
    const z=33*i+6.5;
    for(const x of [36,63.44]){
      const dir=x===36?1:-1;
      b.rod(x,5.37,z,.093,9.8,steel,0,0,7,.52);
      b.rod(x,.846,z,.148,.96,grey,0,0,8);
      b.link([x,10.18,z],[x+dir*2.1,11,z],.07,steel);
      b.block(x+dir*2.38,10.97,z,.956,.17,.4,grey,0,0,0,.026);
      b.block(x+dir*2.38,10.863,z,.805,.05,.306,0xffce89,0,0,0,0,'light');
    }
  }
  gantry(g,b,126,true);gantry(g,b,-78,false);
  b.build(g,'causeway');
  return traffic(g);
}
