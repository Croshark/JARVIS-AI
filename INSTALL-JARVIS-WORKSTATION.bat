@echo off
cd /d "%~dp0"
py -3 -m venv .jarvis-venv
if errorlevel 1 goto failed
.jarvis-venv\Scripts\python.exe -m pip install -r requirements-workstation.txt
if errorlevel 1 goto failed
echo Instalacia hotova. Spustite START-JARVIS-WORKSTATION.bat
pause
exit /b 0
:failed
echo Instalacia zlyhala. Skontrolujte Python 3 a internet pri prvom nastaveni.
pause
exit /b 1
