// One field-applied livery and four working surfaces. Numbers, dial marks
// and caution plates are drawn at load time and travel with the model.
import { THREE } from './core.js';
import { canvasTex } from './geom.js';
import { TX } from './mats.js';

export const labels = {
  flank: [6, 263, 502, 366], serial: [6, 377, 311, 450], warn: [320, 377, 502, 450],
  tape: [6, 461, 502, 505], revs: [520, 264, 760, 504], speed: [771, 264, 1016, 385],
  mesh: [771, 393, 1016, 505]
};

function draw(g, w, h, rand) {
  function box(x, y, dx, dy, c) {
    g.fillStyle = c;
    g.fillRect(x, y, dx, dy);
  }
  function line(c, w, ...xy) {
    g.strokeStyle = c; g.lineWidth = w;
    g.beginPath(); g.moveTo(xy[0], xy[1]);
    for (let j = 2; j < xy.length; j += 2) g.lineTo(xy[j], xy[j + 1]);
    g.stroke();
  }
  function ink(s, x, y, px, c, face = 'Arial') {
    g.fillStyle = c; g.font = 'bold ' + px + 'px ' + face; g.fillText(s, x, y);
  }
  function dial(r, c) {
    g.fillStyle = c; g.beginPath(); g.arc(0, 0, r, 0, 2 * Math.PI); g.fill();
  }
  const silver = '#c1cacb', ivory = '#f1f1e9', carbon = '#181c21', red = '#c7331a', ochre = '#ebad49';
  box(0, 0, w, h, carbon);
  box(0, 0, 256, 256, '#f5f4f0');
  box(256, 0, 256, 256, '#edecea');
  box(512, 0, 256, 256, '#dedede');
  box(768, 0, 256, 256, '#e7e6e3');
  for (let i = 0; i < 4500; i++) {
    box(256 + rand() * 228, rand() * 255, rand() * 26, .42, 'rgba(57,61,68,.23)');
    box(512 + rand() * 255, rand() * 255, 1.72, 1.5, 'rgba(65,69,70,.28)');
  }
  for (let y = 0; y < 256; y += 7) {
    for (let x = 770; x < 1023; x += 7) {
      line('#9c9c9c', 1.7, x - 1, y, x + 2, y + 1, x + 3, y + 4);
      box(x, y + 3, 3, 1, '#fff');
    }
  }
  // Exposed primer and short hairline scratches at seams.
  for (let i = 0; i < 490; ++i) {
    const x = rand() * 250 + 3, y = rand() * 246 + 3;
    const l = rand() ** 4, dx = (rand() - .5) * l * 17;
    box(x, y, l * 2.8 + .6, .65 + l * 1.8, 'rgba(99,76,60,.31)');
    if (rand() < .4) line('rgba(80,74,71,.46)', .42 + l * .6, x, y, x + dx, y + rand() * 5 - 2);
  }

  // Service branch identification. The words read correctly on both flanks.
  box(0, 258, 510, 112, '#e6e6e0');
  line(red, 48, -17, 319, 105, 319, 165, 279, 510, 279);
  line(carbon, 57, -17, 367, 110, 367, 166, 316, 510, 316);
  line(ochre, 6, 9, 359, 117, 359, 171, 354, 507, 354);
  g.save();
  g.translate(162, 337); g.transform(1, 0, -.22, 1, 0, 0);
  ink('СЕВЕР', 0, 0, 57, ivory); ink('740', 219, 0, 54, ochre);
  g.restore();
  box(0, 372, 315, 84, '#272e35'); box(9, 379, 294, 2, silver); box(9, 446, 294, 2, silver);
  ink('МТ  ·  047', 17, 419, 41, ivory);
  ink('АРКТИЧЕСКАЯ  СЕРИЯ', 18, 440, 15, silver);
  for (let i = 0, x = 242; i < 19; i++) {
    const wid = 1 + Math.floor(rand() * 3);
    box(x, 390, wid, 44, silver); x += wid + 1;
  }
  box(317, 372, 191, 84, ochre); box(323, 381, 178, 29, carbon);
  ink('ВНИМАНИЕ', 328, 405, 23, ochre); ink('ГОРЯЧАЯ ПОВЕРХНОСТЬ', 325, 436, 12, carbon);
  box(0, 457, 510, 52, red);
  for (let x = 4; x < 490; x += 88) line(ivory, 31, x, 508, x + 41, 457);

  // Sealed tachometer and a separate segmented LCD.
  g.save(); g.translate(640, 384); dial(121, '#38404a'); dial(115, carbon);
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40 - .5) * 4.69;
    g.save(); g.rotate(a);
    const c = i >= 33 ? '#ff512a' : '#c6eacb';
    box(-1.5, -109, i % 5 ? 2.1 : 3.2, i % 5 ? 8 : 19, c);
    g.translate(0, -77); g.rotate(-a);
    if (!(i % 5)) ink(i / 5, -7, 8, 24, c);
    g.restore();
  }
  ink('× 1000', -28, 38, 15, ivory); ink('ОБ/МИН', -31, 53, 13, '#a4a6a8');
  dial(13, '#898989'); g.rotate(.88); line('#ff6230', 5, 0, 22, 0, -92); dial(8, carbon); g.restore();
  box(767, 259, 255, 131, carbon); box(774, 269, 236, 110, '#e6b571');
  ink('1742', 783, 338, 63, '#2c251c', 'Consolas'); ink('КМ', 956, 334, 23, '#2c251c');
  ink('−18 °C', 786, 370, 21, '#2c251c', 'Consolas');
  for (let i = 0; i < 6; ++i) box(910 + 14 * i, 371 - i * 4, 10, i * 4 + 2, '#2c251c');
  box(767, 390, 255, 122, '#14171b');
  for (let j = 0; j < 16; ++j) for (let i = 0; i < 23; ++i) {
    const x = 771 + 11 * i + (j % 2) * 5.5, y = 394 + 7 * j;
    line('#4b5259', 1.75, x-4, y, x, y+4, x+4, y);
  }

  // Uneven frost, grit and old salt stains at three scales, baked once.
  const specks = document.createElement('canvas');
  g.save();
  for (const [step, alpha] of [[28, .19], [7, .17], [2, .22]]) {
    specks.width = Math.ceil(w / step); specks.height = Math.ceil(256 / step);
    const s = specks.getContext('2d');
    const im = s.createImageData(specks.width, specks.height), pixels = im.data;
    for (let i = 0; i < pixels.length; i += 4) {
      const v = rand(), c = 48 + 155 * v;
      pixels[i] = c; pixels[i+1] = c * .95; pixels[i+2] = c * .82;
      pixels[i+3] = v > .73 ? 0 : 255 * rand();
    }
    s.putImageData(im, 0, 0);
    g.globalAlpha = alpha;
    g.drawImage(specks, 0, 0, w, 256);
  }
  g.globalAlpha = 1;
  for (let i = 0; i < 680; ++i) {
    const x = rand() * 510, y = rand() * 508;
    const deep = x < 265 && y < 254;
    const color = deep && rand() < .24 ? 'rgba(71, 54, 38, .65)' : 'rgba(51, 48, 42, .24)';
    for (let k=0; k<7; ++k)
      box(x + rand()*7 - 3, y + rand()*6 - 3, rand()*2, rand()*1.7, color);
    if (deep && rand()<.38) line(color, .48, x, y, x + 7, y - rand() * 2, x + 13, y + 1);
  }
  g.restore();
}

export function sledMaterials() {
  const opts = { vertexColors: true };
  if (typeof document !== 'undefined') {
    opts.map = canvasTex(1024, 512, draw, { repeat: false, seed: 741 });
    // The map and embedded graphics share a set of UVs. The four quadrants
    // above the labels have different gloss and metal content.
    const mask = canvasTex(128, 64, (g) => {
      g.fillStyle = '#00793e'; g.fillRect(0, 0, 128, 64);
      g.fillStyle = '#0058dc'; g.fillRect(32, 0, 32, 32);
      g.fillStyle = '#00c102'; g.fillRect(64, 0, 32, 32);
      g.fillStyle = '#009e09'; g.fillRect(96, 0, 32, 32);
    }, { repeat: false, srgb: false });
    opts.roughnessMap = mask; opts.metalnessMap = mask;
    if (TX.steel?.normalMap) {
      opts.normalMap = TX.steel.normalMap; opts.normalScale = new THREE.Vector2(.36, .36);
    }
  }
  const paint = new THREE.MeshStandardMaterial({ ...opts, roughness: 1, metalness: 1 });
  const lamps = new THREE.MeshBasicMaterial({ vertexColors: true, map: opts.map || null });
  const windscreen = new THREE.MeshStandardMaterial({
    color: 0x66848d, roughness: .085, metalness: .32, envMapIntensity: 1.8,
    side: THREE.DoubleSide, transparent: true, opacity: .42, depthWrite: false
  });
  windscreen.forceSinglePass = true;
  return { paint, lamps, windscreen };
}
