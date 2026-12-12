"""Shared read logic. Curriculum coverage (CoverageResult) and student competency (VerifiedSkill) are kept
separate: a requirement's curriculum status never makes it verified for a student."""
import re
from collections import defaultdict, Counter
from careers.models import CareerRole, Requirement
from curriculum.models import Course
from pipeline.models import CoverageResult
from .models import Evidence, VerifiedSkill, StudentProfile

COVERAGE_LABEL = dict(CoverageResult.STATUSES)
SEMESTERS = range(1, 8)


def verified_keys(student):
    return {v.skill_key: v for v in student.verified_skills.select_related("requirement")}


def latest_evidence(student):
    latest = {}
    for e in student.evidence.select_related("requirement").order_by("submitted_at"):
        latest[e.requirement.skill_key] = e
    return latest


def student_status(req, vkeys, latest):
    if req.skill_key in vkeys:
        v = vkeys[req.skill_key]
        return {"state": "verified", "label": "Verified", "at": v.verified_at, "semester": v.semester,
                "via_requirement": v.requirement_id if v.requirement_id != req.id else None}
    e = latest.get(req.skill_key)
    if e:
        return {"state": e.status, "label": dict(Evidence.STATUSES)[e.status], "evidence_id": e.id}
    return {"state": "none", "label": "No evidence yet"}


def coverage_map(student, reqs):
    return {c.requirement_id: c for c in CoverageResult.objects.filter(scheme=student.scheme, programme=student.programme_id, requirement__in=reqs)}


def req_row(req, cov, status):
    return {"id": req.id, "name": req.name, "description": req.description, "level": req.level, "skill_key": req.skill_key,
            "semester_band": req.semester_band, "validation_status": req.validation_status,
            "coverage": {"status": cov.status, "label": COVERAGE_LABEL[cov.status], "semester": cov.semester,
                         "rationale": cov.rationale, "method": cov.method} if cov else None,
            "student": status}


def roadmap(student, role):
    reqs = list(role.requirements.all())
    cov = coverage_map(student, reqs)
    vk, le = verified_keys(student), latest_evidence(student)
    sems = {s: {"semester": s, "requirements": 0, "covered": 0, "gaps": 0, "uncertain": 0, "not_published": 0,
                "verified": 0, "awaiting": 0} for s in SEMESTERS}
    for q in reqs:
        c = cov.get(q.id)
        s = c.semester if c else q.semester_band[-1]
        st = student_status(q, vk, le)
        d = sems[s]
        d["requirements"] += 1
        if c and c.status == "covered": d["covered"] += 1
        elif c and c.status == "gap": d["gaps"] += 1
        elif c and c.status == "not_published": d["not_published"] += 1
        else: d["uncertain"] += 1
        if st["state"] == "verified": d["verified"] += 1
        elif st["state"] in ("awaiting_review", "submitted"): d["awaiting"] += 1
    return list(sems.values())


def semester_detail(student, role, semester):
    courses = [c for c in Course.objects.filter(scheme=student.scheme, programmes=student.programme).prefetch_related("outcomes")
               if semester in c.semesters]
    reqs = list(role.requirements.all())
    cov = coverage_map(student, reqs)
    vk, le = verified_keys(student), latest_evidence(student)
    rows = []
    for q in reqs:
        c = cov.get(q.id)
        if (c.semester if c else q.semester_band[-1]) != semester:
            continue
        r = req_row(q, c, student_status(q, vk, le))
        r["evidence"] = c.evidence if c else []
        r["later_coverage"] = c.later_coverage if c else []
        r["related"] = c.related[:3] if c else []
        rows.append(r)
    return {
        "semester": semester, "scheme": student.scheme, "programme": student.programme_id,
        "year": (semester + 1) // 2, "level": {1: "fundamentals", 2: "intermediate", 3: "advanced", 4: "specialisation"}[min(4, (semester + 1) // 2)],
        "curriculum_published": not (student.scheme == "2025" and (semester >= 5 or (student.programme_id == "ECE" and semester >= 4))),
        "courses": [course_json(c) for c in sorted(courses, key=lambda c: (c.is_elective, c.code))],
        "requirements": rows,
    }


def course_json(c):
    return {"id": c.id, "code": c.code, "title": c.title, "category": c.category, "credits": c.credits, "elective": c.is_elective,
            "objectives": c.objectives, "outcome_status": c.outcome_status, "source": c.source,
            "outcomes": [{"co": o.co, "text": o.text, "bloom_level": o.bloom_level, "bloom_category": o.bloom_category,
                          "bloom_method": o.bloom_method, "copo_vtu": o.copo_vtu or None, "copo_borrowed": o.copo_borrowed,
                          "copo_borrowed_source": o.copo_borrowed_source or None} for o in c.outcomes.all()]}


def selected_roles(student):
    return [p.role for p in student.preferences.select_related("role")]


def stats(student):
    """Progress told with skill names. Only skills an authorised mentor approved count as proven;
    proof waiting for review is listed separately and never counted."""
    cur = max(1, student.current_semester)
    vs = list(student.verified_skills.select_related("requirement"))
    roles = selected_roles(student)
    # names: prefer the requirement in one of the student's current roles that shares the skill key
    role_reqs = [q for r in roles for q in r.requirements.all()]
    name_for = {}
    for q in role_reqs: name_for.setdefault(q.skill_key, q.name)
    def nm(v): return name_for.get(v.skill_key, v.requirement.name)

    # 1. semester by semester, with names
    per_sem = []
    for sem in range(1, cur + 1):
        names = sorted({nm(v) for v in vs if v.semester == sem})
        per_sem.append({"semester": sem, "year": (sem + 1) // 2, "count": len(names), "skills": names, "in_progress": sem == cur})
    years = [{"year": y, "count": sum(x["count"] for x in per_sem if x["year"] == y)} for y in sorted({x["year"] for x in per_sem})]

    # 2. one plain-language comparison of the last two completed semesters
    done = [x for x in per_sem if not x["in_progress"]]
    if len(done) >= 2:
        a, b = done[-2], done[-1]
        if b["count"] > a["count"]:
            trend, sentence = "up", f"You proved {b['count']} skill{'s' * (b['count'] != 1)} in Semester {b['semester']}, up from {a['count']} in Semester {a['semester']}."
        elif b["count"] < a["count"]:
            trend, sentence = "down", f"You proved {b['count']} skill{'s' * (b['count'] != 1)} in Semester {b['semester']}, down from {a['count']} in Semester {a['semester']}."
        else:
            trend, sentence = "same", f"You proved {b['count']} skill{'s' * (b['count'] != 1)} in both Semester {a['semester']} and Semester {b['semester']}."
        best = max(done, key=lambda x: x["count"])
        if best["count"] > max(a["count"], b["count"]):
            sentence += f" Your best so far was Semester {best['semester']} ({best['count']})."
    else:
        trend, sentence = "not_enough", "Finish another semester to compare your pace."
    now = per_sem[-1]
    sentence_now = f"So far this semester: {now['count']} proven." if now["in_progress"] else ""

    # 3. per role: names in each state and what to work on
    role_cards = []
    for r in roles:
        m = skill_map(student, r)
        items = [k for sm in m["semesters"] for k in sm["skills"]]
        role_cards.append({"role": m["role"], "progress": m["progress"],
                           "proven": [k["name"] for k in items if k["state"] == "proven"],
                           "sent": [k["name"] for k in items if k["state"] == "sent"],
                           "changes": [k["name"] for k in items if k["state"] == "changes"],
                           "next": [{"id": n["id"], "name": n["name"], "semester": n["semester"]} for n in m["next_steps"]]})

    # 4. subject by subject: what each course you took teaches towards your roles, and whether you've proven it
    vkeys = {v.skill_key for v in vs}
    records = {r.course.code: r for r in student.academic_records.select_related("course")}
    subj = {}
    for c in CoverageResult.objects.filter(scheme=student.scheme, programme=student.programme_id, requirement__role__in=roles).select_related("requirement"):
        if c.status not in ("covered", "elective_only"):
            continue
        for e in (c.evidence or []):
            if e.get("strength") != "strong" or e.get("semester", 99) >= cur:      # clear matches only, finished semesters only
                continue
            if records and e["code"] not in records:
                continue
            d = subj.setdefault(e["code"], {"code": e["code"], "title": e["title"], "semester": e["semester"], "elective": e.get("elective", False), "skills": {}})
            q = c.requirement
            d["skills"][q.skill_key] = {"name": name_for.get(q.skill_key, q.name), "proven": q.skill_key in vkeys, "id": q.id, "role": q.role_id}
    subjects = []
    for d in sorted(subj.values(), key=lambda x: (x["semester"], x["code"])):
        rec = records.get(d["code"])
        sk = sorted(d["skills"].values(), key=lambda x: (not x["proven"], x["name"]))
        subjects.append({**d, "skills": sk, "proven": sum(x["proven"] for x in sk), "total": len(sk),
                         "result": None if not rec else ("Passed" if rec.passed else "Not passed")})
    return {"semesters": per_sem, "years": years, "trend": trend, "comparison": sentence, "now": sentence_now,
            "roles": role_cards, "subjects": subjects, "total_proven": len({v.skill_key for v in vs}),
            "waiting": student.evidence.filter(status__in=["awaiting_review", "submitted"]).count()}


def student_summary(s):
    roles = selected_roles(s)
    return {"id": s.id, "usn": s.usn, "name": s.full_name, "programme": s.programme_id, "batch": s.graduation_batch,
            "semester": s.current_semester, "scheme": s.scheme, "roles": [{"id": r.id, "name": r.name} for r in roles],
            "verified": s.verified_skills.count(),
            "awaiting_review": s.evidence.filter(status__in=["awaiting_review", "submitted"]).count(),
            "revision_requested": s.evidence.filter(status="revision_requested").count(), "is_sample": s.is_sample}


# ---------------------------------------------------------------------------------------------------------
# Skill map: the student-facing roadmap. Plain-language states, named skills, and what to do next.

STUDENT_STATE = {
    "verified": "Proven",              # an authorised mentor approved the student's proof
    "awaiting_review": "Proof sent",
    "submitted": "Proof sent",
    "revision_requested": "Changes requested",
    "none": "Not proven yet",
}
SYLLABUS_LABEL = {
    "covered": "Taught in your syllabus",
    "elective_only": "Only in an elective",
    "partial": "Touched on in your syllabus",
    "gap": "Not in your syllabus",
    "not_published": "Syllabus not published yet",
}


def _topics(q):
    labels = list(dict.fromkeys(n["label"] for n in (q.roadmap_nodes or []) if n.get("label")))
    if labels:
        return labels[:8]
    # authored requirements with no roadmap.sh roadmap (VLSI, Embedded): use the description's own list
    body = q.description.split(":", 1)[-1]
    return [t.strip(" .") for t in re.split(r",|;| and ", body) if t.strip(" .")][:8]


def _syllabus(c):
    if not c:
        return {"state": "unknown", "label": "Not checked yet", "courses": [], "later": []}
    ev = c.evidence or []
    if c.status == "partial" and not ev:
        ev = (c.related or [])[:2]
    seen, courses = set(), []
    for e in ev:
        if e["code"] in seen: continue
        seen.add(e["code"])
        courses.append({"code": e["code"], "title": e["title"], "semester": e.get("semester"), "elective": e.get("elective", False),
                        "outcome": e.get("text")})
    later = [{"code": e["code"], "title": e["title"], "semester": e.get("semester")} for e in (c.later_coverage or [])[:2]]
    return {"state": c.status, "label": SYLLABUS_LABEL.get(c.status, c.status), "courses": courses[:3], "later": later}


def skill_item(q, c, st, prereq_names, proven_keys, sem):
    s = st["state"]
    state = "proven" if s == "verified" else "sent" if s in ("awaiting_review", "submitted") else "changes" if s == "revision_requested" else "todo"
    return {
        "id": q.id, "name": q.name, "description": q.description, "skill_key": q.skill_key, "semester": sem,
        "state": state, "state_label": STUDENT_STATE.get(s, s), "evidence_id": st.get("evidence_id"),
        "proven_at": st.get("at"), "proven_via_other_role": bool(st.get("via_requirement")),
        "syllabus": _syllabus(c),
        "topics": _topics(q), "practice": q.practice, "roadmap_links": q.roadmap_links or [],
        "jd": {"count": (q.jd_support or {}).get("count", 0), "of": (q.jd_support or {}).get("of", 0),
               "postings": (q.jd_support or {}).get("postings", [])[:3]},
        "prerequisites": [{"id": pid, "name": prereq_names.get(pid, pid)[0], "proven": prereq_names.get(pid, (None, None))[1] in proven_keys}
                          for pid in (q.prerequisites or []) if pid in prereq_names],
    }


def _why(item, current):
    sy = item["syllabus"]
    if item["state"] == "changes":
        return "Your mentor asked for changes to your proof. Read their feedback, update your work and send it again."
    past, now = item["semester"] < current, item["semester"] == current
    taught = sy["state"] in ("covered", "elective_only", "partial") and sy["courses"]
    if taught:
        c = sy["courses"][0]
        course = f"{c['code']} {c['title']}"
        if past:
            return f"You studied this in {course} (Sem {c['semester']}) but haven't proven it yet. Build something with it and send the proof."
        if now:
            return f"{course} teaches this this semester. Build something with it alongside the course to prove it."
        return f"{course} covers this next semester. A head start now makes the course easier."
    if sy["state"] == "not_published":
        return "VTU hasn't published this semester's syllabus yet, so plan to learn this on your own."
    if past:
        return "Your syllabus doesn't teach this and it belongs to an earlier semester. Catch up on it on your own."
    if now:
        return "Your syllabus doesn't teach this. Learn it on your own this semester."
    return "Your syllabus doesn't teach this. It's next semester's skill; start early if you have time."


def next_steps(items, current, limit=3):
    """Ordering rule (documented in the UI): fix proof a mentor sent back; then unproven skills from earlier
    semesters, then this semester, then next; within a semester, skills whose prerequisites are proven first,
    and skills the syllabus does not teach before ones it does."""
    cand = [i for i in items if i["state"] in ("todo", "changes") and i["semester"] <= current + 1]
    def key(i):
        prereq_ok = all(p["proven"] for p in i["prerequisites"])
        taught = i["syllabus"]["state"] in ("covered", "elective_only")
        return (0 if i["state"] == "changes" else 1, min(i["semester"], current) if i["semester"] <= current else current + 1,
                0 if prereq_ok else 1, 1 if taught else 0, i["semester"])
    out = []
    for i in sorted(cand, key=key)[:limit]:
        out.append({"id": i["id"], "name": i["name"], "semester": i["semester"], "state": i["state"],
                    "why": _why(i, current), "practice": i["practice"], "topics": i["topics"][:4],
                    "blocked_by": [p["name"] for p in i["prerequisites"] if not p["proven"]]})
    return out


def skill_map(student, role):
    reqs = list(role.requirements.all())
    cov = coverage_map(student, reqs)
    vk, le = verified_keys(student), latest_evidence(student)
    names = {q.id: (q.name, q.skill_key) for q in reqs}
    proven_keys = set(vk)
    items = []
    for q in reqs:
        c = cov.get(q.id)
        sem = c.semester if c else q.semester_band[-1]
        items.append(skill_item(q, c, student_status(q, vk, le), names, proven_keys, sem))
    cur = student.current_semester
    for i in items:
        i["why"] = _why(i, cur) if i["state"] in ("todo", "changes") else None
    sems = []
    for s in SEMESTERS:
        its = [i for i in items if i["semester"] == s]
        sems.append({
            "semester": s, "year": (s + 1) // 2,
            "when": "past" if s < cur else "current" if s == cur else "upcoming",
            "syllabus_published": not (student.scheme == "2025" and (s >= 5 or (student.programme_id == "ECE" and s >= 4))),
            "skills": its,
            "counts": {k: sum(i["state"] == k for i in its) for k in ("proven", "sent", "changes", "todo")},
            "not_taught": sum(i["syllabus"]["state"] == "gap" for i in its),
        })
    cnt = Counter(i["state"] for i in items)
    return {
        "role": {"id": role.id, "name": role.name, "domain": role.domain},
        "progress": {"total": len(items), "proven": cnt["proven"], "sent": cnt["sent"], "changes": cnt["changes"], "todo": cnt["todo"],
                     "not_taught": sum(i["syllabus"]["state"] == "gap" for i in items),
                     "behind": [i["name"] for i in items if i["semester"] < cur and i["state"] != "proven"]},
        "next_steps": next_steps(items, cur),
        "semesters": sems,
    }
