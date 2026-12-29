'use strict';
// R3 audio overlay. Keep the Origin tree byte-identical. All anchors are
// checked for an exact occurrence count by bundle.cjs, including QA builds.
module.exports=function acoustics(patches){
 const add=(key,items)=>(patches[key]??=[]).push(...items);
 add('main.js',[
   ["A.windLoop = loop('wind', { vol: 0 });","A.windLoop = loop('wind', { vol: 0, sky: true });"]
 ]);
 add('combat.js',[
   ['{pos:pass,vol:.64-.22*closest,delay:time,ref:2,rev:.11}',
    '{pos:pass,vol:.64-.22*closest,delay:time,ref:2,rev:.11,passAxis:_sd}']
 ]);
 add('fieldmix.js',[
   ['const wet=gain(0,A.fxLevel);','const wet=gain(0,A.sfx);'],
   ["  const enclosed=space!=='open';","  A.coldMix.weather(space,P);\n  const enclosed=space!=='open';"]
 ]);
 add('audio.js',[
   ['export function stopAllLoops() { resetPressure(A);','export function stopAllLoops() { A.coldMix?.release(); resetPressure(A);'],
   ["import { prepareBank, GUNS }","import { createAcoustics, warmTakes } from '../../Native/acoustics.js';\nimport { rayBoxes as traceSound } from './physics.js';\nimport { prepareBank, GUNS }"],
   ['export function prepareAudio() {','export function prepareAudio() {\n  warmTakes();'],
   ['A.master.connect(A.comp); A.comp.connect(ctx.destination);','A.master.connect(A.comp);'],
   ['A.revOut = gain(0.28, A.fxLevel);','A.revOut = gain(0.28, A.sfx);'],
   ['  installMix(A);','  installMix(A);\n  A.coldMix = createAcoustics(A,G,traceSound);'],
   ['A.fxLevel.gain.setTargetAtTime(prefs.effects / 100, t, 0.025);',
    'A.fxLevel.gain.setTargetAtTime(prefs.effects / 100, t, 0.025);\n  A.fxInternal.gain.setTargetAtTime(prefs.effects / 100, t, 0.025);'],
   ['  node.connect(o.bus || A.sfx);','  node.connect(o.bus === A.master ? A.fxInternal : o.bus || A.sfx);',2],

   ['  const cg = B.g ?', '  A.coldMix.fire(cls,out,pk,o,t0,rate,vol);\n  const cg = B.g ?'],
   ['J(1, 0.03), tg, dst, t0 +','J(1, 0.03), tg*A.coldMix.tail(self,sp,d,o,behind), dst, t0 +'],
   ['  src.start(ctx.currentTime + delay);','  const when=ctx.currentTime+delay;\n  A.coldMix.action(name,src,g,node,o,when);\n  src.start(when);'],
   // NPC footsteps send the attenuated, positioned signal to the room.
   // The local sole stays on the original dry path and low-pass.
   ['  if (o.pos) { const p = panner(o.pos, o.ref || 2.5, o.roll ?? 1.3); g.connect(p); p.connect(A.sfx); }',
    '  if (o.pos) { const p = panner(o.pos, o.ref || 2.5, o.roll ?? 1.3); g.connect(p); p.connect(A.sfx); if(o.rev)p.connect(gain(o.rev,A.revSend)); }'],
   ['  if (o.rev) g.connect(gain(o.rev, A.revSend));','  if (!o.pos && o.rev) g.connect(gain(o.rev, A.revSend));\n  const at=ctx.currentTime+(o.delay||0);\n  A.coldMix.sole(surf,o,s,lp,at);'],
   ['s.start(ctx.currentTime + (o.delay || 0));','s.start(at);'],

   ['  let p = null;\n  if (o.pos) { p = panner(o.pos, o.ref || 8, o.roll ?? 1);',
    "  if(o.sky)node=A.coldMix.tint(node);\n  let p = null;\n  if (o.pos) { p = panner(o.pos, o.ref || 8, o.roll ?? 1);"],
   ['  let cur = voice(A.b[name], 0);','  let cur = voice(A.b[name], 0);\n  const atmosphere=A.coldMix.bed(name,o,g,rate);'],
   ['    name,\n    cover(on) {','    name,atmosphere,\n    cover(on) {'],
   ['rate = Math.max(0.05, r); cur.src.playbackRate','rate = Math.max(0.05, r); atmosphere?.rate(rate); cur.src.playbackRate'],
   ['    stop() { try { g.gain.setTargetAtTime','    stop() { atmosphere?.stop(); try { g.gain.setTargetAtTime']
 ]);
};
