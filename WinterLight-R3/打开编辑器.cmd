@echo off
setlocal
pushd "%~dp0" || exit /b 1
set "WINTER_QA="
set "WINTER_QUERY="
set "ELECTRON_RUN_AS_NODE="
start "" "Engine\Godot_v4.5.1-stable_win64.exe" --path Godot --editor
popd
