// Every action has an independent dry take. During the first decode, use
// the existing local banks so skip/continue still works without the files.
const actions = {
  grating:'thud', foldgate:'clang', gatebolt:'bolt', unfoldgate:'clang',
  liftbell:'clink', taut:'clack', roller:'clack', brake:'clang',
  push:'ui', breaker:'clack', clasp:'magin', tools:'rustle', ammo:'magin',
  sling:'rustle', medic:'rustle', stock:'thud', ignition:'clack',
  spade:'thud', ratchet:'clack', panel:'ui', snap:'clink', tap:'thud',
  canvas:'webbing',bodyplate:'plateHit',tick:'hit',scorehit:'kill'
};
const engines = {hoist:'train', genset:'train', driveline:'train', snowmotor:'sled', blaze:'wind'};
const ids = new Set([...Object.keys(actions),...Object.keys(engines)].map(k=>k+'0'));
export const isFoley = id=>ids.has(id);

export function prepareFoley(A){
  for(const [name,fallback] of Object.entries({...actions,...engines}))A.b[name]=A.b[fallback];
  // Direction-finding still needs a pitch cue. Other controls use switch sounds.
  A.b.beacon=A.b.ui;
}

export function installFoley(A,raw){
  for(const name of Object.keys(actions))if(raw[name+'0'])A.b[name]=raw[name+'0'];
  const b=A.b;
  if(raw.push0)b.ui=b.push;
  // The generic mechanism bank is used for the player's uncommon guns, NPCs,
  // and timing fallbacks. The named weapon families retain their own takes.
  if(raw.clasp0)b.magin=b.clasp;
  if(b.magout_ar?.length)b.magout=b.magout_ar;
  if(b.bolt_ar?.length)b.bolt=b.bolt_ar;
  if(raw.snap0){b.pin=b.snap;b.dry=b.snap;}
  if(raw.canvas0)b.webbing=b.canvas;
  if(raw.bodyplate0)b.plateHit=b.bodyplate;
  if(raw.tick0)b.hit=b.tick;
  if(raw.scorehit0)b.kill=b.scorehit;
  if(raw.roller0)b.clack=b.roller;
  if(raw.sling0)b.rustle=b.sling;
  if(raw.ratchet0)b.clang=b.ratchet;
  for(const [name,target] of Object.entries({hoist:'hoist',genset:'genset',driveline:'train',snowmotor:'sled',blaze:'blaze'})){
    const buf=raw[name+'0'];
    if(!buf||buf.duration<8)continue;
    buf._loop=[.15,7.95];
    b[target]=buf;
    for(const h of A.loops)if(h.name===target)h.swap(buf,.32);
  }
}
