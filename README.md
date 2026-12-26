# 弃于寒冬 · OUT IN THE COLD

一部《使命召唤：现代战争 3》（2011）的非官方同人战役，在浏览器里运行。
模型、贴图、特效用 three.js 程序化生成；枪声、换弹声、坠毁、爆炸与脚步声用 CC0 实录素材（见下方致谢）；最后打包成一个单文件 `index.html`。
作者：**Anima720**。当前开发分支为 `v6-sandman`，验收状态与剩余问题见 `HANDOFF.md`。

**在线试玩：https://anima720.github.io/out-in-the-cold/** （约 50.3 MiB，电脑浏览器；每次 `v6-sandman` 的游戏改动都会自动重新发布）

故事接在「Down the Rabbit Hole」结尾：Delta Force「Metal」小队留下断后，矿井坍塌，官方记录写的是三人阵亡。玩家扮演小队长睡魔（Metal 0-1），带着特拉克和格林奇从地下爬出来——他们在矿里找到了马卡洛夫的去向「ОАЗИС（绿洲）」，扒上运矿列车，一路打到废弃雷达站，用最后的代价把情报送到普莱斯手上，最后交接到「Dust to Dust」。剧本全文见 `docs/script.md`。

## 章节

| 部分 | 名称 | 内容 | 检查点编号 |
|---|---|---|---|
| 第一部分 | 坍塌 | 矿井醒来、巷道战、笔记本里的「ОАЗИС」、溶洞、罐笼 | 10、11 |
| 第二部分 | 升井 | 罐笼上升、电台全毁、暴风雪矿区、RPG 打 BTR、冲向货场 | 20 |
| 第三部分 | 铁马 | 扒上北去的运矿列车、DShK 对雌鹿、断桥跳车 | 0–3 |
| 第四部分 | 最后阵地 | 雷达站死守、上传情报、特拉克牺牲、针式导弹、最后的手动发送 | 4–7 |
| 尾声 | — | Metal 0-1 完毕、三个月后·迪拜、尼科莱发现微弱信号、片尾名单 | — |
| 平行战役 | 留灯人 | 俄国矿山机电维修班守住罐笼、放行列车、营救被困工友、为搜救机引航 | 独立进度、两个结局 |

## 本版操作

- 轻点 `G` 快投，按住约一秒蓄满，松开投掷。出手才扣除库存并开始计时。来雷时按 `G` 立即回投，保留原来的倒计时。
- 《留灯人》可在主菜单直接进入。主线四封电报收齐并在雷达站发送后，维修班能用报修单核实方位。按住 `Tab` 查阅值班记录，长记录用 ↑ ↓ 翻阅。
- 安雅的对话自动播放。空格只跳过当前一句。听完按 `F` 打开救援方案，再按住 `F` 或 `B` 确认。使用测向仪、车载电台或电键时会收起扳手，按屏幕提示操作。
- 首页配乐遵循浏览器的声音播放限制。如首页静音，可先点击页面或按键。设置中可分别调整配乐、音效、对白。
- 运输车司机可以受伤，存活时到站下车，死亡会使车辆失控。BTR 需要两次直接命中。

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
  part5.js       第四部分（雷达站）的剧本、增援压力、阔剑、针式导弹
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
  helo.js        第四部分的两架 Mi-8 运兵直升机与索降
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
docs/            历史剧本及旧版配音、配乐需求。现行对白见 src/speech-script.js 和 src/north-script.js
tools/           无头浏览器试玩脚本、配乐切片脚本、枪声切片脚本（slice_sfx.py）、坠毁 / 爆炸合成脚本（make_impacts.py）、音效体检脚本（audit_sfx.py）
```

## 测试

`tools/` 里的脚本用 Playwright 驱动无头 Chrome，开无敌模式（`?god=1`）把各部分自动跑一遍并截图：

```bash
pip install playwright
node tools/check_script.mjs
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
CHROME=/path/to/chrome python3 tools/run_regression.py  # 原 19 项 + 补充固定机位，串行执行
```

URL 参数：`?q=low|medium|high` 画质，`?god=1` 无敌。难度（新兵 / 老兵 / 骨灰）在标题页「开始战役」或「设置与按键」里选，存在 localStorage。
浏览器检查记录在 `shots/regression/`；每项必须检查 `window.__errors`、页面异常及致命错误。固定机位截图需实际审阅，具体机位与尚未完成的验收见 `HANDOFF.md`。`.github/workflows/regression.yml` 可在 `v6-sandman` 推送后或手动触发；配置文件存在不表示已运行通过。

## 致谢与版权

- three.js（MIT）
- 部分材质/光照思路参考 [wquguru/fable52-fps-repro](https://github.com/wquguru/fable52-fps-repro)（MIT），源码里有注明
- 首页配乐为原创编曲，使用 OpenAI Sound 生成的钢琴和弦乐采样及游戏内敲击声。原战役配乐由 Gemini 生成。当前配音使用 OpenAI Sound 和 Qwen3-TTS 的合成声线，详见[配音说明](assets/speech/README.md)。
- 第一人称手部网格：WebXR Input Profiles 的 generic-hand（© 2019 Amazon，MIT 许可，见 `assets/hand/LICENSE.md`），npm 包 `@webxr-input-profiles/assets`
- 人物模型：Microsoft Rocketbox 人物库的 Military_Male_01/02/03/04/05、Police_Male_02、Pilot_Male_02（© 2020 Microsoft，MIT 许可，见 `assets/avatars/LICENSE.md`），由 `tools/avatar_convert.js` + `tools/make_avatars.py` 转换
- 人物动作捕捉片段：同一 Rocketbox 库的呼吸待机、走/跑、蹲姿、坐姿动画（MIT，见 `assets/motion/LICENSE.md`），由 `tools/avatar_anims.js` 转换
- 场景照片扫描贴图：Poly Haven 与 ambientCG（CC0 1.0），混凝土、钢、木板、木箱、道砟、岩石、矿道地面、各色油漆金属、树皮，清单见 `assets/tex/LICENSE.md`，由 `tools/make_textures.py` 生成
- 枪声与换弹声：The Free Firearm Sound Library（Still North Media / Ben Jaszczak，CC0 1.0），镜像 https://github.com/buddingmonkey/FreeFirearmsSFXLibrary ；具体用到哪些音轨见 `assets/sfx/README.md`
- 坠毁、爆炸、塌桥与风声：OpenGameArt 上的 CC0 实录（Spring Spring 的 Various Sound Effects 与 Mechanical Explosion，untamedpixels 的 150 Combat Sound Effects，Some Weirdo 的 windy ambient noise），叠层方式与页面链接见 `assets/sfx/README.md`，由 `tools/make_impacts.py` 生成
- 脚步声（雪地、混凝土、金属、木地板、碎石）：Kenney 的 Impact Sounds（CC0）、Thimras 的 Metal footsteps on concrete 与 Spring Spring 的 Various Sound Effects（OpenGameArt，CC0），切片与叠层方式见 `assets/sfx/README.md`，由 `tools/make_steps.py` 生成
- `assets/music/END_CREDITS.mp3` 是 Hans Zimmer & Lorne Balfe 的《Opening Credits》（《使命召唤：现代战争 2》原声），属于商业版权音乐；本版本按作者决定保留。
- 本作为粉丝自制、非商业、非官方作品；《使命召唤》及相关角色版权归 Activision 所有
