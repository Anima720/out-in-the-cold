"""Isolated art review of the R2 animation with the native Godot viewport.
Run via Tools/rehearse.py after bundling with --qa.
"""
import json,sys
from qa_browser import frame, game
from runtime import SHOTS
modes={
    'mine':(10,7.8,[('m4','reddot'),('pistol','iron'),('ak12','holo')]),
    'snow':(4,2.2,[('ak','holo'),('m4','reddot'),('ak12','x2'),('pkm','iron'),('smg','iron'),('saiga','iron'),('svd','pso'),('rpg','iron'),('pistol','iron')])
}
opts=sys.argv[1:]
q=next((k for k in opts if k in ('high','medium','low')),'medium')
pick=[k for k in opts if k in modes] or list(modes)
w,h=(1920,1080) if 'full' in opts else (1440,810)
records=[]
with game(w,h,'q='+q+'&adaptive=0&profile=1&god=1') as (pg,ev):
    def shot(s):
        frame(pg,5)
        r=pg.rpc(report=True)
        v=next((v for v in r['views'] if v['kind']=='hands'),None)
        state=ev('({key:__WP.cur,ads:__WP.adsT,weapon:__WP.m?.optic,check:__WP.checkT,reload:__WP.reloadT,duration:__WP.reloadDur,count:__WP.ammo,stage:__G.lvl})')
        png=s+'.png'
        pg.screenshot(path=png)
        print(s,state,'tris',r.get('triangles'),flush=True)
        records.append(dict(frame=s,state=state,hands=v,triangles=r.get('triangles'),calls=r.get('calls')))
        (SHOTS/'views.json').write_text(json.dumps(records,ensure_ascii=False,indent=2),'utf8')
        assert v is not None or state['key']=='svd' and state['ads']>.98
    for level in pick:
        k,skip,keys=modes[level]
        ev('__begin('+str(k)+')')
        frame(pg,4)
        ev('__sim('+str(skip)+',.025)')
        frame(pg,5)
        if k==4:ev('__P.pos.set(.2,.15,-3.6);__P.yaw=0;__P.pitch=.025;__sim(.3)')
        if 'start' in opts:shot(level+'_start')
        for key,optic in keys:
            if any(n.startswith('key-') for n in opts) and ('key-'+key) not in opts:continue
            name=level+'_'+key+'_'+optic
            ev('__input.rmb=false;__wpn.giveWeapon('+json.dumps(key)+',undefined,undefined,{optic:'+json.dumps(optic)+',under:null});__sim(.95,.02)')
            shot(name+'_rest')
            if 'fast' in opts:continue
            ev('__input.rmb=true;__sim(.69,.02)')
            shot(name+'_ads')
            ev('__input.rmb=false;__sim(.62,.02);__input.pressed.add("KeyI");__sim(.91,.02)')
            shot(name+'_inspect')
            ev('__sim(3.6,.025);__WP.ammo=0;__input.pressed.add("KeyR");__sim(.066,.016)')
            D=ev('__WP.reloadDur')
            times=[.18,.3,.45,.57,.7,.82] if 'timeline' in opts else [.34,.58]
            if 'pistol-arc' in opts and key=='pistol':times=[.10,.13,.15,.16,.19,.48,.50,.51,.524,.539,.56,.60,.66]
            t0=.066
            for t in times:
                if 'pistol-arc' in opts and key=='pistol':ev('__sim('+str(D*t)+'-__WP.reloadT,.003)')
                else:ev('__sim('+str(D*t-t0)+',.016)')
                t0=D*t
                shot(name+'_reload_'+str(round(t*100)))
            ev('__sim('+str(D*(1-times[-1])+.7)+',.02)')
            assert ev('__WP.reloadT<0')
            if 'fire' in opts:
                ev('__input.lmb=__input.lmbPressed=true;__sim(1/60);__input.lmb=false;')
                shot(name+'_fire')
                ev('__sim(1,.02)')

