// Clothing and equipment for the common avatar bind pose (+Z forward).
// Each outfit shares the character skeleton. All its panels, seams, webbing
// and hard parts go into a single material and a single skinned draw.
import { THREE, V3, smooth, clamp } from './core.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Builder, canvasTex, colorize, mat4, rbox, triUV } from './geom.js';
import { coatedLens } from './coated-lens.js';
import { fitVisibility,localLight } from './actor-shade.js';
import { fabricMaps } from './fabric.js';
import { indoor } from './indoor.js';

const hard = { head: 5, chest: 3, belt: 0, lu: 7, ru: 11, lf: 8, rf: 12,
  lh: 9, rh: 13, lt: 14, rt: 17, lk: 15, rk: 18, la: 16, ra: 19 };
const finishes = { cloth: 0, rubber: 1, tape: 2, lamp: 3, steel: 4, hair: 5, badge: 6, optic: 7 };

// The general-purpose prop builder expands every face for flat projections.
// A jacket contains many smooth rings. Keep their shared vertices through to
// skinning, including the two-pass shadow render, and bevel small fittings once.
export class KitBuilder extends Builder {
  add(g, key, color, transform, scale = .8) {
    if (transform) g.applyMatrix4(transform);
    if (color !== 'keep') colorize(g, color);
    if (scale || !g.attributes.uv) triUV(g, scale || 1);
    if (!g.index) {
      const index = new Uint16Array(g.attributes.position.count);
      for (let i = 0; i < index.length; i++) index[i] = i;
      g.setIndex(new THREE.BufferAttribute(index, 1));
    }
    if (!this.parts.has(key)) this.parts.set(key, []);
    this.parts.get(key).push(g);
    return this;
  }
  boxC(x, y, z, w, h, d, key, color, rx, ry, rz, r = .003) {
    const edge = Math.min(r, Math.min(w, h, d) * .25);
    return this.add(rbox(w, h, d, edge), key, color, mat4(x, y, z, rx, ry, rz));
  }
}

function dress(g, name, model) {
  const [zone, type = 'cloth'] = name.split(':'), finish = finishes[type];
  const p = g.attributes.position, n = p.count;
  const bi = new Uint8Array(n * 4), sw = new Uint8Array(n * 4);
  const fixed = hard[zone], l = zone === 'sleeveL', arm = l || zone === 'sleeveR';
  const j = model.jb, shoulder = j[l ? 3 : 4], elbow = j[l ? 5 : 6], wrist = j[l ? 7 : 8];
  const upper = V3().subVectors(elbow, shoulder).normalize(), lower = V3().subVectors(wrist, elbow).normalize();
  const joint = upper.clone().add(lower).normalize(), v = V3();
  const spine = [.895, 1.015, 1.168, 1.321];
  for (let i = 0; i < n; i++) {
    const k = 4 * i;
    if (fixed !== undefined) { bi[k] = fixed; sw[k] = 255; continue; }
    let a, b, w;
    const y = p.getY(i);
    if (zone === 'coat' && y < .93) {
      a = 0; b = p.getX(i) > 0 ? 14 : 17;
      w = .53 * smooth((.93 - y) / .185) * smooth(Math.abs(p.getX(i)) / .115);
    } else if (zone === 'coat') {
      a = y < spine[1] ? 0 : y < spine[2] ? 1 : 2; b = a + 1;
      w = clamp((y - spine[a]) / (spine[b] - spine[a]), 0, 1);
    } else if (zone === 'wrap') {
      a = 4; b = 5; w = smooth((y - 1.512) / .103);
    } else if (zone === 'neck') {
      a = 3; b = 4; w = smooth((y - 1.463) / .083);
    } else if (arm) {
      v.fromBufferAttribute(p, i);
      const d = v.sub(shoulder).dot(upper);
      if (d < .089) {
        a = l ? 6 : 10; b = a + 1; w = smooth((d + .083) / .172);
      } else {
        const f = v.fromBufferAttribute(p, i).sub(wrist).dot(lower);
        if (f > -.047) { a = l ? 8 : 12; b = a + 1; w = smooth((f + .047) / .089); }
        else {
          a = l ? 7 : 11; b = a + 1;
          w = smooth(.5 + v.fromBufferAttribute(p, i).sub(elbow).dot(joint) / .141);
        }
      }
    } else throw new Error('Unknown garment attachment ' + zone);
    bi[k] = a; bi[k + 1] = b; sw[k + 1] = Math.round(255 * w); sw[k] = 255 - sw[k + 1];
  }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(bi, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true));
  g.setAttribute('finish', new THREE.BufferAttribute(new Uint8Array(n).fill(finish), 1));
}

export function sew(b, model) {
  const list = [];
  for (const key of b.parts.keys()) {
    const g = b.geometry(key);
    dress(g, key, model); list.push(g);
  }
  const mesh = mergeGeometries(list, false);
  mesh.computeBoundingSphere();
  return fitVisibility(model.name,mesh);
}

export function cord(b, key, points, radius, color, segments = 16, sides = 5) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => V3(...p)));
  b.add(new THREE.TubeGeometry(curve, segments, radius, sides), key, color);
}

// Smooth ring sweep. The callback describes a point and its occlusion for each
// row and angle. Vertex normals agree across the open texture seam.
export function rings(b, key, count, rows, color, shape) {
  const pos = [], uv = [], rgb = [], idx = [], tint = new THREE.Color(color);
  for (let r = 0; r < rows.length; r++) {
    for (let s = 0; s <= count; s++) {
      const u = s / count, a = u * Math.PI * 2;
      const [x, y, z, ao = 1, v = y] = shape(rows[r], a, r);
      pos.push(x, y, z); uv.push(u * .76, v);
      rgb.push(tint.r * ao, tint.g * ao, tint.b * ao);
      if (r && s) {
        const i = r * (count + 1) + s;
        idx.push(i - count - 2, i - count - 1, i, i - count - 2, i, i - 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  for (const [name, values, size] of [['position', pos, 3], ['color', rgb, 3], ['uv', uv, 2]])
    g.setAttribute(name, new THREE.Float32BufferAttribute(values, size));
  g.setIndex(idx); g.computeVertexNormals();
  const n = g.attributes.normal, a = V3(), c = V3();
  for (let r = 0; r < rows.length; r++) {
    const i = r * (count + 1);
    const p = g.attributes.position;
    if (a.fromBufferAttribute(p, i).distanceToSquared(c.fromBufferAttribute(p, i + count)) > 1e-8) continue;
    a.fromBufferAttribute(n, i).add(c.fromBufferAttribute(n, i + count)).normalize();
    n.setXYZ(i, a.x, a.y, a.z); n.setXYZ(i + count, a.x, a.y, a.z);
  }
  b.add(g, key, 'keep', null, 0);
}

function insignia() {
  return canvasTex(512, 512, (g, w, h, rand) => {
    for (let row = 0; row < 4; row++) {
      g.save(); g.translate(0, row * 128);
      const fg = ['#ffe8ac', '#dae4d6', '#d0c399', '#bbc4c6'][row];
      g.fillStyle = ['#412b26', '#1d2c32', '#41432e', '#273440'][row]; g.fillRect(0, 0, w, 128);
      g.fillStyle = fg; g.textAlign = 'left'; g.textBaseline = 'middle';
      g.font = 'bold 68px Arial,sans-serif';
      g.fillText(['СВЯЗЬ', 'ДЕПО', 'DELTA', 'СЕВЕР'][row], 25, 69);
      g.fillRect(314, 22, 4, 84);
      g.font = 'bold 94px Consolas,monospace'; g.fillText(['17', '—', '01', '04'][row], 351, 71);
      g.lineWidth = 3; g.strokeStyle = fg; g.setLineDash([6, 6]); g.strokeRect(7, 7, 498, 114);
      for (let i = 0; i < 5700; i++) {
        g.fillStyle = i & 1 ? '#09060855' : '#fffad328';
        g.fillRect(w * rand(), 128 * rand(), 1.5, 1.6);
      }
      g.restore();
    }
  }, { repeat: false });
}
export function badge(b, key, row, x, y, z, width, yaw = 0) {
  const tag = new THREE.PlaneGeometry(width, width * .25);
  const uv = tag.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setY(i, (uv.getY(i) * .98 + .01 + 3 - row) / 4);
  b.add(tag, key + ':badge', 0xffffff, mat4(x, y, z, 0, yaw), 0);
}

let patches;
const shared = {};
export function kitMaterial(fade = false, watch = false) {
  const key = (fade ? 'winter-kit-lod' : 'winter-kit') + (watch ? '-watch' : '');
  if (shared[key]) return shared[key];
  const tex = fabricMaps(), map = tex.map.clone(), normalMap = tex.normalMap.clone(), patch = patches ||= insignia();
  map.repeat.set(3.4, 3.4); normalMap.repeat.set(4.6, 4.6); map.needsUpdate = normalMap.needsUpdate = true;
  const m = new THREE.MeshStandardMaterial({ name: 'winter clothing', map, normalMap,
    normalScale: new THREE.Vector2(.43, .43), vertexColors: true, roughness: .84,
    envMapIntensity: .92, side: THREE.DoubleSide });
  m.onBeforeCompile = sh => {
    sh.uniforms.uPatch = { value: patch };
    sh.vertexShader = 'attribute float finish; varying float vFinish; varying vec2 vBadge;\n' + sh.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nvFinish=finish;vBadge=uv;');
    sh.fragmentShader = 'varying float vFinish; varying vec2 vBadge; uniform sampler2D uPatch;\n' + sh.fragmentShader;
    if (fade && watch) {
      // Keep the same projected range as the CPU's distance cull. Magnified
      // optics can still resolve a helmet and webbing beyond 30 metres.
      sh.vertexShader = 'varying float vKitRange;\n' + sh.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\nvKitRange = length(mvPosition.xyz) * 1.37638192 / projectionMatrix[1][1];');
      sh.fragmentShader = 'varying float vKitRange;\n' + sh.fragmentShader;
    }
    // Only anonymous soldiers shed accessories. Keep the underlying skinned
    // body, weapon and shadow unchanged. Blend out over twelve metres.
    if (fade) sh.fragmentShader = sh.fragmentShader.replace('#include <clipping_planes_fragment>', `
      #include <clipping_planes_fragment>
      float detailDrop = smoothstep(17.,29.,${watch ? 'vKitRange' : 'length(vViewPosition)'});
      if (detailDrop > 0. && fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715)))) < detailDrop) discard;
    `);
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `
      vec3 weave = texture2D(map, vMapUv).rgb;
      diffuseColor.rgb *= mix(vec3(1.),weave,vFinish<.5?.83:.22);
      float weather = texture2D(map, vMapUv*.15).r;
      diffuseColor.rgb *= .56 + .51 * weather;
      if(vFinish>5.5&&vFinish<6.5) diffuseColor.rgb *= texture2D(uPatch,vBadge).rgb;
      float onLens=step(6.5,vFinish);
    `).replace('#include <metalnessmap_fragment>', `
      #include <metalnessmap_fragment>
      if (vFinish>.5 && vFinish<1.5) roughnessFactor=.59;
      if (vFinish>3.5 && vFinish<4.5) { roughnessFactor=.4; metalnessFactor=.39; }
      if (vFinish>4.5 && vFinish<5.5) roughnessFactor=.61;
      if (onLens>.5){roughnessFactor=.123;metalnessFactor=.39;diffuseColor.rgb*=.21;}
    `).replace('#include <normal_fragment_maps>', `
      vec3 cleanNormal = normal;
      #include <normal_fragment_maps>
      normal = normalize(mix(cleanNormal,normal,vFinish<.5 ? 1. : .14*(1.-onLens)));
      ${watch ? `
        float sky = (cleanNormal*mat3(viewMatrix)).y;
        float frost = smoothstep(.51,.88,sky)*smoothstep(.71,1.,mix(weather,weave.r,.74));
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.61,.69,.74),frost*(vFinish<.5 ? .088 : .022));
        roughnessFactor = clamp(roughnessFactor+(weather-.84)*.28,.25,.95);
      ` : ''}
      roughnessFactor=mix(roughnessFactor,.137,onLens);
    `).replace('#include <emissivemap_fragment>', `
      #include <emissivemap_fragment>
      float fill = vFinish>1.5 && vFinish<2.5 ? .23 : vFinish>2.5 && vFinish<3.5 ? .51 : .039;
      totalEmissiveRadiance += diffuseColor.rgb * fill;
    `);
    coatedLens(sh,'onLens');
    localLight(sh);
  };
  m.customProgramCacheKey = () => key;
  return (shared[key] = indoor(m));
}
