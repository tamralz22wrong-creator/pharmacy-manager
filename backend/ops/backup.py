"""Backup and restore.

A backup is one zip holding a consistent copy of the database (taken with
SQLite's own backup API, not a file copy) plus a manifest that names the app
version and the row counts, so a restore can refuse a file it does not understand.
"""
import csv
import io
import json
import shutil
import sqlite3
import zipfile
from datetime import datetime
from pathlib import Path

from django.conf import settings
from django.utils import timezone

REQUIRED_TABLES = {"accounts_user", "catalog_medicine", "catalog_batch", "sales_sale"}


def db_path():
    return Path(settings.DATABASES["default"]["NAME"])


def counts():
    from accounts.models import User
    from catalog.models import Medicine, Purchase
    from sales.models import Sale
    return {"users": User.objects.count(), "medicines": Medicine.objects.count(),
            "sales": Sale.objects.count(), "purchases": Purchase.objects.count()}


def create_backup(label="manual"):
    settings.BACKUP_DIR.mkdir(parents=True, exist_ok=True)
    stamp = timezone.localtime().strftime("%Y%m%d-%H%M%S")
    target = settings.BACKUP_DIR / f"pharmacy-{label}-{stamp}.zip"
    tmp_db = settings.BACKUP_DIR / f".tmp-{stamp}.sqlite3"
    source = sqlite3.connect(str(db_path()))
    try:
        dest = sqlite3.connect(str(tmp_db))
        with dest:
            source.backup(dest)
        dest.close()
    finally:
        source.close()
    manifest = {
        "app": "pharmacy-manager",
        "app_version": settings.APP_VERSION,
        "created_at": timezone.now().isoformat(),
        "counts": counts(),
        "database": "db.sqlite3",
    }
    with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED) as zf:
        zf.write(tmp_db, "db.sqlite3")
        zf.writestr("manifest.json", json.dumps(manifest, ensure_ascii=False, indent=2))
    tmp_db.unlink(missing_ok=True)
    prune()
    return target, manifest


def prune():
    keep = max(1, int(settings.BACKUP_KEEP))
    files = sorted(settings.BACKUP_DIR.glob("pharmacy-*.zip"), key=lambda p: p.stat().st_mtime, reverse=True)
    for old in files[keep:]:
        old.unlink(missing_ok=True)


def list_backups():
    settings.BACKUP_DIR.mkdir(parents=True, exist_ok=True)
    rows = []
    for path in sorted(settings.BACKUP_DIR.glob("pharmacy-*.zip"),
                       key=lambda p: p.stat().st_mtime, reverse=True):
        info = {"name": path.name, "size": path.stat().st_size,
                "created_at": datetime.fromtimestamp(path.stat().st_mtime,
                                                     tz=timezone.get_current_timezone()).isoformat()}
        try:
            with zipfile.ZipFile(path) as zf:
                if "manifest.json" in zf.namelist():
                    manifest = json.loads(zf.read("manifest.json"))
                    info["counts"] = manifest.get("counts", {})
                    info["app_version"] = manifest.get("app_version", "")
        except (zipfile.BadZipFile, json.JSONDecodeError, OSError):
            info["broken"] = True
        rows.append(info)
    return rows


def inspect_upload(upload):
    """Validate an uploaded backup and return (manifest, path_to_extracted_db)."""
    raw = upload.read()
    if not raw:
        raise ValueError("الملف فارغ.")
    work_dir = settings.BACKUP_DIR / ".restore"
    if work_dir.exists():
        shutil.rmtree(work_dir)
    work_dir.mkdir(parents=True, exist_ok=True)
    if raw[:2] == b"PK":
        archive = work_dir / "upload.zip"
        archive.write_bytes(raw)
        with zipfile.ZipFile(archive) as zf:
            names = zf.namelist()
            if "db.sqlite3" not in names:
                raise ValueError("الأرشيف لا يحتوي على قاعدة بيانات (db.sqlite3).")
            zf.extract("db.sqlite3", work_dir)
            manifest = {}
            if "manifest.json" in names:
                try:
                    manifest = json.loads(zf.read("manifest.json"))
                except json.JSONDecodeError:
                    manifest = {}
    else:
        db_file = work_dir / "db.sqlite3"
        db_file.write_bytes(raw)
        manifest = {}
    candidate = work_dir / "db.sqlite3"
    try:
        conn = sqlite3.connect(str(candidate))
        try:
            tables = {row[0] for row in conn.execute("SELECT name FROM sqlite_master WHERE type='table'")}
            conn.execute("PRAGMA integrity_check").fetchone()
        finally:
            conn.close()
    except sqlite3.DatabaseError as exc:
        raise ValueError(f"الملف ليس قاعدة بيانات صالحة: {exc}")
    missing = REQUIRED_TABLES - tables
    if missing:
        raise ValueError("قاعدة البيانات لا تنتمي لهذا البرنامج (جداول ناقصة).")
    version = manifest.get("app_version")
    if version and str(version).split(".")[0] != settings.APP_VERSION.split(".")[0]:
        raise ValueError(f"النسخة الاحتياطية من إصدار مختلف ({version}) — تحتاج نفس الإصدار.")
    return manifest, candidate


def restore_from(candidate):
    """Swap the live database for the uploaded one, keeping a safety copy first."""
    safety, _ = create_backup(label="before-restore")
    from django.db import connections
    connections.close_all()
    live = db_path()
    for suffix in ("-wal", "-shm"):
        Path(str(live) + suffix).unlink(missing_ok=True)
    shutil.copyfile(candidate, live)
    return safety


def csv_response(rows, header, filename):
    from django.http import HttpResponse
    buffer = io.StringIO()
    buffer.write("\ufeff")  # Excel needs the BOM to show Arabic correctly
    writer = csv.writer(buffer)
    writer.writerow(header)
    for row in rows:
        writer.writerow(row)
    response = HttpResponse(buffer.getvalue(), content_type="text/csv; charset=utf-8")
    response["Content-Disposition"] = f'attachment; filename="{filename}"'
    return response
