from django.db import models


class Programme(models.Model):
    code = models.CharField(max_length=12, primary_key=True)
    name = models.CharField(max_length=120)

    def __str__(self):
        return self.code


class Course(models.Model):
    """A VTU course from the institution's selected checklist (Knowledge Base A)."""
    id = models.CharField(max_length=80, primary_key=True)  # "2022:BCS304"
    scheme = models.CharField(max_length=4)
    code = models.CharField(max_length=60)
    title = models.CharField(max_length=200)
    category = models.CharField(max_length=80)
    credits = models.CharField(max_length=8, blank=True)
    semesters = models.JSONField()          # e.g. [3] or [1, 2] for first-year cycle courses
    programmes = models.ManyToManyField(Programme, related_name="courses")
    variant = models.CharField(max_length=80, blank=True)
    objectives = models.JSONField(default=list)
    outcome_status = models.CharField(max_length=120)
    source = models.CharField(max_length=200)
    notes = models.CharField(max_length=300, blank=True)

    elective_slot = models.CharField(max_length=40, blank=True)

    @property
    def is_elective(self):
        """True for any course a student picks from options (electives, first-year ESC/ETC/PLC choices,
        ability-enhancement options): coverage from it depends on the student's choice."""
        return bool(self.elective_slot) or "Elective" in self.category or "choice" in self.category

    def __str__(self):
        return f"{self.code} {self.title}"


class CourseOutcome(models.Model):
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name="outcomes")
    co = models.CharField(max_length=8)
    text = models.TextField()
    bloom_level = models.PositiveSmallIntegerField(null=True)
    bloom_category = models.CharField(max_length=20, blank=True)
    bloom_method = models.CharField(max_length=120, blank=True)
    copo_vtu = models.CharField(max_length=200, blank=True, help_text="VTU's own CO-PO (first-year only; indicative)")
    copo_borrowed = models.JSONField(null=True, blank=True)
    copo_borrowed_source = models.CharField(max_length=200, blank=True)

    class Meta:
        ordering = ["course_id", "co"]
