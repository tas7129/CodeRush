"""Pipeline demo for the admin login: shows how screening and mapping work, using the real knowledge bases
and the real retrieval / rules code. Read-only: nothing here changes the knowledge base or any student data."""
import re
from collections import Counter
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework.generics import get_object_or_404
from accounts.permissions import IsAdminDemo
from careers.models import CareerRole, Requirement, JobDescription
from curriculum.models import Course, CourseOutcome, Programme
from . import llm, rag, rules
from .models import PipelineRun, CoverageResult


@api_view(["GET"])
@permission_classes([IsAdminDemo])
def overview(request):
    run = PipelineRun.objects.filter(kind="coverage").order_by("-started").first()
    reqs = list(Requirement.objects.all())
    nodes = sum(len(q.roadmap_nodes or []) for q in reqs)
    st = Counter(CoverageResult.objects.values_list("status", flat=True))
    oc = CourseOutcome.objects
    return Response({
        "sources": {"courses": Course.objects.count(), "outcomes": oc.count(), "programmes": Programme.objects.count(),
                    "with_bloom": oc.exclude(bloom_level=None).count(), "with_copo_vtu": oc.exclude(copo_vtu="").count(),
                    "with_copo_borrowed": oc.exclude(copo_borrowed=None).exclude(copo_borrowed={}).count(),
                    "roadmaps": 29, "roadmap_nodes_used": nodes, "jds": JobDescription.objects.count(),
                    "roles": CareerRole.objects.count(), "requirements": len(reqs),
                    "pending_validation": sum(q.validation_status == "ai_inferred_pending_validation" for q in reqs)},
        "coverage": {k: st.get(k, 0) for k in ("covered", "elective_only", "partial", "gap", "not_published")},
        "llm": {"configured": llm.available(), "used_last_run": bool(run and run.llm_used)},
        "last_run": run.started if run else None,
        "roles": [{"id": r.id, "name": r.name, "requirements": [{"id": q.id, "name": q.name} for q in r.requirements.all()]}
                  for r in CareerRole.objects.prefetch_related("requirements")],
        "programmes": sorted(Programme.objects.values_list("code", flat=True)),
        "sample_jds": [{"role": r.id, "company": j.company, "title": j.title,
                        "text": f"{j.title} at {j.company}. Required: {j.required_skills}. Preferred: {j.preferred_skills}"}
                       for r in CareerRole.objects.all()
                       # of the postings collected for this role, the one that names the most of its requirements
                       for j in sorted(r.job_descriptions.all(), key=lambda j: -sum(
                           bool(re.search(q.match_terms, f"{j.required_skills} {j.preferred_skills}", re.I)) for q in r.requirements.all()))[:1]],
    })


@api_view(["GET"])
@permission_classes([IsAdminDemo])
def trace(request):
    """Run one requirement through retrieval and the rules engine, step by step, for one programme and scheme."""
    q = get_object_or_404(Requirement.objects.select_related("role"), id=request.query_params.get("requirement"))
    prog = request.query_params.get("programme") or "CSE"
    scheme = request.query_params.get("scheme") or "2022"
    courses = [c for c in rag.programme_courses(scheme, prog)]
    hits = rules.scan(q, courses)
    res = rules.evaluate(q, scheme, prog, courses, use_llm=False)
    top = max(q.semester_band)
    query = " ".join([q.name, q.description] + [n["label"] for n in q.roadmap_nodes[:8]])
    stored = CoverageResult.objects.filter(requirement=q, programme=prog, scheme=scheme).first()
    return Response({
        "requirement": {"id": q.id, "name": q.name, "description": q.description, "role": q.role.name,
                        "level": q.level, "semester_band": q.semester_band, "validation_status": q.validation_status,
                        "roadmap_nodes": q.roadmap_nodes, "jd_support": q.jd_support, "prerequisites": q.prerequisites,
                        "strong_terms": q.match_terms, "weak_terms": q.weak_terms},
        "programme": prog, "scheme": scheme, "courses_searched": len(courses),
        "outcomes_searched": sum(c.outcomes.count() for c in courses),
        "retrieval": {"query": query, "results": res["related"]},
        "rule_hits": [h for h in hits if h["semester"] <= top][:10],
        "later_hits": res["later_coverage"],
        "decision": {"status": res["status"], "rationale": res["rationale"], "semester": res["semester"]},
        "stored": {"status": stored.status, "method": stored.method, "semester": stored.semester} if stored else None,
        "llm_configured": llm.available(),
    })


# Words that mark a fragment as boilerplate rather than a skill the posting asks for.
_LEADS = re.compile(r"^(?:(?:required|preferred|basic|minimum|must[- ]have|nice[- ]to[- ]have|good[- ]to[- ]have)(?: qualifications| skills)?\s*:?\s*|"
                    r"(?:strong|good|solid|basic|hands[- ]on|working|excellent|deep|sound)\s+|"
                    r"(?:knowledge|understanding|experience|familiarity|exposure|proficiency|expertise|skills?)\s+(?:of|in|with)\s+|"
                    r"(?:one|any|at least one) of\s+|(?:ability|able) to\s+|e\.?g\.?\s+|such as\s+|including\s+)+", re.I)
_NOT_SKILL = re.compile(r"^(?:required|preferred|qualifications?|responsibilities|requirements|skills|about (?:the )?(?:role|us|team)|"
                        r"\d+\+? years?.*|bachelor.*|master.*|b\.?\s?e.*|b\.?\s?tech.*|degree.*|graduate.*|freshers?|etc|others?|"
                        r"\d+\+? years?.*|bachelor.*|master.*|b\.?\s?e\b.*|b\.?\s?tech.*|degree.*|graduate.*|freshers?\b.*|etc|others?|similar|e\.?g|misc|"
                        r"(?:at|in|for|with|a|an|the)\s.*|.*\bat [A-Z].*|.*\b(?:engineer|developer|analyst|intern|internship|talent acquisition|university|hiring|job|role|position|new grad|sde)\b.*)$", re.I)

def _fragments(text):
    """Split a posting into short skill-like phrases: 'OOD', 'C/C++', 'relational databases', 'handling ambiguity'."""
    parts = re.split(r"[,;\n()\u2022\u00b7|]|\.(?:\s|$)|:\s|\s+(?:and|or|&)\s+", text)
    out, seen = [], set()
    for p in parts:
        p = _LEADS.sub("", p.strip(" -*.\t")).strip(" -*.:\t")
        if not p or len(p) < 2 or len(p.split()) > 7 or _NOT_SKILL.match(p):
            continue
        k = p.lower()
        if k not in seen:
            seen.add(k); out.append(p)
    return out


def _match(fragment, reqs):
    # also try without version numbers, so "HTML5" or "Python3" match "HTML" / "Python"
    fragment = fragment + " " + re.sub(r"(?<=[A-Za-z])\d+(?:\.\d+)?\b", "", fragment)
    for q in reqs:                          # strong terms first, then weak
        m = re.search(q.match_terms, fragment, re.I)
        if m: return q, m.group(0), "strong"
    for q in reqs:
        if q.weak_terms:
            m = re.search(q.weak_terms, fragment, re.I)
            if m: return q, m.group(0), "weak"
    return None, None, None


@api_view(["POST"])
@permission_classes([IsAdminDemo])
def screen_jd(request):
    """Screen a pasted job description: which of a role's requirements it asks for, and which terms matched."""
    role = get_object_or_404(CareerRole, id=request.data.get("role"))
    text = (request.data.get("text") or "")[:12000]
    if len(text) < 40:
        return Response({"errors": {"text": "Paste at least a few lines of a job description."}}, status=400)
    res = llm.extract_from_jd(text, role)
    reqs = list(role.requirements.all())
    found = {}
    for q in reqs:
        m = re.search(q.match_terms, text, re.I)
        if m: found[q.id] = m.group(0)
    if res is not None:
        method, matched, new = "llm", res["matched_requirements"], res["new_skills"]
    else:
        method, matched, new = "rules", list(found), []
    names = {q.id: q.name for q in reqs}
    # Term by term: every skill-like phrase in the posting, green if this role needs it, grey if not
    # (with the other role it belongs to, if any).
    others = [q for q in Requirement.objects.exclude(role=role).select_related("role")]
    terms_match, terms_other = [], []
    for f in _fragments(text):
        q, hit, strength = _match(f, reqs)
        if q:
            terms_match.append({"term": f, "hit": hit, "requirement": q.name, "requirement_id": q.id, "strength": strength})
            if method == "rules" and q.id not in matched:
                matched.append(q.id)        # keep the skill count consistent with the green list
            continue
        o, hit, _ = _match(f, others)
        terms_other.append({"term": f, "other_role": o.role.name if o else None, "other_requirement": o.name if o else None})
    return Response({"method": method, "role": role.name,
                     "terms_match": terms_match, "terms_other": terms_other,
                     "matched": [{"id": i, "name": names[i], "term": found.get(i)} for i in matched if i in names],
                     "not_mentioned": [{"id": q.id, "name": q.name} for q in reqs if q.id not in matched],
                     "new_skills_pending_validation": new})
