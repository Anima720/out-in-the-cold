# 弃于寒冬 · Windows 桌面版

[下载雪线之光 R2](https://github.com/Anima720/out-in-the-cold/releases/tag/winter-light-20261228-r2) 时选择 `out-in-the-cold-win-x64.zip`。完整解压后，双击 `OutInTheCold\弃于寒冬.exe`。GitHub 自动生成的 Source code 压缩包供开发者使用。

游戏自带 Electron 和 Chromium，在独立窗口中运行与网页相同的 Three.js / WebGL 2 场景。启动无需联网、安装 Node.js 或开启本地服务器。按 F11 切换全屏，Esc 暂停与释放鼠标，Alt + F4 退出。按 P 进入战地摄影后可按 S 保存 PNG。

桌面存档和设置位于 `%APPDATA%\OutInTheCold`，与在线网页和本地 HTML 分开。升级时退出游戏，完整解压新版到新目录即可。同一 Windows 用户的桌面版沿用进度。不要单独移动 EXE。

## 镜头与画质

从「设置与按键」或暂停菜单切换镜头。两档共用鼠标灵敏度、垂直视野和画质，分别保存震动、景深与中心参考点。舒适模式保留主动瞄准、光学倍率、后坐和探身位移。

| 项目 | 舒适 | 原版 |
|---|---|---|
| 默认震动 / 景深 | 0% / 25% | 75% / 85%，可读取旧设置 |
| 冲刺额外视野 | 0° | 4° |
| 横移侧倾 | 关闭 | 随横向速度变化 |
| 主动探身倾斜上限 | 约 1.2° | 约 10° |
| 额外落地下沉 | 原幅度的 12% | 完整幅度 |
| 开镜灵敏度 | 随视野逐渐变化 | 按倍率切换 |
| 断桥前的火箭齐射 | 保留手动视角 | 短暂引导视线看向桥面 |
| 中心参考点 | 默认开 | 默认关 |

若仍觉得转向过快，可先试灵敏度 0.85。若近景虚化影响辨认，可将景深设为 0%。用 F3 查看 P95 帧时间和渲染分辨率。遇到频繁卡顿，建议先开动态分辨率，逐档降低画质。过场和飞行仍含运动镜头，感到不适时应暂停休息。

## 开发与验收

用 Node.js 22.12 或以上版本，在仓库根目录运行以下命令。网页构建只依赖根目录的 npm 包。

```powershell
npm ci
npm ci --prefix desktop
npm run build:win
npm test
python tools/test_comfort.py
python tools/test_trigger.py
npm run test:win
```

生成的 Windows 程序位于 `dist/OutInTheCold-win32-x64/`，分享包为 `dist/out-in-the-cold-win-x64.zip`，单文件为 `dist/index.html`。如需预置运行时，可把 [Electron 45.8.2 的 win32-x64 ZIP](https://github.com/electron/electron/releases/tag/v45.8.2) 原名放在 `dist/runtime/`。脚本会校验预置文件的 SHA-256。

Python 浏览器测试使用 Playwright 和 Chromium。Windows 测试用独立临时存档启动打包后的程序，走新战役、跳过、移动、暂停与恢复，再启动核对检查点和设置。也可将解压后的 EXE 路径作为参数传给 `npm run test:win -- "路径"`，第二次会从构建目录启动。打包保留 Electron、Chromium 和游戏所用的素材声明。

应用图标为冬装士兵侧像，源图 `portrait.png` 由 OpenAI ImageGen 生成。更改源图后在 Windows PowerShell 中运行 `./desktop/make-icon.ps1`，可生成窗口图标、网页标签图标与七档 Windows 图标。常规打包直接使用仓库里的 ICO 和 PNG。
