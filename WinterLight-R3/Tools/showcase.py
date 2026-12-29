"""Build a fully offline R2/R3 comparison from unmodified Godot frames and matched WAVs.
Only named captures enter the file. Never include a profile, dump or debug log.
"""
from pathlib import Path
import json,hashlib,base64,wave,sys,argparse
from io import BytesIO
from PIL import Image
import numpy as np
from compare import same
from gd import ROOT,QA
DEST=ROOT/'Build/雪线之光-R3-声画对照.html'
SCENES=[
 ('lamp','留灯人','十四号信号房','拖到门廊两侧，看看灯罩、檐冰、柴垛和雪里的脚印。剧情断电时，新增门灯和玻璃投光会随原有电路熄灭。'),
 ('mine','主线 · 坍塌','矿井深处','顶棚的管线通过钢箍固定在横梁上。看左侧潮湿岩壁的铁锈、水光，以及右侧电箱和有重量感的下垂电缆。'),
 ('desk','主线 · 坍塌','夜班调度室','留意台灯下的杯口、尺子和眼镜。收录电报、取走笔记本后，对应的桌面阴影也会消失。'),
 ('outpost','主线 · 最后阵地','结霜的玻璃','窗框边缘的针状冰晶随各自的玻璃碎裂。视野中央留出观察区域。'),
 ('rail','主线 · 铁路','雪线上的铁轨','两列轨枕之间可以看到压板、扣件和磨亮的轨面。路基边缘混入了碎石和风吹过的积雪。'),
 ('approach','主线 · 终点','雷达站南门','顺着压实的车辙看向前门。两旁的枯枝、雪标和贴坡积雪为入口标出距离。'),
 ('defend','长夜守望','北坡的信号','对照山脊上的通信塔与红色航标，再看近处灯柱的接线盒、检查站基础和灌木。'),
 ('train','主线 · 列车','列车追击','车厢上可以同时看见小队成员的背负、袖口和手里的装备。'),
 ('cage','主线 · 矿道','值班室外','抬头看跨过值班室的管道，再看轨道与枕木的连接。门口保留原来的通行空间。'),
 ('truck','主线 · 冰河','冰河车队','低机位查看货车的前格栅、轮胎和车灯在冰面的投影。'),
 ('river','主线 · 冰河','峡谷穿行','可比较车上视角的双手、装备、冰面反射与沿岸冷暖光。'),
 ('rescue','尾声','救援机舱','看橙色制服的衣领和安全带、耳机支架，以及机舱内的眼神与肤色。')]
PEOPLE=[
 ('grinch-grip','列车 · 近景','双手与护木','观察指节的弯曲方向、虎口、腕带和袖口。前手随支撑点改变握法，后手随装备保持贴合。'),
 ('talk0','留灯人 · 对话','安雅的通话','台词仍驱动原有口型，面颊和下唇也会响应发音。注意耳机旁抬起的手指、衣领和头盔边缘。'),
 ('grinch-back','列车 · 背面','背包与肩带','观察包具的固定点、束带、肩上的边线和上臂轮廓。'),
 ('ru1','雪原 · 近景','覆雪的头盔','比较护目装备、面罩织物和眼眶阴影。'),
 ('jg','雪原 · 近景','护目镜与领口','可以观察眼部遮挡、护目镜表面随视角变化的反射和颈部的衣料。'),
 ('anya','留灯人 · 近景','检修工的头灯','从近处检查轮廓和眼睛的反光，再看制服的开口和安全帽的支架。')]
GEAR=[
 ('snow_m4_reddot_reload_58','动作 · 换弹','换弹定格','查看弹匣、机匣边缘刻印、手套的掌部补片和腕带。画面停在原动作进度的 58%。'),
 ('snow_ak12_x2_ads','瞄具 · 2 倍','镜圈与视野','比较侧旋钮、镜片边缘与通光区域。新版把旋钮移出有效视野，瞄准中心沿用原作投影。'),
 ('drop_ak12','地面 · 掉落','遗落在车厢','贴近木地板查看掉落装备的外形、接触点、附属件与表面材质。'),
 ('held_m4','队友 · 持枪','队友的装备','同一支装备交给队友后，观察握持、瞄具轮廓和标记的清晰度。'),
 ('mine_m4_reddot_reload_58','矿道 · 换弹','井下的金属','相同动作放在冷暖混合光下，对比漆面磨损、镀膜和手套的粗糙度。'),
 ('snow_ak12_x2_inspect','动作 · 检视','近距离检视','观察装备侧面的棱角、紧固件和金属表面的光泽变化。')]
SOUND=[
 ('combat','任务复演','列车交火','train','12 秒内两版都有 40 次射击和 3 句对白。注意喊话与密集枪声重叠时的层次。'),
 ('ride','任务复演','罐笼升井','mine','先听三次铃响，然后听绷索、导轮和电机起步。24 秒里保留了原来的四句对白和触发时点。'),
 ('weapons','场景试音','近枪与换弹','snow_m4_reddot_reload_58','同一组声音依次在室外、房间和隧道复演。注意起音、金属部件的回落和早期反射。'),
 ('environment','场景试音','风声与脚步','lamp','雪地风声逐渐增强，随后进屋，听脚下材质改变和提升机的起步、制动。'),
 ('distance','空间试音','距离与遮挡','defend','按左近、右中、左远、左近隔墙的顺序播放。戴耳机会更容易分辨方位和遮挡。'),
 ('passage','空间试音','掠过与远近','rail','两次掠过方向相反，最后一次脆响位于近旁。按 1 和 2 可以换版本重听。')]

def read(p):return json.loads(p.read_text(encoding='utf8'))
def image(path):
 raw=path.read_bytes()
 with Image.open(BytesIO(raw)) as src:
  assert src.format in ('JPEG','PNG') and src.width*9==src.height*16
  size=(src.width,src.height)
  mime=src.format.lower()
  src.verify()
 return 'data:image/'+mime+';base64,'+base64.b64encode(raw).decode(),size
def sound(folder,row):
 k,a,title,photo,copy=row
 waves=[];points=[];timing=None
 for version in ['R2','R3']:
  raw=(folder/(k+'-'+version+'.wav')).read_bytes()
  with wave.open(BytesIO(raw),'rb') as f:
   assert (f.getnchannels(),f.getframerate(),f.getsampwidth())==(2,48000,2)
   n=f.getnframes()
   if timing:assert timing==n
   timing=n
   signal=np.abs(np.frombuffer(f.readframes(n),dtype='<i2').astype(np.int32).reshape(n,2)).max(axis=1)
   assert signal.max()>280
   levels=np.maximum.reduceat(signal,np.linspace(0,n,1024,endpoint=False,dtype=np.int32))
   points.append(levels)
  waves.append(base64.b64encode(raw).decode())
 assert waves[0]!=waves[1]
 peaks=np.array(points,dtype=float);peaks=np.rint(255*peaks/peaks.max()).astype(int).tolist()
 return dict(id=k,area=a,title=title,copy=copy,photo=photo,duration=round(timing/48000,4),peaks=peaks,audio=waves)
def build(env,chars,gear,field,*,draft=False,dest=DEST):
 def pair(row,paths,category,notes):
  key,area,title,copy=row
  (left,s),(right,t)=map(image,paths)
  assert s==t and left!=right,(key,s,t)
  return dict(id=key,title=title,copy=copy,area=area,kind=category,notes=notes,size=str(s[0])+' × '+str(s[1]),old=left,new=right)
 pairs=[[],[],[],[]]
 a=QA/'gallerybaseR3'
 b=QA/env
 old,new=[read(t/'scenes.json') for t in [a,b]]
 for row in SCENES:
  k=row[0]
  if draft and k not in new:continue
  for metric in ('position','rotation','entry','quality','fov','ui','view','step','errors','name','alive'):
   # The internal layout proof deliberately skips the preceding scope shot.
   # The full exhibit always requires a matching camera including settled FOV.
   if draft and metric=='fov' and abs(old[k][metric]-new[k][metric])<.011:continue
   assert same(old[k][metric],new[k][metric]),(k,metric)
  assert new[k]['ui']==[1920,1080] and not new[k]['errors']
  notes='高画质实机画面，按相同剧情检查点、视角与动作复演。飘雪和光效可能落在不同帧。'
  pairs[0].append(pair(row,[p/(k+'.jpg') for p in (a,b)],'关卡实拍',notes))
 a,b=QA/'CharacterLab/QA/actor_gallery_ch_pre',QA/chars
 old,new=[read(p/'portraits.json') for p in (a,b)]
 for row in PEOPLE:
  k=row[0]
  if draft and k not in new:continue
  for metric in ('model','visible','nom','view','errors','pixels'):
   assert same(old[k][metric],new[k][metric]),(k,metric)
  assert not new[k]['errors']
  notes='游戏内的角色检查镜头，关闭了界面，焦点随骨骼位置微调。'
  pairs[1].append(pair(row,[p/(k+'.jpg') for p in (a,b)],'角色特写',notes))
 for row in GEAR:
  k=row[0]
  outside=k.startswith(('drop','held'))
  a=QA/'WeaponLab/QA'/('armory_r2field' if outside else 'armory_r2')
  b=QA/(field if outside else gear)
  filename='field.json' if outside else 'views.json'
  src,dst=[next(c for c in read(p/filename) if c['frame']==k)['state'] for p in (a,b)]
  for metric in (('id','range') if k.startswith('held') else ('key','att','feet','ammo') if outside else ('key','ads','weapon','duration','stage','reload','count')):
   assert same(src.get(metric),dst.get(metric)),(k,metric,src.get(metric),dst.get(metric))
  notes='游戏内检查镜头，沿用同一持枪或掉落状态。' if outside else '游戏的第一人称画面，两个版本按相同的动作时间取帧。'
  pairs[2].append(pair(row,[p/(k+'.png') for p in (a,b)],'装备特写',notes))
 keys={row['id'] for group in pairs for row in group}
 for row in SOUND:
  assert row[3] in keys
  pairs[3].append(sound(QA/'AudioProof',row))
 template=(ROOT/'Tools/showcase.html').read_text('utf8')
 js=(ROOT/'Tools/showcase.js').read_text('utf8')
 assert template.count('@@JS@@')==template.count('@@DATA@@')==1
 payload=json.dumps(pairs,separators=(',',':'),ensure_ascii=False).replace('</',r'<\/')
 doc=template.replace('@@JS@@',js).replace('@@DATA@@',payload)
 dest.parent.mkdir(parents=True,exist_ok=True)
 temp=dest.with_suffix('.new')
 temp.write_text(doc,encoding='utf8',newline='\n')
 temp.replace(dest)
 print('PASS',list(map(len,pairs)),dest.name,dest.stat().st_size,hashlib.sha256(dest.read_bytes()).hexdigest(),flush=True)
if __name__=='__main__':
 cmd=argparse.ArgumentParser()
 cmd.add_argument('--draft',action='store_true')
 cmd.add_argument('tag',nargs='?',default='printR3')
 arg=cmd.parse_args()
 if arg.draft:build('gallerysetC','CharacterLab/QA/actor_gallery_ch_finalb','WeaponLab/QA/armory_final','WeaponLab/QA/armory_finalfield',draft=True,dest=QA/'testreader.html')
 else:build(*[prefix+arg.tag for prefix in ['gallery','actor_gallery','armory_native','armory_field']])
