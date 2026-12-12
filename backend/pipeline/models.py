from django.db import models


class CoverageResult(models.Model):
    """Rules-engine output: one career requirement compared against one programme's VTU outcomes
    (scheme-specific) at the requirement's academic year. GAP = requirement − curriculum coverage."""
    COVERED, ELECTIVE, PARTIAL, GAP, UNKNOWN = "covered", "elective_only", "partial", "gap", "not_published"
    STATUSES = [(COVERED, "Curriculum covered"), (ELECTIVE, "Covered only by an elective"),
                (PARTIAL, "Partial / uncertain match"), (GAP, "Gap"), (UNKNOWN, "Syllabus not published")]
    scheme = models.CharField(max_length=4)
    programme = models.CharField(max_length=12)
    requirement = models.ForeignKey("careers.Requirement", on_delete=models.CASCADE, related_name="coverage")
    status = models.CharField(max_length=16, choices=STATUSES)
    semester = models.PositiveSmallIntegerField(help_text="Semester node where this requirement is shown")
    evidence = models.JSONField(default=list)        # matched outcomes [{course, code, title, co, text, term, where, semester, elective}]
    later_coverage = models.JSONField(default=list)  # matches beyond the requirement's year
    related = models.JSONField(default=list)         # retrieved nearest outcomes (not counted as coverage)
    method = models.CharField(max_length=40)         # "rules" | "rules+llm"
    rationale = models.TextField(blank=True)
    llm_judgement = models.JSONField(null=True, blank=True)

    class Meta:
        unique_together = [("scheme", "programme", "requirement")]
        indexes = [models.Index(fields=["scheme", "programme"])]


class PipelineRun(models.Model):
    kind = models.CharField(max_length=40)
    started = models.DateTimeField(auto_now_add=True)
    finished = models.DateTimeField(null=True)
    llm_used = models.BooleanField(default=False)
    summary = models.JSONField(default=dict)
