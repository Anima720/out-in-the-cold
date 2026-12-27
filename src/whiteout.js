// One gust drives visibility, optics, exhaust, powder, wind and track
// infill. Never change the level's target fog or the scripted sun.
import { settle } from './winter-kit.js';
import {G,damp,smooth} from './core.js';

const squallWaves=new Set([4,8,11,15,18,22,24,25]);
export function airMass(dt,wind){
  const s=G.survival,station=G.stationBattle;
  const outside=G.state==='play'&&G.lvl!==1&&G.north?.zone!=='pump';
  const t=G.t;
  const pulse=.5+.5*Math.sin(t*.143+.65*Math.sin(t*.338));
  const gust=.85+.34*Math.sin(t*.56)+.24*Math.sin(t*1.46);
  let force=0;
  if(outside){
    if(s){
      const late=s.phase==='combat'&&squallWaves.has(s.wave);
      const peak=s.wave===25?.94:.76;
      force=s.phase==='victory'?0:s.phase==='prepare'?(s.cleared===24?.49:.055):
        (late?peak:.24)*(.31+.69*smooth(pulse*1.21));
      if(s.phase==='combat'&&s.wave>=11&&s.wave<=15)
        force=Math.max(force,s.wave===15?.82+.18*pulse:.34+.43*pulse);
    }else if(station)force=.125+.38*pulse*pulse;
    else if(G.lvl===3)force=.21+.43*pulse;
    else if(G.north)force=G.north.zone==='ridge'?.28*pulse:.097*pulse;
    else force=.21*pulse;
  }
  if(!outside||G.airScene!==(s||station||G.lvl)){
    G.storm=0;G.airScene=s||station||G.lvl;
  }
  const k=G.storm=damp(G.storm,force,.71,dt);
  settle(dt,outside);
  if(s)s.storm=k;
  G.crosswind=outside?wind.x*(G.lvl===3?2.2:1.25)*gust*(1+k*2.08):0;
  return gust;
}
