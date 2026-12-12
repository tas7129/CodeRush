from collections import Counter
from django.core.management.base import BaseCommand
from django.utils import timezone
from pipeline import rules, llm
from pipeline.models import CoverageResult, PipelineRun


class Command(BaseCommand):
    help = "Run retrieval + rules engine (+ LLM refinement when ANTHROPIC_API_KEY is set) for every programme/role."

    def add_arguments(self, p):
        p.add_argument("--no-llm", action="store_true")

    def handle(self, *a, **o):
        run = PipelineRun.objects.create(kind="coverage", llm_used=llm.available() and not o["no_llm"])
        n = rules.build(use_llm=not o["no_llm"])
        c = Counter(CoverageResult.objects.values_list("status", flat=True))
        run.summary = {"results": n, "by_status": dict(c), "llm": run.llm_used}
        run.finished = timezone.now(); run.save()
        self.stdout.write(f"{n} results; {dict(c)}; LLM used: {run.llm_used}")
