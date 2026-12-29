"""Render the original field and release fixtures using the Godot QA camera."""
import ast,json,sys
from qa_browser import frame,game
from runtime import SHOTS,ROOT
def setup(name):
    tree=ast.parse((ROOT/'tools'/name).read_text('utf8'))
    return next(ast.literal_eval(x.value) for x in tree.body if isinstance(x,ast.Assign) and getattr(x.targets[0],'id',None)=='SETUP')
held=setup('test_field_models.py').replace('h.pos.set(-.19,','h.invuln=true;h.pos.set(-.19,')
dropped=setup('capture_loose_arms.py').replace('window.__lens','window.fieldLens')
options=[('m4','rifle','reddot',None),('ak12','rifle','holo','gl'),('ak','rifle','x2',None),('smg','smg','iron',None),('saiga','shotgun','reddot',None),('pkm','pkm',None,None),('svd','dmr','pso',None),('rpg','rpg',None,None),('pistol','rifle',None,None)]
opts=sys.argv[1:]
w,h=(1920,1080) if 'full' in opts else (1440,810)
records=[]
with game(w,h,'q=medium&adaptive=0&god=1') as (pg,ev):
    pg.add_style_tag(content='#ui,#hud,.aim,.vignette{visibility:hidden !important}')
    ev('()=>{let s=22991;Math.random=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296}}')
    def shot(name,stats):
        frame(pg,4)
        r=pg.rpc(report=True)
        pg.screenshot(path=name+'.png')
        print(name,stats.get('id') or stats.get('contact'),flush=True)
        records.append(dict(frame=name,state=stats,triangles=r.get('triangles'),equipment=r.get('equipment')))
        (SHOTS/'field.json').write_text(json.dumps(records,ensure_ascii=False,indent=2),'utf8')
        return r['equipment']
    ev('()=>{'+held+'}')
    frame(pg,4)
    for key,kind,optic,under in options:
        if 'fast' in opts and key not in ('m4','ak12','ak','pistol'):continue
        d=ev('arg=>holdItem(arg)',[key,kind,optic,under])
        assert d and d['R']<.022 and d['L']<.036 and d['muzzle']<.0001,d
        assert d['id'] in shot('held_'+key,d)
    ev('()=>{window.fieldLens=null;'+dropped+'}')
    frame(pg,5)
    def focus(name,r,side=.47,z=.03,pistol=False):
        ev('a=>__aimDrop(a)',[r,side,z,pistol])
        frame(pg,3)
        d=ev('__stats()')
        shot(name,d)
        for c in ('contact','pistolContact'):
            if d.get(c):assert -.001 < d[c]['gap'] < .011,d[c]
        return d
    ev("__drop('ak12','rifle',true);__sim(.87)")
    a=focus('drop_ak12',1.14)
    ev('__testMan.pos.z+=.72;__sim(.23);__testMan.die(null,2,0);__sim(1.55)')
    b=focus('drop_pistol',.74,.42,-.12,True)
    assert a['primary']['matrix']==b['primary']['matrix']
    ev('__P.pos.copy(__testMan.loosePrimary.point);__P.pos.z+=.93;__P.pos.y=1.45;__sim(.22)')
    c=focus('pick_ak12',1.21,.25,0)
    assert 'AK-12' in (c.get('prompt') or ''),c
    ev('__exchange()')
    d=focus('pick_m4',1.21,.25,0)
    assert d['slot']=='ak12' and d['key']=='m4' and d['loot'][0]=='m4',d
    ev('__exchange()')
    e=focus('pick_return',1.21,.25,0)
    assert e['slot']=='m4' and e['key']=='ak12' and e['ammo']==c['ammo'],e
    if 'fast' not in opts:
        for key,kind in [('pkm','pkm'),('svd','dmr'),('rpg','rpg'),('smg','smg')]:
            ev(f"__drop('{key}','{kind}',true);__sim(.78)")
            focus('drop_'+key,1.47,.59,.08)

