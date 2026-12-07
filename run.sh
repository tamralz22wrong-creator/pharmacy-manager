#!/usr/bin/env bash
# macOS / Linux launcher. Windows uses Run.bat.
set -euo pipefail
cd "$(dirname "$0")"

PY=${PYTHON:-python3}
if [ ! -x venv/bin/python ]; then
  echo "Preparing the app for the first run..."
  "$PY" -m venv venv
  venv/bin/python -m pip install --upgrade pip -q
  venv/bin/python -m pip install -q -r backend/requirements.txt
fi
if [ ! -f frontend/dist/index.html ]; then
  echo "The interface build is missing (frontend/dist). Run: cd frontend && npm install && npm run build"
  exit 1
fi
exec venv/bin/python launcher.py "$@"
