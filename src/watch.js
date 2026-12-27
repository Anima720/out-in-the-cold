// Left wrist instrument. Static dial artwork and machined parts share one
// draw. Only the three directions of the hands change with simulation time.
import { G, THREE, V3 } from './core.js';
import { glassLight, glassUniforms } from './scene-probe.js';
import { canvasTex, mat4, rbox, colorize } from './geom.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const TAU = 2 * Math.PI;
function dial() {
  return canvasTex(512, 512, (g, w, h, rand) => {
    g.translate(256, 256);
    const ring = (r, color, width) => {
      g.beginPath(); g.arc(0, 0, r, 0, TAU);
      g.strokeStyle = color; g.lineWidth = width; g.stroke();
    };
    const bg = g.createRadialGradient(-46, -130, 3, 0, 0, 254);
    bg.addColorStop(0, '#293b3f'); bg.addColorStop(.76, '#102025'); bg.addColorStop(1, '#060d0e');
    g.fillStyle = bg; g.fillRect(-256, -256, 512, 512);
    for (let i = 20; i < 239; i += 3) ring(i, 'rgba(170,221,195,' + (.015 + .065 * rand()) + ')', .8);
    ring(245, '#455754', 2.6); ring(210, '#59716a', 1.5); ring(151, '#7792896e', 1.5);
    g.textBaseline = 'middle'; g.textAlign = 'center';
    for (let j = 0; j < 60; j++) {
      g.save(); g.rotate(TAU * j / 60);
      const major = j % 5 === 0;
      g.fillStyle = major ? '#d4e9d4' : '#c3d2bd';
      g.fillRect(major ? -4 : -2.4, -238, major ? 8 : 4.8, major ? 22 : 13);
      if (major) {
        if (j === 0) {
          g.fillStyle = '#f2e8bc'; g.beginPath(); g.moveTo(-21, -204); g.lineTo(21, -204);
          g.lineTo(0, -163); g.fill(); g.fillStyle = '#ef7b35'; g.fillRect(-4, -242, 8, 27);
        } else {
          g.fillStyle = '#809a91'; g.fillRect(-11, -204, 22, 38);
          g.fillStyle = '#d7f4dc'; g.fillRect(-8, -201, 16, 33);
        }
      }
      g.restore();
    }
    g.fillStyle = '#e3f1d9';
    g.font = 'bold 43px Arial, sans-serif';
    for (const [n, x, y] of [['12', 0, -126], ['3', 127, 1], ['6', 0, 130], ['9', -127, 1]]) g.fillText(n, x, y);
    g.font = 'bold 18px Consolas,monospace'; g.fillStyle = '#b6cec2'; g.fillText('N O R T H', 0, -70);
    g.fillStyle = '#db9055'; g.font = 'bold 14px Consolas,monospace'; g.fillText('100 M', 0, 84);
    ring(20, '#192527', 5);
  }, { repeat: false });
}

// A signed box in the local hand basis. The derivative of the projected
// dial supplies antialiasing even when seen obliquely in the firing pose.
const dialShader = `
uniform vec2 hourDir;
uniform vec2 minuteDir;
uniform vec2 secondDir;
float handMask(vec2 p, vec2 dir, float tail, float tip, float r, float aa) {
  float h = dot(p, dir);
  float w = abs(dot(p, vec2(dir.y, -dir.x)));
  float d = max(w - r, max(h - tip, -tail - h));
  return 1. - smoothstep(-aa, aa, d);
}
vec3 readDial(vec2 p, vec3 col) {
  float aa = clamp(.57 * length(fwidth(p)), .003, .12);
  float r = length(p);
  vec3 luminous = vec3(.69, .93, .76);
  float outline = max(handMask(p, hourDir, .13, .54, .069, aa), handMask(p, minuteDir, .16, .76, .049, aa));
  col *= 1. - .93 * outline;
  float needle = max(handMask(p, hourDir, .09, .50, .047, aa), handMask(p, minuteDir, .12, .73, .033, aa));
  col = mix(col, luminous, needle);
  float sweep = max(handMask(p, secondDir, .29, .89, .014, aa), handMask(p, secondDir, .31, -.17, .029, aa));
  col = mix(col, vec3(1., .186, .034), sweep);
  col = mix(col, vec3(.013, .022, .022), 1. - smoothstep(.057-aa, .057+aa, r));
  col = mix(col, vec3(.98, .39, .1), 1. - smoothstep(.032-aa, .032+aa, r));
  return col;
}`;

export function watchMaterial() {
  const m = new THREE.MeshStandardMaterial({
    name: 'field watch', map: dial(), vertexColors: true,
    metalness: .56, roughness: .41, envMapIntensity: 1.3,
  });
  const directions = [new THREE.Vector2(), new THREE.Vector2(), new THREE.Vector2()];
  const periods = [43200, 3600, 60];
  m.onBeforeRender = () => {
    const seconds = (G.t + 10 * 3600 + 9 * 60 + 34) % 43200;
    for (let i = 0; i < 3; i++) {
      const a = TAU * seconds / periods[i];
      directions[i].set(Math.sin(a), Math.cos(a));
    }
  };
  m.onBeforeCompile = shader => {
    Object.assign(shader.uniforms,glassUniforms());
    shader.uniforms.hourDir = { value: directions[0] };
    shader.uniforms.minuteDir = { value: directions[1] };
    shader.uniforms.secondDir = { value: directions[2] };
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\n' + dialShader + glassLight)
      .replace('#include <map_fragment>', `
        bool face = vMapUv.x >= 0.;
        if (face) diffuseColor.rgb = readDial(vMapUv * 2. - 1., texture2D(map, vMapUv).rgb);
      `).replace('#include <emissivemap_fragment>', `
        if (face) {
          roughnessFactor = .30;
          metalnessFactor = .08;
          totalEmissiveRadiance += diffuseColor.rgb * .61;
          diffuseColor.rgb *= .44;
        }
      `).replace('#include <opaque_fragment>', `
        if (face) {
          float glare = dot(totalSpecular, vec3(.22, .7, .08));
          outgoingLight = totalDiffuse + totalEmissiveRadiance + totalSpecular / (1. + 15. * glare);
          vec2 dial=vMapUv*2.-1.;
          float edge=smoothstep(.72,1.,length(dial));
          vec3 cover=normalize(normal+.055*vec3(dial,0.));
          float glancing=pow(1.-clamp(dot(normalize(vViewPosition),cover),0.,1.),2.);
          outgoingLight+=glazing(-vViewPosition,cover)*vec3(.792,.938,1.)*(.059+.135*edge+.196*glancing);
          outgoingLight*=1.-.239*edge;
        }
        #include <opaque_fragment>
      `);
  };
  m.customProgramCacheKey = () => 'fieldWatchV2';
  return m;
}

let caseMesh;
function machineCase() {
  const pieces = [];
  // The milled-box helper uses metre-scale bevel thresholds.
  const lug = (x, y, z, r) => rbox(x / 100, y / 100, z / 100, r / 100).scale(100, 100, 100);
  const body = 0x363b39, edge = 0x95958b, black = 0x181c1d, steel = 0x696b65;
  function put(g, color, transform, face = false) {
    if (transform) g.applyMatrix4(transform);
    if (!face) {
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      const uv = g.attributes.uv;
      for (let j = 0; j < uv.count; j++) uv.setXY(j, -1, 0);
    }
    pieces.push(colorize(g.index ? g.toNonIndexed() : g, color));
  }
  // Closed turned profile. Independent rings give crisp chamfer highlights.
  function turn(profile, count = 48) {
    for (let j = 1; j < profile.length; j++) {
      const [r0, z0, color] = profile[j - 1], [r1, z1] = profile[j];
      const p = [], n = [], idx = [];
      const dz = z1 - z0, dr = r1 - r0, len = Math.hypot(dz, dr);
      for (let i = 0; i <= count; i++) {
        const x = Math.cos(TAU * i / count), y = Math.sin(TAU * i / count);
        p.push(x * r0, y * r0, z0, x * r1, y * r1, z1);
        n.push(x * dz / len, y * dz / len, -dr / len, x * dz / len, y * dz / len, -dr / len);
        if (i) { const k = 2 * i; idx.push(k - 2, k, k + 1, k - 2, k + 1, k - 1); }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(p.length * 2 / 3), 2));
      g.setIndex(idx); put(g, color);
    }
  }
  turn([[9, -3, black], [21.5, -3, steel], [23.7, -.6, body], [23.7, 4.1, steel], [22.7, 5, black],
    [22.5, 5.5, body], [23.9, 6.2, black], [23.9, 9.3, edge], [23, 10.1, body], [20.8, 10.1, steel],
    [20.2, 9.5, black], [20.2, 8.5, edge], [19.8, 8.1, black], [19.8, 6.8, black]]);
  put(new THREE.CircleGeometry(20, 48), 0xffffff, mat4(0, 0, 7.8), true);
  // Knurled grip interrupted by broad, painted timing marks at five-minute intervals.
  for (let j = 0; j < 36; j++) {
    const a = TAU * j / 36, c = Math.cos(a), s = Math.sin(a);
    put(new THREE.BoxGeometry(2.05, 1.2, 2.85), j % 3 ? body : steel, mat4(-23.76 * s, 23.76 * c, 7.72, 0, 0, a));
    if (j % 3 === 0) put(new THREE.BoxGeometry(j ? 1.05 : 2.6, 1.75, .22),
      j ? 0xbebba6 : 0xf49644, mat4(-21.87 * s, 21.87 * c, 10.12, 0, 0, a));
  }
  for (const side of [-1, 1]) {
    put(lug(22, 13, 5.6, 1.3), black, mat4(0, 23.6 * side, -4.8, -side * .64));
    for (const s of [-1, 1]) {
      put(lug(5.6, 15.8, 7, 1.3), body, mat4(s * 12.2, side * 21.5, -.42, -side * .47));
      put(new THREE.CylinderGeometry(1.9, 1.9, 3.5, 12), steel, mat4(13.7 * s, side * 25, -2.1, 0, 0, Math.PI / 2));
    }
    put(lug(8, 5.3, 5.2, 1), body, mat4(23, side * 5.55, 2, 0, 0, -side * .32));
  }
  for (const [x, r, w, color] of [[24.7, 4, 3.5, black], [26.8, 3.4, 1, edge], [27.7, 3.7, 1.2, body]]) {
    put(new THREE.CylinderGeometry(r, r, w, 18), color, mat4(x, 0, 2, 0, 0, Math.PI / 2));
  }
  return mergeGeometries(pieces, false);
}

export function fieldWatch(b, frame, angle) {
  // Tangency to an oval gauntlet. The crown faces the hand, strap at 12 and 6.
  const s = Math.sin(angle), c = Math.cos(angle), rx = 36.5, rz = 28.9;
  const h = Math.hypot(rx * s, rz * c);
  const watch = new THREE.Matrix4().makeBasis(V3(0, -1, 0), V3(c, 0, -s), V3(s, 0, c));
  watch.scale(V3(.86,.86,.79)).setPosition(rx * rx * s / h, 24, rz * rz * c / h).premultiply(frame);
  caseMesh ||= machineCase();
  b.add(caseMesh, 'fieldWatch', 'keep', watch, 0);
}
