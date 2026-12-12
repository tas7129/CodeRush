from django.db import models


class CareerRole(models.Model):
    id = models.CharField(max_length=20, primary_key=True)
    name = models.CharField(max_length=80)
    domain = models.CharField(max_length=40)
    source_roadmaps = models.JSONField(default=list)
    roadmap_source_note = models.TextField(blank=True)

    def __str__(self):
        return self.name


class Requirement(models.Model):
    """A career-path requirement (Knowledge Base B) with provenance and validation status."""
    LEVELS = ["fundamentals", "intermediate", "advanced", "specialisation"]
    id = models.CharField(max_length=30, primary_key=True)
    role = models.ForeignKey(CareerRole, on_delete=models.CASCADE, related_name="requirements")
    skill_key = models.CharField(max_length=40, db_index=True)
    name = models.CharField(max_length=120)
    description = models.TextField()
    level = models.CharField(max_length=16)
    academic_year = models.PositiveSmallIntegerField(null=True)
    semester_band = models.JSONField()
    level_basis = models.TextField()
    validation_status = models.CharField(max_length=40)
    roadmap_nodes = models.JSONField(default=list)
    jd_support = models.JSONField(default=dict)
    match_terms = models.TextField()
    weak_terms = models.TextField(blank=True, null=True)
    prerequisites = models.JSONField(default=list)
    extraction_confidence = models.CharField(max_length=10)
    order = models.PositiveSmallIntegerField(default=0)
    practice = models.TextField(blank=True)               # what to build/do to learn and show this skill (team-written)
    roadmap_links = models.JSONField(default=list)        # roadmap.sh pages this requirement points at (links only)

    class Meta:
        ordering = ["role_id", "order"]


class JobDescription(models.Model):
    role_label = models.CharField(max_length=80)
    roles = models.ManyToManyField(CareerRole, related_name="job_descriptions")
    company = models.CharField(max_length=120)
    title = models.CharField(max_length=200)
    location = models.CharField(max_length=120)
    posted = models.CharField(max_length=80)
    experience = models.CharField(max_length=120)
    qualification = models.CharField(max_length=200)
    required_skills = models.TextField()
    preferred_skills = models.TextField(blank=True)
    source = models.CharField(max_length=60)
    link = models.URLField(max_length=400)
    note = models.CharField(max_length=200, blank=True)
