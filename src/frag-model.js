// The view model and the thrown prop share one closed, opaque shell.
// Only the two animated silhouettes get separate meshes. All wear is local
// to the prop so the chipped edges stay put as the player turns the wrist.
import { THREE, mulberry32 } from './core.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Builder, colorize, mat4 } from './geom.js';
import { H, plate, mergeInto } from './armory.js';

const W=512, HGT=256;
const ringPivot=[.037,.045,.009], leverPivot=[.0075,.051,.002];
let casing, wire, strap;

// Baked colour and finish atlas. The short strip up top is unpainted steel.
// Working in the unwrapped UVs avoids a second draw for the curved stencil.
function enamel() {
  const rand=mulberry32(602137);
  const paint=new Uint8ClampedArray(W*HGT*4),finish=new Uint8ClampedArray(W*HGT);
  const rub=new Float32Array(W*HGT), stains=new Float32Array(W*HGT);
  for(let i=0;i<460;i++) {
    const x=rand()*W|0,y=rand()*HGT|0,r=1+(rand()**2*34|0),value=rand()*23-12;
    for(let v=-r;v<=r;v++) {
      if(y+v<0 || y+v>=HGT)continue;
      for(let u=-r;u<=r;u++) {
        const a=1-(u*u+v*v)/(r*r);
        if(a>0)stains[(y+v)*W+((x+u)&511)]+=value*a*a;
      }
    }
  }
  // Scrapes follow the rolled lip. Fewer and longer drag marks cross the
  // shoulders. A dark chipped border breaks up each exposed metal edge.
  for(let i=0;i<840;i++) {
    const lip=i<320, x=rand()*W|0;
    const y=lip ? 109+(rand()-.5)*8 : 8+rand()*238;
    const len=1+(rand()**5*(lip?15:34)|0),slope=(rand()-.5)*(lip?.26:2.5);
    const q=rand()<.19 ? -.4 : .13+rand()*.81;
    for(let k=0;k<len;k++) {
      const v=Math.floor(y+k*slope);
      if(v<1 || v>=HGT-1)continue;
      const j=v*W+((x+k)&511);
      rub[j]+=q*(.35+.65*rand());
      rub[j-W]-=.21;
    }
  }
  // A worn ochre stripe and a short, fictional batch stamp on the front.
  const type=[
    '11110  01110        11111  00110',
    '00011  11011           11  01110',
    '00011  11011          11   11010',
    '01110   1111  111   011    11010',
    '11000     11        011    11111',
    '11000    11         011       10',
    '11111   11          011       10'
  ];
  for(let y=0,j=0;y<HGT;y++)for(let x=0;x<W;x++,j++) {
    const i=j*4,metal=y>=214,wear=Math.min(1,rub[j]);
    const noise=(rand()-.5)*16,shade=stains[j]+noise+Math.min(0,wear)*64;
    const row=Math.floor((153-y)/3), col=Math.floor((x-208)/3);
    const ink=row>=0 && row<7 && type[row][col]==='1';
    const stripe=y>=162 && y<168;
    const print=(ink||stripe) && rand()>.045 && wear<.22;
    const shine=Math.max(0,wear);
    const r=metal?231:print?ink?211:184:104, g=metal?231:print?ink?199:149:111;
    const b=metal?229:print?ink?151:69:67;
    paint[i]=r+shade+(184-r)*shine;
    paint[i+1]=g+shade+(176-g)*shine;
    paint[i+2]=b+shade+(151-b)*shine;
    paint[i+3]=255;
    if(!(x&1) && !(y&1)) {
      const t=y*W+x*2;
      finish[t]=finish[t+3]=255;
      finish[t+1]=(metal?132:print?178:154)+shade*.86-shine*53;
      finish[t+2]=(metal?162:print?16:46)+shine*100;
    }
  }
  function texture(bytes,w,h,srgb) {
    const t=new THREE.DataTexture(new Uint8Array(bytes.buffer),w,h);
    t.name=srgb?'Field enamel':'Field enamel finish';
    t.wrapS=THREE.RepeatWrapping;
    if(srgb)t.colorSpace=THREE.SRGBColorSpace;
    t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;
    t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;
    return t;
  }
  const map=texture(paint,W,HGT,true), orm=texture(finish,W/2,HGT/2,false);
  return new THREE.MeshStandardMaterial({map,vertexColors:true,roughness:1,metalness:1,
    roughnessMap:orm,metalnessMap:orm,envMapIntensity:1.04});
}

// Profiles are [radius, height, vertex tint] in model millimetres. The
// bright edge on either side of the dark joint belongs to the silhouette.
function spun(parts,points,steps,metal=false) {
  const profile=points.map(([r,y])=>new THREE.Vector2(r*.001,y*.001));
  const g=new THREE.LatheGeometry(profile,steps,-Math.PI);
  const {position,normal,uv}=g.attributes,cols=new Float32Array(position.count*3);
  const tints=points.map(([,,c])=>new THREE.Color(c??0xffffff));
  for(let i=0;i<position.count;i++) {
    const j=i%profile.length, y=points[j][1];
    tints[j].toArray(cols,i*3);
    uv.setY(i,(metal?222+(y-33)*1.28:109+y*2.76)/HGT);
    if(j===profile.length-1)normal.setXYZ(i,0,1,0);
  }
  g.setAttribute('color',new THREE.BufferAttribute(cols,3));
  parts.push(g);
}

export function fragShell() {
  if(casing)return casing;
  // Keep the lathed surfaces indexed even at arm's length.
  const parts=[];
  spun(parts,[
    [0,-36,0x969691],[8,-36,0xb4b4af],[13,-34.5,0xcecdc5],
    [19.3,-31.2],[24,-26.9],[27.7,-21.3],[29.8,-14.6],[30.4,-8],
    [30.5,-2.5,0xe2e1db],[30.3,-1.55,0x97958c],[31.25,-1.16],
    [31.5,-.63],[31.5,.79],[31.2,1.22],[30.25,1.48,0x98958d],
    [30.45,2.35],[30.1,10.3],[28.9,17],[26.4,22.7],
    [22,28.2],[16,32.6,0xe5e4d7],[12,34.1,0x9c9984],[8,34.2,0x6e6d60]
  ],28);
  spun(parts,[
    [11,33.5,0x262829],[12.2,34.4,0x4c5048],[12.2,35.6,0x848575],
    [11.6,36.3,0xb8b3a2],[9.7,36.35,0x505350],[9.5,37,0x303437],
    [9.7,37.7,0xa2a293],[9.7,39,0x737973],[8.2,39.7,0x494e50],
    [8.2,49.7,0x737a7a],[7.45,50.55,0xb8b4a9],[0,50.55,0x646b6b]
  ],16,true);
  // Small raised bosses on the front of the metal cap share the steel strip.
  for(const [x,y,z,r,h,c] of [[.003,.045,.0071,.0033,.0023,0x424444],
    [.003,.045,.0085,.00223,.0011,0x9f9c8c]]) {
    const g=new THREE.CylinderGeometry(r*.89,r,h,12);
    const uv=g.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setY(i,.89+.058*uv.getY(i));
    parts.push(colorize(g.applyMatrix4(mat4(x,y,z,H)),c));
  }
  casing=[mergeGeometries(parts),enamel()];
  return casing;
}

function pullLoop() {
  const b=new Builder();
  // Beaten, silvered loop with the short overlapping return visible at left.
  b.add(new THREE.TorusGeometry(.015,.00143,8,36),'chrome',0xe0dfd6,null,0);
  b.add(new THREE.TorusGeometry(.0149,.00104,7,10,1.54),
    'chrome',0xafb5b3,mat4(0,0,-.00237,0,0,2.48),0);
  b.add(new THREE.TorusGeometry(.00335,.00107,7,14),
    'chrome',0xa99c74,mat4(-.0176,0,0,H),0);
  b.cyl(-.0269,0,0,.00124,.00124,.015,'chrome',0xb4b9ba,0,0,H,9);
  b.cyl(-.0216,0,0,.00178,.00178,.0029,'chrome',0x817e70,0,0,H,10);
  return b.geometry('chrome');
}

function foldedLever(VM) {
  const b=new Builder(), m=mat4(0,0,0,0,.29);
  // Formed sheet and a shallow pressed rib. The bend follows the palm
  // rather than intersecting the enamel at the wide part of the shell.
  const section=[
    [3.2,1.9],[1.7,2.9],[-17.8,2.9],[-20,2.25],[-32,-9.1],
    [-33.7,-11.6],[-41.5,-34.1],[-42.2,-38],[-42.2,-60],
    [-41.3,-62.1],[-38.8,-62.1],[-39.4,-59.2],[-39.4,-38.4],
    [-38.7,-35.1],[-31.2,-12.5],[-18.2,-.32],[1.5,-.32],[3.2,.65]
  ];
  const mm=p=>p.map(([x,y])=>[x*.001,y*.001]);
  plate(b,mm(section),.0134,m,0x737b7b,'anodized',.00039);
  plate(b,mm([[-20,1.17],[-31.55,-9.65],[-32.55,-11.6],[-40.55,-35.4],
    [-41.15,-39.2],[-41.15,-57.3],[-40.35,-58.7],[-40.35,-39.1],
    [-39.7,-35.5],[-31.6,-11.6],[-30.95,-10.3],[-19.8,.26]]),
    .00056,m.clone().multiply(mat4(0,0,.0068)),0x424a4b,'anodized',.00013);
  for(const z of [-.005,.005]) {
    b.add(new THREE.BoxGeometry(.0156,.00062,.00073),'anodized',0x94978d,
      m.clone().multiply(mat4(-.0081,.00334,z)));
  }
  // Two pressed panels follow the outer facets. A rolled border shows the
  // bend even on the frame in which the flat of the strap faces the eye.
  for(const [x,y,angle] of [[-.03791,-.02274,-.334],[-.04254,-.049,0]]) {
    const frame=m.clone().multiply(mat4(x,y,0,0,0,angle)).multiply(mat4(0,0,0,0,-H));
    const lip=(w,h)=>mm([[-w,-h+1.7],[-w+1.7,-h],[w-1.7,-h],[w,-h+1.7],
      [w,h-1.7],[w-1.7,h],[-w+1.7,h],[-w,h-1.7]]);
    plate(b,lip(4.26,8.1),.00088,frame,0x8d918c,'anodized',.00021,[lip(3.1,6.94)]);
    plate(b,lip(3.42,7.2),.00046,frame,0x535d5d,'anodized',0);
  }
  const group=new THREE.Group();
  mergeInto(b,VM,group);
  return group.children[0].geometry;
}

export function makeFrag(VM) {
  const body=new THREE.Group(),ring=new THREE.Group(),lever=new THREE.Group();
  body.name='Frag';ring.name='Frag loop';lever.name='Frag lever';
  ring.position.set(...ringPivot);
  lever.position.set(...leverPivot);
  wire??=pullLoop();
  strap??=foldedLever(VM);
  body.add(new THREE.Mesh(...fragShell()),ring,lever);
  ring.add(new THREE.Mesh(wire,VM.chrome));
  lever.add(new THREE.Mesh(strap,VM.anodized));
  return {body,ring,lever};
}
