"""Pack the unmodified capture pairs into a single offline A/B viewer."""
from gd import ROOT, QA
from pathlib import Path
import sys,base64,json,hashlib,math
from io import BytesIO
from PIL import Image

DEST=ROOT/'Build/雪线之光-画面对照.html'
# List order also controls the keyboard walkthrough.
rows="""menu|原菜单|雪线之光|保留原作的直升机背景、中文排版和各模式入口。两版均从独立空存档启动。
quarry|序章|矿区上空|观察矿井塔架后方的火球、远山积雪和穿过尘雾的光束。
mine|第一章 · 坍塌|矿井巷道|左侧冷光照亮岩壁和水膜。右侧灯泡、外露电缆与枕木构成另一条暖色光带。
inspect|第一章 · 坍塌|检视武器|同一帧检视动作。对比表盘、手套织纹、机匣磨损和焦平面外的巷道。
sight|第一章 · 坍塌|瞄准镜|瞄具和准星沿用原作的位置，岩壁的湿润高光随视角变化。
desk|第一章 · 坍塌|办公室的笔记本|原作情报仍放在桌上。留意桌灯投下的光、屏幕和近处的手套。
cage|第一章 · 坍塌|井底车场|轨道把视线引向第二盏顶灯。留意左侧队员与灯光投下的阴影。
hoist|第二章 · 升井|提升机内|观察钢梁边缘、金属网与头盔对矿灯的反射。
rail|第三章 · 铁马|雪线铁路|铁轨碎石、雪坡和松林都接收冬日斜阳。远处仍是原作的登车路线。
train|第三章 · 铁马|车厢前行|看队友背包、甲板上的树影和薄雾中的松林。雪面反光补亮了背光侧。
turret|第三章 · 铁马|车载机枪|固定机枪视线对准驾驶室。留意手套、照门和车头窗框。
trestle|第三章 · 铁马|驶向栈桥|观察车窗后的身影、列车烟迹与远处电线。
bridge|第四章 · 桥下余火|桥下抢修道|观察雪面车辙、坡地的遮光和翻覆车厢旁的烟柱。
gate|第四章 · 桥下余火|绞盘控制室|仪表刻度与互动位置保留。灯罩、旧漆和钢缆分别反射室内光。
truck|第五章 · 冰河急行|驶上冰河|注意轮胎接地处的薄雪与冰上的倒影。比较驾驶室玻璃和后车厢的明暗。
river|第五章 · 冰河急行|穿越峡口|冰面反射两岸岩壁，车窗外的风雪随车速移动。原作的耐久和路况提示保持可读。
prism|第六章 · 最后阵地|二倍瞄具|透过结霜的镜片看向雷达站。同一视角下对比准星、围栏与天线轮廓。
approach|第六章 · 最后阵地|雷达站外|看铁丝网的长影、积雪纹理与建筑轮廓，远处的雷达天线仍是路径地标。
outpost|第六章 · 最后阵地|值班窗口|从室内望向雪场，比较内外亮度及瞄具玻璃里的环境反射。
armoury|第六章 · 最后阵地|军械室|从门口吹过的雪限制在室外。观察日光、顶灯和地砖交界的细节。
lamp|支线 · 留灯人|十四号道岔|保留工作服、扳手和电台。比较月色下的屋檐、积雪与极光。
treads|支线 · 留灯人|雪地回望|从原地走几步，再转身看雪地。灯光扫过鞋底压出的沟纹，积雪会逐渐盖住脚印。
anya|支线 · 留灯人|三声敲门|门内的暖光落在安全帽和反光条上。对白、动作与敲门流程沿用原作。
intake|支线 · 留灯人|排水检修廊|留意头顶的钠灯、锈蚀的管道和水面的倒影。排水时倒影和涟漪跟着水位一起下降。
summit|支线 · 留灯人|山口救援队|雪山前方停着救援车。蓝色警灯照亮路标，远处的雷达天线隔着雪雾若隐若现。
radio|支线 · 留灯人|山顶电台|观察近处的木纹、冰柱与屋内的灯光。山脊上的无线电仍沿用原作的交互。
flight|挑战 · 长夜守望|舰岛夜景|观察舰岛窗口、甲板指示灯和湿润表面的反光。
catapult|挑战 · 长夜守望|弹射起飞|看加力尾焰、甲板上的月光与起落架倒影。镜头时间为原片第 13.75 秒。
pair|挑战 · 长夜守望|双机编队|比较机身曲面的反射、尾焰和海面月光。两架飞机使用原作的飞行轨迹。
station|挑战 · 长夜守望|阵地备战|从防守窗口看三盏探照灯。灯光落在积雪上，也会照亮经过的队员。
roof|挑战 · 长夜守望|屋顶极光|比较夜间天空、树线层次和灯柱下的雪地光斑。
defend|挑战 · 长夜守望|第一波来袭|同一处屋顶瞭望点。敌人已经进场，界面显示的是第一波实际战况。
pilot|挑战 · 长夜守望|座舱视角|原作的平显和仪表叠在三维驾驶舱上。可对比前方林线与舷窗外的云层。
escort|挑战 · 长夜守望|空中支援|地面视角与左下角的护航画面同时绘制，支援栏保留原顺序。
howitzer|挑战 · 长夜守望|野战炮阵地|对照炮组动作、雪面受光和炮口火光。画中画由独立相机绘制。
fleet|挑战 · 长夜守望|舰炮支援|观察船舷、舰桥窗灯、海面波纹和船尾航迹。
battery|挑战 · 长夜守望|齐射瞬间|观察炮塔受光、甲板倒影和烟团边缘的亮度过渡。
manual|第六章 · 结局|最后的操作|保留倒地视角、字幕和屏幕上方的时限提示，低机位也能看清室内地面。
dawn|尾声|海湾晨光|对比海湾、远处楼群和初升太阳的水面倒影。
rescue|尾声|搜救机舱|两版在同一时刻切入搜救。可对照机舱内的面部、头盔和窗外雪景。"""
def uri(b):return 'data:image/jpeg;base64,'+base64.b64encode(b).decode()
def same(a,b):
 if isinstance(a,list):return isinstance(b,list) and len(a)==len(b) and all(same(x,y) for x,y in zip(a,b))
 if type(a) in (int,float):return type(b) in (int,float) and math.isclose(a,b,abs_tol=.00001)
 return a==b
def pairs(baseline,native):
 catalog=[]
 folders=[QA/baseline,QA/native]
 old,new=[json.loads((p/'scenes.json').read_text('utf8')) for p in folders]
 for i,row in enumerate(rows.splitlines()):
  key,part,title,desc=row.split('|')
  a,b=old[key],new[key]
  for name,v in a.items():
   assert same(v,b.get(name)),(key,name,v,b.get(name))
  assert not a['errors'] and a['ui']==[1920,1080] and a['quality']=='high'
  if key!='menu':assert b['draw']>0 and b['passes'],(key,b)
  section=4 if key in ('manual','dawn','rescue') else 3 if part.startswith('挑战') else 2 if part.startswith('支线') else 1
  item=dict(key=key,part=part,title=title,desc=desc,section=section,seq=i+1)
  for folder,source in zip(folders,['origin','current']):
   raw=(folder/(key+'.jpg')).read_bytes()
   with Image.open(BytesIO(raw)) as im:
    assert im.size==(1920,1080) and im.format=='JPEG'
    im.verify()
   item[source]=uri(raw)
  assert item['origin']!=item['current'] or key=='menu'
  catalog.append(item)
 assert set(old)==set(new)=={r['key'] for r in catalog} and len(catalog)==40
 return catalog
def build(baseline,native,dest=DEST):
 catalog=pairs(baseline,native)
 source=(ROOT/'Tools/comparison.html').read_text('utf8')
 assert source.count('@@CAPTURES@@')==1
 content=source.replace('@@COUNT@@',str(len(catalog))).replace('@@CAPTURES@@',json.dumps(catalog,ensure_ascii=False,separators=(',',':')))
 dest.parent.mkdir(parents=True,exist_ok=True)
 draft=dest.with_suffix('.new')
 draft.write_text(content,encoding='utf8',newline='\n')
 draft.replace(dest)
 print('PASS',len(catalog),'pairs',dest, dest.stat().st_size,'bytes',hashlib.sha256(dest.read_bytes()).hexdigest())
if __name__=='__main__':build(*sys.argv[1:3])

