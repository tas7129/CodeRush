from django.db import transaction
from django.utils import timezone
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework.generics import get_object_or_404
from accounts.permissions import IsMentor, student_in_scope, role_of
from . import services as S
from .models import Evidence, Review, VerifiedSkill, StudentProfile, AcademicRecord
from .views import evidence_json


def mentees(user):
    return StudentProfile.objects.filter(mentor=user).select_related("programme").order_by("programme_id", "usn")


@api_view(["GET"])
@permission_classes([IsMentor])
def dashboard(request):
    ms = list(mentees(request.user))
    queue = Evidence.objects.filter(student__mentor=request.user, status__in=[Evidence.AWAITING, Evidence.SUBMITTED])
    rows = []
    for s in ms:
        row = S.student_summary(s)
        roles = S.selected_roles(s)
        if roles:   # first-choice role: named progress, the next skill to work on, and what's overdue
            m = S.skill_map(s, roles[0])
            row.update({"focus_role": roles[0].name, "progress": m["progress"]["proven"], "of": m["progress"]["total"],
                        "next_skill": m["next_steps"][0]["name"] if m["next_steps"] else None, "behind": m["progress"]["behind"]})
        rows.append(row)
    return Response({"mentor": request.user.get_full_name(), "assigned": len(ms), "students": rows,
                     "awaiting_review": queue.count(), "revision_requested": Evidence.objects.filter(student__mentor=request.user, status=Evidence.REVISION).count(),
                     "verified_this_month": VerifiedSkill.objects.filter(student__mentor=request.user, verified_at__gte=timezone.now() - timezone.timedelta(days=30)).count()})


@api_view(["GET"])
@permission_classes([IsMentor])
def review_queue(request):
    status = request.query_params.get("status", "awaiting_review")
    qs = Evidence.objects.filter(student__mentor=request.user).select_related("student", "requirement__role")
    if status != "all":
        qs = qs.filter(status__in=[status] + (["submitted"] if status == "awaiting_review" else []))
    return Response([{**evidence_json(e), "student": {"id": e.student.id, "name": e.student.full_name, "usn": e.student.usn,
                                                      "programme": e.student.programme_id}} for e in qs[:200]])


@api_view(["GET"])
def evidence_detail(request, eid):
    e = get_object_or_404(Evidence.objects.select_related("student", "requirement__role"), id=eid)
    student_in_scope(request.user, e.student)
    d = evidence_json(e)
    d["student"] = S.student_summary(e.student)
    d["requirement_detail"] = {"id": e.requirement.id, "name": e.requirement.name, "description": e.requirement.description,
                               "level": e.requirement.level, "role": e.requirement.role.name}
    d["can_review"] = role_of(request.user) == "mentor" and e.status in (Evidence.AWAITING, Evidence.SUBMITTED)
    return Response(d)


@api_view(["POST"])
@permission_classes([IsMentor])
def review(request, eid):
    """Only the assigned mentor can approve. Approval is the single place a VerifiedSkill is created."""
    e = get_object_or_404(Evidence.objects.select_related("student", "requirement"), id=eid)
    student_in_scope(request.user, e.student)
    decision = request.data.get("decision")
    feedback = (request.data.get("feedback") or "").strip()[:2000]
    if e.status not in (Evidence.AWAITING, Evidence.SUBMITTED):
        return Response({"detail": "This evidence is not awaiting review."}, status=400)
    if decision not in (Review.APPROVE, Review.REVISE):
        return Response({"detail": "Choose approve or request changes."}, status=400)
    if decision == Review.REVISE and len(feedback) < 5:
        return Response({"errors": {"feedback": "Tell the student what to change."}}, status=400)
    with transaction.atomic():
        Review.objects.create(evidence=e, reviewer=request.user, decision=decision, feedback=feedback)
        if decision == Review.APPROVE:
            e.status = Evidence.VERIFIED
            VerifiedSkill.objects.get_or_create(student=e.student, skill_key=e.requirement.skill_key, defaults=dict(
                requirement=e.requirement, evidence=e, verified_by=request.user, verified_at=timezone.now(), semester=e.student.current_semester))
        else:
            e.status = Evidence.REVISION
        e.save()
    return Response(evidence_json(e))


@api_view(["GET"])
@permission_classes([IsMentor])
def academics(request):
    """Branch-wise subject tables limited to the mentor's assigned mentees (institutional scope beyond this is undecided)."""
    out = {}
    for s in mentees(request.user):
        recs = AcademicRecord.objects.filter(student=s).select_related("course").order_by("semester", "course__code")
        b = out.setdefault(s.programme_id, {"programme": s.programme_id, "students": []})
        b["students"].append({"id": s.id, "usn": s.usn, "name": s.full_name, "semester": s.current_semester,
                              "records": [{"code": r.course.code, "title": r.course.title, "semester": r.semester, "passed": r.passed,
                                           "session": r.exam_session} for r in recs],
                              "failed": sum(not r.passed for r in recs)})
    return Response({"scope": "Assigned mentees only", "branches": list(out.values()), "is_sample": True})
