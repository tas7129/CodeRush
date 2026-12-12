"""SYNTHETIC SAMPLE DATA for development and demos. Every record is flagged is_sample=True and the UI labels it.
Real student data will replace this (team decision, 12 Dec 2026). Run: python manage.py seed_sample --reset"""
import random
from collections import defaultdict
from datetime import timedelta
from django.contrib.auth.models import User
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone
from accounts.models import Profile
from careers.models import CareerRole
from curriculum.models import Course, Programme
from students.models import StudentProfile, RolePreference, Evidence, Review, VerifiedSkill, AcademicRecord

PASSWORD = "curriculumlens"
FIRST = ["Aarav", "Diya", "Ishaan", "Ananya", "Rohan", "Meera", "Karthik", "Sneha", "Vikram", "Pooja", "Arjun", "Kavya", "Nikhil", "Riya",
         "Siddharth", "Aditi", "Rahul", "Nandini", "Varun", "Shreya", "Pranav", "Lakshmi", "Harsh", "Divya", "Manoj", "Tanvi", "Akash",
         "Bhavana", "Suresh", "Keerthi", "Yash", "Anjali", "Gautam", "Swathi", "Rakesh", "Neha", "Abhishek", "Priya", "Deepak", "Sanjana",
         "Kiran", "Megha", "Tarun", "Vidya", "Naveen", "Chaitra"]
LAST = ["Rao", "Sharma", "Iyer", "Reddy", "Nair", "Gowda", "Kulkarni", "Hegde", "Shetty", "Patil", "Menon", "Bhat", "Joshi", "Naik", "Prasad"]
ROLE_POOL = {"CSE": ["backend", "frontend", "ai_ml", "cloud_devops", "cybersecurity", "qa", "data_science"],
             "ISE": ["backend", "frontend", "cybersecurity", "qa", "cloud_devops", "data_science"],
             "AIML": ["ai_ml", "data_science", "backend", "cloud_devops"], "AIDS": ["data_science", "ai_ml", "backend", "cloud_devops"],
             "CSDS": ["data_science", "ai_ml", "backend", "frontend"], "ECE": ["embedded", "vlsi", "backend", "qa"]}
MENTORS = [("mentor.cse", "Dr. Ramesh Kumar", ["CSE", "AIML"]), ("mentor.ise", "Prof. Sunitha Murthy", ["ISE", "AIDS", "CSDS"]),
           ("mentor.ece", "Dr. Prakash Hegde", ["ECE"])]
COHORTS = [(2023, 7), (2024, 5), (2025, 3)]   # admission year, current semester in Dec 2026
REPOS = ["https://github.com/sample-student/{}", "https://gitlab.com/sample-student/{}"]


class Command(BaseCommand):
    help = "Create clearly labelled synthetic students, mentors, a placement user, evidence, reviews and VTU results."

    def add_arguments(self, p):
        p.add_argument("--reset", action="store_true")

    @transaction.atomic
    def handle(self, *a, **o):
        rnd = random.Random(42)
        if o["reset"]:
            sample = StudentProfile.objects.filter(is_sample=True)
            VerifiedSkill.objects.filter(student__in=sample).delete()
            Review.objects.filter(evidence__student__in=sample).delete()
            Evidence.objects.filter(student__in=sample).delete()
            AcademicRecord.objects.filter(student__in=sample).delete()
            sample.delete()
            User.objects.filter(profile__is_sample=True).delete()
        roles = {r.id: r for r in CareerRole.objects.all()}

        def mk(username, name, role, dept=""):
            u = User.objects.create_user(username=username, password=PASSWORD, first_name=name.split()[0], last_name=" ".join(name.split()[1:]))
            Profile.objects.create(user=u, role=role, department=dept, is_sample=True)
            return u

        mk("placement", "Placement Cell", "placement")
        if User.objects.filter(username="admin").exists():   # e.g. a Django superuser already called "admin"
            mk("pipeline.admin", "Pipeline Admin", "admin")
            self.stdout.write("  'admin' is taken by another account, so the pipeline demo login is 'pipeline.admin'")
        else:
            mk("admin", "Pipeline Admin", "admin")
        names = iter(rnd.sample([f"{f} {l}" for f in FIRST for l in LAST], 200))
        serial = defaultdict(int)
        now = timezone.now()
        for uname, mname, progs in MENTORS:
            mentor = mk(uname, mname, "mentor", progs[0])
            for i in range(14 if uname == "mentor.cse" else 15):   # mentor.cse's 15th mentee is the new student below
                prog = progs[i % len(progs)]
                adm, sem = COHORTS[i % 3]
                if prog == "CSAIML": continue
                serial[(prog, adm)] += 1
                code = {"CSE": "CS", "ISE": "IS", "AIML": "AI", "AIDS": "AD", "CSDS": "CD", "ECE": "EC"}[prog]
                usn = f"1CR{str(adm)[2:]}{code}{serial[(prog, adm)]:03d}"
                name = next(names)
                u = mk(usn.lower(), name, "student", prog)
                s = StudentProfile.objects.create(user=u, usn=usn, full_name=name, email=f"{usn.lower()}@sample.cmrit.invalid",
                                                  programme_id=prog, admission_year=adm, current_semester=sem, mentor=mentor,
                                                  profile_complete=True, is_sample=True)
                chosen = rnd.sample(ROLE_POOL[prog], rnd.choice([1, 2, 2, 3]))
                for k, rid in enumerate(chosen):
                    RolePreference.objects.create(student=s, role=roles[rid], rank=k + 1)
                self.academics(s, rnd)
                self.progress(s, chosen, roles, mentor, rnd, now)
        # one brand-new student with no profile details or roles yet (first-login flow)
        mentor = User.objects.get(username="mentor.cse")
        u = mk("1cr26cs001", "New Student", "student", "CSE")
        StudentProfile.objects.create(user=u, usn="1CR26CS001", full_name="", programme_id="CSE", admission_year=2026, current_semester=1,
                                      mentor=mentor, profile_complete=False, is_sample=True)
        self.stdout.write(self.style.SUCCESS(f"Sample data created. Password for every sample account: {PASSWORD}"))
        self.stdout.write("  admin (pipeline demo) / placement / mentor.cse / mentor.ise / mentor.ece / 1cr23cs001 (Sem 7) / 1cr26cs001 (new student)")

    def academics(self, s, rnd):
        courses = [c for c in Course.objects.filter(scheme=s.scheme, programmes=s.programme) if min(c.semesters) < s.current_semester]
        picked, seen = [], set()
        for c in sorted(courses, key=lambda c: c.code):
            if c.is_elective:
                group = (min(c.semesters), c.elective_slot or c.category)
                if group in seen: continue
                seen.add(group)
            picked.append(c)
        for c in picked:
            sem = min(c.semesters)
            AcademicRecord.objects.create(student=s, course=c, semester=sem, passed=rnd.random() > 0.07,
                                          exam_session=f"{'Jan/Feb' if sem % 2 else 'Jun/Jul'} {s.admission_year + (sem + 1) // 2}", is_sample=True)

    def progress(self, s, chosen, roles, mentor, rnd, now):
        reqs = [q for rid in chosen for q in roles[rid].requirements.all()]
        done = set()
        for sem in range(1, s.current_semester + 1):
            pool = list({q.skill_key: q for q in reqs if min(q.semester_band) <= sem and q.skill_key not in done}.values())
            n = min(len(pool), rnd.choice([0, 1, 1, 2, 2, 3]) if sem < s.current_semester else rnd.choice([0, 1]))
            for q in rnd.sample(pool, n):
                done.add(q.skill_key)
                when = now - timedelta(days=(s.current_semester - sem) * 180 + rnd.randint(5, 150))
                e = Evidence.objects.create(student=s, requirement=q, kind=rnd.choice(["repository", "project"]),
                                            url=rnd.choice(REPOS).format(q.skill_key.replace("_", "-")), note="Synthetic sample submission.",
                                            status=Evidence.VERIFIED, semester_at_submission=sem)
                Evidence.objects.filter(id=e.id).update(submitted_at=when)
                Review.objects.create(evidence=e, reviewer=mentor, decision=Review.APPROVE, feedback="Sample approval.")
                VerifiedSkill.objects.create(student=s, skill_key=q.skill_key, requirement=q, evidence=e, verified_by=mentor,
                                             verified_at=when + timedelta(days=3), semester=sem)
        pending = list({q.skill_key: q for q in reqs if q.skill_key not in done and min(q.semester_band) <= s.current_semester}.values())
        for q in rnd.sample(pending, min(len(pending), rnd.choice([0, 0, 1, 1, 2]))):
            done.add(q.skill_key)
            st = rnd.choice([Evidence.AWAITING, Evidence.AWAITING, Evidence.REVISION])
            e = Evidence.objects.create(student=s, requirement=q, kind="repository", url=f"https://github.com/sample-student/{q.skill_key.replace('_', '-')}",
                                        note="Synthetic sample submission.", status=st, semester_at_submission=s.current_semester)
            if st == Evidence.REVISION:
                Review.objects.create(evidence=e, reviewer=mentor, decision=Review.REVISE,
                                      feedback="Sample feedback: add a README explaining how the project demonstrates this skill.")
