from django.conf import settings
from django.db import models


class Profile(models.Model):
    """Role attached to a Django user. Access rules (docs §2.5): student = own profile and roadmap;
    mentor = assigned mentees only; placement = all students, every access logged."""
    STUDENT, MENTOR, PLACEMENT, ADMIN = "student", "mentor", "placement", "admin"
    # admin = demo login that only shows how the AI pipeline works; it never sees student data
    ROLES = [(STUDENT, "Student"), (MENTOR, "Faculty Mentor"), (PLACEMENT, "Placement Cell"), (ADMIN, "Pipeline admin (demo)")]
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="profile")
    role = models.CharField(max_length=16, choices=ROLES)
    department = models.CharField(max_length=16, blank=True)
    is_sample = models.BooleanField(default=False, help_text="Synthetic account created by seed_sample")

    def __str__(self):
        return f"{self.user.username} ({self.role})"


class AccessLog(models.Model):
    """Placement Cell access is logged (architecture slide)."""
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True)
    role = models.CharField(max_length=16)
    method = models.CharField(max_length=8)
    path = models.CharField(max_length=300)
    query = models.CharField(max_length=500, blank=True)
    at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-at"]
