"""Check shipped audio, sample the live stereo mixer and change chapters during decode.
Run after node build.mjs. Pass --all to decode every packed clip.
"""
import sys
from qa_browser import game
with game(576,324,'q=low&god=1') as (page,ev):
    ev('__begin(7); __sim(.25)')
    page.wait_for_function("__A.ctx.state==='running' && __A.voFiles.P5_GRIN_15")
    ev('__sim(2.25)')
    page.wait_for_function('__A.speaking?.src')
    voice=ev("""()=>{const h=__A.speaking; return [h.id,h.emitter===__D.grinch.h,h.distance,h.radio,h.blocked,__D.cur.id]}""")
    print('wake',voice)
    assert voice[0]==voice[5]=='P5_GRIN_15' and voice[1] and voice[2]>0 and not voice[3],voice
    ev("__A.stopVoice();__D.cur=null;__D.q.length=0")
    # The same signal at equal input level goes through the actual speech
    # bus and output fader. No sound reaches the computer's speakers.
    result=ev("""async()=>{
      const A=__A,c=A.ctx,V=__THREE.Vector3;
      const pause=ms=>new Promise(r=>setTimeout(r,ms));
      const tone=c.createBuffer(1,c.sampleRate*30,c.sampleRate),channel=tone.getChannelData(0);
      for(let i=0;i<channel.length;i++)channel[i]=.045*Math.sin(2*Math.PI*740*i/c.sampleRate);
      A.voBuf.test=tone;
      const split=c.createChannelSplitter(2);A.voLevel.connect(split);
      const meters=[0,1].map(i=>{const a=c.createAnalyser();a.fftSize=2048;split.connect(a,i);return a;});
      const data=new Float32Array(2048);
      const rms=a=>{a.getFloatTimeDomainData(data);return Math.sqrt(data.reduce((sum,x)=>sum+x*x,0)/data.length)};
      const base=__P.eye.clone(),p=base.clone();
      // A temporarily clear lane separates the distance, wall and pan measurements.
      const old=__G.boxes;__G.boxes=[];
      __sim(.02);
      const forward=__G.camera.getWorldDirection(new V());forward.y=0;forward.normalize();
      const side=new V(-forward.z,0,forward.x);
      A.testVoice('test',false,p);
      const sample=async(x,z)=>{
        p.copy(base).addScaledVector(side,x).addScaledVector(forward,-z);
        await pause(165);__sim(.025);
        await pause(320);
        const h=A.speaking,L=rms(meters[0]),R=rms(meters[1]);
        return {out:Math.hypot(L,R),L,R,range:h.distance,vol:h.attenuation,wall:h.blocked,hz:h.filter?.frequency.value};
      };
      const near=await sample(0,-1),mid=await sample(0,-6),far=await sample(0,-24);
      const left=await sample(-5,-1),right=await sample(5,-1);
      // Turn a stationary speaker away without moving the listener.
      const actor={pos:base.clone().addScaledVector(forward,6),aim:forward.clone().negate()};
      actor.pos.y-=1.58;
      A.testVoice('test',false,actor);
      const toward=await sample(0,-6);
      actor.aim.negate();
      const away=await sample(0,-6);
      A.testVoice('test',false,p);
      const barrier=base.clone().addScaledVector(forward,3.5);
      __G.boxes=[{enabled:true,min:barrier.clone().addScalar(-.55),max:barrier.clone().addScalar(.55)}];
      const wall=await sample(0,-6);
      A.testVoice('test',true,p);
      const radio1=await sample(0,-1),radio2=await sample(0,-50);
      const cut=A.voiceGap.gain.value;
      A.voLevel.gain.setValueAtTime(0,c.currentTime);
      const muted=await sample(0,-3);
      A.voLevel.gain.setValueAtTime(1,c.currentTime);
      A.stopVoice();A.voLevel.disconnect(split);__G.boxes=old;delete A.voBuf.test;
      await pause(1150);
      const release=A.voiceGap.gain.value;
      // Two soldiers exchange calls. Keep a given speaker's voice stable
      // even after another actor has intervened and a sound was cancelled.
      __begin(4);__sim(.08);A.stopVoice();
      const a=base.clone(),b=base.clone(),cast=[];
      for(const source of [a,b,a]){
        __G.bark('RU_01',source,true);
        cast.push(A.shout?.id);A.stopVoice();
      }
      A.testVoice('E_SAND_02',false);
      __begin(20);__sim(.05);await pause(150);
      return {near,mid,far,wall,left,right,toward,away,radio1,radio2,muted,cut,release,cast,active:A.speaking?.id};
    }""")
    for k,v in result.items():
        print(k,{name:round(x,4) if isinstance(x,float) else x for name,x in v.items()} if isinstance(v,dict) else v)
    a,b,c,w,l,r,i,j,m=(result[n] for n in ['near','mid','far','wall','left','right','radio1','radio2','muted'])
    assert a['out']>b['out']*1.2>c['out']*2>0
    assert l['L']>l['R']*1.8 and r['R']>r['L']*1.8
    toward,away=result['toward'],result['away']
    assert abs(toward['vol']-away['vol'])<.01 and away['hz']<toward['hz']*.75
    assert not b['wall'] and w['wall'] and w['out']<b['out']*.8 and w['hz']<b['hz']*.5
    assert i['vol']==j['vol']==1 and .96<i['out']/j['out']<1.04 and m['out']<.0001
    assert result.get('active')!='E_SAND_02'
    assert result['cut']<-3 and abs(result['release'])<.1
    x,y,z=result['cast']
    assert x and y and x==z and x!=y,result['cast']
    if '--all' in sys.argv:
        ok=ev("""async()=>{
          const A=__A,keys=Object.keys(A.voFiles),errors=[];
          for(const id of keys){
            const b=await A.preloadVoice(id);
            if(!b||!b.duration||Math.abs(b.duration-A.voTimes[id])>.08){errors.push(id);continue}
            const wave=b.getChannelData(0);let energy=0,peak=0;
            for(let i=0;i<wave.length;i++){const v=wave[i];energy+=v*v;peak=Math.max(peak,Math.abs(v))}
            if(!(peak>.025&&peak<1.05&&energy/wave.length>.00001))errors.push([id,peak,energy/wave.length]);
          }
          return [keys.length,errors,A.recentVO.size,A.pendingVO.size]
        }""")
        print('bank',ok)
        assert ok[0]>=210 and not ok[1] and ok[2]<=20 and not ok[3],ok
    print('PASS speech emitters, attenuation, orientation, occlusion, radio, mute and cancellation')
