"""CurriculumLens rules engine (Round 1 prototype).

Skill extraction here is rule-based: a fixed skill dictionary plus action-verb
rules for Bloom's level. In the build phase an LLM with schema-checked output
replaces `extract_skills`; everything after it stays rule-based.
"""
import json
import re
from pathlib import Path

DATA = Path(__file__).parent / "data"

BLOOM = {1: "Remember", 2: "Understand", 3: "Apply", 4: "Analyse", 5: "Evaluate", 6: "Create"}

# Words that set the Bloom's level a job description asks for, checked strongest first.
LEVEL_WORDS = [
    (4, r"\b(strong|deep|design|architect\w*|optimi[sz]\w*|analy[sz]\w*)\b"),
    (3, r"\b(build|develop|implement|write|apply|use|maintain|hands-on|experience|pull|clean|present)\b"),
    (2, r"\b(familiar\w*|understanding|knowledge|exposure|basic|aware\w*)\b"),
]

STATUSES = {
    "covered": "Covered by Semester {cp}",
    "under": "Under-levelled",
    "upcoming": "Upcoming",
    "late": "Taught late",
    "missing": "Not covered",
}


def load(name):
    return json.loads((DATA / name).read_text(encoding="utf-8"))


SKILLS = load("skills.json")
CURRICULUM = load("curriculum.json")
JDS = load("jds.json")
STUDENT = load("student.json")
SKILL_NAMES = {s["id"]: s["name"] for s in SKILLS}


def _level(text):
    for level, pattern in LEVEL_WORDS:
        if re.search(pattern, text, re.I):
            return level
    return None


def extract_skills(jd_text):
    """Return required skills: id, level and the JD line each came from."""
    found = {}
    sentences = re.split(r"(?<=[.!?])\s+|\n+", jd_text)
    for line in [l.strip() for l in sentences if l.strip()]:
        clauses = re.split(r",|;|\band\b|\bor\b", line, flags=re.I)
        line_level = _level(line)
        for skill in SKILLS:
            pattern = r"(?<![a-z0-9])(" + "|".join(skill["patterns"]) + r")(?![a-z0-9])"
            if not re.search(pattern, line, re.I):
                continue
            clause = next((c for c in clauses if re.search(pattern, c, re.I)), line)
            level = _level(clause) or line_level or 3
            prev = found.get(skill["id"])
            if prev is None or level > prev["level"]:
                found[skill["id"]] = {"skill": skill["id"], "name": skill["name"], "level": level,
                                      "level_name": BLOOM[level], "evidence": line}
    return list(found.values())


def effective_curriculum(moves=None):
    """The curriculum with any proposed semester moves applied: {course_code: new_semester}."""
    moves = moves or {}
    sems = {n: [] for n in range(1, 8)}
    for sem in CURRICULUM["semesters"]:
        for course in sem["courses"]:
            target = int(moves.get(course["code"], sem["sem"]))
            moved = dict(course, original_sem=sem["sem"]) if target != sem["sem"] else course
            sems[max(1, min(7, target))].append(moved)
    return dict(CURRICULUM, semesters=[{"sem": n, "courses": c} for n, c in sems.items()])


def mapping_key(course, co, skill):
    return f"{course}:{co}:{skill}"


def mappings_for(skill_id, cur=None, rejected=()):
    cur = cur or CURRICULUM
    out = []
    for sem in cur["semesters"]:
        for course in sem["courses"]:
            for co in course["cos"]:
                for s in co["skills"]:
                    if s["skill"] == skill_id and mapping_key(course["code"], co["id"], skill_id) not in rejected:
                        out.append({"sem": sem["sem"], "course": course["code"], "course_name": course["name"],
                                    "co": co["id"], "co_text": co["text"], "level": s["level"]})
    return out


def status_for(req_level, maps, cp, rec):
    by_cp = [m for m in maps if m["sem"] <= cp]
    best = max((m["level"] for m in by_cp), default=0)
    if best >= req_level:
        return "covered", f"Taught at {BLOOM[best]} level by Semester {cp}."
    if best:
        later = [m for m in maps if m["level"] >= req_level]
        note = f" Reaches {BLOOM[req_level]} in Semester {min(m['sem'] for m in later)}." if later else ""
        return "under", f"Taught only to {BLOOM[best]} by Semester {cp}; the job asks for {BLOOM[req_level]}.{note}"
    if not maps:
        return "missing", "No course outcome in Semesters 1 to 7 covers this skill."
    first = min(m["sem"] for m in maps)
    top = max(m["level"] for m in maps)
    gap = f" Only to {BLOOM[top]} level; the job asks for {BLOOM[req_level]}." if top < req_level else ""
    if first < rec:
        return "upcoming", f"First taught in Semester {first}, before recruitment starts.{gap}"
    when = "the semester recruitment starts" if first == rec else f"after recruitment starts in Semester {rec}"
    return "late", f"First taught in Semester {first}, {when}.{gap}"


def analyse(jd_text, moves=None, rejected=()):
    cp, rec = CURRICULUM["checkpoint_semester"], CURRICULUM["recruitment_semester"]
    cur = effective_curriculum(moves)
    rejected = set(rejected or ())
    required = extract_skills(jd_text)
    for r in required:
        r["mappings"] = mappings_for(r["skill"], cur, rejected)
        r["status"], r["reason"] = status_for(r["level"], r["mappings"], cp, rec)
        r["status_label"] = STATUSES[r["status"]].format(cp=cp)
    summary = {k: sum(1 for r in required if r["status"] == k) for k in STATUSES}
    return {"checkpoint_semester": cp, "recruitment_semester": rec, "required": required, "curriculum": cur,
            "rejected": sorted(rejected),
            "summary": summary, "extraction": "Rule-based skill dictionary (LLM in build phase)"}


def student_readiness(jd_text, moves=None, rejected=()):
    result = analyse(jd_text, moves, rejected)
    cp = result["checkpoint_semester"]
    done = {c["code"] for c in STUDENT["completed_courses"]}
    self_rep = {s["skill"]: s["note"] for s in STUDENT["self_reported"]}
    rows, verified, due, due_met = [], 0, 0, 0
    for r in result["required"]:
        own = [m for m in r["mappings"] if m["course"] in done]
        best = max((m["level"] for m in own), default=0)
        ok = best >= r["level"]
        verified += ok
        is_due = any(m["sem"] <= cp for m in r["mappings"])
        if is_due:
            due += 1
            due_met += ok
        rows.append({"skill": r["skill"], "name": r["name"], "level": r["level"], "level_name": r["level_name"],
                     "evidence": [f"{m['course']} {m['co']} ({BLOOM[m['level']]})" for m in own],
                     "self_reported": self_rep.get(r["skill"]), "verified": ok,
                     "next_step": None if ok else next_step(r)})
    total = len(rows) or 1
    share = verified / total
    band = "Ready" if share >= 0.75 else "Close" if share >= 0.5 else "Building"
    cp_share = due_met / due if due else 1
    checkpoint = "On track" if cp_share >= 0.8 else "Close" if cp_share >= 0.5 else "At risk"
    return {"student": {k: STUDENT[k] for k in ("id", "name", "label", "semester_completed")},
            "rows": rows, "verified": verified, "total": len(rows), "band": band,
            "checkpoint": checkpoint, "due": due, "due_met": due_met,
            "rules": "Band: Ready 75% or more of the role's skills course-verified, Close 50 to 74%, Building below 50%. "
                     "Checkpoint: share of the skills taught by Semester 3 that the student has at the required level. "
                     "Measured against the role's baseline only. Self-reported skills are shown but not counted."}


def next_step(r):
    later = sorted((m for m in r["mappings"] if m["level"] >= r["level"]), key=lambda m: m["sem"])
    rec = CURRICULUM["recruitment_semester"]
    if later and later[0]["sem"] < rec:
        m = later[0]
        return f"Taught in Semester {m['sem']}: {m['course_name']} ({m['co']}). Aim for {r['level_name']} level there."
    if later:
        m = later[0]
        return (f"Taught in Semester {m['sem']} ({m['course_name']}), after recruitment starts. "
                f"Close it earlier with a small project using {r['name']}.")
    return f"Not in the syllabus at the level asked. Build and show one project that uses {r['name']}."
