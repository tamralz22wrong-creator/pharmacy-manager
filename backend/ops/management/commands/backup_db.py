from django.core.management.base import BaseCommand

from ops.backup import create_backup


class Command(BaseCommand):
    help = "Create a compressed backup of the database in backend/backups."

    def handle(self, *args, **options):
        path, manifest = create_backup(label="auto")
        self.stdout.write(self.style.SUCCESS(f"Backup written: {path} ({manifest['counts']})"))
