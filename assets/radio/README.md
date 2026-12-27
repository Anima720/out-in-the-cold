# 序章广播

`bulletin.mp3` 是为本作剪辑的虚构战地广播。48 秒配合四页前情，末尾 1.5 秒与实景风声衔接。立体声、32 kHz、112 kbps。打包后本地解码，随游戏语音音量调节，播放时不联网，也不使用麦克风。

- “Reports of heavy fighting are coming in from eastern Siberia. The Russian president and his daughter are still missing.” 为本作编写，使用 OpenAI Sound 制作英语新闻播音。
- 英语和俄语通话片段来自本作 `assets/speech` 的 W_DECK、W_BRIEF、W_SIDES、W_DASH、W_HIT、W_RED、W_AIR、W_NORTH、W_TRANSFER、W_FLY、N_L01、N_L02、N_L09、N_L13、N_L17。各轨按机载通信和矿区调度两种频响分别处理，保留串台、断续和底噪。
- 背景沿用 [游戏音效库](../sfx/README.md) 的直升机、远景枪声和爆炸，另混入程序生成的无线电噪声与低频氛围。技术实现见 [opening-radio.js](../../src/opening-radio.js) 和 [opening-sound.js](../../src/opening-sound.js)。
