// Enabled solely by --qa builds. Never included in a player package.
(()=>{
let last='';let probe=null;
window.winterQA=o=>{
 try{
 if(o.time!=null)window.__cineFree=!!o.time;
 if(o.quality&&__G.renderQuality!==o.quality)__profile.setQuality(o.quality);
 if(o.ck!=null)__begin(o.ck,o.step);
 if(o.movie)__G.replayFilm(o.movie);
 if(o.pressure){
  const s=__G.survival,n=o.pressure;
  if(!s||s.phase!=='prepare'||n<1||n>25||!__P.god)throw Error('Invalid stress start');
  s.cleared=s.wave=n-1;s.plan=window.winterStressPlan(n);
  __P.pos.set(.13,4.3,-4.02);__P.pitch=-.22;__P.yaw=.11;
  s.timer=0;
 }
 if(o.skip)__sim(o.skip,o.interval||1/60);
 if(o.select)document.querySelector(o.select).click();
 if(o.god!=null)__P.god=o.god;
 if(o.freeze!=null)window.__freeze=o.freeze;
 last=o.id||'';
 }catch(e){probe=String(e.stack).slice(0,900);last='failed';console.error(probe)}
};
window.winterInspect=()=>({last,probe,lines:window.__voLoaded,errors:window.__errors?.length||0,
 activeUnits:__G.survival?.live.size||0,actors:__G.humans.length,shots:__G.stats.shots,mag:__P.mag,foes:__G.enemies.length,crew:__G.mates.length,yaw:__P.yaw,pitch:__P.pitch,
 active:document.activeElement?.className,top:document.querySelector('section.panel.open')?.id,quality:__G.renderQuality,
 logo:[...document.querySelectorAll('.m-nav button')].map(b=>[b.innerText,b.offsetLeft,b.offsetTop,b.getBoundingClientRect().x,b.getBoundingClientRect().y]),
 devices:window.__A?.ctx?.state, ui:[innerWidth,innerHeight],simTime:__G.t,photo:!!__G.photo,dk:__D?.rt
 });
})();
