# 弃于寒冬 · OUT IN THE COLD

一部《使命召唤：现代战争 3》（2011）的非官方同人战役，支持 Windows 桌面版和浏览器。
模型、贴图、特效用 three.js 程序化生成；枪声、换弹声、坠毁、爆炸与脚步声用 CC0 实录素材（见下方致谢）；最后打包成一个单文件 `index.html`。
作者：**Anima720**。当前开发分支为 `v6-sandman`，验收状态与剩余问题见 `HANDOFF.md`。

**[Windows x64 下载](https://github.com/Anima720/out-in-the-cold/releases/download/winter-light-20261228-r2/out-in-the-cold-win-x64.zip)**　[在线游玩](https://anima720.github.io/out-in-the-cold/)　[单文件 HTML](https://github.com/Anima720/out-in-the-cold/releases/download/winter-light-20261228-r2/out-in-the-cold-winter-light-r2.html)　[所有版本与校验值](https://github.com/Anima720/out-in-the-cold/releases)　[《长夜守望》更新说明](docs/LONG_WATCH.md)

<img src="desktop/icon.png" align="right" alt="雪中士兵侧像" width="96" height="96">

**雪线之光 R2**　完整解压 ZIP，在 OutInTheCold 文件夹内双击 **弃于寒冬.exe**。游戏自带运行环境，可离线游玩。请保留同目录的运行库和资源。Windows 版未经代码签名，首次启动时系统可能提示未知发布者。打包与存档说明见[桌面版说明](desktop/README.md)。

主菜单「设置与按键」或游戏中按 Esc 即可切换「舒适」和「原版」。默认的舒适模式关闭冲刺变焦和横移侧倾，减轻落地、载具及过场晃动。中心参考点在冲刺时保留，瞄准时让位给瞄具。两种模式分别记忆参考点、震动和景深。原有网页进度继续保存在原浏览器，Windows 版另存本机进度。

**[「雪线之光」画面更新与战地摄影](docs/WINTER_LIGHT.md)**　主战役和「长夜守望」都能在实战中按 `P` 暂停取景。点选对焦，滚轮调焦距，`H` 隐藏界面，`S` 保存无界面的 PNG。光圈、胶片与构图可以在相机里调整。

![长夜守望 · 黎明编队飞向山脊](docs/screens/light-ridge.jpg)

![风暴前线版主菜单](docs/screens/front-title.jpg)

主菜单的「随队底片」收录六张[彩色小队留影](assets/art/portraits/README.md)。可点缩略图或用左右方向键翻页，按 `Esc` 返回。章节预览和挑战简报使用另一组[彩色场景插图](assets/art/front/README.md)。

![随队底片 · 那年秋天，收队以后](docs/screens/front-album.jpg)

主战役第一关「坍塌」新增实时序章。从新战役或章节选择进入，先听四段新闻与战地电台，再看撤离直升机飞越钻石矿、变电站接连爆炸、井下巷道坍塌。文字页按 **回车** 直达动画，按 **空格** 跳过整个序章，**Esc** 暂停。继续存档和重试检查点直接回到关卡。

![矿区撤离 · 井架两侧连爆](docs/screens/opening-yard.jpg)

「长夜守望」增加分难度战绩、八向小队指挥、重伤救援、设备抢修和无线电干扰。战役与挑战共用架枪、枪械后坐、步兵交替掩护及受击动作。

单文件约 71 MiB，推荐使用电脑浏览器。首次打开会预热尾声和救援镜头。各章在载入时准备角色、装备和特效，挑战模式还会提前绘制火炮阵地、海上编队和结算界面。航母甲板序幕可按空格跳过。

故事接在「Down the Rabbit Hole」结尾：Delta Force「Metal」小队留下断后，矿井坍塌，官方记录写的是三人阵亡。玩家扮演小队长睡魔（Metal 0-1），带着特拉克和格林奇从地下爬出来——他们在矿里找到了马卡洛夫的去向「ОАЗИС（绿洲）」，扒上运矿列车。大桥断裂后，他们循着维修班的灯号穿过南闸，沿冰河赶往废弃雷达站，用最后的代价把情报送到普莱斯手上，最后交接到「Dust to Dust」。现行台词见[主线](src/speech-script.js)、[南岸、冰河与联合演习](src/winter-lines.js)和[留灯人](src/north-script.js)。

## 章节

| 部分 | 名称 | 内容 | 检查点编号 |
|---|---|---|---|
| 第一部分 | 坍塌 | 前情广播、矿区撤离、矿井醒来、巷道战、笔记本里的「ОАЗИС」、溶洞、罐笼 | 10、11 |
| 第二部分 | 升井 | 罐笼上升、电台全毁、暴风雪矿区、RPG 打 BTR、冲向货场 | 20 |
| 第三部分 | 铁马 | 扒上北去的运矿列车、DShK 对雌鹿、断桥跳车 | 0–3 |
| 第四部分 | 桥下余火 | 读夜班交接单、用吊架阻断追兵、守住南闸卷扬机、夺取卡车 | 30、31 |
| 第五部分 | 冰河急行 | 在卡车顶用重机枪还击，指挥换道，突破冰河封锁 | 40、41 |
| 第六部分 | 最后阵地 | 雷达站死守、上传情报、特拉克牺牲、针式导弹、最后的手动发送 | 4–7 |
| 尾声 | — | Metal 0-1 完毕、三个月后·迪拜、尼科莱发现微弱信号、片尾名单 | — |
| 平行战役 | 留灯人 | 俄国矿山机电维修班守住罐笼、放行列车、营救被困工友、为搜救机引航 | 独立进度、两个结局 |
| 生存挑战 | 长夜守望 | 雪夜雷达站联合演习、25 波防御、战地商店、舰载机与地面支援 | 独立战绩 |

旧存档的编号不变。主菜单的「章节选择」可直接进入第 04、05 章。长夜守望的海上编队只出现在联合演习中，主线的电台仍须在雷达站修复。

## 南闸和冰河

- 在断桥下寻找三闪灯，按 `F` 读交接单。在机房按住 `F` 操作黄柄，守住卷扬机，闸门升起后从车尾上车。
- 在车顶按 `A` / `D` 指挥司机换道。避开红色车道，绿色抢修箱可恢复 18 点耐久。左键操作重机枪，按 `R` 转回车头。遇到全线封锁，集中射击橙色油桶。

## 长夜守望 · 曙光防线

**每波必须全歼。** 敌军不会因等待而撤离，最后一个目标会显示方向和距离。进入一楼后，敌军若在无人防守时占住机房，14 秒就能夺取雷达站。回到室内与敌人交火，或让雪隼队员守在室内，可以压回占领进度。主线战役沿用原有上传目标和屋顶重机枪。

站内南墙的枪架有灯光标识，小地图标出位置。走到对应挂钩前按 `F` 取枪。军费不足 80、手中 RPG 打空且仍有重装载具时，可到室内补给箱按 `F` 取一发应急火箭弹，每 18 秒可领一次。

敌军会抢占木箱与矮墙，短点射后缩回，同组士兵借火力掩护从侧翼移动。击中肩臂、胸腹与腿部会产生不同的反应，奔跑的步兵中弹后可能踉跄。灯下可辨认敌军的红色臂带和雪隼队员的蓝色臂带。

守住第 25 波即可完成演练。最终波从三路投入 78 名步兵、两辆 BTR、两架武装直升机、一辆运兵车和一辆越野车。开局有 200 军费。击杀、守住一波都能获得军费，支援击杀按一半赏金结算。每波间歇按 `Enter` 可提前迎敌。最终清场后，三架战机在晨光中飞向山脊。按 `空格` 或 `Enter` 可直接查看战报与勋章。离开雷达站 48 米超过 10 秒或阵亡即结束挑战。

按 `B` 暂停并打开战地商店。数字键 1–4 当场补给，5–0、`L`、`U`、`O` 购买支援，`J` 和 `K` 购买工事。返回战斗后，再按一次对应键呼叫支援，或按住工事键原地施工。按 `T` 标记集火目标。

| 键 | 项目 | 军费 | 用法 |
|---|---|---:|---|
| 1 | 弹药箱 | 80 | 补满备弹 |
| 2 | 战地补给 | 130 | 回满生命，补手雷和阔剑 |
| 3 | 防弹插板 | 160 | 补满护甲，吸收 70% 伤害 |
| 4 | 加固背心 | 440 | 提升 40 点护甲上限并补满，限两次 |
| 5 | 空对地打击 | 340 | 自动投弹，优先打击标记目标 |
| 6 | 普通小队 | 540 | 每次两人，最后一个空位只收 270 |
| L | 特种小队 | 960 | 两名盾兵，最后一个空位只收 480 |
| U | 陆军野战炮 | 420 | 手动标点，六发炮弹从标点向外推进，冷却 32 秒 |
| O | 战列舰炮击 | 850 | 手动标点，三发主炮覆盖横向区域，冷却 55 秒 |
| 7 | 武装直升机 | 900 | 持续掩护至被击落，同时限一架 |
| 8 | 舰载机轰炸 | 600 | 20 秒内指引 3 轮轰炸 |
| 9 | 驾驶舰载机 | 1200 | 驾驶 45 秒，使用机炮、火箭弹和航空炸弹 |
| 0 | 空中炮艇 | 1800 | 操炮 40 秒，选择 25、40 或 105 毫米火炮 |
| J | 野战工事 | 120 | 按住挖掘雪坑、筑沙袋墙，屋顶仅筑沙袋，最多 3 处 |
| K | 哨戒机枪 | 640 | 按住架设，自动搜索可见地面目标，最多 2 挺 |

交战时按 `U` 或字母 `O` 打开炮击地图。点击标点，方向键微调，核对落区后按 `Enter` 或点击「确认炮击」。`Esc` 取消并保留次数。开火时按住 `Z` 放大炮阵地或战列舰的实时镜头，松开回到画中画。观察镜头期间战斗继续。

敌军从第 2 波起陆续投入越野车、运兵车、BTR 装甲车和武装直升机。第 8 波起可能有两批载具进场。站内南墙的武器架有 RPG，靠近按 `F` 领取。挑战屋顶没有固定重机枪，可自建哨戒机枪。满血 BTR 有 6000 点生命，米-24 有 2800 点，地面 RPG 分别需要直击 4 发和 2 发。空袭优先打击 `T` 标记的目标，未标记时优先追踪 BTR。重型舰炮或舰载机航弹直接命中可摧毁满血 BTR。其他支援按武器威力和实际落点结算。

普通小队装备 M4，每人有 100 点生命。特种小队左手持盾、右手射击，MP5 手和手枪手分别有 165 和 185 点生命。盾牌只保护迎敌方向，耐久分别为 120 和 150。小队面板中，生命条上方的蓝条表示盾牌耐久，剩余四分之一时变橙。破盾后队员继续持枪作战，治疗不会恢复盾牌。在途和已到达的队员合计最多 6 人。援军轮流乘直升机、摩托车和越野车进入战场，会换掩体、筑沙袋墙，受伤后脱离交火可逐渐恢复。重伤员优先返回站内治疗。空中支援期间友军接防，若留守不足两人会派车或派飞机补足，幸存者会继续留守。

- 自动空袭时，画面左下角显示投弹过程，仍可控制地面角色。手控空援穿云交接时可按空格跳过，交接不计入操作时间。
- 空中通用操作为鼠标瞄准、左键或空格开火、右键放大、长按 `F` 返回，`Esc` 暂停。俯视轰炸和炮艇按 `H` 切换热成像，按 `R` 回到防区中央。轰炸时按 `Q` / `E` 旋转进场航向，虚线圈出预计覆盖范围。
- 舰载机用鼠标或方向键操纵，`W` / `S` 调油门、`A` / `D` 压坡转向、`Q` / `E` 修正航向。按住 `R` 辅助回攻，松开接手。舰载机和炮艇用 `1` / `2` / `3` 或滚轮切换武器。

## 其他操作

- 轻点 `G` 快投，按住约一秒蓄满，松开投掷。出手才扣除库存并开始计时。来雷时按 `G` 立即回投，保留原来的倒计时。
- 《留灯人》可在主菜单直接进入。主线四封电报收齐并在雷达站发送后，维修班能用报修单核实方位。按住 `Tab` 查阅值班记录，长记录用 ↑ ↓ 翻阅。
- 安雅的对话自动播放。空格只跳过当前一句。听完按 `F` 打开救援方案，再按住 `F` 或 `B` 确认。使用测向仪、车载电台或电键时会收起扳手，按屏幕提示操作。
- 首页配乐遵循浏览器的声音播放限制。如首页静音，可先点击页面或按键。设置中可分别调整配乐、音效、对白。
- 运输车司机可以受伤，存活时到站下车，死亡会使车辆失控。战役中的 BTR 需要两发 RPG 直击。

## 构建

需要 Node.js 18 或更新版本。

```bash
npm install
npm run build        # 生成 dist/index.html，直接用浏览器打开即可
```

`build.mjs` 用 esbuild 把 `src/` 打成一个 IIFE，塞进 `template.html`，再把 `assets/music/*.mp3` 和 `assets/speech/*.mp3` 以 base64 内嵌进去。
默认开启英语和俄语配音，保留中文字幕。可在设置中单独调整对白音量。构建纯字幕版时可设置环境变量 `WITH_VO=0`。

## 目录

```
src/
  main.js        启动、主循环、标题/暂停菜单
  director.js    第三部分（列车）的剧本、台词表、检查点分发
  cave.js        第一部分（矿井）和第二部分（地面 + BTR）
  cold-road.js   断桥与雷达站间的检查点和场景切换
  south-*.js     南岸抢修道、卷扬机、战斗和夺车
  ice-*.js       冰河地景、换道、追击、封锁和抢修
  part5.js       第六部分（雷达站）的剧本、增援压力、阔剑、针式导弹
  survival*.js   25 波防御、军费、战地商店、战绩与地面战斗
  relief-*.js    友军机降与地面运输、掩护、营建和治疗
  watch-*.js     演习车辆、野战工事、哨戒机枪、战术通信、穿云过场
  watch-battery*.js、watch-howitzers.js、watch-battleship.js   炮击任务与实景机位
  watch-damage.js、relief-earth.js   炸坑、战壕和可破坏木箱
  wing*.js       甲板过场与自动空中支援
  sortie*.js     可操控空中支援、飞行与三维座舱
  raider.js      地面敌人 AI、队友脚本动作、围栏缺口寻路
  combat.js      武器配置、射击、倒地还击、双方近战、小队战术
  assault.js     载具冲锋、下车流程、重装兵调度、增援容量
  finale.js      最后阵地结局、拖行、破门、手动发送
  station.js     雷达站场景几何
  cine.js        尾声过场动画、演职员表、彩蛋
  world.js       天空、雾、地形分块、山脉、吹雪、光照
  train.js       列车与 DShK
  humans.js      士兵模型（分部件实例化）、IK、布娃娃
  ai.js          列车段敌人与队友 AI、公共战斗接口转导出
  weapon.js      第一人称武器（M4A1、M1911、可拾取的 AK、PKM、СВД、Сайга、RPG-7、针式）与换弹动作
  throw-clock.js、throw-motion.js   投掷状态与两腕动画
  field-geometry.js、loose-arms.js  人物持枪与落地模型
  north.js、north-receiver.js       留灯人、测向仪和电台操作
  articulation.js、voice-mix.js      语音驱动口型、环境混音
  title-theme.js                    首页配乐循环与切换
  hands.js       第一人称手部（手掌、三节手指、拇指、护指、手套袖口、袖子），所有第一人称手臂共用
  indoor.js      室内光照：室内削弱天空环境光、窗口透光，室内不下雪、不吹地吹雪
  helo.js        第六部分的两架 Mi-8 运兵直升机与索降
  player.js      玩家移动、视角、上机枪、近战
  vehicles.js    雪地摩托、雌鹿直升机、火箭弹、爆炸
  pickups.js     尸体掉落：弹药、手雷、换枪
  hud.js         HUD（指南针、弹药、字幕、提示、上传进度、锁定框）
  mats.js        程序化 PBR 材质
  post.js        后处理（AO、泛光、色调）
  audio.js       程序化音效、配乐分段播放、配音通道
template.html    页面骨架和全部 CSS
assets/music/    配乐分段（循环片段已做交叉淡化）
assets/sfx/      实录枪声、换弹声、坠毁 / 爆炸 / 风声 / 脚步声（CC0，来源见 assets/sfx/README.md）
assets/hand/     第一人称手部网格（WebXR generic hand，MIT），tools/make_handmesh.py 烘焙成 src/handmesh.js
assets/speech/   英语和俄语对白、敌军喊话及配音清单（见 assets/speech/README.md）
docs/            更新说明、历史剧本及旧版配音和配乐需求
tools/           无头浏览器试玩脚本、配乐切片脚本、枪声切片脚本（slice_sfx.py）、坠毁 / 爆炸合成脚本（make_impacts.py）、音效体检脚本（audit_sfx.py）
```

## 测试

构建后可运行以下检查。浏览器测试由 Playwright 驱动，部分路线会开启 `?god=1` 或脚本清敌以便验证章节交接。

```bash
pip install playwright
npm test             # 全部脚本与逻辑检查，可在浏览器测试前单独运行
node tools/check_script.mjs
node tools/test_wing.mjs
node tools/test_wing_feed.mjs
node tools/test_watch_clouds.mjs
node tools/test_watch_hostiles.mjs
node tools/test_ice_pursuit.mjs
node tools/test_ice_interceptor.mjs
node tools/test_ice_instruments.mjs
node tools/test_light_horizons.mjs
node tools/test_sortie_cockpit.mjs
node tools/test_sortie_canopy.mjs
node tools/test_sortie_sensor.mjs
node tools/test_sortie_intercept.mjs
node tools/test_watch_radio.mjs
node tools/test_survival_handoff.mjs
node tools/test_sortie_flight.mjs
node tools/test_survival.mjs
node tools/test_survival_field.mjs
node tools/test_survival_relief.mjs
node tools/test_survival_counterfire.mjs
python tools/test_south_prompts.py
python tools/test_ice_sights.py
python tools/test_watch_radio.py
python tools/test_watch_airstrike.py
python tools/test_watch_terrain.py
python tools/test_survival.py --images --endurance
python tools/test_full_clear.py --images
python tools/test_fieldcraft.py
python tools/test_breach.py --images
python tools/test_weather.py --images
python tools/test_supply.py --images
python tools/test_foley.py
python tools/test_daybreak.py --images
python tools/benchmark_entry.py chapters --frames 245
python tools/benchmark_entry.py final lastwave --quality high --width 1920 --frames 3450
python tools/test_sortie.py --images
python tools/playtest_train.py
python tools/benchmark_play.py winter --width 1600 --quality high --scenes bank winch ice convoy watch designate pilot gunship assault assault_pilot assault_gunship
node tools/test_throw_clock.mjs
node tools/test_north_continuity.mjs
python tools/test_throw.py
python tools/test_north_records.py
python tools/test_north_receiver.py
python tools/test_north_keys.py
python tools/test_north.py
python tools/test_voices.py --all
python tools/test_voice_faces.py
node tools/test_combat_logic.mjs  # 无图形 CPU 逻辑验证，不代替浏览器验收
node tools/test_ragdoll.mjs  # 实际雷达站碰撞体与尸体求解器；--sweep 覆盖 50 组随机姿态
CHROME=/path/to/chrome python3 tools/run_regression.py  # Linux 下串行执行全部浏览器回归用例
```

URL 参数：`?q=low|medium|high` 画质，`?god=1` 无敌。难度（新兵 / 老兵 / 骨灰）在标题页「开始战役」或「设置与按键」里选，存在 localStorage。
浏览器检查记录在 `shots/regression/`；每项必须检查 `window.__errors`、页面异常及致命错误。固定机位截图需实际审阅，具体机位与尚未完成的验收见 `HANDOFF.md`。`.github/workflows/regression.yml` 可在 `v6-sandman` 推送后或手动触发；配置文件存在不表示已运行通过。

## 致谢与版权

- three.js（MIT）
- 部分材质/光照思路参考 [wquguru/fable52-fps-repro](https://github.com/wquguru/fable52-fps-repro)（MIT），源码里有注明
- 首页配乐为原创编曲，使用 OpenAI Sound 生成的钢琴和弦乐采样及游戏内敲击声。长夜守望使用 OpenAI Sound 生成的八份原创管弦音源，剪辑成九段独立配乐，交火时另有四段管弦乐短句。罐笼、交互、机械与触碰声的制作说明见[音效目录](assets/sfx/README.md)。原战役配乐由 Gemini 生成。当前配音使用 OpenAI Sound 和 Qwen3-TTS 的合成声线，详见[配音说明](assets/speech/README.md)。
- 第一人称手部网格：WebXR Input Profiles 的 generic-hand（© 2019 Amazon，MIT 许可，见 `assets/hand/LICENSE.md`），npm 包 `@webxr-input-profiles/assets`
- 人物模型：Microsoft Rocketbox 人物库的 Military_Male_01/02/03/04/05、Police_Male_02、Pilot_Male_02（© 2020 Microsoft，MIT 许可，见 `assets/avatars/LICENSE.md`），由 `tools/avatar_convert.js` + `tools/make_avatars.py` 转换
- 人物动作捕捉片段：同一 Rocketbox 库的呼吸待机、走/跑、蹲姿、坐姿动画（MIT，见 `assets/motion/LICENSE.md`），由 `tools/avatar_anims.js` 转换
- 场景照片扫描贴图：Poly Haven 与 ambientCG（CC0 1.0），混凝土、钢、木板、木箱、道砟、岩石、矿道地面、各色油漆金属、树皮，清单见 `assets/tex/LICENSE.md`，由 `tools/make_textures.py` 生成
- 枪声与换弹声：The Free Firearm Sound Library（Still North Media / Ben Jaszczak，CC0 1.0），镜像 https://github.com/buddingmonkey/FreeFirearmsSFXLibrary ；具体用到哪些音轨见 `assets/sfx/README.md`
- 坠毁、爆炸、塌桥与风声：OpenGameArt 上的 CC0 实录（Spring Spring 的 Various Sound Effects 与 Mechanical Explosion，untamedpixels 的 150 Combat Sound Effects，Some Weirdo 的 windy ambient noise），叠层方式与页面链接见 `assets/sfx/README.md`，由 `tools/make_impacts.py` 生成
- 脚步声（雪地、混凝土、金属、木地板、碎石）：Kenney 的 Impact Sounds（CC0）、Thimras 的 Metal footsteps on concrete 与 Spring Spring 的 Various Sound Effects（OpenGameArt，CC0），切片与叠层方式见 `assets/sfx/README.md`，由 `tools/make_steps.py` 生成
- `assets/music/END_CREDITS.mp3` 是 Hans Zimmer & Lorne Balfe 的《Opening Credits》（《使命召唤：现代战争 2》原声），属于商业版权音乐；本版本按作者决定保留。
- 本作为粉丝自制、非商业、非官方作品；《使命召唤》及相关角色版权归 Activision 所有
