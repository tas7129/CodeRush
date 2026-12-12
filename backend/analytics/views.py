"""Placement Cell analytics. All figures count VERIFIED competencies only (VerifiedSkill rows created by
reviewer approval). The Skill River metric below is provisional: the aggregation formula and denominator
are open decisions in the specification, so the API states exactly what it counts."""
from collections import defaultdict, Counter
from django.db.models import Q
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from accounts.permissions import IsPlacement
from careers.models import CareerRole, Requirement
from pipeline.models import CoverageResult
from students.models import StudentProfile, VerifiedSkill, Evidence, AcademicRecord, RolePreference
from students import services as S

DOMAIN_ORDER = ["backend", "frontend", "data_science", "ai_ml", "cloud_devops", "cybersecurity", "qa", "vlsi", "embedded"]


def filtered_students(request):
    qs = StudentProfile.objects.select_related("programme")
    b, br, role = request.query_params.get("batch"), request.query_params.get("branch"), request.query_params.get("role")
    if b: qs = qs.filter(admission_year=int(b) - 4)
    if br: qs = qs.filter(programme_id=br)
    if role: qs = qs.filter(preferences__role_id=role)
    return list(qs.distinct())


def domain_keys():
    """skill_key -> set of domains (role ids) it belongs to."""
    m = defaultdict(set)
    for q in Requirement.objects.all():
        m[q.skill_key].add(q.role_id)
    return m


@api_view(["GET"])
@permission_classes([IsPlacement])
def filters(request):
    years = sorted({s.graduation_batch for s in StudentProfile.objects.all()})
    return Response({"batches": years, "branches": sorted(StudentProfile.objects.values_list("programme_id", flat=True).distinct()),
                     "roles": [{"id": r.id, "name": r.name, "domain": r.domain} for r in CareerRole.objects.all()]})


# ---------------------------------------------------------------------------------------------------------
# Shared helpers: per-student expected skills, what is proven, and plain-language syllabus status + action.

def _expected(s, prefs, reqs_by_role):
    """skill_key -> requirement, for the student's chosen roles, placed at or before their current semester."""
    out = {}
    for rid in prefs.get(s.id, ()):
        for q in reqs_by_role[rid]:
            if min(q.semester_band) <= s.current_semester:
                out.setdefault(q.skill_key, q)
    return out


def _context(studs):
    prefs = defaultdict(list)
    for p in RolePreference.objects.filter(student__in=studs).order_by("rank"):
        prefs[p.student_id].append(p.role_id)
    reqs_by_role = defaultdict(list)
    for q in Requirement.objects.select_related("role"):
        reqs_by_role[q.role_id].append(q)
    verified = defaultdict(dict)   # student -> skill_key -> verified_at
    for v in VerifiedSkill.objects.filter(student__in=studs):
        verified[v.student_id][v.skill_key] = v.verified_at
    cov = {(c.scheme, c.programme, c.requirement_id): c for c in CoverageResult.objects.all()}
    return prefs, reqs_by_role, verified, cov


def _syllabus(cov, group, q):
    """Majority coverage status for the requirement across the students' scheme/programme, and the teaching courses."""
    st, courses = Counter(), {}
    for s in group:
        c = cov.get((s.scheme, s.programme_id, q.id))
        if not c: continue
        st[c.status] += 1
        for e in (c.evidence or [])[:2]:
            courses.setdefault(e["title"], (e["code"].split(" / ")[0], e.get("semester")))
    status = st.most_common(1)[0][0] if st else "unknown"
    return status, [{"code": k, "title": t, "semester": sem} for t, (k, sem) in list(courses.items())[:2]]


def _action(status, courses, q, n, of):
    share = f"{n} of {of}" if of > 1 else "the one student due"
    if status in ("covered",) and courses:
        c = courses[0]
        return (f"{c['code']} {c['title']} already teaches this, yet {share} {'hasn’t' if of == 1 else 'haven’t'} proven it. Ask the course faculty to set a "
                f"small project students can submit as proof, e.g. “{q.practice}”")
    if status == "elective_only" and courses:
        return (f"Only the elective {courses[0]['code']} {courses[0]['title']} covers this. Encourage students on this path to take it, "
                f"or run a short workshop for the rest.")
    if status == "partial" and courses:
        return f"{courses[0]['code']} touches on it but doesn't teach it fully. A hands-on session or value-added course would close it."
    if status == "not_published":
        return "VTU hasn't published this semester's syllabus yet. Plan a workshop in case it isn't covered."
    return (f"No course in the syllabus teaches this, and {share} {'lacks' if of == 1 else 'lack'} it. Run a workshop or value-added course; "
            f"students can prove it with: “{q.practice}”")


SYLLABUS_TEXT = {"covered": "Taught in syllabus", "elective_only": "Elective only", "partial": "Touched on in syllabus",
                 "gap": "Not in syllabus", "not_published": "Syllabus not published", "unknown": "Not checked"}

@api_view(["GET"])
@permission_classes([IsPlacement])
def overview(request):
    """Batch (graduation year) → branch: students, how many of the skills due by now they have proven,
    and each branch's biggest gap; plus, per role, the skills most students lack and what to do."""
    studs = filtered_students(request)
    prefs, reqs_by_role, verified, cov = _context(studs)
    tree = []
    for batch in sorted({s.graduation_batch for s in studs}):
        bstud = [s for s in studs if s.graduation_batch == batch]
        branches = []
        for br in sorted({s.programme_id for s in bstud}):
            group = sorted([s for s in bstud if s.programme_id == br], key=lambda s: s.usn)
            rows, lack = [], Counter()
            for s in group:
                exp = _expected(s, prefs, reqs_by_role)
                proven = [k for k in exp if k in verified[s.id]]
                for k, q in exp.items():
                    if k not in verified[s.id]: lack[q.name] += 1
                rows.append({"id": s.id, "usn": s.usn, "name": s.full_name, "semester": s.current_semester,
                             "roles": [reqs_by_role[r][0].role.name for r in prefs.get(s.id, []) if reqs_by_role[r]],
                             "proven": len(proven), "expected": len(exp)})
            p, e = sum(r["proven"] for r in rows), sum(r["expected"] for r in rows)
            branches.append({"branch": br, "students": len(group), "proven": p, "expected": e,
                             "share": round(100 * p / e) if e else None, "rows": rows,
                             "biggest_gap": ({"name": lack.most_common(1)[0][0], "students": lack.most_common(1)[0][1]} if lack else None)})
        tree.append({"batch": batch, "semester": bstud[0].current_semester, "students": len(bstud), "branches": branches})
    return Response({"students": len(studs), "tree": tree,
                     "rule": "Proven = skills a mentor approved, out of the skills the student's chosen roles need by their current semester.",
                     "common_gaps": common_gaps(studs, prefs, reqs_by_role, verified, cov), "is_sample": any(s.is_sample for s in studs)})


def common_gaps(studs, prefs, reqs_by_role, verified, cov, limit=5):
    """Per role: skills that the most students targeting the role lack (expected by now, not proven), with what to do."""
    roles = {r.id: r for r in CareerRole.objects.all()}
    out = []
    for rid in DOMAIN_ORDER:
        group = [s for s in studs if rid in prefs.get(s.id, ())]
        if not group: continue
        cnt, due = Counter(), Counter()
        for s in group:
            for q in reqs_by_role[rid]:
                if min(q.semester_band) > s.current_semester: continue
                due[q.id] += 1
                if q.skill_key not in verified[s.id]: cnt[q.id] += 1
        byid = {q.id: q for q in reqs_by_role[rid]}
        top = []
        for qid, n in cnt.most_common(limit):
            q = byid[qid]
            st, courses = _syllabus(cov, group, q)
            top.append({"requirement": qid, "name": q.name, "lacking": n, "due": due[qid], "syllabus": SYLLABUS_TEXT.get(st, st),
                        "syllabus_state": st, "courses": courses, "action": _action(st, courses, q, n, due[qid])})
        out.append({"role": rid, "role_name": roles[rid].name, "students": len(group), "top": top})
    return out


@api_view(["GET"])
@permission_classes([IsPlacement])
def academics(request):
    """Branch-wise tables of students × subjects with VTU pass/fail, one table per batch inside each branch."""
    studs = filtered_students(request)
    recs = defaultdict(list)
    for r in AcademicRecord.objects.filter(student__in=studs).select_related("course"):
        recs[r.student_id].append(r)
    out = []
    for br in sorted({s.programme_id for s in studs}):
        tables = []
        for batch in sorted({s.graduation_batch for s in studs if s.programme_id == br}):
            group = sorted([s for s in studs if s.programme_id == br and s.graduation_batch == batch], key=lambda s: s.usn)
            subj = {}
            for s in group:
                for r in recs[s.id]:
                    subj.setdefault(r.course.code, {"code": r.course.code, "short": r.course.code.split(" / ")[0], "title": r.course.title, "semester": r.semester})
            subjects = sorted(subj.values(), key=lambda x: (x["semester"], x["code"]))
            rows = []
            for s in group:
                res = {r.course.code: r.passed for r in recs[s.id]}
                rows.append({"id": s.id, "usn": s.usn, "name": s.full_name, "semester": s.current_semester, "results": res,
                             "passed": sum(res.values()), "failed": [subj[c]["title"] for c, ok in res.items() if not ok]})
            tables.append({"batch": batch, "semester": group[0].current_semester if group else None, "subjects": subjects, "students": rows,
                           "fail_counts": {c: sum(1 for r in rows if r["results"].get(c) is False) for c in subj}})
        out.append({"branch": br, "tables": tables, "students": sum(len(t["students"]) for t in tables)})
    return Response({"branches": out, "is_sample": any(s.is_sample for s in studs)})


@api_view(["GET"])
@permission_classes([IsPlacement])
def domain_mapping(request):
    """One table per domain: students who chose it × the domain's required skills, learnt (mentor-approved) or not."""
    studs = filtered_students(request)
    prefs, reqs_by_role, verified, cov = _context(studs)
    ev = defaultdict(dict)
    for e in Evidence.objects.filter(student__in=studs).select_related("requirement").order_by("submitted_at"):
        ev[e.student_id][e.requirement.skill_key] = e.status
    roles = {r.id: r for r in CareerRole.objects.all()}
    only = request.query_params.get("domain")
    tables = []
    for rid in DOMAIN_ORDER:
        if only and rid != only: continue
        chosen = sorted([s for s in studs if rid in prefs.get(s.id, ())], key=lambda s: (s.graduation_batch, s.programme_id, s.usn))
        reqs = []
        for q in reqs_by_role[rid]:
            c = cov.get(("2022", "CSE", q.id))
            reqs.append({"id": q.id, "name": q.name, "semester": min(q.semester_band) if not c else c.semester})
        reqs.sort(key=lambda r: r["semester"])
        keys = {q.id: q.skill_key for q in reqs_by_role[rid]}
        rows = []
        for s in chosen:
            cells = {}
            for r in reqs:
                k = keys[r["id"]]
                cells[r["id"]] = ("learnt" if k in verified[s.id] else
                                  "sent" if ev[s.id].get(k) in ("awaiting_review", "submitted") else
                                  "changes" if ev[s.id].get(k) == "revision_requested" else
                                  "due" if r["semester"] <= s.current_semester else "later")
            rows.append({"id": s.id, "usn": s.usn, "name": s.full_name, "branch": s.programme_id, "batch": s.graduation_batch,
                         "semester": s.current_semester, "cells": cells, "learnt": sum(v == "learnt" for v in cells.values())})
        tables.append({"role": rid, "role_name": roles[rid].name, "domain": roles[rid].domain, "requirements": reqs, "students": rows,
                       "learnt_by_skill": {r["id"]: sum(1 for x in rows if x["cells"][r["id"]] == "learnt") for r in reqs}})
    return Response({"tables": tables, "states": {"learnt": "Learnt (mentor approved)", "sent": "Proof sent", "changes": "Changes requested",
                                                  "due": "Not learnt yet (due by now)", "later": "Not due yet"},
                     "is_sample": any(s.is_sample for s in studs)})


@api_view(["GET"])
@permission_classes([IsPlacement])
def department_gaps(request):
    """For each department, domain by domain: the skills most students lack (due by now, not proven) and what to work on."""
    studs = filtered_students(request)
    prefs, reqs_by_role, verified, cov = _context(studs)
    roles = {r.id: r for r in CareerRole.objects.all()}
    res = []
    for dept in sorted({s.programme_id for s in studs}):
        ds = [s for s in studs if s.programme_id == dept]
        domains = []
        overall = Counter(); overall_due = Counter(); names = {}
        for rid in DOMAIN_ORDER:
            group = [s for s in ds if rid in prefs.get(s.id, ())]
            if not group: continue
            cnt, due = Counter(), Counter()
            for s in group:
                for q in reqs_by_role[rid]:
                    if min(q.semester_band) > s.current_semester: continue
                    due[q.id] += 1
                    if q.skill_key not in verified[s.id]: cnt[q.id] += 1
            byid = {q.id: q for q in reqs_by_role[rid]}
            lacking = []
            for qid, n in sorted(cnt.items(), key=lambda x: (-x[1] / max(1, due[x[0]]), -x[1]))[:5]:
                q = byid[qid]
                st, courses = _syllabus(cov, group, q)
                lacking.append({"requirement": qid, "name": q.name, "lacking": n, "due": due[qid], "share": round(100 * n / max(1, due[qid])),
                                "syllabus": SYLLABUS_TEXT.get(st, st), "syllabus_state": st, "courses": courses,
                                "action": _action(st, courses, q, n, due[qid])})
                overall[q.skill_key] += n; overall_due[q.skill_key] += due[qid]; names[q.skill_key] = (q.name, st)
            domains.append({"role": rid, "role_name": roles[rid].name, "students": len(group), "lacking": lacking})
        top = [{"name": names[k][0], "lacking": n, "due": overall_due[k], "syllabus": SYLLABUS_TEXT.get(names[k][1], names[k][1])}
               for k, n in overall.most_common(3)]
        not_taught = sum(1 for d in domains for x in d["lacking"] if x["syllabus_state"] == "gap")
        res.append({"branch": dept, "students": len(ds), "domains": domains, "top": top, "not_taught_among_top": not_taught})
    return Response({"departments": res, "is_sample": any(s.is_sample for s in studs),
                     "rule": "A skill counts as lacking for a student who chose a role needing it, has reached the semester it belongs to, and has no mentor-approved proof."})


@api_view(["GET"])
@permission_classes([IsPlacement])
def students(request):
    return Response([S.student_summary(s) for s in sorted(filtered_students(request), key=lambda s: s.usn)])
