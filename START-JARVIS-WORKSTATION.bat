@echo off
cd /d "%~dp0"
set HF_HUB_OFFLINE=1
set TRANSFORMERS_OFFLINE=1
set OLLAMA_NO_CLOUD=1
if exist .jarvis-venv\Scripts\python.exe (
  .jarvis-venv\Scripts\python.exe jarvis_desktop.py
) else (
  py -3 jarvis_desktop.py
)
if errorlevel 1 pause
