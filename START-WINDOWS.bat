@echo off
setlocal enableextensions
chcp 65001 >nul
cd /d "%~dp0"

title Image Solutions - Windows Launcher

echo ============================================================
echo   Image Solutions - Local Browser Launcher (Windows)
echo ============================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js is not installed on this computer.
  echo Please install Node.js LTS from https://nodejs.org/ and run START-WINDOWS.bat again.
  echo.
  start "" "https://nodejs.org/"
  pause
  exit /b 1
)

where npm >nul 2>nul
if errorlevel 1 (
  echo [ERROR] npm was not found. Please reinstall Node.js LTS from https://nodejs.org/.
  echo.
  pause
  exit /b 1
)

if not exist "node_modules\.bin\tsx.cmd" goto do_install
if not exist "node_modules\vite\package.json" goto do_install
if not exist "node_modules\qrcode\package.json" goto do_install
goto after_install

:do_install
echo [1/3] Installing required packages ^(first time only^)...
echo.
call npm install --no-audit --no-fund
if errorlevel 1 (
  echo.
  echo [INFO] Retrying package installation with peer compatibility mode...
  call npm install --legacy-peer-deps --no-audit --no-fund
  if errorlevel 1 (
    echo.
    echo [ERROR] Failed to install packages. Please check your internet connection and try again.
    pause
    exit /b 1
  )
)
echo.

:after_install

for /f "usebackq delims=" %%P in (`node -e "const net=require('net');function tryPort(p){const s=net.createServer();s.once('error',()=>tryPort(p+1));s.once('listening',()=>{s.close(()=>{console.log(p);process.exit(0);});});s.listen(p,'127.0.0.1');}tryPort(3000);"`) do set "APP_PORT=%%P"
if "%APP_PORT%"=="" set "APP_PORT=3000"

set "PORT=%APP_PORT%"
set "NODE_ENV=development"

echo [2/3] Launching Image Solutions on http://localhost:%APP_PORT% ...
echo [3/3] Opening your default browser automatically once ready...
echo.
echo Keep this window open while using the site. Press Ctrl+C to stop.
echo ============================================================
echo.

start "" /b node "%~dp0scripts\open-when-ready.mjs" %APP_PORT%
call npm run dev

if errorlevel 1 (
  echo.
  echo [ERROR] The local server stopped unexpectedly.
  pause
)

endlocal
