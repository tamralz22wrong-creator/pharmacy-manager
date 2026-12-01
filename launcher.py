"""Starts the pharmacy server and opens it in its own window (pywebview) or the browser."""
import os, subprocess, sys, threading, time, urllib.request, webbrowser
HERE = os.path.dirname(os.path.abspath(__file__)); BACK = os.path.join(HERE, "backend")
URL = "http://127.0.0.1:8765/"
def run(*a): subprocess.check_call([sys.executable, "manage.py", *a], cwd=BACK)
run("migrate", "--noinput", "-v", "0")
if not os.path.exists(os.path.join(BACK, ".initialized")):
    os.environ.update(DJANGO_SUPERUSER_USERNAME="admin", DJANGO_SUPERUSER_PASSWORD="admin123", DJANGO_SUPERUSER_EMAIL="a@a.com")
    run("createsuperuser", "--noinput"); run("seed_demo")
    open(os.path.join(BACK, ".initialized"), "w").write("1")
try: run("backup_db")   # automatic backup at every start
except Exception as e: print("Backup skipped:", e)
srv = subprocess.Popen([sys.executable, "manage.py", "runserver", "127.0.0.1:8765", "--noreload"], cwd=BACK)
for _ in range(40):
    try: urllib.request.urlopen(URL, timeout=1); break
    except Exception: time.sleep(0.5)
try:
    import webview
    webview.create_window("Pharmacy Manager", URL, width=1280, height=800); webview.start()
except ImportError:
    webbrowser.open(URL); print("Pharmacy Manager running at", URL, "- close this window to stop."); 
    try: srv.wait()
    except KeyboardInterrupt: pass
srv.terminate()
