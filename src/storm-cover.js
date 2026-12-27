// The exercise borrows the road crew's orange release fittings. Rounds
// still pass through chain link. A shot at the catch or a close blast
// tears one span free, leaving both neighbouring spans tensioned.
import { G, V3, clamp } from './core.js';
import { Builder } from './geom.js';
import { groundY, rayBoxes } from './physics.js';
import { play } from './audio.js';
import { bindSections, section, deform, restoreSection } from './station-sections.js';

export function catchPlates(root,mats){
  const b=new Builder(),half=Math.PI/2;
  for(const wall of G.boxes){
    const bays=wall.bays;
    if(!bays||bays.length<2)continue;
    // One marked weak point per run of fabric, away from the gate hinge.
    const bay=bays[Math.floor((bays.length-1)/2)];
    const {x,z,along}=bay,ry=along?0:half;
    const end=section(b,bay.plate={});
    b.boxC(x,2.272,z,.263,.241,.114,'steel',0x463728,0,ry,0,.012);
    for(const side of [-1,1]){
      const dx=along?0:side*.069,dz=along?side*.069:0;
      b.boxC(x+dx,2.272,z+dz,.213,.165,.029,'catch',0xff6513,0,ry,0);
      b.boxC(x+dx*1.23,2.281,z+dz*1.23,.059,.077,.012,'steel',0x261709,0,ry,0);
    }
    end();
  }
  bindSections(b,b.build({...mats,catch:mats.hazard},root));
}

function burst(p,kind){
  const bag=kind==='sandbag',metal=kind==='fence';
  G.fx?.debrisBurst?.(p,metal?7:17,{mat:metal?'metal':'concrete',color:bag?0xb6a581:undefined,
    speed:bag?2.7:4.3,min:.029,size:metal?.085:bag?.067:.15});
  G.fx?.smoke?.(p,{size:metal?.28:.5,grow:metal?1.14:1.9,life:metal?.74:1.11,
    color:bag?0xbda47c:0x9c9a95,alpha:.48,vy:.87,wind:.53});
  play(metal?'metal':bag?'rustle':'crash',{pos:p,ref:12,vol:.79,rate:metal?.75:bag?.69:1.24});
}

export function breakableCover(add,paths){
  const records=[],damaged=new Set(),originals=[],folds=[];
  let disposed=false,revision=-1;
  const impact=V3(),dir=V3();
  function change(record,move){
    damaged.add(record);deform(record,move);
  }
  function spill(record,center,move){
    const follow=(a,n,x,y,z)=>{
      move(a,n,x,y,z);
      a[n+1]+=groundY(a[n],a[n+2]);
    };
    change(record,follow);
    folds.push({record,center,follow,uneven:true});
  }
  function settle(earth){
    // A shell may have made both the breach and the crater in the same
    // frame. Re-seat loose fabric after the terrain is stamped or refilled.
    const v=earth?.mesh?.geometry.attributes.position.version??-1;
    if(revision===v)return;
    revision=v;
    for(const fold of folds){
      const {record,center,follow}=fold;
      const uneven=earth?.patches?.some(p=>Math.abs(p.x-center.x)<p.rx+1.8&&Math.abs(p.z-center.z)<p.rz+1.8);
      if(uneven||fold.uneven)change(record,follow);
      fold.uneven=uneven;
    }
  }
  function retire(b){
    b.enabled=false;
    // Cover owners cannot keep leaning against a missing face.
    for(const e of G.enemies){
      if(e.spot?.box!==b)continue;
      e.coverT=0;e.repathT=0;e.freeSpot?.();
    }
  }
  function hit(c,amount){
    if(disposed||c.done||!(amount>0))return false;
    c.hp-=amount;
    if(c.hp>0)return true;
    const b=c.box,center=b.min.clone().lerp(b.max,.5);
    retire(b);
    if(c.bag){
      // Strip courses from the top. Loose sacking spills out beside the
      // lower courses instead of hovering over a vanished supporting bag.
      while(c.hp<=0&&c.layers){
        const i=--c.layers;
        spill(c.source.rows[i],center,(a,n,x,y,z)=>{
          a[n]=x+.095*Math.sin(x*2+i);
          a[n+1]=.014+(y-.322*i)*.116+.028*i;
          a[n+2]=z+(i===2?1:i===1?-1:0)*(.45+.146*Math.cos(x*3));
        });
        c.hp+=142;
      }
      const high=c.layers*.322+.036;
      if(c.layers){
        c.box=add(b.min.x,0,b.min.z,b.max.x,high,b.max.z,'soft','sandbag');
        c.box.stormHit=c.hit;
      }else c.done=true;
    }else{
      change(c.source,(a,n,x,y,z,key)=>{
        if(key==='concrete')a[n+1]=Math.min(y,.131+.036*Math.sin(14*x+17*z));
        else a[n+1]=-1.8;
      });
      // The aggregate and torn steel left in the snow can be stepped on.
      add(b.min.x,0,b.min.z,b.max.x,.283,b.max.z,'concrete','rubble');
      c.done=true;
    }
    burst(center,b.tag);paths();
    return true;
  }

  function tear(c){
    if(disposed||c.done)return false;
    const {bay,run}=c;
    c.done=true;
    if(c.pin)c.pin.enabled=false;
    spill(bay,bay,(a,n,x,y,z)=>{
      const axis=bay.along?x:z,v=y/2.42;
      const fold=.66*v+.143*Math.sin(5*axis+1.67*y);
      a[n]=x+(bay.along?0:fold);
      a[n+1]=.043+.025*Math.sin(6*axis)+.037*v;
      a[n+2]=z+(bay.along?fold:0);
    });
    if(bay.plate)change(bay.plate,(a,n)=>{a[n+1]=-1.8;});
    // Split the old continuous collider only when the first span opens.
    // Keep each narrow upright at the edge of the opening.
    if(run.box.enabled){
      retire(run.box);
      for(const item of run.spans){
        const {x,z,lo,hi,along}=item.bay;
        item.box=along?add(lo,0,z-.05,hi,2.42,z+.05,'metal','fence'):
          add(x-.05,0,lo,x+.05,2.42,hi,'metal','fence');
      }
    }
    retire(c.box);
    for(const u of [bay.lo,bay.hi]){
      if(run.post.has(u))continue;
      const x=bay.along?u:bay.x,z=bay.along?bay.z:u;
      add(x-.044,0,z-.044,x+.044,2.42,z+.044,'metal','fence');
      run.post.add(u);
    }
    burst(V3(bay.x,1.25,bay.z),'fence');paths();
    return true;
  }

  for(const b of G.boxes){
    if(b.section){
      const bag=b.tag==='sandbag';
      const c={bag,box:b,source:b.section,hp:bag?142:688,layers:3};
      c.hit=amount=>hit(c,amount);
      b.stormHit=c.hit;records.push(c);originals.push(b);
    }
    if(!b.bays)continue;
    const run={box:b,spans:[],post:new Set()};
    originals.push(b);
    for(const bay of b.bays){
      const c={bay,run,hp:76};
      if(bay.plate){
        const hx=bay.along?.131:.086,hz=bay.along?.086:.131;
        c.pin=add(bay.x-hx,2.15,bay.z-hz,bay.x+hx,2.393,bay.z+hz,'metal','tension');
        c.pin.stormHit=dmg=>dmg>0&&(c.hp-=dmg)<=0&&tear(c);
      }
      run.spans.push(c);records.push(c);
    }
  }
  function blast(p,size){
    if(disposed)return;
    for(const c of records){
      if(c.done)continue;
      const bay=c.bay;
      const reach=bay?1.72*size+.55:2.89*size+.74;
      if(bay){
        if(Math.abs(p.x-bay.x)>reach+1.5||Math.abs(p.z-bay.z)>reach+1.5)continue;
        impact.set(bay.along?clamp(p.x,bay.lo,bay.hi):bay.x,clamp(p.y,.23,2.4),
          bay.along?bay.z:clamp(p.z,bay.lo,bay.hi));
      }else impact.copy(p).clamp(c.box.min,c.box.max);
      const dist=dir.subVectors(impact,p).length();
      if(dist>=reach)continue;
      const block=dist>.07&&rayBoxes(p,dir.normalize(),dist-.04);
      if(block&&block.box!==c.box&&block.box!==c.pin)continue;
      if(bay)tear(c);
      else hit(c,(c.bag?496:766)*size*(1-dist/reach)**1.41);
    }
  }
  function dispose(){
    disposed=true;
    for(const record of damaged)restoreSection(record);
    for(const b of originals){b.enabled=true;delete b.stormHit;}
    damaged.clear();
  }
  return {blast,settle,dispose};
}
