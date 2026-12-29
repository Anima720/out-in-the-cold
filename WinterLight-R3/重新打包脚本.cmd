@echo off
setlocal
pushd "%~dp0" || exit /b 1
set "ELECTRON_RUN_AS_NODE=1"
"Offscreen\electron.exe" Tools\bundle.cjs
if errorlevel 1 goto fail
echo Simulation bundle ready. Restart the running game to reload.
popd
exit /b 0
:fail
echo Build failed. See the message above.
popd
pause
exit /b 1
