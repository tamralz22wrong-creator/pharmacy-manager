from django.core.management.base import BaseCommand
from inventory.admin_api import make_backup

class Command(BaseCommand):
    help = "Save a timestamped copy of the database in backend/backups (keeps the last 14)"
    def handle(self, *a, **k):
        self.stdout.write(f"Backup saved: {make_backup('auto')}")
