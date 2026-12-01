@echo off
chcp 65001 >nul
set PYTHONUTF8=1
cd /d "%~dp0"
set PY=
where py >nul 2>nul && set PY=py -3
if not defined PY where python >nul 2>nul && set PY=python
if not defined PY (echo Install Python 3.10+ from python.org first, tick "Add Python to PATH". & pause & exit /b 1)
if not exist venv\Scripts\python.exe (
  %PY% -m venv venv || (echo Could not create the virtual environment. & pause & exit /b 1)
  venv\Scripts\python -m pip install -q -r backend\requirements.txt || (echo Package install failed - check the internet connection and run again. & rmdir /s /q venv & pause & exit /b 1)
  venv\Scripts\python -m pip install -q pywebview >nul 2>nul
)
venv\Scripts\python launcher.py
pause
