# 弃于寒冬 · 雪线之光 R3

这个目录是 Windows x64 的 Godot 桌面版。分支根目录保留了原网页战役的 R2 源码，基准提交为 `ae790f632a89f46d898c5f7d0b99352e7702be11`。剧情、碰撞、任务和界面由原有脚本驱动，Godot Forward+ 实时绘制场景、人物和第一人称装备。R3 的内容变化见[工程说明](工程说明.md)，键位见[开始游戏](Tools/开始游戏.txt)。

仓库包含渲染工程、脚本、离线资源生成工具、原生计时扩展以及测试代码。个人存档、运行日志、内部对照素材、引擎和第三方运行环境均未纳入 Git。分支根目录中的网页试玩和 R2 下载链接仍对应原先发布的版本。

## 准备源码

在本分支根目录打开 PowerShell，使用 64 位 Python 3.13、Node.js 22.12 或同代的较新版本和 npm。以下命令通过文件清单核对 1,227 个底稿文件，保留原网页目录，再生成单独的 Origin 镜像和单文件资源。已修改的底稿不会被脚本直接覆盖。

```powershell
Set-Location -LiteralPath .\WinterLight-R3
$env:PYTHONUTF8='1'
python Tools/restore_origin.py
Push-Location -LiteralPath .\Origin
npm ci
npm run build
Pop-Location
python Tools/restore_origin.py --html Origin/dist/index.html
python Tools/origin_check.py
```

也可把已保存的 R2 网页文件传给第二次调用的 `--html`。要求 SHA-256 为 `74595d448214d1f3e383683a89e7456f548187052030281fa1d0871e604c007f`。构建脚本会核对该值。

## 准备 Windows 运行环境

1. 把 Godot 4.5.1 stable Windows x64 的编辑器和控制台程序放入 `Engine`，文件名保留 `Godot_v4.5.1-stable_win64.exe` 及 `Godot_v4.5.1-stable_win64_console.exe`。在旁边创建一个名为 `_sc_` 的空文件，用于便携模式。将同版本 Windows 导出模板放在 `Engine/editor_data/export_templates/4.5.1.stable/windows_release_x86_64.exe`。
2. 将 Electron 45.8.2 的 Windows x64 发行包解到 `Offscreen`，使 `Offscreen/electron.exe` 和配套 DLL、资源及许可文件在同一层。脚本程序使用本机回环连接。
3. 双击「重新打包脚本.cmd」生成本机运行的脚本，再双击「启动工程.cmd」。仅需游玩时可使用完整的 Windows 发行目录。
4. 如需制作便携发行包，在本目录执行 `python Tools/package.py --zip`。输出位于 `Build/WinterLight` 和同级 ZIP 文件。若在编辑器直接 F5 运行，也需要先完成前两步并打包脚本。

场景模型和程序化纹理已在 Godot/Scenery 内。需要调整烘焙内容时参考[工程说明](工程说明.md)。新版本未重新验证全战役通关。画面比对工具需要另外生成本地旧版和新版截图。素材与依赖说明见 [Notices](Notices) 和[原网页说明](../README.md)。
