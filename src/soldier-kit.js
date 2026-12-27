// Winter equipment on the same bind-space skeleton as the base soldier.
// A continuous carrier, stitched webbing, kneepads, communications and soft
// kit share one indexed draw. No independent transforms to update each frame.
import { THREE, V3 } from './core.js';
import { mat4 } from './geom.js';
import { KitBuilder, rings, cord, badge, sew } from './kit.js';
import { FieldBuilder, fieldColours, fieldHelmet, fieldWrap, shoulder } from './soldier-field.js';

const { sin, cos, abs, PI } = Math;
const soft = (v, p = .49) => Math.sign(v) * Math.pow(abs(v), p);
const black = 0x242a2c, steel = 0x656c6a, rubber = 0x34383a;
export const colors = {
  ru: { shell: 0x747f84, seam: 0x414f55, edge: 0xadb4b0, patch: 0x657179, wrap: 0x3f4a50 },
  us: { shell: 0x797052, seam: 0x424333, edge: 0xada07b, patch: 0x5d5a40, wrap: 0x71654e },
  gr: { shell: 0x565f42, seam: 0x31382c, edge: 0x878966, patch: 0x484f38, wrap: 0x8a7a59 },
  pr: { shell: 0x535147, seam: 0x2e3230, edge: 0x918873, patch: 0x494a3d, wrap: 0x4b5149 },
  yu: { shell: 0x46534b, seam: 0x293533, edge: 0x879082, patch: 0x434b47, wrap: 0x56534c },
  jg: { shell: 0x474d42, seam: 0x242b29, edge: 0x6f755d, patch: 0x3e4538, wrap: 0x373a34 }
};

function faceCover(b, c, cover, style) {
  // The fabric hugs the nose over the top, loosens below the jaw and gathers
  // about the neck. Winding the ridges off axis avoids concentric tube rings.
  const rows = cover ? [
    [1.493,.092,.086,.005,.54], [1.509,.11,.107,.014,.92],
    [1.531,.113,.117,.019,.87], [1.542,.102,.115,.024,.61],
    [1.557,.107,.12,.027,1], [1.572,.102,.114,.03,.79],
    [1.59,.097,.108,.034,.63], [1.6,.094,.111,.034,.95],
    [1.625,.09,.106,.033,.86], [1.643,.089,.104,.034,.94],
    [1.649,.091,.106,.034,1.11], [1.652,.083,.099,.034,.65]
  ] : [
    [1.474,.092,.085,.009,.54], [1.489,.112,.11,.01,.84],
    [1.507,.112,.115,.014,1], [1.521,.099,.107,.014,.59],
    [1.533,.105,.113,.015,.87], [1.551,.098,.108,.016,.96],
    [1.559,.091,.099,.016,.77], [1.567,.082,.086,.016,.64]
  ];
  const section = ([y,w,d,z,ao], a, i) => {
    const f = cos(a), x = sin(a), top = i / (rows.length - 1);
    const rise = cover ? Math.max(0, f) ** 10 * (top ** 3) : 0;
    const folds = (.009 * sin(a + 1.7 * top) + .005 * sin(3*a + .75 * i)) * (1 - .79 * top);
    if (c.stripe) d += .018 * (1-top) * Math.max(0,f);
    return [x * (w + .002 * sin(a*5 + top*2)), y + folds + rise*.008 - (cover ? .018*(1-f)*top : .008*f),
      z + f*d + rise*.014, ao * (.95 + .045*cos(6*a + i))];
  };
  rings(b, 'wrap', 20, rows, c.wrap, section);
  if (cover) {
    const seam = rows.slice(4,11).map((v,i) => {
      const [x,y,z] = section(v,-.89 + .035*i,i+4); return [x-.001,y,z+.0016];
    });
    cord(b,'wrap',seam,.0015,c.patch,7,4);
  } else if (style === 'shemagh' || style === 'beanie') {
    // Fringed tail under the shoulder straps.
    rings(b,'neck',5,[1.357,1.391,1.433,1.477,1.517],c.wrap,(y,a) => {
      const f = (y-1.357)/.16, x = (a / PI - 1) * (.014 + f*.071);
      return [x+.041*(1-f), y + x*.27, .154 - f*.031 + .009*cos(a*1.6 + f), .85+.13*cos(a*1.7)];
    });
  }
}

function headgear(b, style) {
  if (style !== 'beanie' && style !== 'ushanka') return;
  const fur = style === 'ushanka';
  const rows = [[1.699,.108],[1.71,.113],[1.749,.115],[1.762,.108],[1.806,.095],[1.839,.069],[1.851,.031],[1.857,.001]];
  const body = ([y,r],a) => {
    const ripple = .0012*cos(a*15 + y*14);
    return [(r+ripple)*sin(a), y+.015*cos(a)+.002*cos(3*a), .011+cos(a)*(r*1.22+ripple)];
  };
  rings(b,'head',24,rows,fur ? 0x514636 : 0x414448,body);
  rings(b,'head',24,[[1.694,.108],[1.7,.117],[1.754,.119],[1.757,.113]],fur?0x6e5944:0x33373a,body);
  if (fur) {
    for (const s of [-1,1]) b.sphere(s*.105,1.765,.006,.061,'head',0x68543f,.36,.9,1.37,12);
    b.sphere(0,1.77,.122,.073,'head',0x73604c,1.45,.78,.34,14);
    b.cyl(0,1.857,0,.004,.004,.191,'head',black,0,0,PI/2,6);
  } else {
    b.boxC(.068,1.74,.13,.031,.024,.007,'head',0x716c54,0,.55);
    b.cyl(0,1.855,.005,.012,.026,.013,'head',0x35393d,0,0,0,8);
  }
}

// Pleated canvas pouch with a padded closure, pull-tab and reinforcement strip.
function pouch(b, key, c, x, y, z, w, h, d, yaw, lid = true) {
  const co = cos(yaw), si = sin(yaw);
  const rows = [[-.5,.13,.57],[-.475,.85,.73],[-.39,1,.95],[.05,1,.85],[.35,.93,.67],[.44,.84,.7],[.46,.2,.5]];
  rings(b, key, 12, rows, c.shell, ([v,r,ao], a) => {
    const t = .5*w*soft(sin(a),.38)*r, u = .5*d*soft(cos(a),.4)*r;
    if(c.stripe) {
      const crease = .003*cos(4*a+v*7)*r;
      return [x+t*co+(u+crease)*si, y+h*v+.003*sin(3*a+v), z-t*si+(u+crease)*co,
        ao*(.89+.11*cos(4*a+v*7)),h*v];
    }
    return [x + t*co + u*si, y + h*v + .002*sin(3*a), z - t*si + u*co, ao];
  });
  const add = (q,v,u,ww,hh,dd,k,color,r=.002) => b.boxC(x+q*co+u*si,y+v,z-q*si+u*co,ww,hh,dd,key+k,color,0,yaw,0,r);
  if (lid) {
    add(0,h*.31,d*.29,w*1.01,h*.38,d*.62,'',c.patch,.008);
    add(0,h*.16,d*.61,w*.91,.006,.004,'',c.stripe?c.seam:c.edge);
    add(0,.002,d*.57,.022,h*.42,.008,'',c.seam);
    add(0,-.012,d*.65,.026,.016,.01,':rubber',rubber);
    add(0,-.01,d*.74,.011,.006,.003,':steel',steel);
    if(c.stripe) {
      // Box stitching on the folded lid, plus a pull loop below the buckle.
      for (const s of [-1,1]) add(s*.407*w,h*.34,d*.607,.0025,h*.239,.002,'',c.edge);
      add(0,h*.226,d*.607,w*.816,.0025,.002,'',c.edge);
      add(0,-h*.195,d*.548,.018,h*.16,.006,'',c.seam,0);
      add(0,-h*.249,d*.601,.019,.008,.004,'',c.patch,0);
    }
  } else {
    add(0,h*.12,d*.47,w*1.025,.029,.011,'',c.patch);
    add(0,h*.39,d*.1,w*.86,h*.22,d*.87,':rubber',rubber);
    add(0,h*.505,d*.1,w*.93,.009,d*.97,':steel',black);
  }
}

function vest(b, c, slim, heavy, snow) {
  const front = slim ? .17 : c.stripe ? .213 : heavy ? .195 : .205;
  const rows = [[1.039,.118,.014,.64],[1.06,.15,.02,.82],[1.153,.158,.015,.83],
    [1.259,.165,.009,1],[1.332,.131,.019,1],[1.363,.103,.043,.81],[1.374,.096,.06,.62]];
  // The chest plate is shaped like the sternum and wraps onto the ribs.
  rings(b,'coat',12,rows,c.patch,([y,r,inset,ao],a) => {
    const u = a/PI-1;
    return [r*u,y-.021*u*u,front-inset-.069*u*u,ao*(1-.22*u*u)];
  });
  const waist = heavy ? .179 : .166;
  for (const [y,r,depth] of [[1.045,waist,front-.03],[1.291,.128,front-.012]]) {
    rings(b,'coat',14,[y-.017,y-.013,y+.012,y+.015],c.seam,(h,a,i) => {
      const u = a/PI-1;
      return [u*r,h-.013*u*u,depth-.044*u*u+(i===1||i===2?.006:0),i===2?1.15:.8];
    });
  }
  const lane = slim ? .085 : .091;
  for (let i=-1;i<=1;i++) {
    pouch(b,'coat',c,lane*i,1.163+.008*cos(4*i+1),front-.017*abs(i),lane-.003,.176,.065,.36*i,
      c.stripe ? i!==(heavy?1:-1) : snow || i!==-1);
  }
  // Stitched bib, squad patch and side-release buckle.
  b.boxC(0,1.309,front-.007,.144,.058,.022,'coat',c.seam,-.2,0,0,.005);
  badge(b,'coat',snow?3:2,0,1.309,front+.007,.132);
  if(c.stripe) {
    // Horizontal webbing behind the magazines and a secured lower belt.
    for(const [y,z] of [[1.06,front],[1.263,front+.002]]) {
      rings(b,'coat',16,[[-.011,-.004,.64],[-.009,.003,.86],[.008,.003,1],[.011,-.004,.56]],c.shell,([dy,dz,ao],a)=>{
        const u=a/PI-1;
        return [u*.136,y+dy-.007*u*u,z+dz-.037*u*u,ao*(.86+.13*cos(7*a)),dy];
      });
    }
    for(const s of [-1,1]) {
      b.boxC(s*.112,1.308,front-.023,.04,.031,.028,'coat',c.patch,-.18,s*.44);
      b.boxC(s*.118,1.308,front-.009,.025,.011,.005,'coat:tape',c.stripe,0,s*.44);
    }
  }
  b.boxC(0,1.035,front-.02,.066,.039,.026,'coat:steel',steel);
  b.boxC(0,1.035,front-.005,.05,.024,.006,'coat:rubber',rubber);
  for(const s of [-1,1]) {
    b.boxC(s*.024,1.035,front-.001,.009,.03,.005,'coat:steel',black);
    // Carry straps contour over the clavicles with a pair of dust-covered loops.
    const strap = [[1.314,.093,front-.025],[1.367,.116,.142],[1.433,.14,.097],
      [1.485,.142,.04],[1.50,.132,-.012],[1.49,.124,-.082],[1.421,.125,-.162],[1.338,.118,-.193]];
    rings(b,'chest',4,strap,c.shell,([y,x,z],a) => {
      const u = a/PI - 1;
      return [s*(x+u*.029),y-.007*u*u,z-.01*u,.79+.15*cos(a*2)];
    });
    b.boxC(s*.108,1.361,.146,.061,.032,.019,'chest:rubber',black,-.49,s*.23,s*-.27);
    b.boxC(s*.108,1.361,.156,.043,.019,.007,'chest',c.edge,-.49,s*.23,s*-.27);
    pouch(b,'belt',c,s*.159,.954,.101,.093,.121,.066,s*1.06);
  }
}

function fieldPack(b, c, slim, heavy, short) {
  const z = slim ? -.153 : c.stripe && heavy ? -.158 : -.192;
  // Ripstop back panel and compression straps. Keep the old radio aerial if
  // the base model has one. The pouch position leaves the stock shoulder free.
  b.boxC(0,1.276,z,.239,.327,.091,'chest',c.patch,-.13,0,0,.022);
  if(c.stripe) {
    // Carry the lower compression belt into the back plate. The heavy's
    // base suit is shallower and needs a deeper padded backing.
    b.boxC(0,1.23,z+.05,.228,.278,.081,'chest',c.seam,-.13,0,0,.013);
    for (const s of [-1,1])
      b.boxC(s*.096,1.161,z-.046,.036,.037,.112,'chest',c.seam,0,-s*.21,0,.005);
  }
  pouch(b,'chest',c,.006,1.279,z-.046,.218,.237,.093,PI);
  for(const s of [-1,1]) {
    b.boxC(s*.072,1.277,z-.103,.025,.223,.01,'chest',c.seam,0,0,s*.039);
    b.boxC(s*.072,1.327,z-.113,.038,.024,.016,'chest:rubber',black);
    b.boxC(s*.072,1.326,z-.123,.022,.009,.006,'chest:steel',steel);
  }
  cord(b,'chest',[[-.042,1.434,z],[0,1.472,z-.016],[.042,1.434,z]],.009,c.seam,6,5);
  b.boxC(.149,1.298,z+.023,.081,.161,.056,'chest:rubber',rubber,-.019,-.34,0,.01);
  b.boxC(.151,1.292,z-.007,.082,.043,.009,'chest',c.seam,0,-.3);
  b.cyl(.152,1.395,z+.019,.008,.012,.052,'chest:steel',black,0,0,.059,6);
  b.cyl(.138,1.463,z+.019,.003,.005,short?.122:.195,'chest:rubber',black,0,0,.145,6);
  cord(b,'chest',[[.157,1.397,z+.024],[.178,1.448,-.102],[.143,1.509,-.027],
    [.119,1.464,.091],[.142,1.387,.142],[.127,1.347,.152]],.004,c.seam,14,4);
  if (heavy) b.boxC(-.138,1.166,z,.092,.198,.086,'chest:steel',c.shell,.04,.32,0,.012);
}

function protection(b, c, s, model, heavy) {
  const key = s>0?'lk':'rk', upper = s>0?'lu':'ru', band = s>0?'sleeveL':'sleeveR';
  const r = heavy ? .092 : .085, x = s*.113;
  rings(b,key,14,[[.383,.85],[.399,.96],[.431,1],[.467,1.037],[.503,1.04]],c.seam,
    ([y,m],a) => [x+sin(a)*r*m,y,.014 + cos(a)*r*m*1.06,.85+.11*cos(a*4)]);
  // Curved moulded knee cups, carried by the shin bone so the thigh can
  // fold behind them in crouch, sprint and ragdoll poses.
  rings(b,key+':rubber',10,[[.393,.032,.102],[.41,.061,.113],[.462,.07,.136],[.509,.068,.136],
    [.55,.052,.122],[.563,.033,.104]],heavy?c.shell:c.patch,([y,w,z],a) => {
    const u = a/PI-1;
    return [x+w*u,y-.008*u*u,z-.053*u*u,.94-.29*u*u];
  });
  for (const offset of [-.034, .033])
    b.boxC(x,.48+offset,.135,.073,.009,.006,key+':rubber',rubber,0,0,s*offset*1.6);
  if(c.stripe) return shoulder(b,c,s,model,heavy);
  const A=model.jb[s>0?3:4], E=model.jb[s>0?5:6];
  const dir=V3().subVectors(E,A).normalize(), f=V3(0,0,1).projectOnPlane(dir).normalize(), side=V3().crossVectors(dir,f);
  const rim = heavy ? .109 : .092;
  rings(b,upper,12,[[.014,.83],[.038,1],[.069,1.03],[.118,.97],[.149,.9],[.158,.84]],c.patch,
    ([d,m],a) => {
      const p = A.clone().addScaledVector(dir,d).addScaledVector(side,rim*m*sin(a)).addScaledVector(f,rim*m*cos(a));
      return [p.x,p.y,p.z,.81+.12*cos(a*3+d*30)];
    });
  rings(b,band,12,[[.119,.979],[.124,1.015],[.141,.989],[.144,.932]],c.seam,
    ([d,m],a) => {
      const p=A.clone().addScaledVector(dir,d).addScaledVector(side,rim*m*sin(a)).addScaledVector(f,rim*m*cos(a));
      return [p.x,p.y,p.z];
    });
  if (heavy) {
    b.boxC(s*.32,1.433,-.018,.115,.101,.198,upper+':steel',c.shell,0,0,s*-.71,.021);
    b.boxC(s*.354,1.389,-.018,.084,.074,.182,upper+':rubber',black,0,0,s*-.71,.016);
  }
}

const cache = new Map();
export function soldierKit(model, palette, style) {
  const id = model.name + ':' + palette + ':' + (style || '');
  if (cache.has(id)) return cache.get(id);
  const field = style === 'watch', b = field ? new FieldBuilder() : new KitBuilder();
  const c = (field && fieldColours[palette]) || colors[palette] || colors.us;
  const slim = palette === 'yu' || palette === 'pr', heavy = palette === 'jg', snow = palette === 'ru';
  if (field) fieldHelmet(b,c,model.name);
  else headgear(b,style);
  if (field && snow) fieldWrap(b,c);
  else if (!heavy) faceCover(b,c,snow,style);
  vest(b,c,slim,heavy,snow || heavy);
  fieldPack(b,c,slim,heavy,model.name==='mm01');
  for(const s of [-1,1]) protection(b,c,s,model,heavy);
  const g = sew(b,model);
  cache.set(id,g);
  return g;
}
