from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models


class StudentProfile(models.Model):
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="student")
    usn = models.CharField(max_length=20, unique=True)
    full_name = models.CharField(max_length=120)
    email = models.EmailField(blank=True)
    phone = models.CharField(max_length=20, blank=True)
    programme = models.ForeignKey("curriculum.Programme", on_delete=models.PROTECT)
    admission_year = models.PositiveSmallIntegerField()
    current_semester = models.PositiveSmallIntegerField()
    mentor = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="mentees")
    profile_complete = models.BooleanField(default=False)
    is_sample = models.BooleanField(default=False)

    @property
    def scheme(self):
        return "2025" if self.admission_year >= 2025 else "2022"

    @property
    def graduation_batch(self):
        return self.admission_year + 4

    def __str__(self):
        return f"{self.usn} {self.full_name}"


class RolePreference(models.Model):
    MAX = 3
    student = models.ForeignKey(StudentProfile, on_delete=models.CASCADE, related_name="preferences")
    role = models.ForeignKey("careers.CareerRole", on_delete=models.CASCADE)
    rank = models.PositiveSmallIntegerField()

    class Meta:
        unique_together = [("student", "role")]
        ordering = ["rank"]


class Evidence(models.Model):
    SUBMITTED, AWAITING, REVISION, VERIFIED = "submitted", "awaiting_review", "revision_requested", "verified"
    STATUSES = [(SUBMITTED, "Evidence submitted"), (AWAITING, "Awaiting review"), (REVISION, "Revision requested"), (VERIFIED, "Verified")]
    KINDS = [("document", "Document"), ("repository", "Git repository"), ("project", "Project link")]
    student = models.ForeignKey(StudentProfile, on_delete=models.CASCADE, related_name="evidence")
    requirement = models.ForeignKey("careers.Requirement", on_delete=models.CASCADE)
    kind = models.CharField(max_length=12, choices=KINDS)
    url = models.URLField(max_length=500, blank=True)
    file = models.FileField(upload_to="evidence/%Y/%m/", blank=True)
    original_filename = models.CharField(max_length=200, blank=True)
    note = models.TextField(blank=True)
    status = models.CharField(max_length=20, choices=STATUSES, default=AWAITING)
    submitted_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    semester_at_submission = models.PositiveSmallIntegerField()

    class Meta:
        ordering = ["-submitted_at"]

    def clean(self):
        if self.kind == "document" and not self.file:
            raise ValidationError("A document submission needs a file.")
        if self.kind in ("repository", "project") and not self.url:
            raise ValidationError("A repository or project submission needs a link.")


class Review(models.Model):
    APPROVE, REVISE = "approve", "request_changes"
    evidence = models.ForeignKey(Evidence, on_delete=models.CASCADE, related_name="reviews")
    reviewer = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    decision = models.CharField(max_length=20, choices=[(APPROVE, "Approved"), (REVISE, "Revision requested")])
    feedback = models.TextField(blank=True)
    at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-at"]


class VerifiedSkill(models.Model):
    """Verified competency. Created ONLY by an authorised reviewer approving evidence.
    Keyed by skill_key so it is retained (and re-matched) when the student changes preferred roles."""
    student = models.ForeignKey(StudentProfile, on_delete=models.CASCADE, related_name="verified_skills")
    skill_key = models.CharField(max_length=40)
    requirement = models.ForeignKey("careers.Requirement", on_delete=models.PROTECT, help_text="Requirement the evidence was submitted against")
    evidence = models.ForeignKey(Evidence, on_delete=models.PROTECT)
    verified_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    verified_at = models.DateTimeField()
    semester = models.PositiveSmallIntegerField(help_text="Student's semester when verified")

    class Meta:
        unique_together = [("student", "skill_key")]


class AcademicRecord(models.Model):
    """VTU subject result (pass/fail) for a student."""
    student = models.ForeignKey(StudentProfile, on_delete=models.CASCADE, related_name="academic_records")
    course = models.ForeignKey("curriculum.Course", on_delete=models.PROTECT)
    semester = models.PositiveSmallIntegerField()
    passed = models.BooleanField()
    exam_session = models.CharField(max_length=20, blank=True)
    is_sample = models.BooleanField(default=False)

    class Meta:
        unique_together = [("student", "course")]
