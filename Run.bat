@echo off
cd /d "%~dp0"
where python >nul 2>nul || (echo Install Python 3.10+ from python.org first, tick "Add Python to PATH". & pause & exit /b)
if not exist venv ( python -m venv venv && venv\Scripts\pip install -q -r backend\requirements.txt pywebview )
venv\Scripts\python launcher.py
pause
