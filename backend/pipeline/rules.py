"""Rules engine: curriculum-to-career gap identification.
For a role's requirement at academic year Y (Fundamentals→Y1, Intermediate→Y2, Advanced→Y3; Sem 7 specialisation
tier by team decision), compare against the programme's VTU course outcomes up to that year.
GAP = requirement − curriculum coverage (set difference, no scores). Ambiguity is kept as 'partial' or
'elective_only', never silently counted as covered."""
import re
from . import rag, llm
from .models import CoverageResult as CR

# VTU syllabi that were not available (team decision: 2025 scheme Sem 5-8 and 2025 ECE Sem 4 excluded)
def unpublished(scheme, programme, semester):
    if scheme == "2025" and semester >= 5:
        return True
    if scheme == "2025" and programme == "ECE" and semester >= 4:
        return True
    return False


def _find(rx, text):
    m = rx.search(text or "")
    return m.group(0) if m else None


def scan(requirement, courses):
    strong = re.compile(requirement.match_terms, re.I)
    weak = re.compile(requirement.weak_terms, re.I) if requirement.weak_terms else None
    hits = []
    for c in courses:
        sem = min(c.semesters)
        base = {"course": c.id, "code": c.code, "title": c.title, "semester": sem, "elective": c.is_elective}
        found = False
        for o in c.outcomes.all():
            t = _find(strong, o.text)
            if t:
                hits.append({**base, "co": o.co, "text": o.text, "term": t, "where": "outcome", "strength": "strong", "bloom": o.bloom_category})
                found = True
        for ob in c.objectives:
            t = _find(strong, ob)
            if t and not found:
                hits.append({**base, "co": None, "text": ob, "term": t, "where": "objective", "strength": "strong"})
                found = True
        if not found:
            t = _find(strong, c.title)
            if t:
                hits.append({**base, "co": None, "text": c.title, "term": t, "where": "title only", "strength": "weak"})
            elif weak:
                for o in c.outcomes.all():
                    t = _find(weak, o.text)
                    if t:
                        hits.append({**base, "co": o.co, "text": o.text, "term": t, "where": "outcome (weak term)", "strength": "weak"})
                        break
    return hits


def evaluate(requirement, scheme, programme, courses, use_llm=True):
    band = requirement.semester_band
    top = max(band)
    hits = scan(requirement, courses)
    eligible = [h for h in hits if h["semester"] <= top]
    later = [h for h in hits if h["semester"] > top and h["strength"] == "strong"]
    query = " ".join([requirement.name, requirement.description] + [n["label"] for n in requirement.roadmap_nodes[:8]])
    related = rag.retrieve(scheme, programme, query, k=4, semesters=list(range(1, top + 1)))
    strong_core = [h for h in eligible if h["strength"] == "strong" and not h["elective"]]
    strong_elec = [h for h in eligible if h["strength"] == "strong" and h["elective"]]
    weak = [h for h in eligible if h["strength"] == "weak"]
    method, judgement = "rules", None
    if strong_core:
        status, evidence = CR.COVERED, strong_core
        why = f"Matched '{strong_core[0]['term']}' in {strong_core[0]['code']} {strong_core[0]['where']}."
    elif strong_elec:
        status, evidence = CR.ELECTIVE, strong_elec
        why = "Only elective courses match, so coverage depends on the student's elective choice."
    elif weak:
        status, evidence = CR.PARTIAL, weak
        why = "Only a course title or a weak term matches; the outcomes do not clearly teach it."
    elif unpublished(scheme, programme, top):
        status, evidence = CR.UNKNOWN, []
        why = "VTU has not published this scheme's syllabus for these semesters, so coverage cannot be checked."
    else:
        status, evidence = CR.GAP, []
        why = "No course outcome up to this year matches the requirement."
        if later:
            why += f" Coverage starts later, in Sem {later[0]['semester']} ({later[0]['code']})."
    # LLM refinement of uncertain cases, constrained to retrieved evidence
    if use_llm and llm.available() and status in (CR.PARTIAL, CR.GAP) and related:
        judgement = llm.judge_coverage(requirement, related)
        if judgement:
            method = "rules+llm"
            if judgement["verdict"] == "covered":
                sup = set(judgement["supporting_outcomes"])
                evidence = [dict(r, where="outcome (LLM-judged)", strength="llm") for r in related if f"{r['course']}#{r['co']}" in sup]
                status = CR.ELECTIVE if all(e["elective"] for e in evidence) else CR.COVERED
                why = "LLM judged the retrieved outcomes as covering it: " + judgement["reason"]
            elif judgement["verdict"] == "partial" and status == CR.GAP:
                status, why = CR.PARTIAL, "LLM judged retrieved outcomes as partially related: " + judgement["reason"]
    # semester node where it is shown
    in_band = [h["semester"] for h in evidence if h["semester"] in band] + [r["semester"] for r in related if r["semester"] in band]
    semester = min(in_band) if in_band else band[-1]
    return dict(status=status, semester=semester, evidence=evidence[:6], later_coverage=later[:4], related=related,
                method=method, rationale=why, llm_judgement=judgement)


def build(schemes=("2022", "2025"), use_llm=True, roles=None):
    from careers.models import Requirement
    from curriculum.models import Programme
    rag.clear()
    reqs = list(Requirement.objects.all() if not roles else Requirement.objects.filter(role_id__in=roles))
    n = 0
    for scheme in schemes:
        for p in Programme.objects.all():
            courses = rag.programme_courses(scheme, p.code)
            if not courses:
                continue
            for q in reqs:
                r = evaluate(q, scheme, p.code, courses, use_llm=use_llm)
                CR.objects.update_or_create(scheme=scheme, programme=p.code, requirement=q, defaults=r)
                n += 1
    return n
