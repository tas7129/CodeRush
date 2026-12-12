"""Load the knowledge bases produced by data/pipeline into the database (idempotent)."""
import json
from django.conf import settings
from django.core.management.base import BaseCommand
from django.db import transaction
from curriculum.models import Programme, Course, CourseOutcome
from careers.models import CareerRole, Requirement, JobDescription

JD_ROLE = {"Software developer (backend/full-stack)": ["backend", "frontend"], "Frontend developer": ["frontend"],
           "Data analyst / data scientist": ["data_science"], "ML / AI engineer": ["ai_ml"], "Cloud / DevOps": ["cloud_devops"],
           "Cybersecurity": ["cybersecurity"], "QA / testing": ["qa"], "VLSI design / verification": ["vlsi"],
           "Embedded software / firmware": ["embedded"]}


class Command(BaseCommand):
    help = "Load curriculum (KB A), career requirements (KB B) and job descriptions."

    @transaction.atomic
    def handle(self, *a, **o):
        d = settings.DATA_DIR
        cur = json.load(open(d / "kb/curriculum.json"))
        for p in cur["programmes"]:
            Programme.objects.update_or_create(code=p["code"], defaults={"name": p["name"]})
        CourseOutcome.objects.all().delete()
        for c in cur["courses"]:
            obj, _ = Course.objects.update_or_create(id=c["id"], defaults=dict(
                scheme=c["scheme"], code=c["code"], title=c["title"], category=c["category"], credits=str(c["credits"] or ""),
                semesters=c["semesters"], variant=c["variant"] or "", objectives=c["objectives"], outcome_status=c["outcome_status"],
                source=c["source"] or "", notes=c["notes"] or "", elective_slot=c["elective_slot"] or ""))
            obj.programmes.set(c["programmes"])
            for oc in c["outcomes"]:
                b = oc.get("copo_borrowed") or {}
                CourseOutcome.objects.create(course=obj, co=oc["co"], text=oc["text"], bloom_level=oc["bloom_level"],
                                             bloom_category=oc["bloom_category"] or "", bloom_method=oc["bloom_method"] or "",
                                             copo_vtu=oc.get("copo_vtu_indicative") or "", copo_borrowed=b.get("values"),
                                             copo_borrowed_source=b.get("source", ""))
        car = json.load(open(d / "kb/career_requirements.json"))
        for r in car["roles"]:
            role, _ = CareerRole.objects.update_or_create(id=r["id"], defaults=dict(
                name=r["name"], domain=r["domain"], source_roadmaps=r["source_roadmaps"], roadmap_source_note=r["roadmap_source_note"] or ""))
            for i, q in enumerate(r["requirements"]):
                Requirement.objects.update_or_create(id=q["id"], defaults=dict(
                    role=role, skill_key=q["skill_key"], name=q["name"], description=q["description"], level=q["level"],
                    academic_year=q["academic_year"], semester_band=q["semester_band"], level_basis=q["level_basis"],
                    validation_status=q["validation_status"], roadmap_nodes=q["roadmap_nodes"], jd_support=q["jd_support"],
                    match_terms=q["match_terms"], weak_terms=q["weak_terms"], prerequisites=q["prerequisites"],
                    extraction_confidence=q["extraction_confidence"], order=i,
                    practice=q.get("practice", ""), roadmap_links=q.get("roadmap_links", [])))
        JobDescription.objects.all().delete()
        for j in json.load(open(d / "sources/job_descriptions.json")):
            jd = JobDescription.objects.create(role_label=j["Role"], company=j["Company"], title=j["Job title"], location=j["Location"],
                                               posted=j["Posted"], experience=j["Experience asked"], qualification=j["Qualification"],
                                               required_skills=j["Required skills"], preferred_skills=j["Preferred skills"],
                                               source=j["Source"], link=j["Link"], note=j["Note"])
            jd.roles.set(JD_ROLE[j["Role"]])
        self.stdout.write(f"programmes={Programme.objects.count()} courses={Course.objects.count()} outcomes={CourseOutcome.objects.count()} "
                          f"roles={CareerRole.objects.count()} requirements={Requirement.objects.count()} jds={JobDescription.objects.count()}")
