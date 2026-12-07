"""Start the pharmacy server and open it in its own window.

Used by Run.bat (Windows), run.sh (macOS/Linux) and `python launcher.py`.
Nothing here needs Node: the React app is already built into frontend/dist.
"""
import argparse
import os
import socket
import subprocess
import sys
import time
import urllib.request
import webbrowser
from pathlib import Path

HERE = Path(__file__).resolve().parent
BACKEND = HERE / "backend"
DEFAULT_PORT = 8765


def run(*args):
    subprocess.check_call([sys.executable, "manage.py", *args], cwd=BACKEND)


def free_port(start):
    for port in range(start, start + 20):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
            if sock.connect_ex(("127.0.0.1", port)) != 0:
                return port
    return start


def main():
    parser = argparse.ArgumentParser(description="Run the pharmacy manager locally.")
    parser.add_argument("--port", type=int, default=int(os.environ.get("PHARMACY_PORT", DEFAULT_PORT)))
    parser.add_argument("--demo", action="store_true", help="Fill an empty database with sample data.")
    parser.add_argument("--reset-demo", action="store_true", help="Rebuild the sample data from scratch.")
    parser.add_argument("--no-browser", action="store_true")
    args = parser.parse_args()

    os.chdir(BACKEND)
    run("migrate", "--noinput", "-v", "0")

    sys.path.insert(0, str(BACKEND))
    os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
    import django
    django.setup()
    from django.contrib.auth import get_user_model
    User = get_user_model()
    if not User.objects.exists():
        User.objects.create_superuser("admin", "admin@localhost", "admin123",
                                      first_name="مدير", role="pharmacist")
        print("=" * 62)
        print("  تم إنشاء حساب المدير: admin / admin123")
        print("  غيّر كلمة المرور من صفحة المستخدمين بعد أول دخول.")
        print("=" * 62)

    from catalog.models import Medicine
    if (args.demo or args.reset_demo) and (args.reset_demo or not Medicine.objects.exists()):
        run("seed_demo", *(["--reset"] if args.reset_demo else []))

    try:
        run("backup_db")  # automatic backup at every start
    except Exception as exc:  # noqa: BLE001 - a failed backup must not stop the app
        print("Backup skipped:", exc)

    port = free_port(args.port)
    url = f"http://127.0.0.1:{port}/"
    server = subprocess.Popen([sys.executable, "manage.py", "runserver", f"127.0.0.1:{port}", "--noreload"])
    for _ in range(60):
        try:
            urllib.request.urlopen(url + "api/health/", timeout=1)
            break
        except Exception:  # noqa: BLE001
            time.sleep(0.5)

    print(f"\n  Pharmacy Manager يعمل الآن على {url}\n  لإيقافه: أغلق هذه النافذة أو اضغط Ctrl+C\n")
    if not args.no_browser:
        try:
            import webview  # optional: a dedicated window instead of a browser tab
            webview.create_window("Pharmacy Manager", url, width=1360, height=860)
            webview.start()
        except Exception:  # noqa: BLE001
            webbrowser.open(url)
    try:
        server.wait()
    except KeyboardInterrupt:
        pass
    finally:
        server.terminate()


if __name__ == "__main__":
    main()
