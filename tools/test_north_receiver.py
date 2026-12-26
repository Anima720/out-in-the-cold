"""Play the northern instruments with native keys, including two distinct bearings."""
import os
from qa_browser import game,frame
from runtime import SHOTS
from test_north import HELPERS

with game(1120,630,'q=low') as (pg,ev):
    pg.set_default_timeout(50000)
    large=bool(os.environ.get('LARGE_CAPTIONS'))
    if large:
        ev('''()=>{const slider=document.querySelector('[data-pref=captions]');
          slider.value='140';slider.dispatchEvent(new Event('input',{bubbles:true}));}''')
        assert ev("localStorage.tiema_captions==='140'")
    ev(HELPERS)
    print('WebGL',ev('''()=>{const gl=__G.renderer.getContext(),info=gl.getExtension("WEBGL_debug_renderer_info");
      return info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)}'''),flush=True)
    ev("""window.receiverState=()=>{
      const k=__WP.cam.getObjectByName('night-shift-kit'), n=__G.north, hand=k.getObjectByName('field-receiver'),
      left=k.getObjectByName('receiver-bail'),right=k.getObjectByName('receiver-tuner'),
      needle=k.getObjectByName('receiver-needle');
      const tuner=__G.scene.getObjectByName('survey-tuner-'+n?.survey);
      const wrist=right?.getObjectByName('receiverR-sleeve');
      return {phase:n?.phase,visible:k.visible,case:!!hand?.visible,
        roll:tuner?.rotation.z, wrist:wrist?.getWorldPosition(new __THREE.Vector3()).toArray(),
        lamp:k.getObjectByName('lamp17').visible,wrench:k.getObjectByName('foreman-tool').visible,
        beam:__G.scene.getObjectByName('hand-lamp').intensity,
        left:left?.position.toArray(),right:right?.position.toArray(),rightRoll:right?.rotation.z,
        needle:needle?.rotation.z,bearing:n?.bearing*180/Math.PI,freq:n?.freq,tx:n?.transmit,
        orientation:__P.yaw,scope:__WP.attm.scope.visible};
    };void 0""")

    def snap(label):
        if large: label='large_'+label
        frame(pg)
        pg.screenshot(path=str(SHOTS/f'receiver_{label}.png'))
        state=ev('receiverState()')
        if state['case']:
            state['covered']=ev('''()=>{
              const m=__WP.cam.getObjectByName('field-receiver').children.find(o=>o.material?.emissiveMap);
              const box=new __THREE.Box3(),p=new __THREE.Vector3();
              for(let i=0;i<4;i++){
                p.fromBufferAttribute(m.geometry.attributes.position,i).applyMatrix4(m.matrixWorld).project(__WP.cam);
                p.x=(p.x+1)*innerWidth/2;p.y=(1-p.y)*innerHeight/2;box.expandByPoint(p);
              }
              const w=box.max.x-box.min.x,h=box.max.y-box.min.y;
              const labels=document.querySelectorAll('.north-gauge:not([hidden]),.prompt.on,.sub.on,.hold.on');
              let area=0;
              for(const el of labels){
                const b=el.getBoundingClientRect();
                area+=Math.max(0,Math.min(b.right,box.max.x)-Math.max(b.left,box.min.x))*
                      Math.max(0,Math.min(b.bottom,box.max.y)-Math.max(b.top,box.min.y));
              }
              return area/(w*h);
            }''')
            assert state['covered']<.015,(label,state)
        print(label,{k:round(v,4) if type(v) is float else v for k,v in state.items()
                     if k in ('phase','case','covered','wrench','lamp','bearing','freq','tx','rightRoll','needle','scope')},flush=True)

    def begin(step):
        ev("step=>{__begin(8,step);__sim(.64)}",step)
        frame(pg)

    def tap(key, seconds=.12):
        pg.keyboard.down(key)
        ev('t=>__sim(t)',seconds)
        pg.keyboard.up(key)
        ev('__sim(.02)')

    def station(kind):
        state=ev('receiverState()')
        assert state['visible'] and state['case'] and not any(state[k] for k in ('wrench','lamp','beam','scope')),state
        value=state['tx'] if kind=='key' else state['freq']/100 if kind=='tune' else (state['bearing']+10)/150
        assert abs(state['needle']-1.08*(1-2*value)) < .0001,state
        if kind!='key':
            assert abs(state['rightRoll']-.62*(1-2*value)) < .0001,state
        if kind=='scan':
            assert abs(state['roll']-state['rightRoll']) < .0001,state
        return state

    def observe(i,direction,angle):
        tap('f')
        ev('__sim(.35)')
        start=station('scan')
        snap(f'scan{i}_entry')
        pg.keyboard.down(direction)
        ev('__sim(.36)')
        mid=station('scan')
        assert abs(start['rightRoll']-mid['rightRoll'])>.05,(start,mid)
        assert sum((a-b)**2 for a,b in zip(start['wrist'],mid['wrist'])) > .00004,mid
        ev("""angle=>{for(let i=0;i<200&&Math.abs(__G.north.bearing*180/Math.PI-angle)>.67;i++)__sim(.032)}""",angle)
        pg.keyboard.up(direction)
        ev('__sim(.25)')
        stop=station('scan')
        assert abs(stop['bearing']-angle)<1,stop
        snap(f'scan{i}_locked')
        pg.keyboard.down('f')
        ev('__sim(.53)')
        key=station('scan')
        assert stop['rightRoll']==key['rightRoll'] and key['right'][2]<stop['right'][2]-.006,key
        snap(f'scan{i}_record')
        ev('__sim(.7)')
        pg.keyboard.up('f')
        ev('__sim(.45)')
        s=ev('receiverState()')
        assert s['phase']==('surveyB' if i==1 else 'mast') and not s['case'] and s['wrench'] and s['lamp'],s


    begin('ridge2')
    ev("walkTo(0,-4);walkTo(1.83,-8.25);walkTo(7.3,-19);walkTo(8.8,-25.52)")
    observe(1,'d',52.5)
    ev("walkTo(7.3,-33);walkTo(-3.1,-47);walkTo(-9.2,-57);walkTo(-9.53,-61.48)")
    observe(2,'a',68.1)
    hands=ev("__hstats.filter(o=>o.tag?.startsWith('receiver')).map(o=>[o.tag,o.pen,o.push])")
    print('hand contact',hands,flush=True)
    assert len(hands)==2 and all(h[1]<1.5 and h[2]<.003 for h in hands),hands

    begin('escort1')
    ev("""walkTo(-5.77,-3.1);walkTo(-2.94,-3.37);walkTo(-3,-13);
          walkTo(-3.34,-21.5);walkTo(.12,-27);walkTo(.13,-38.5);walkTo(.9,-40.45);__sim(12,1/30)""")
    tap('f',1.51)
    initial=station('tune')
    snap('tune')
    assert ev('__G.north.tuning')
    pg.keyboard.down('Tab')
    ev('__sim(.2)')
    assert ev("!receiverState().visible && __G.north.panel==='book'")
    pg.keyboard.up('Tab')
    ev('__sim(.2)')
    station('tune')
    tap('ArrowRight',1.74)
    final=station('tune')
    assert abs(initial['orientation']-final['orientation'])<.0001 and abs(81-final['freq'])<2,final
    snap('station')
    # Walking out of earshot while reporting must release both the key and UI.
    pg.keyboard.down('f')
    ev('__sim(.2);walkTo(.13,-36)')
    pg.keyboard.up('f')
    ev('__sim(.48)')
    assert ev("!__G.north.tuning&&!__G.north.key&&!__G.north.hold&&receiverState().wrench&&!receiverState().case")
    outside=ev('__P.yaw')
    tap('ArrowLeft',.2)
    assert abs(ev('__P.yaw')-outside)>.1
    ev('walkTo(.9,-40.45);__sim(.47)')
    assert abs(station('tune')['freq']-final['freq'])<.001
    tap('f',1.57)
    assert ev("!__G.north.tuning && __G.north.phase==='accepted'")

    begin('radio2')
    ev('walkTo(-6.32,-191.5)')
    tap('f',.4)
    up=station('key')
    tap('b',.09)
    down=station('key')
    assert down['right'][2]<up['right'][2]-.004,(up,down)
    snap('reply')
    for _ in range(2):
        ev('__sim(.3)')
        tap('b')
    ev('__sim(.5)')
    pg.keyboard.down('f')
    ev('__sim(1.13)')
    progress=station('key')
    assert progress['phase']=='transmit' and .4<progress['tx']<.6,progress
    snap('transmit')
    pg.set_viewport_size({'width':640,'height':360})
    snap('transmit_small')
    pg.set_viewport_size({'width':480,'height':270})
    snap('transmit_minimum')
    pg.set_viewport_size({'width':1120,'height':630})
    pg.keyboard.up('f')

    begin('locker')
    s=ev('receiverState()')
    assert s['lamp'] and s['wrench'] and not s['case'] and s['beam']>0,s
    ev('walkTo(3.5,-29);walkTo(-7.4,-28.9)')
    tap('b',.077)
    assert ev('__G.north.strike>0 && __G.north.knocks===1')
    snap('knock')
    begin('ridge1')
    ev("walkTo(0,-4);walkTo(1.83,-8.25);walkTo(7.3,-19);walkTo(8.8,-25.52)")
    tap('f',.42)
    station('scan')
    pg.set_viewport_size({'width':720,'height':540})
    snap('narrow')
    pg.set_viewport_size({'width':480,'height':270})
    snap('minimum')
    pg.keyboard.down('d')
    ev('''()=>{for(let i=0;i<180&&Math.abs(__G.north.bearing*180/Math.PI-52.5)>.67;i++)__sim(.032)}''')
    pg.keyboard.up('d')
    pg.keyboard.down('f')
    ev('__sim(.42)')
    snap('minimum_hold')
    pg.keyboard.up('f')
    pg.set_viewport_size({'width':960,'height':540})
    ev("""__begin(4);__sim(1.1);__wpn.giveWeapon('ak',30,90,{optic:'x2',under:'gl'});
        __sim(.97);__input.rmb=true;__sim(.62)""")
    snap('x2')
    assert ev("""()=>{const s=receiverState();return !s.visible&&!s.case&&!s.beam&&s.scope&&Math.abs(__G.camera.fov-31)<.2}""")
    # Render the actual 2x weapon pass over a green sentinel. Four corners of
    # the pupil stay transparent while four points on the bezel remain solid.
    optics=ev('''()=>{
      const T=__THREE,r=__G.renderer,w=__WP,target=new T.WebGLRenderTarget(320,180);
      const prev=r.getRenderTarget(),color=r.getClearColor(new T.Color()),alpha=r.getClearAlpha();
      const pixels=new Uint8Array(320*180*4);
      function green(x,y){const i=4*((90+y)*320+160+x);
        return pixels[i]<2&&pixels[i+1]>253&&pixels[i+2]<2;}
      try{
        r.setRenderTarget(target);r.setClearColor(0x00ff00,1);r.clear();r.render(w.scene,w.cam);
        r.readRenderTargetPixels(target,0,0,320,180,pixels);
        return [[-21,18],[21,-18],[-21,-18],[21,18]].every(([x,y])=>green(x,y))&&
          [[-68,0],[68,0],[0,68],[0,-68]].every(([x,y])=>!green(x,y));
      }finally{r.setRenderTarget(prev);r.setClearColor(color,alpha);target.dispose();}
    }''')
    assert optics,'2x lens blocked or bezel missing'
print('PASS both bearings, radio tuning, transmission, restored tools, x2')
