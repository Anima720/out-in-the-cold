@echo off
setlocal
pushd "%~dp0" || exit /b 1
set "WINTER_QA="
set "WINTER_QUERY="
set "ELECTRON_RUN_AS_NODE="
if not exist "Godot\.godot\global_script_class_cache.cfg" (
  "Engine\Godot_v4.5.1-stable_win64_console.exe" --headless --path Godot --import
  if errorlevel 1 goto fail
)
start "" "Engine\Godot_v4.5.1-stable_win64.exe" --path Godot
popd
exit /b 0
:fail
echo Godot import failed. Please check the folder and available disk space.
popd
pause
exit /b 1
