from django.contrib.auth.models import User
from django.core.management import call_command
from django.test import TestCase
from rest_framework.test import APIClient
from accounts.models import Profile, AccessLog
from students.models import StudentProfile, Evidence, VerifiedSkill, RolePreference


class WorkflowTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("load_knowledge", verbosity=0)
        call_command("build_coverage", "--no-llm", verbosity=0)
        cls.mentor = cls._user("m1", "mentor")
        cls.other_mentor = cls._user("m2", "mentor")
        cls.placement = cls._user("pc", "placement")
        su = cls._user("s1", "student")
        cls.student = StudentProfile.objects.create(user=su, usn="1CR23CS999", full_name="Test Student", programme_id="CSE",
                                                    admission_year=2023, current_semester=5, mentor=cls.mentor, profile_complete=True)
        ou = cls._user("s2", "student")
        cls.other = StudentProfile.objects.create(user=ou, usn="1CR23CS998", full_name="Other", programme_id="CSE",
                                                  admission_year=2023, current_semester=5, mentor=cls.other_mentor)

    @staticmethod
    def _user(name, role):
        u = User.objects.create_user(name, password="pw")
        Profile.objects.create(user=u, role=role)
        return u

    def client_for(self, user):
        c = APIClient(); c.force_authenticate(user); return c

    def test_role_limit_and_retention(self):
        c = self.client_for(self.student.user)
        self.assertEqual(c.put("/api/student/roles", {"roles": ["backend", "frontend", "qa", "ai_ml"]}, format="json").status_code, 400)
        self.assertEqual(c.put("/api/student/roles", {"roles": ["backend", "frontend"]}, format="json").status_code, 200)
        e = c.post("/api/student/requirement/be-git/evidence", {"kind": "repository", "url": "https://github.com/x/y"}, format="json")
        self.assertEqual(e.status_code, 201)
        m = self.client_for(self.mentor)
        self.assertEqual(m.post(f"/api/mentor/evidence/{e.data['id']}/review", {"decision": "approve"}, format="json").status_code, 200)
        # change roles: verified skill retained and re-matched (git also belongs to DevOps)
        c.put("/api/student/roles", {"roles": ["cloud_devops"]}, format="json")
        self.assertEqual(VerifiedSkill.objects.filter(student=self.student).count(), 1)
        d = c.get("/api/student/requirement/cd-git").data
        self.assertEqual(d["student"]["state"], "verified")

    def test_submission_is_not_verification(self):
        c = self.client_for(self.student.user)
        c.put("/api/student/roles", {"roles": ["backend"]}, format="json")
        r = c.post("/api/student/requirement/be-cache/evidence", {"kind": "project", "url": "https://example.org/demo"}, format="json")
        self.assertEqual(r.data["status"], "awaiting_review")
        self.assertFalse(VerifiedSkill.objects.filter(student=self.student).exists())
        self.assertEqual(c.get("/api/student/requirement/be-cache").data["student"]["state"], "awaiting_review")
        # placement analytics do not count it
        p = self.client_for(self.placement).get("/api/placement/overview").data
        self.assertEqual(sum(b["proven"] for t in p["tree"] for b in t["branches"]), 0)

    def test_revision_then_resubmit(self):
        c = self.client_for(self.student.user)
        e = c.post("/api/student/requirement/be-cache/evidence", {"kind": "project", "url": "https://example.org/demo"}, format="json").data
        m = self.client_for(self.mentor)
        self.assertEqual(m.post(f"/api/mentor/evidence/{e['id']}/review", {"decision": "request_changes"}, format="json").status_code, 400)
        r = m.post(f"/api/mentor/evidence/{e['id']}/review", {"decision": "request_changes", "feedback": "Add tests and a README"}, format="json")
        self.assertEqual(r.data["status"], "revision_requested")
        self.assertEqual(c.post("/api/student/requirement/be-cache/evidence", {"kind": "project", "url": "https://example.org/v2"}, format="json").status_code, 201)

    def test_mentor_scope(self):
        c = self.client_for(self.other.user)
        e = c.post("/api/student/requirement/be-cache/evidence", {"kind": "project", "url": "https://example.org/demo"}, format="json").data
        m = self.client_for(self.mentor)
        self.assertEqual(m.post(f"/api/mentor/evidence/{e['id']}/review", {"decision": "approve"}, format="json").status_code, 404)
        self.assertEqual(m.get(f"/api/student/stats?student={self.other.id}").status_code, 404)
        self.assertEqual(m.get(f"/api/student/stats?student={self.student.id}").status_code, 200)
        self.assertEqual(self.client_for(self.student.user).get("/api/mentor/dashboard").status_code, 403)
        self.assertEqual(self.client_for(self.student.user).get("/api/placement/overview").status_code, 403)

    def test_student_cannot_review_or_see_others(self):
        c = self.client_for(self.student.user)
        e = self.client_for(self.other.user).post("/api/student/requirement/be-cache/evidence", {"kind": "project", "url": "https://example.org/x"}, format="json").data
        self.assertEqual(c.post(f"/api/mentor/evidence/{e['id']}/review", {"decision": "approve"}, format="json").status_code, 403)
        self.assertEqual(c.get(f"/api/evidence/{e['id']}").status_code, 404)

    def test_placement_access_logged(self):
        c = APIClient(); c.force_login(self.placement)
        c.get("/api/placement/overview")
        self.assertTrue(AccessLog.objects.filter(user=self.placement, path="/api/placement/overview").exists())

    def test_coverage_never_marks_student_verified(self):
        c = self.client_for(self.student.user)
        c.put("/api/student/roles", {"roles": ["backend"]}, format="json")
        sem = c.get("/api/student/semester/4?role=backend").data
        covered = [r for r in sem["requirements"] if r["coverage"]["status"] == "covered"]
        self.assertTrue(all(r["student"]["state"] != "verified" for r in covered))


class GuidanceTests(TestCase):
    """Roadmap guidance and placement tables: 'proven' / 'learnt' only after a mentor approves."""
    setUpTestData = classmethod(WorkflowTests.setUpTestData.__func__)
    _user = staticmethod(WorkflowTests._user)
    client_for = WorkflowTests.client_for

    def _states(self, c):
        d = c.get("/api/student/roadmap?role=backend").data["map"]
        return {k["id"]: k["state"] for s in d["semesters"] for k in s["skills"]}, d

    def test_skill_map_states_follow_review(self):
        c = self.client_for(self.student.user)
        c.put("/api/student/roles", {"roles": ["backend"]}, format="json")
        states, d = self._states(c)
        self.assertEqual(len(states), 20)
        self.assertTrue(all(v == "todo" for v in states.values()))
        self.assertTrue(d["next_steps"] and all(n["state"] in ("todo", "changes") for n in d["next_steps"]))
        k = next(k for s in d["semesters"] for k in s["skills"])
        self.assertTrue(k["practice"] and k["topics"])          # every skill says what to learn and how to practise it
        e = c.post("/api/student/requirement/be-git/evidence", {"kind": "repository", "url": "https://github.com/x/y"}, format="json").data
        self.assertEqual(self._states(c)[0]["be-git"], "sent")
        p = self.client_for(self.placement)
        row = next(r for t in p.get("/api/placement/domain-mapping").data["tables"] if t["role"] == "backend" for r in t["students"] if r["id"] == self.student.id)
        self.assertNotEqual(row["cells"]["be-git"], "learnt")
        self.client_for(self.mentor).post(f"/api/mentor/evidence/{e['id']}/review", {"decision": "approve"}, format="json")
        states, d = self._states(c)
        self.assertEqual(states["be-git"], "proven")
        self.assertNotIn("be-git", [n["id"] for n in d["next_steps"]])
        row = next(r for t in p.get("/api/placement/domain-mapping").data["tables"] if t["role"] == "backend" for r in t["students"] if r["id"] == self.student.id)
        self.assertEqual(row["cells"]["be-git"], "learnt")

    def test_placement_pages_are_placement_only(self):
        for url in ("overview", "academics", "domain-mapping", "department-gaps"):
            self.assertEqual(self.client_for(self.mentor).get(f"/api/placement/{url}").status_code, 403)
            self.assertEqual(self.client_for(self.placement).get(f"/api/placement/{url}").status_code, 200)


class AdminDemoTests(TestCase):
    """The admin login only sees the pipeline demo, never student data."""
    setUpTestData = classmethod(WorkflowTests.setUpTestData.__func__)
    _user = staticmethod(WorkflowTests._user)
    client_for = WorkflowTests.client_for

    def test_admin_sees_pipeline_only(self):
        a = self.client_for(self._user("adm", "admin"))
        self.assertEqual(a.get("/api/admin/pipeline").status_code, 200)
        t = a.get("/api/admin/trace?requirement=be-sql&programme=CSE&scheme=2022").data
        self.assertEqual(t["decision"]["status"], t["stored"]["status"])     # the demo trace reproduces the stored result
        self.assertEqual(a.post("/api/admin/screen-jd", {"role": "backend", "text": "We need strong SQL, REST APIs, Docker and Git skills for this backend role."}, format="json").status_code, 200)
        for url in ("/api/placement/overview", "/api/mentor/dashboard", f"/api/student/stats?student={self.student.id}"):
            self.assertIn(a.get(url).status_code, (403, 404, 400))
        self.assertEqual(self.client_for(self.placement).get("/api/admin/pipeline").status_code, 403)
