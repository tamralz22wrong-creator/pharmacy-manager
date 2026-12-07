@echo off
chcp 65001 >nul
setlocal
set PYTHONUTF8=1
cd /d "%~dp0"
title Pharmacy Manager - صيدلية النور

set PY=
where py >nul 2>nul && set PY=py -3
if not defined PY where python >nul 2>nul && set PY=python
if not defined PY (
  echo.
  echo [X] Python not found. Install Python 3.10+ from python.org
  echo     and tick "Add Python to PATH", then run this file again.
  echo.
  pause
  exit /b 1
)

if not exist venv\Scripts\python.exe (
  echo Preparing the app for the first run - this can take a minute...
  %PY% -m venv venv || (echo [X] Could not create the environment. & pause & exit /b 1)
  venv\Scripts\python -m pip install --upgrade pip -q
  venv\Scripts\python -m pip install -q -r backend\requirements.txt || (
    echo [X] Package install failed. Check the internet connection and run again.
    rmdir /s /q venv
    pause
    exit /b 1
  )
  venv\Scripts\python -m pip install -q pywebview >nul 2>nul
)

if not exist frontend\dist\index.html (
  echo [X] The interface build is missing ^(frontend\dist^).
  echo     Re-download the project or run: cd frontend ^&^& npm install ^&^& npm run build
  pause
  exit /b 1
)

venv\Scripts\python launcher.py %*
if errorlevel 1 pause
endlocal
