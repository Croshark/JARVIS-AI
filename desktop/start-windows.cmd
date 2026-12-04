@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Nainstalujte Node.js 22 alebo novsi z https://nodejs.org a skuste znova.
  pause
  exit /b 1
)
node -e "if (!(Number(process.versions.node.split('.')[0]) >= 22)) process.exit(1)"
if errorlevel 1 (
  echo JARVIS PC vyzaduje Node.js 22 alebo novsi.
  pause
  exit /b 1
)
node server.mjs --open
if errorlevel 1 pause
