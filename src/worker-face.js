// Civilian heads, hands and work trousers. The underlying topology comes from
// the same licensed Rocketbox meshes already loaded by avatars.js. The
// workers have their own proportions, skin treatment and facial motion.
import { THREE, smooth, clamp, G } from './core.js';
import { canvasTex } from './geom.js';
import { fitVisibility,localLight } from './actor-shade.js';
import { indoor } from './indoor.js';
import { innerJaw } from './soldier-face.js';

const PANTS = 0, HANDS = 1, FACE = 2, EYES = 3, MOUTH = 4;
const bell = x => Math.exp(-x * x);

// Face atlas coordinates relative to the bridge of the nose on the 2K atlas.
// The original eyelid folds and nostrils show through. The cheeks, lips, chin,
// skin grain and the winter colour in the nose and ears are painted locally.
function complexion(anya, rescuer) {
  return canvasTex(512, 512, (g, w, h, random) => {
    const im = g.createImageData(w, h), data = im.data;
    for (let iy = 0, i = 0; iy < h; iy++) {
      const y = iy + 100;
      for (let ix = 0; ix < w; ix++, i += 4) {
        const x = ix - 256, a = Math.abs(x);
        const blush = bell((a - 108) / 52) * bell((y - 344) / 42);
        const trough = bell((a - 74) / 41) * bell((y - 314) / (anya ? 10 : 19));
        const nose = bell(x / 34) * bell((y - 340) / 13);
        const lip = bell(x / 42) * bell((y - 418) / 12);
        const jaw = bell((a - 154) / 43) * bell((y - 445) / 80);
        const neck = smooth((y - 473) / 73);
        const q = (random() - .5) * 14 + (random() - .5) * 8;
        const shade = .97 + .09 * bell(x / 96) - .27 * jaw - .42 * neck - .11 * trough
          - .12 * bell(x / 29) * bell((y - 439) / 8) - .18 * bell(x / 39) * bell((y - 376) / 12);
        data[i] = (anya ? 207 : 172) * shade + q + 15 * blush + 12 * nose - 27 * lip;
        data[i + 1] = (anya ? 145 : 119) * shade + q - 14 * blush - 22 * nose - 43 * lip;
        data[i + 2] = (anya ? 126 : 112) * shade + q - 8 * blush - 21 * nose - 32 * lip;
        const clean = smooth((y - 363 + Math.min(a, 115) * .12) / 16) * (1 - smooth((a - 185) / 50));
        const flush = .56 * blush + .54 * nose + (anya ? .26 : .74) * trough;
        const opacity = rescuer ? .24 * flush : anya ? Math.max(clean, flush) : Math.min(.76, flush + .15 * clean);
        data[i + 3] = 255 * opacity * (1 - smooth((y - 530) / 65));
      }
    }
    g.putImageData(im, 0, 0); g.translate(256, -100);
    if (anya) {
      // The upper lip follows the two peaks of the mesh. Keep a softer lower lip.
      g.fillStyle = '#944e4ce3'; g.beginPath(); g.moveTo(-48, 417);
      g.bezierCurveTo(-28, 415, -18, 402, -10, 405); g.quadraticCurveTo(0, 409, 10, 405);
      g.bezierCurveTo(21, 402, 26, 412, 48, 417); g.quadraticCurveTo(0, 411, -48, 417); g.fill();
      g.fillStyle = '#be686193'; g.beginPath(); g.ellipse(0, 420, 33, 8, 0, 0, 6.2832); g.fill();
      g.strokeStyle = '#5f2e2cde'; g.lineWidth = 2; g.beginPath(); g.moveTo(-47, 417);
      g.bezierCurveTo(-14, 410, 9, 415, 47, 417); g.stroke();
      for (let k = 0; k < 230; k++) {
        const x = (random() - .5) * 294, y = 338 + (random() - .5) * 26 + Math.abs(x) * .05;
        g.fillStyle = k % 2 ? '#6b35253b' : '#63352722';
        g.beginPath(); g.arc(x, y, random() * 1.6 + .34, 0, 6.284); g.fill();
      }
    } else if (!rescuer) {
      // Damp grit on the maintenance worker's exposed cheek and jaw.
      for (let k = 0; k < 1850; k++) {
        const t = random() - .5;
        const x = 106 + t * 102 + (random() - .5) * 24;
        const y = 402 + (random() + random() - 1) * 39 - t * 37 + 9 * Math.sin(t * 5);
        g.fillStyle = k % 2 ? '#1d27241f' : '#31281f2c';
        g.beginPath(); g.arc(-x, y, .28 + random() ** 4 * 2.7, 0, 6.284); g.fill();
      }
    }
    for (const s of [-1, 1]) {
      for (let j = 0; j < 70; j++) {
        const x = 28 + random() * 89, t = (x - 28) / 89;
        const y = 258 - Math.sin(t * Math.PI) * 9 + 6 * t + random() * (anya ? 6 : 10);
        g.beginPath(); g.moveTo(s * x, y);
        g.lineTo(s * (x + random() * 9 + 1), y - 4 + t * 7);
        g.lineWidth = .7; g.strokeStyle = '#301f17b9'; g.stroke();
      }
    }
  }, { repeat: false });
}

// Copy only the skin, trousers and gloves. The coat has its own deformation,
// so none of the old vest, radio, helmet or eyewear can poke through it.
// Lower and upper outer edges are often less than 0.15 mm apart. The
// profiles follow the seam in the original bind pose, before the civilian
// face is reshaped. Teeth and adjacent cheek vertices use the same field.
const profiles={
  mm01:[[0,1618.90],[9.1,1618.93],[19.36,1618.435],[26.3,1617.98]],
  mm03:[[0,1613.785],[8.6,1613.7],[15.9,1612.76],[22.3,1611.7]],
  mm04:[[0,1615.87],[8.7,1616.2],[16.3,1615.28],[24.3,1614.8]]
};
function seam(p,mm){
  for(let k=1;k<p.length;k++){
    if(mm>p[k][0])continue;
    const f=(mm-p[k-1][0])/(p[k][0]-p[k-1][0]);
    return p[k-1][1]*(1-f)+p[k][1]*f;
  }
  return p[p.length-1][1];
}
// The incisors cross the neutral lip line. A height test alone pulls
// the tips of the upper teeth down with the lower lip. Match the same
// dental and tongue islands as the soldiers, including their UV splits.
function oralShells(p,uv) {
  const shells=new Map();
  for(let i=0;i<p.count;i++) {
    const y=p.getY(i);
    if(y<1.59||y>1.645||Math.abs(p.getX(i))>.045||p.getZ(i)<.05)continue;
    const u=2048*uv.getX(i), v=2048*(1-uv.getY(i));
    if(u<1024||u>1226||v<640||v>1024)continue;
    const key=p.getX(i)+','+y+','+p.getZ(i);
    shells.set(key,shells.get(key)??innerJaw(u,v));
  }
  return shells;
}
export function workLayer(model, anya) {
  if (model.work) return model.work;
  const src = model.g, a = src.attributes, p = a.position, uv = a.uv;
  const remap = new Int32Array(p.count).fill(-1), srcIds = [], roles = [];
  const positions=[],blink=[],jaw=[],glance=[],round=[],wide=[];
  const profile=profiles[model.name]||profiles[anya?'mm04':'mm03'];
  const half=profile[3][0]*.001;
  const shells=oralShells(p,uv);
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const u = uv.getX(i), v = uv.getY(i), ax = Math.abs(x);
    let role;
    if (y > 1.59 && y < 1.645 && z > .05 && ax < .045 && u > .5 && u < .599 && v > .5 && v < .6875) role = MOUTH;
    else if (y > 1.5 && u > .5 && v > .665) role = FACE;
    else if (y > 1.666 && y < 1.71 && z > .092 && u > .60 && u < .661 && v > .502 && v < .565) role = EYES;
    else if (ax > .544 && y < 1.132) role = HANDS;
    else if (y < .876) role = PANTS;
    else continue;
    remap[i] = srcIds.length; srcIds.push(i); roles.push(role);
    let by=0,bz=0,lower=0,upper=0,lip=0;
    const height=y-.001*seam(profile,ax*1000);
    const shell=role===MOUTH?shells.get(x+','+y+','+z):null;
    if (role === FACE || role === MOUTH) {
      const skin = z > .067 ? 1 : 0;
      const jawline = 1 - smooth((y - 1.562) / .101);
      if (anya) {
        x *= 1 - .146 * jawline;
        const nose = bell(x / .02) * bell((y - 1.654) / .021);
        const cheek = bell((ax - .046) / .026) * bell((y - 1.662) / .019);
        z += skin * (.0031 * cheek - .0058 * nose - .004 * jawline);
        y += skin * (.0075 * jawline + .0016 * nose);
      }
      const lid = smooth((z - .09) / .015) * smooth((ax - .013) / .011) * (1 - smooth((ax - .041) / .013));
      const fold = smooth((y - 1.667) / .014) * (1 - smooth((y - 1.69) / .012)) * lid;
      by = (1.6825 - y) * fold;
      bz = .0026 * fold;
      const front=smooth((z-.063)/.043);
      const corner=1-smooth((ax/half-.19)/.88);
      const inside=1-smooth((height+.000042)/.000084);
      const chin=(1-smooth((ax-.014)/.037))*smooth((y-1.545)/.045);
      const chinWeight=.72*smooth((-height-.008)/.022);
      lower=inside*front*(corner*(1-chinWeight)+chinWeight*chin)*smooth((y-1.549)/.034);
      upper=(1-inside)*corner*front*(1-smooth((height-.002)/.014));
      lip=front*(1-smooth((ax-.011)/.024))*(1-smooth((Math.abs(height)-.004)/.017));
      if(shell!=null) {lower=shell; upper=lip=0;}
    } else if (role === EYES) bz = -.006;
    positions.push(x, y, z);
    blink.push(0,by,bz);
    jaw.push(0,.00245*upper-.0124*lower,-.0032*lower-.0003*upper);
    round.push(-x*.30*lip,.0011*lower-.0008*upper,.0045*lip);
    wide.push(x*.20*lip,.0013*lip*smooth(ax/half),-.0018*lip);
    glance.push(role === EYES ? .0012 : 0, 0, 0);
  }
  const g = new THREE.BufferGeometry(), index = [], ii = src.index.array;
  for (let i = 0; i < ii.length; i += 3) {
    const x = remap[ii[i]], y = remap[ii[i + 1]], z = remap[ii[i + 2]];
    if (x >= 0 && y >= 0 && z >= 0 && roles[x] === roles[y] && roles[x] === roles[z]) index.push(x, y, z);
  }
  g.setIndex(index);
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('region', new THREE.Uint8BufferAttribute(roles, 1));
  for (const attr of ['normal', 'uv', 'skinIndex', 'skinWeight']) {
    const r = a[attr], s = r.itemSize, buf = new r.array.constructor(srcIds.length * s);
    srcIds.forEach((i, k) => buf.set(r.array.subarray(i * s, i * s + s), k * s));
    g.setAttribute(attr, new THREE.BufferAttribute(buf, s, r.normalized));
  }
  g.morphTargetsRelative = true;
  g.morphAttributes.position = [blink,jaw,glance,round,wide].map(v => new THREE.Float32BufferAttribute(v, 3));
  return (model.work = fitVisibility(model.name,g));
}

export function workerMaterial(model, anya, rescuer=false) {
  const t = model.tex, mask = complexion(anya, rescuer);
  const m = new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap,
    roughness: .76, envMapIntensity: .9, normalScale: new THREE.Vector2(.68, .68) });
  m.onBeforeCompile = sh => {
    sh.uniforms.uSkin = { value: mask }; sh.uniforms.uOperator = { value: anya ? 1 : 0 };
    sh.vertexShader = 'attribute float region; varying float vRole;\n' + sh.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nvRole=region;');
    sh.fragmentShader = 'varying float vRole; uniform float uOperator; uniform sampler2D uSkin;\n' + sh.fragmentShader;
    sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', `
      #include <roughnessmap_fragment>
      if (vRole < 1.5) {
        float l = dot(diffuseColor.rgb, vec3(.25,.65,.10));
        vec3 base = vRole < .5 ? vec3(.038,.056,.069) : vec3(.073,.061,.049);
        diffuseColor.rgb = base * (vRole < .5 ? clamp(.54 + 1.55 * l,.53,1.17) : clamp(.34 + 4.0 * l,.39,1.8));
        roughnessFactor = mix(.49,.82,uOperator);
      } else if (vRole < 2.5) {
        vec2 st = vec2((vMapUv.x - .75) * 4. + .5, 1. - ((1. - vMapUv.y) * 4. - .1953125));
        vec4 skin = texture2D(uSkin, clamp(st,0.,1.));
        float area = 1. - smoothstep(.454,.499,max(abs(st.x - .5),abs(st.y - .5)));
        diffuseColor.rgb *= mix(vec3(1.1,.95,.94),vec3(1.3,1.4,1.54),uOperator);
        diffuseColor.rgb = mix(diffuseColor.rgb, skin.rgb, skin.a * area);
        roughnessFactor = mix(.47,.68,uOperator);
      } else if (vRole < 3.5) {
        diffuseColor.rgb *= mix(vec3(.84,.81,.83),vec3(.61,.95,1.1),uOperator);
        roughnessFactor = .49;
      } else {
        // The lips shield the mouth lining from the cold sky and the
        // hand lamp. Keep the brighter enamel visible at the rim.
        float ivory = smoothstep(.12,.39,min(diffuseColor.g,diffuseColor.b));
        diffuseColor.rgb *= mix(vec3(.31,.22,.19),vec3(.78,.72,.67),ivory);
        roughnessFactor = .86;
      }
    `).replace('#include <emissivemap_fragment>', `
      #include <emissivemap_fragment>
      float skinFill = vRole < 1.5 ? .046 : vRole < 2.5 ? .14 : vRole < 3.5 ? .135 : .04;
      totalEmissiveRadiance += diffuseColor.rgb * skinFill;
    `).replace('#include <opaque_fragment>', `
      if(vRole > 1.5 && vRole < 3.5) {
        vec3 skin = totalDiffuse + totalEmissiveRadiance + totalSpecular * (vRole > 2.5 ? .23 : .76);
        outgoingLight = skin / (1. + dot(skin,vec3(.23,.7,.07)) * (vRole > 2.5 ? .85 : .23));
      }
      #include <opaque_fragment>
    `);
    localLight(sh);
  };
  m.customProgramCacheKey = () => 'crew-skin';
  return indoor(m);
}

export function workerExpression(mesh, operator, speech=null, rescuer=false) {
  const t = G.t + (rescuer ? 2.46 : operator ? .19 : 1.7), period = rescuer ? 4.07 : operator ? 4.43 : 3.77;
  const phase = (t + .22 * Math.sin(t * .75)) % period;
  const blink = smooth((phase - .88) / .06) * (1 - smooth((phase - .96) / .102));
  const breath = .5 + .5 * Math.sin(t * (operator ? 2.66 : 3.77));
  const a = mesh.morphTargetInfluences;
  a[0] = clamp(blink + (rescuer ? .025 : operator ? .05 : .155), 0, 1);
  a[1] = speech ? speech.open*(operator?.95:1) : (rescuer?0:operator?.016:.055)*breath;
  a[3] = speech?.round||0;a[4] = speech?.wide||0;
  a[2] = .36 * Math.sin(t * 1.78) * Math.tanh(8 * Math.sin(t * 1.26));
}
