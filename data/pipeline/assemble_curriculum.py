"""Knowledge Base A: institutional curriculum, assembled from the already-completed VTU extraction.
Inputs (build-time, from earlier extraction steps): ticked checklist, course-outcome rows (with Bloom),
course objectives, ATME-borrowed CO-PO. Output: data/kb/curriculum.json"""
import json, re, collections, sys
from pathlib import Path
D = Path(__file__).resolve().parents[1]
X = D / "sources/curriculum_extraction"   # outputs of the earlier VTU extraction (cos.py / objs.py over the VTU PDFs)
tick = json.load(open(X / "course_selection.json"))       # team's ticked checklist (Include, scheme, programme, sem, ...)
co_rows = json.load(open(X / "course_outcomes_rows.json")) # course outcomes with Bloom level and VTU CO-PO
objs = json.load(open(X / "course_objectives.json"))
atme = json.load(open(X / "copo_borrowed_atme.json"))      # CO-PO borrowed from ATME College course files (verified)

PROG = {"CSE":"CSE","ISE":"ISE","AI & ML":"AIML","AI & DS":"AIDS","CSE (Data Science)":"CSDS","ECE":"ECE",
        "CSE (AI & ML) – extra, 2025 only":"CSAIML"}
PROG_NAME = {"CSE":"Computer Science & Engineering","ISE":"Information Science & Engineering","AIML":"Artificial Intelligence & Machine Learning",
             "AIDS":"Artificial Intelligence & Data Science","CSDS":"Computer Science & Engineering (Data Science)","ECE":"Electronics & Communication Engineering",
             "CSAIML":"Computer Science & Engineering (AI & ML)"}

def codes(c): return [x.strip() for x in c.split("/")]
def clean_obj(lst):
    out=[]
    for o in lst:
        for p in re.split(r"\s*CLO\s*\d+\s*:\s*", o):
            p=p.strip(" .;")
            if len(p)>12 and not re.match(r"^(To teach students|This course will enable|The objectives? of)", p, re.I): out.append(p)
    return out[:8]

# outcomes keyed by (scheme, code-string)
outs = collections.defaultdict(list); status = {}
for r in co_rows:
    sch, code, title, sem, progs, co, text, lvl, lname, how, copo_vtu, src = r
    k=(sch.split()[0], code)
    status[k] = src
    if text:
        outs[k].append({"co":co,"text":text,"bloom_level":lvl,"bloom_category":lname,"bloom_method":how,
                        "copo_vtu_indicative":copo_vtu or None})

def atme_for(cs):
    for c in cs:
        c2=c[1:] if c.startswith("1") else c
        if c2 in atme and c2!="BEC503": return c2, atme[c2]
    return None, None

def sems(sem, cs):
    if sem!="1–2": return [int(sem)]
    s=set()
    for c in cs:
        m=re.search(r"[A-Z](\d)\d\d", c)
        if m and m.group(1) in "12": s.add(int(m.group(1)))
    return sorted(s) or [1,2]

courses={}
for inc, sch, prog, sem, cat, code, title, cred, slot, variant, notes, src in tick:
    if not inc or re.search(r"x\b", code): continue
    scheme=sch.split()[0]; p=PROG[prog]; cs=codes(code)
    cid=f"{scheme}:{code}"
    c=courses.get(cid)
    if not c:
        ALIAS={'BAIL358D':'BALI358D','BCS358A':'BCSL358A','BXX601':'BEC601','BEC701':'BXX602'}
        k=(scheme, ALIAS.get(code,code))
        o=outs.get(k, [])
        ac, ad = atme_for(cs)
        if ad:
            for item in o:
                row=ad["rows"].get(item["co"])
                if row: item["copo_borrowed"]={"values":{f"PO{i+1}":v for i,v in enumerate(row) if v is not None},
                         "source":f"ATME College of Engineering, Mysuru (course file {ad['file']}) – borrowed, not CMRIT's own"}
        ob=[]
        for x in cs:
            if x in objs: ob=clean_obj(objs[x]); break
            if x.startswith("1") and x[1:] in objs: pass
        st=status.get(k, "Not in outcome extraction")
        c={"id":cid,"scheme":scheme,"code":code,"codes":cs,"title":title,"semesters":sems(sem,cs),"category":cat,
           "credits":cred,"elective_slot":slot,"programmes":[],"variant":variant,"objectives":ob,"outcomes":o,
           "outcome_status":("found" if o else st),"source":st if st.startswith("VTU syllabus") else src,"notes":notes}
        courses[cid]=c
    if p not in c["programmes"]: c["programmes"].append(p)

out={"generated_by":"data/pipeline/assemble_curriculum.py","schemes":{"2022":"VTU 2022 scheme (students admitted 2022-2024)","2025":"VTU 2025 scheme (students admitted 2025 onwards); Sem 5-8 syllabi not yet published by VTU"},
     "programmes":[{"code":k,"name":v} for k,v in PROG_NAME.items()],"courses":sorted(courses.values(), key=lambda c:(c["scheme"],c["semesters"][0],c["code"]))}
(D / "kb").mkdir(exist_ok=True, parents=True)
(D / "kb/curriculum.json").write_text(json.dumps(out, indent=1, ensure_ascii=False))
cs=out["courses"]
print(len(cs),"courses;",sum(1 for c in cs if c["outcomes"]),"with outcomes;",sum(1 for c in cs if c["objectives"]),"with objectives;",
      sum(1 for c in cs if any("copo_borrowed" in o for o in c["outcomes"])),"with borrowed CO-PO")
print(collections.Counter(c["outcome_status"][:40] for c in cs))
