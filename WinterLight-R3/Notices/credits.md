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
