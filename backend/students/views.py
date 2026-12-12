import os
from django.conf import settings
from django.db import transaction
from django.http import FileResponse
from rest_framework.decorators import api_view, permission_classes, parser_classes
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from rest_framework.response import Response
from rest_framework.generics import get_object_or_404
from accounts.permissions import IsStudent, student_in_scope, role_of
from careers.models import CareerRole, Requirement
from pipeline.models import CoverageResult
from . import services as S
from .models import RolePreference, Evidence, StudentProfile


def me(request):
    return request.user.student


@api_view(["GET", "PUT"])
@permission_classes([IsStudent])
def profile(request):
    s = me(request)
    if request.method == "PUT":
        d = request.data
        errors = {}
        name = (d.get("full_name") or "").strip()
        if len(name) < 2: errors["full_name"] = "Enter your full name."
        email = (d.get("email") or "").strip()
        if email and "@" not in email: errors["email"] = "Enter a valid email address."
        phone = (d.get("phone") or "").strip()
        if phone and not phone.replace("+", "").replace(" ", "").isdigit(): errors["phone"] = "Use digits only."
        if errors:
            return Response({"errors": errors}, status=400)
        s.full_name, s.email, s.phone = name, email, phone
        s.profile_complete = bool(name and email)
        s.save()
    return Response(profile_json(s))


def profile_json(s):
    return {"usn": s.usn, "full_name": s.full_name, "email": s.email, "phone": s.phone, "programme": s.programme_id,
            "programme_name": s.programme.name, "admission_year": s.admission_year, "graduation_batch": s.graduation_batch,
            "current_semester": s.current_semester, "scheme": s.scheme, "profile_complete": s.profile_complete,
            "mentor": s.mentor.get_full_name() if s.mentor else None, "is_sample": s.is_sample,
            "roles": [{"id": r.id, "name": r.name, "domain": r.domain} for r in S.selected_roles(s)]}


@api_view(["GET", "PUT"])
@permission_classes([IsStudent])
def preferred_roles(request):
    s = me(request)
    if request.method == "PUT":
        ids = request.data.get("roles", [])
        if not isinstance(ids, list) or len(ids) > RolePreference.MAX or len(set(ids)) != len(ids):
            return Response({"detail": f"Choose up to {RolePreference.MAX} different roles."}, status=400)
        roles = {r.id: r for r in CareerRole.objects.filter(id__in=ids)}
        if len(roles) != len(ids):
            return Response({"detail": "Unknown role."}, status=400)
        with transaction.atomic():
            s.preferences.all().delete()   # verified skills are untouched: they live on the student, keyed by skill
            for i, rid in enumerate(ids):
                RolePreference.objects.create(student=s, role=roles[rid], rank=i + 1)
    return Response({"roles": [{"id": r.id, "name": r.name, "domain": r.domain} for r in S.selected_roles(s)],
                     "verified_skills_retained": s.verified_skills.count()})


def _role_for(s, rid):
    roles = S.selected_roles(s)
    if not roles:
        return None
    if rid:
        for r in roles:
            if r.id == rid:
                return r
        return "forbidden"
    return roles[0]


def _student_for(request):
    """Student endpoints may also be read by a mentor (mentees) or placement (all) with ?student=<id>."""
    sid = request.query_params.get("student")
    if role_of(request.user) == "student" or not sid:
        if role_of(request.user) != "student":
            return None
        return me(request)
    return student_in_scope(request.user, get_object_or_404(StudentProfile, id=sid))


@api_view(["GET"])
def roadmap(request):
    s = _student_for(request)
    if s is None: return Response({"detail": "Student not specified."}, status=400)
    role = _role_for(s, request.query_params.get("role"))
    if role is None: return Response({"roles": [], "semesters": [], "needs_roles": True})
    if role == "forbidden": return Response({"detail": "That role is not one of the student's preferred roles."}, status=400)
    return Response({"role": {"id": role.id, "name": role.name, "domain": role.domain},
                     "roles": [{"id": r.id, "name": r.name} for r in S.selected_roles(s)],
                     "current_semester": s.current_semester, "scheme": s.scheme, "programme": s.programme_id,
                     "student_name": s.full_name, "usn": s.usn, "batch": s.graduation_batch, "is_sample": s.is_sample,
                     "semesters": S.roadmap(s, role), "map": S.skill_map(s, role)})


@api_view(["GET"])
def semester(request, n):
    if not 1 <= n <= 7: return Response({"detail": "There is no such semester. The roadmap runs from Semester 1 to Semester 7."}, status=404)
    s = _student_for(request)
    if s is None: return Response({"detail": "Student not specified."}, status=400)
    role = _role_for(s, request.query_params.get("role"))
    if role in (None, "forbidden"): return Response({"detail": "Choose a preferred role first."}, status=400)
    return Response({"role": {"id": role.id, "name": role.name}, **S.semester_detail(s, role, n)})


def evidence_json(e, request=None):
    return {"id": e.id, "kind": e.kind, "url": e.url or None, "filename": e.original_filename or None,
            "file_url": f"/api/evidence/{e.id}/file" if e.file else None, "note": e.note, "status": e.status,
            "status_label": dict(Evidence.STATUSES)[e.status], "submitted_at": e.submitted_at, "updated_at": e.updated_at,
            "semester": e.semester_at_submission, "requirement": {"id": e.requirement_id, "name": e.requirement.name, "role": e.requirement.role.name},
            "reviews": [{"decision": r.decision, "feedback": r.feedback, "at": r.at,
                         "reviewer": r.reviewer.get_full_name() or r.reviewer.username} for r in e.reviews.all()]}


@api_view(["GET"])
def requirement_detail(request, rid):
    s = _student_for(request)
    if s is None: return Response({"detail": "Student not specified."}, status=400)
    q = get_object_or_404(Requirement.objects.select_related("role"), id=rid)
    cov = CoverageResult.objects.filter(scheme=s.scheme, programme=s.programme_id, requirement=q).first()
    vk, le = S.verified_keys(s), S.latest_evidence(s)
    row = S.req_row(q, cov, S.student_status(q, vk, le))
    row.update({"role": {"id": q.role_id, "name": q.role.name}, "roadmap_nodes": q.roadmap_nodes, "jd_support": q.jd_support,
                "level_basis": q.level_basis, "evidence_matches": cov.evidence if cov else [], "related": cov.related if cov else [],
                "later_coverage": cov.later_coverage if cov else [],
                "history": [evidence_json(e) for e in s.evidence.filter(requirement__skill_key=q.skill_key).select_related("requirement__role")],
                "can_submit": role_of(request.user) == "student" and row["student"]["state"] not in ("verified", "awaiting_review", "submitted")})
    reqs = list(q.role.requirements.all())
    sem = cov.semester if cov else q.semester_band[-1]
    row["skill"] = S.skill_item(q, cov, row["student"], {r.id: (r.name, r.skill_key) for r in reqs}, set(vk), sem)
    row["current_semester"] = s.current_semester
    return Response(row)


@api_view(["POST"])
@permission_classes([IsStudent])
@parser_classes([MultiPartParser, FormParser, JSONParser])
def submit_evidence(request, rid):
    s = me(request)
    q = get_object_or_404(Requirement, id=rid)
    st = S.student_status(q, S.verified_keys(s), S.latest_evidence(s))["state"]
    if st == "verified":
        return Response({"detail": "This skill is already verified."}, status=400)
    if st in ("awaiting_review", "submitted"):
        return Response({"detail": "Evidence for this skill is already awaiting review."}, status=400)
    kind = request.data.get("kind")
    url = (request.data.get("url") or "").strip()
    note = (request.data.get("note") or "").strip()[:2000]
    f = request.FILES.get("file")
    if kind not in ("document", "repository", "project"):
        return Response({"errors": {"kind": "Choose document, repository or project link."}}, status=400)
    if kind == "document":
        if not f: return Response({"errors": {"file": "Attach a file."}}, status=400)
        ext = os.path.splitext(f.name)[1].lower()
        if ext not in settings.EVIDENCE_ALLOWED_EXT: return Response({"errors": {"file": f"Allowed types: {', '.join(settings.EVIDENCE_ALLOWED_EXT)}"}}, status=400)
        if f.size > settings.EVIDENCE_MAX_BYTES: return Response({"errors": {"file": "Files can be up to 10 MB."}}, status=400)
    else:
        if not url.startswith(("https://", "http://")): return Response({"errors": {"url": "Enter a full link starting with https://"}}, status=400)
        if kind == "repository" and not any(h in url for h in ("github.com", "gitlab.com", "bitbucket.org")):
            return Response({"errors": {"url": "Repository links should point to GitHub, GitLab or Bitbucket."}}, status=400)
    e = Evidence.objects.create(student=s, requirement=q, kind=kind, url=url if kind != "document" else "", note=note,
                                file=f if kind == "document" else None, original_filename=f.name[:200] if f else "",
                                status=Evidence.AWAITING, semester_at_submission=s.current_semester)
    return Response(evidence_json(e), status=201)


@api_view(["GET"])
def evidence_file(request, eid):
    e = get_object_or_404(Evidence, id=eid)
    student_in_scope(request.user, e.student)
    if not e.file:
        return Response({"detail": "No file."}, status=404)
    return FileResponse(e.file.open("rb"), as_attachment=True, filename=e.original_filename or os.path.basename(e.file.name))


@api_view(["GET"])
def stats(request):
    s = _student_for(request)
    if s is None: return Response({"detail": "Student not specified."}, status=400)
    return Response(S.stats(s))


@api_view(["GET"])
@permission_classes([IsStudent])
def my_evidence(request):
    return Response([evidence_json(e) for e in me(request).evidence.select_related("requirement__role")])
