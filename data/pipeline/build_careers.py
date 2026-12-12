"""Knowledge Base B: career-path requirements.
Validates every roadmap pointer in career_spec.py against the extracted nodes (no invented nodes),
attaches source pages, explicit roadmap legend levels where present, explicit node links between
requirements, and job-description support. Output: data/kb/career_requirements.json"""
import json, re, sys, collections
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from career_spec import ROLES, R
from guidance import PRACTICE, ROADMAP_URL
KB = Path(__file__).resolve().parents[1] / "kb"
SRC = Path(__file__).resolve().parents[1] / "sources"
pdf = json.load(open(KB / "roadmap_nodes.json"))["roadmaps"]
gh = json.load(open(KB / "roadmap_github_nodes.json"))
jds = json.load(open(SRC / "job_descriptions.json"))

def norm(s): return re.sub(r"\s+", " ", s.strip().lower())
def title(t): return {"Python Python": "Python"}.get(t, t)
# index: roadmap title -> label -> [node records]
idx = collections.defaultdict(lambda: collections.defaultdict(list))
for rm in pdf:
    for n in rm["nodes"]:
        idx[title(rm["roadmap"])][norm(n["label"])].append({"node_id": n["id"], "label": n["label"], "page": rm["page"], "kind": n["kind"], "tags": n["tags"],
                                                       "source": f"{rm['source_file']} p.{rm['page']}"})
for name, rm in gh.items():
    for n in rm["nodes"]:
        idx[name][norm(n["label"])].append({"node_id": n["file"], "label": n["label"], "page": None, "kind": "topic", "tags": [], "source": rm["source"] + " / " + n["file"]})
edges = {}
for rm in pdf:
    for e in rm["relations"]: edges[(e["from"], e["to"])] = e["type"]

JD_ROLE = {"backend": ["Software developer (backend/full-stack)"], "frontend": ["Frontend developer"], "data_science": ["Data analyst / data scientist"],
           "ai_ml": ["ML / AI engineer"], "cloud_devops": ["Cloud / DevOps"], "cybersecurity": ["Cybersecurity"], "qa": ["QA / testing"],
           "vlsi": ["VLSI design / verification"], "embedded": ["Embedded software / firmware"]}
JD_ROLE["frontend"].append("Software developer (backend/full-stack)")  # full-stack postings also carry frontend requirements

# Same underlying skill appearing in several roles: a verified skill carries over when a student changes roles.
SKILL_KEY = {}
for key, ids in {"internet_basics": ["be-internet", "fe-internet"], "git": ["be-git", "fe-git", "cd-git", "qa-git"],
                 "sql": ["be-sql", "ds-sql", "qa-sql"], "dsa_basics": ["be-ds", "fe-ds", "ml-progfund"],
                 "operating_systems": ["be-os", "cd-os"], "networking": ["be-net", "cd-net", "cs-net"],
                 "python": ["ds-python", "ml-python"], "linear_algebra_calculus": ["ds-math", "ml-linalg"],
                 "probability_statistics": ["ds-prob", "ml-stats"], "digital_electronics": ["vl-digital", "em-digital"],
                 "basic_electronics": ["vl-electronics", "em-electronics"], "c_programming": ["vl-c", "em-c"],
                 "ci_cd": ["be-cicd", "cd-cicd", "qa-ci"], "web_security": ["be-auth", "fe-security"], "rest_apis": ["be-api", "fe-fetch"]}.items():
    for i in ids: SKILL_KEY[i] = key
LEVEL = {"F": ("fundamentals", 1), "I": ("intermediate", 2), "A": ("advanced", 3), "S": ("specialisation", 4)}
LEGEND_LEVEL = {"Beginner Topics": "fundamentals", "Intermediate Topics": "intermediate", "Advanced Topics": "advanced"}
errors, out = [], []
for rid, rname, domain, roadmaps in ROLES:
    reqs = []
    jd_list = [j for j in jds if j["Role"] in JD_ROLE[rid]]
    for (qid, lv, name, desc, ptrs, match, weak) in R[rid]:
        nodes = []
        for rm, labels in ptrs:
            for lab in labels:
                hits = idx.get(rm, {}).get(norm(lab))
                if not hits: errors.append(f"{rid}/{qid}: node '{lab}' not found in roadmap '{rm}'"); continue
                nodes.append({**hits[0], "roadmap": rm})
        legend_levels = sorted({LEGEND_LEVEL[t] for n in nodes for t in n["tags"] if t in LEGEND_LEVEL})
        level, year = LEVEL[lv]
        if legend_levels:
            basis, status = f"roadmap legend: {', '.join(legend_levels)}", "source_stated"
        else:
            basis, status = "AI inference from roadmap order and JD expectations", "ai_inferred_pending_validation"
        if lv == "S":
            basis += "; Sem 7 specialisation tier is a team decision (12 Dec 2026), outside the original 3-year mapping"
        rx = re.compile(match, re.I)
        sup = [j for j in jd_list if rx.search(j["Required skills"] + " " + j["Preferred skills"])]
        reqs.append({"id": qid, "skill_key": SKILL_KEY.get(qid, qid), "role": rid, "name": name, "description": desc, "domain": domain, "level": level,
                     "academic_year": year if year <= 3 else None, "semester_band": {1: [1, 2], 2: [3, 4], 3: [5, 6], 4: [7]}[year],
                     "level_basis": basis, "validation_status": status, "roadmap_nodes": nodes,
                     "authored_without_roadmap": not nodes,
                     "jd_support": {"count": len(sup), "of": len(jd_list), "postings": [{"company": j["Company"], "title": j["Job title"], "link": j["Link"]} for j in sup]},
                     "match_terms": match, "weak_terms": weak, "extraction_confidence": "high" if nodes else ("medium" if sup else "low")})
    # explicit links between requirements (from roadmap connectors)
    nid = {n["node_id"]: q["id"] for q in reqs for n in q["roadmap_nodes"]}
    for q in reqs:
        q["prerequisites"] = sorted({nid[a] for (a, b), t in edges.items() if b in [n["node_id"] for n in q["roadmap_nodes"]] and a in nid and nid[a] != q["id"]})
        q["prerequisite_basis"] = "roadmap connector lines (explicit)" if q["prerequisites"] else None
        if q["id"] not in PRACTICE: sys.exit(f"guidance.py has no practice task for {q['id']}")
        q["practice"] = PRACTICE[q["id"]]
        q["roadmap_links"] = [{"name": r, "url": ROADMAP_URL[r]} for r in dict.fromkeys(n["roadmap"] for n in q["roadmap_nodes"]) if r in ROADMAP_URL]
    out.append({"id": rid, "name": rname, "domain": domain, "source_roadmaps": roadmaps,
                "roadmap_source_note": ("Authored by the build team from VTU ECE syllabi, job descriptions and the C/C++/Python roadmaps: roadmap.sh has no "
                                        + rname + " roadmap") if rid in ("vlsi", "embedded") else None,
                "job_descriptions": len(jd_list), "requirements": reqs})
if errors:
    print("VALIDATION ERRORS:"); print("\n".join(errors)); sys.exit(1)
(KB / "career_requirements.json").write_text(json.dumps({"generated_by": "data/pipeline/build_careers.py", "roles": out}, indent=1, ensure_ascii=False))
for r in out:
    print(f"{r['id']:14s} reqs={len(r['requirements']):2d} jds={r['job_descriptions']} nodes={sum(len(q['roadmap_nodes']) for q in r['requirements'])} "
          f"jd-backed={sum(q['jd_support']['count']>0 for q in r['requirements'])} prereq-links={sum(bool(q['prerequisites']) for q in r['requirements'])}")
