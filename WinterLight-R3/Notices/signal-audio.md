# 《留灯人》与冬季场景音频

这六份素材由 OpenAI Sound 根据下列文字生成，未采样现有游戏。保留了项目原有的战役配乐、片尾曲和对白音量设置。既有录音的来源见 [音效说明](sfx/README.md) 和 [项目说明](../README.md)。

| 文件 | 在游戏中的用途 |
| --- | --- |
| [DISPATCH.mp3](music/DISPATCH.mp3) | 夜班电报收录时的钢琴短句 |
| [ALLHOME.mp3](music/ALLHOME.mp3) | 求救坐标发出后的片尾回电 |
| [knockcode0.mp3](sfx/knockcode0.mp3) | 三下敲管道的声音，走音效音量 |
| [railbed0.mp3](sfx/railbed0.mp3) | 列车轮轨，按车速调速，和井架电机分开 |
| [rotorcraft0.mp3](sfx/rotorcraft0.mp3) | 直升机旋翼，跟随飞行器方位和距离 |
| [windowpane0.mp3](sfx/windowpane0.mp3) | 雷达站玻璃被击碎时播放 |

仓库直接使用上述 MP3。原始 WAV 有独立副本时，按下方名称放入各自子目录，例如 `sources/dispatch/dispatch.wav`，运行 `python tools/mix_signal.py sources` 重新混音。工具需要 FFmpeg、NumPy 和 SciPy。轮轨和旋翼每轮 4.5 秒，首尾交叠 0.6 秒，前后各保留 0.15 秒环绕样本。脚本对解码后的音频检查峰值，并分别按 48 和 44.1 kHz 检查接缝。

游戏通过现有 Web Audio 总线控制背景音乐和环境音的音量。靠近战斗、受伤及收到电报时会调整背景音乐，早期反射声只来自送入混响的信号。本版默认播放配音，设置中的对白音量可单独调至零。浏览器测试见 [test_field_audio.py](../tools/test_field_audio.py)。

## 原始提示词

### dispatch · 4.6 s

A short original four-second musical motif to punctuate finding a lost message in a cinematic winter mystery game. On the very first beat an intimate felt piano plays three clear notes, D F E, the third is held to ring out above a low bowed cello D, very gentle, haunting and tactile. The sound hangs in the air of a frosty high ceiling hall, with a beautiful natural reverb fading to stillness by the end. Instrumental music only, no voice, no singing, no percussion.

### allhome · 5.1 s

Create an original short cinematic game score ending tag for a quiet civilian rescue. An intimate felt piano answers with three isolated notes E4 F4 D4, followed by a warm, understated resolving D major add9 on piano and a gentle brief swell of con sordino violas and cello. Sparse, fragile and grateful. First note right on the downbeat. Let final notes ring out naturally to near silence. Small concert hall, 68 bpm, high fidelity instrumental music only. No vocals, words, percussion, risers, effects or wind.

### knockcode · 3.6 s

An original isolated diegetic foley signal in a narrative game. Exactly three hand knocks with a heavy wooden hammer on the side of a large hollow cast-iron heating pipe. Two short distinct hollow tok-tok sounds close together and a slightly delayed firm third knock, each with a soft resonating metallic low-mid ping. In the acoustic of a deserted underground service tunnel, close mic, single source, very clear transients, decaying echoes into quiet. Remain silent after the three knocks. No music, no wind, no people or speech, no crackling.

### windowpane · 3.1 s

An isolated sound effect of a large brittle single-pane glass window shattering instantly at the start, sharp crack followed by many different-sized glass shards raining onto a hard concrete floor, cascading tinkles die away in a quiet room. Natural, highly detailed, no music, no voices.

### railbed · 5.1 s

Close location recording of heavy steel freight train wheels on rails from a passenger standing outside on a flatcar above a bogie. Underlying low rolling mass, metallic rattling, recurring paired ka-klunk rhythms over bolted rail joints at a constant medium-fast speed. Consistent texture, steady start and finish for looping, no horn, no talking, no other sounds, no music.

### rotorcraft · 5.1 s

Heavy transport helicopter hover sound effect with a natural deep, loud whup-whup-whup blade slap and a soft high turbine whine, steady throttle, clear outdoor sound from the ground 35 meters away, high detail. Same timbre from start to end for seamless looping. No flyby, no speech, no music.
