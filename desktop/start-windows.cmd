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
powershell.exe -NoProfile -Command "if (-not $env:OPENAI_API_KEY) { $key = Read-Host 'OpenAI API kluc (Enter bez kluca spusti lokalny rezim)' -AsSecureString; if ($key.Length) { $env:OPENAI_API_KEY = [System.Net.NetworkCredential]::new('', $key).Password; $key.Dispose() } }; & node server.mjs --open; exit $LASTEXITCODE"
if errorlevel 1 pause
