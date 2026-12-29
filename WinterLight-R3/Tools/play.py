import sys,os,json
from gd import gd,ROOT,QA
def play(tag,steps,dims='1152x648',time=160,exe=None,profile=None,opts=None,vsync=False):
 p=QA/(tag+'.json')
 p.write_text(json.dumps(steps,ensure_ascii=False),encoding='utf-8')
 args=['--resolution',dims]+([] if vsync else ['--disable-vsync'])+['--script',str(ROOT/'Tools/verify.gd')]+(opts or [])+['--',str(p)]
 return gd(tag,args,time,exe,profile)
def diag(**kw):return {'send':{'diagnostic':kw}}
def simple(ck):
 return [{'after':20,'save':'menu.jpg'},dict(diag(ck=ck,god=True),after=4),{'after':20,'save':'start.jpg','dump':'data.json'},dict(diag(skip=5),after=10),{'after':80,'save':'view.png','dump':'second.json'},{'after':60,'save':'now.jpg'},{'after':10,'quit':True}]
if __name__=='__main__':sys.exit(play(sys.argv[1],simple(int(sys.argv[2])),sys.argv[3] if len(sys.argv)>3 else '1152x648'))

