"""Exercise the private runtime as a client of the Godot wire protocol."""
import socket,struct,json,subprocess,time,sys,secrets,os,collections,zlib
from pathlib import Path
from gd import ROOT,QA
from PIL import Image
name=sys.argv[1] if len(sys.argv)>1 else 'probe'
work=QA/name;work.mkdir(exist_ok=True)
sock=socket.socket()
sock.bind(('127.0.0.1',0));sock.listen(1);sock.settimeout(20)
token=secrets.token_hex(16)
args=[str(ROOT/'Offscreen/electron.exe'),'--wl-token='+token,'--wl-data='+str(work/'Logic'),'--wl-port='+str(sock.getsockname()[1]),'--wl-qa=1','--wl-width=1152','--wl-height=648']
info=subprocess.STARTUPINFO();info.dwFlags|=subprocess.STARTF_USESHOWWINDOW;info.wShowWindow=0
log=(work/'stdio.log').open('wb')
proc=subprocess.Popen(args,cwd=work,env=dict(os.environ,WINTER_QA=str(work)),stdout=log,stderr=subprocess.STDOUT,startupinfo=info,creationflags=subprocess.CREATE_NO_WINDOW)
def send(**obj):sock2.sendall((json.dumps(obj)+'\n').encode('utf8'))
start=time.monotonic();frame=0;scene=None;ui=None;sizes=collections.Counter()
try:
 sock2,addr=sock.accept();sock2.settimeout(40)
 f=sock2.makefile('rb')
 while True:
  head=f.read(12)
  if not head:raise RuntimeError('early EOF')
  n,k,j=struct.unpack('<III',head)
  assert 8<=n<128*1024*1024,(n,k,j)
  m=json.loads(f.read(j));b=f.read(n-j-8)
  sizes[k]+=n
  if k==0:
   print('EVENT',round(time.monotonic()-start,3),m,flush=True)
   if 'token' in m:assert m['token']==token
   if m.get('started'):send(tick=1)
   assert not m.get('error')
  if k==4:
   x,y,w,h,W,H,z=m
   if not ui or ui.size!=(W,H):ui=Image.new('RGBA',(W,H))
   if z:b=zlib.decompress(b)
   ui.paste(Image.frombytes('RGBA',(w,h),b,'raw','BGRA'),(x,y))
  if k==3:
   frame+=1
   assert not m.get('err'),m['err']
   if frame in (1,12,30,32,37,44,65,98,135,171):
    print('FRAME',frame,round(time.monotonic()-start,2),m['stage'],m.get('ck'),m['lock'],[len(v['items']) for v in m['views']],len(b),{x:round(y/2**20,2) for x,y in sizes.items()},flush=True)
    if ui:ui.save(work/('hud'+str(frame)+'.png'))
   if m['views'] and not scene:
    scene=m
    (work/'first.json').write_text(json.dumps(m,ensure_ascii=False,indent=1),encoding='utf8')
   if frame==30:send(diagnostic={'ck':int(sys.argv[2]) if len(sys.argv)>2 else 10,'god':True})
   if frame==46:send(diagnostic={'skip':5})
   if frame==171:
    send(quit=True);break
   time.sleep(.01);send(tick=frame+1)
 f.close();sock2.close()
finally:
 sock.close()
 try:proc.wait(6)
 except:proc.terminate()
 log.close()
 print('RETURN',proc.returncode, (work/'stdio.log').read_text(errors='ignore')[-800:])
print('WIRE PASS')
