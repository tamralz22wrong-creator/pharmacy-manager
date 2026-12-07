from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):
    """A pharmacy employee. The role decides what the server lets them do."""

    class Role(models.TextChoices):
        PHARMACIST = "pharmacist", "صيدلي / مدير"
        CASHIER = "cashier", "كاشير"

    role = models.CharField("الدور", max_length=20, choices=Role.choices, default=Role.CASHIER)
    phone = models.CharField("الهاتف", max_length=40, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "مستخدم"
        verbose_name_plural = "المستخدمون"
        ordering = ["username"]

    def save(self, *args, **kwargs):
        if self.is_superuser:
            self.role = self.Role.PHARMACIST
        super().save(*args, **kwargs)

    @property
    def is_pharmacist(self):
        return self.role == self.Role.PHARMACIST

    @property
    def display_name(self):
        return self.get_full_name() or self.username

    def __str__(self):
        return f"{self.display_name} ({self.get_role_display()})"


class AuditLog(models.Model):
    """Who changed what. Written for every sensitive action, readable by pharmacists."""

    user = models.ForeignKey(User, null=True, blank=True, on_delete=models.SET_NULL, related_name="audit_entries")
    action = models.CharField(max_length=60, db_index=True)
    entity = models.CharField(max_length=40, blank=True)
    entity_id = models.CharField(max_length=40, blank=True)
    detail = models.JSONField(default=dict, blank=True)
    ip = models.CharField(max_length=64, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        verbose_name = "سجل تدقيق"
        verbose_name_plural = "سجل التدقيق"
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.created_at:%Y-%m-%d %H:%M} {self.user} {self.action}"


def log(user, action, entity="", entity_id="", detail=None, ip=""):
    return AuditLog.objects.create(
        user=user if getattr(user, "is_authenticated", False) else None,
        action=action,
        entity=entity,
        entity_id=str(entity_id or ""),
        detail=detail or {},
        ip=ip or "",
    )
