@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo Install Node.js 22.12 or newer with npm, then run this file again.
  pause
  exit /b 1
)
if not exist "node_modules\.bin\vite.cmd" (
  call npm ci
  if errorlevel 1 goto failed
)
node scripts/launch.mjs
if errorlevel 1 goto failed
exit /b 0
:failed
echo Startup failed. Read the message above.
pause
exit /b 1
