// Local wear maps for the mine and its freight yard. Draw once in metres, sample once per
// ground fragment. The texture follows the actual snow mesh, including its cuts at the hoist.
// R = contact light, G = water / compacted snow, B = safety paint / exposed spoil.
import { THREE } from './core.js';
import { canvasTex } from './geom.js';

function wash(w, h, x0, z0, width, depth, paint) {
  const tex = canvasTex(w, h, (ctx, _, __, rng) => {
    ctx.fillStyle = '#ff0000';
    ctx.fillRect(0, 0, w, h);
    ctx.setTransform(w / width, 0, 0, h / depth, -x0 * w / width, -z0 * h / depth);
    const stain = (x, z, rx, rz, color, opacity, angle = 0) => {
      ctx.save();
      ctx.translate(x, z); ctx.rotate(angle); ctx.scale(rx, rz);
      const f = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      f.addColorStop(0, color); f.addColorStop(.45, color); f.addColorStop(1, color + '00');
      ctx.globalAlpha = opacity; ctx.fillStyle = f;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    };
    const contact = (x, z, rx, rz, a = .74, angle = 0) => stain(x, z, rx, rz, '#000000', a, angle);
    paint(ctx, rng, stain, contact);
    // Clamp-to-edge must sample untouched snow out on the open perimeter.
    ctx.resetTransform(); ctx.globalAlpha = 1; ctx.fillStyle = '#ff0000';
    ctx.fillRect(0, 0, w, 2); ctx.fillRect(0, h - 2, w, 2);
    ctx.fillRect(0, 0, 2, h); ctx.fillRect(w - 2, 0, 2, h);
  }, { repeat: false, srgb: false, seed: 4722 });
  tex.flipY = false; tex.anisotropy = 2;
  return tex;
}

function footsteps(c, rng, x, z, x1, z1, alpha) {
  const n = Math.floor(Math.hypot(x1 - x, z1 - z) / .68);
  c.save(); c.translate(x, z); c.rotate(Math.atan2(x1 - x, z - z1));
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? 1 : -1;
    c.save();
    c.translate(side * (.102 + rng() * .07), -.68 * i - rng() * .08);
    c.rotate(side * (.06 + rng() * .13));
    c.globalAlpha = alpha * (.54 + rng() * .42);
    c.fillStyle = '#ffff9a'; c.fillRect(-.084, -.15, .168, .181); c.fillRect(-.075, .06, .15, .104);
    c.fillStyle = '#ff5900';
    for (let j = 0; j < 3; j++) c.fillRect(-.066, -.124 + j * .056, .132, .022);
    c.restore();
  }
  c.restore();
}

export const leaks = [-8.5, -33.6, -56.2, -82.5];
export function mineBed(source) {
  const tex = wash(384, 2048, -12, -126, 24, 128, (c, rng, stain, contact) => {
    // Runoff spreads out from the couplings. Smaller pools break up the hard repeated rail rhythm.
    for (const z of [...leaks, -4, -19, -29, -46, -65, -72, -90, -104, -117]) {
      const x = leaks.includes(z) ? -2.42 : (rng() - .42) * 3.8;
      const a = rng() * .66 - .33;
      stain(x, z, .81, 1.5, '#ffff00', .83, a);
      for (let i = 0; i < 22; i++) {
        stain(x + rng() * 1.54 - .65, z + (rng() - .5) * 3.2, .08 + rng() * .49, .09 + rng() * .73, '#ffff00', .4 + rng() * .58, a);
      }
    }
    contact(0, .16, 6.97, 2.53, .94);
    for (const x of [-2.7,-1.71,1.22,2.75]) contact(x, -.38, 1.2, 2.1, .77);
    for (let z = 0; z > -124; z -= .9) contact(0, z, 1.34, .29, .69);
    for (const s of [-1, 1]) {
      for (let z = -2; z > -99; z -= 5) {
        if (s === 1 && z < -55 && z > -69) continue;
        contact(s * 3.25, z, .78, .74, .84);
        contact(s * 3.54, z, .59, 5, .56);
      }
      contact(s * 2.31, -121.5, .79, 1.25);
    }
    for (const [x, z] of [[-1, -38], [1, -47], [-.6, -84], [.8, -92]]) contact(x, z, 1.46, 2.04, .94);
    for (const [x, z] of [[2.3, -30], [-2.4, -52], [-2.4, -77], [2.4, -95], [2.2, -14], [7.5, -105], [-8, -114], [8, -124]]) contact(x, z, 1.6, 1.6);
    for (const [x, z] of [[-5.5, -108], [5.2, -111], [-4.5, -118], [6.2, -119.5]]) contact(x, z, 2.56, 2.56, .85);
    contact(0, -121.5, 3.6, 3.5, .91);
    // Chipped waiting line and turned corners at the cage mouth.
    c.fillStyle = '#ff00ee';
    for (const s of [-1, 1]) {
      c.fillRect(s * 2.16 - .055, -120.3, .11, 2.44);
      c.fillRect(s > 0 ? 1.04 : -2.22, -117.87, 1.18, .14);
    }
    c.fillStyle = '#e00000';
    for (let i = 0; i < 260; i++) c.fillRect(rng() * 4.6 - 2.3, -117.7 - rng() * 2.7, rng() * .16, rng() * .09);
  });
  return surface(source, tex, 'pit', 'vec2(12.,126.)', 'vec2(24.,128.)');
}

export function landingSlab(source) {
  const tex = wash(512, 512, -8, -6, 16, 16, (c, rng, stain, contact) => {
    // The packed lane thaws inside the doorway. The hatch and the right-hand supply bay stay legible.
    for (let i = 0; i < 48; i++) {
      const z = -6 + rng() * 6;
      stain((rng() - .5) * 5, z, .19 + rng() * .68, .35 + rng() * 1.54, '#ffff00', .1 - z * .075);
    }
    footsteps(c, rng, -1.65, 3, .5, -6, .76);
    footsteps(c, rng, 1.3, -5.9, 5, -3.9, .71);
    for (const s of [-1, 1]) {
      contact(s * 8, 2, .73, 14);
      contact(s * 5.5, -6, 4.53, .65);
    }
    contact(5.3, -4.93, 1.9, 1.1, .97);
    contact(7.68, -3.68, .94, 3.66);
    contact(-5, 5, 3.06, 4.94, .92);
    c.fillStyle = '#ff00de';
    for (const s of [-1, 1]) {
      c.fillRect(s * 2.55 - .055, -6, .11, 8.83);
      c.fillRect(s * 2.82 - .042, -6, .084, 8.83);
      for (let i = 0; i < 14; i++) {
        c.save(); c.translate(s * (.15 + i * .19), 3.53); c.rotate(s * .54);
        c.fillRect(-.063, -.31, .126, .62); c.restore();
      }
    }
    c.fillRect(3.89, -5.8, .083, 1.81); c.fillRect(3.89, -4, 2.92, .093); c.fillRect(6.73, -5.8, .083, 1.81);
    c.fillStyle = '#ec0000';
    for (let i = 0; i < 1900; i++) c.fillRect(rng() * 10 - 3, -6 + rng() * 10, .025 + rng() * .14, rng() * .06);
  });
  return surface(source, tex, 'slab', 'vec2(8.,6.)', 'vec2(16.)');
}

function tyreLane(c, rng, vertices, strength) {
  const route = new THREE.CatmullRomCurve3(vertices.map(([x, z]) => new THREE.Vector3(x, 0, z)));
  const count = Math.ceil(route.getLength() / .31), points = route.getSpacedPoints(count);
  c.save(); c.lineJoin = 'round'; c.lineCap = 'round';
  c.beginPath();
  for (const p of points) c.lineTo(p.x, p.z);
  for (const [width, alpha] of [[5.6, .063], [4.7, .08], [3.64, .105]]) {
    c.strokeStyle = '#ffed81'; c.globalAlpha = strength * alpha; c.lineWidth = width; c.stroke();
  }
  for (let i = 1; i <= count; i++) {
    const a = points[i - 1], b = points[i], fade = Math.min(i / 14, 1, (count + 1 - i) / 15);
    c.save(); c.translate(a.x, a.z); c.rotate(Math.atan2(b.x - a.x, a.z - b.z));
    for (const s of [-1, 1]) {
      const x = s * 1.07, w = .44 + rng() * .07;
      c.globalAlpha = strength * fade * (.34 + rng() * .15);
      c.fillStyle = '#fff66d'; c.fillRect(x - w / 2, -.33, w, .36);
      c.fillStyle = '#ff2b00'; c.fillRect(x + s * .28 - .038, -.34, .076, .38);
      c.globalAlpha = strength * fade * (.57 + rng() * .27);
      c.fillStyle = '#ffffcc';
      for (const k of [-1, 1]) {
        c.save(); c.translate(x + k * .11, -.159); c.rotate(-k * .38);
        c.fillRect(-.122, -.073, .244, .146); c.restore();
      }
    }
    c.restore();
  }
  c.restore();
}

export const sheds = [[-16, -30, 8, 6, 4], [15, -48, 7, 9, 4.5], [-14, -78, 10, 6, 5], [17, -96, 8, 6, 4]];
export function yardSnow(source) {
  const tex = wash(640, 2048, -24, -150, 48, 154, (c, rng, stain, contact) => {
    tyreLane(c, rng, [[0,-4], [-1,-10], [-2.8,-18], [-1,-26], [1.1,-42], [.7,-60], [.9,-76], [1.9,-92], [-.5,-106], [-1.1,-119], [1,-132], [.6,-136]], 1);
    tyreLane(c, rng, [[-2,-20], [2,-29], [6,-37], [6.2,-49], [1,-56], [-4,-62], [-6,-72], [-2,-86]], .63);
    tyreLane(c, rng, [[9,-22], [7,-31], [1.9,-42], [-2.3,-47], [-7,-52], [-8,-60]], .62);
    for (const path of [[1,-6,4,-11], [4,-12,6.5,-22], [-2.3,-6.2,-4,-11.2], [-3.6,-12,-7.5,-17], [.6,-7,-.2,-16], [-1.1,-18,-4,-39], [-4,-39,9,-54], [1,-111,-13,-128]]) footsteps(c, rng, ...path, .77);
    // Wind-blown infill. The tracks disappear in places under softer fresh snow.
    for (let i = 0; i < 260; i++) stain(rng() * 19 - 9.5, -5 - rng() * 132, .4 + rng() * 5, .18 + rng(), '#ff0000', rng() * .72, -.19);
    for (const [x, z, w, d] of sheds) {
      contact(x, z, w * 1.11, d * 1.14, .51);
      for (const s of [-1, 1]) {
        contact(x + s * w / 2, z, 1.18, d * .96, .6);
        contact(x, z + s * d / 2, w * .9, 1.18, .6);
      }
    }
    for (const [x, z, angle] of [[9,-22,.2], [-8,-60,-.3], [8,-84,.1]]) {
      contact(x, z, 2.9, 5.2, .51, -angle);
      contact(x, z, 1.93, 4.1, .91, -angle);
    }
    for (const [x, z] of [[4.8,-12.5], [-9,-18], [12,-36], [-2,-88], [11,-110], [15,-112]]) contact(x,z,1.7,1.7,.88);
    for (const [x, z] of [[.6,-17.5], [-4,-40], [5,-66], [-5,-102], [4,-115], [-20,-55], [22,-70], [-4.6,-11.6], [-7,-93]]) contact(x,z,2.4,1.01,.85);
    contact(11,-31,.9,2.46);
    for (const s of [-1, 1]) contact(s * 5.8,-6.5,4.8,1.25);
    contact(-12,-131,7.54,5.81); contact(16.9,-131,2.15,2.77);
    for (let x = -19; x <= 19; x += 5) contact(x,-137.6,5,3.57,.57);
    for (let x = -20; x <= 20; x += .9) contact(x,-140.75,.44,2.06,.65);
  });
  return surface(source, tex, 'snow', 'vec2(24.,150.)', 'vec2(48.,154.)');
}

// Clone just the local material. Keep the original snow normals, sparkle, indoor mask,
// lighting and shadow code; neither mode changes the train's snow or any other concrete.
function surface(source, tex, kind, offset, size) {
  const m = source.clone(), snowy = kind === 'snow';
  const prev = source.onBeforeCompile, key = source.customProgramCacheKey();
  m.customProgramCacheKey = () => key + '|depot-' + kind;
  m.onBeforeCompile = (sh, renderer) => {
    prev.call(m, sh, renderer);
    sh.uniforms.depotMask = { value: tex };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vDepotXZ;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDepotXZ = position.xz;');
    const coat = snowy ? `
      float compressed = clamp(wear.g + (diffuseColor.r - .61) * wear.g * .4, 0., 1.);
      diffuseColor.rgb *= wear.r * mix(vec3(1.), vec3(.48,.53,.62), compressed);
      diffuseColor.rgb *= mix(vec3(1.), vec3(.87,.76,.67), wear.b);
      roughnessFactor *= 1. - .35 * compressed;` : `
      float wet = smoothstep(.14,.93,wear.g + (.6 - roughnessFactor) * .28);
      diffuseColor.rgb *= wear.r * (1. - .53 * wet);
      float stencil = wear.b * smoothstep(.1,.6,roughnessFactor);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.78,.41,.048) * (.61 + roughnessFactor * .34), stencil);
      roughnessFactor = mix(roughnessFactor, .145, wet);
      normal = normalize(mix(normal, nonPerturbedNormal, wet * .91));`;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vDepotXZ; uniform sampler2D depotMask;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      vec3 wear = texture2D(depotMask, (vDepotXZ + ${offset}) / ${size}).rgb;
      ${coat}`);
  };
  return m;
}
