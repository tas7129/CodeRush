"""Split syllabus text into course blocks and pull out course outcomes, CO-PO tables and rubric CO/PO hints."""
import json, re, glob
from pathlib import Path
TXT = Path(__file__).resolve().parents[1] / 'sources/syllabus_text'      # pdftotext output of the VTU syllabus PDFs
OUT = Path(__file__).resolve().parents[1] / 'sources/curriculum_extraction'

CODE = r"(?:1?B[A-Z]{1,7}L?\d{3}[A-Z]?|22ETC15J)"
BLOOM = [  # (level, name, verbs): the leading verb of an outcome sets its level
    (6, "Create", "create design develop construct formulate compose plan build devise generate invent produce assemble implement program integrate designing pitch"),
    (5, "Evaluate", "evaluate assess judge justify critique appraise compare validate verify test recommend defend select choose decide prove"),
    (4, "Analyse", "analyse analyze differentiate examine distinguish investigate categorize categorise infer deduce derive model inspect simplify contrast organize organise"),
    (3, "Apply", "apply solve use demonstrate compute calculate execute employ illustrate operate practice practise perform determine sketch write estimate measure modify conduct utilize utilise configure deploy carry make explore experiment interface interfacing manipulate represent draw drawand prepare work locate communicate provide performing demonstration illustration application achieve involve collaborate"),
    (2, "Understand", "understand explain describe discuss summarize summarise interpret classify outline identify recognize recognise relate express comprehend elucidate paraphrase translate exemplify review acquire familiarize familiarise learn get realize realise appreciate awareness knowledge notice master elaborate empathize classification"),
    (1, "Remember", "remember define list state recall name recite label memorize know reproduce"),
]
VERB = {}
for lvl, name, verbs in BLOOM:
    for v in verbs.split():
        VERB.setdefault(v, (lvl, name))   # first (higher) wins only where a verb appears twice

def bloom(text):
    words = re.findall(r"[a-z]+", text.lower())
    skip = {"co", "l", "k", "able", "to", "be", "expected", "on", "the", "students", "student", "will", "be", "able", "to", "and", "of", "learner", "learners", "graduates", "at", "end", "course", "this"}
    for w in words[:6]:
        if w in skip: continue
        w2 = w[:-1] if w.endswith("s") and w[:-1] in VERB else w
        w2 = w2[:-1] if w2.endswith("e") and w2 not in VERB and w2[:-1] in VERB else w2
        if w2 in VERB: return VERB[w2] + (w,)
        for v in sorted(VERB, key=len, reverse=True):   # words run together in the PDF text
            if len(w) > 12 and w.startswith(v) and len(v) >= 5: return VERB[v] + (v,)
        break
    return (None, None, words[0] if words else "")

HEAD = re.compile(r"Course\s*Code\s*:?\s*(" + CODE + r")", re.I)
OUT_START = re.compile(r"Course\s*outcomes?|Laboratory\s*Outcomes?|Lab\s*Outcomes?", re.I)
OUT_END = re.compile(r"^\s*(Assessment Details|Suggested Learning|Textbooks?|Text Books?|Reference|Module\s*-?\s*\d|MODULE|Teaching-Learning|Programme Outcomes|Program Outcomes|CIE|SEE|COs and POs|Mapping|Web links|Activity Based|Suggested Learning|Learning Resources|Laboratory|Lab Experiments|Experiments|PART)", re.I)

def split_items(lines):
    items, cur = [], ""
    for ln in lines:
        s = ln.strip()
        if re.match(r"^(Sl\.?\s*No|Description|CO\s*s?\s+Description)", s, re.I): continue
        if not s or re.match(r"^(At\s*the\s*end|The student should|The student will|Students will|On successful|After|Upon|By the end)", s, re.I): continue
        m = re.match(r"^(?:CO\s*-?\s*\d+\s*[:.)\-]?|\d+\s*[.)]|[^\w\s(\[\"'$][\s]|[a-h]\s*[.)])\s*(.*)", s)
        if m:
            if cur: items.append(cur)
            cur = m.group(1)
        else:
            cur = (cur + " " + s) if cur else s
    if cur: items.append(cur)
    items = [p for it in items for p in re.split(r"\s*[\uf0b7●•⚫➢]\s*|\s*\[\d\]\s*|(?:^|\s)\d\s(?=[A-Z][a-z])", it) if p and p.strip()]
    out = []
    for it in items:
        it = re.sub(r"\s+", " ", it).strip(" .;")
        if re.match(r"^(At\s*the\s*end|The student|Students will|On completion)", it, re.I): continue
        it = re.sub(r"\s*(@#.*|\b\d{6,8}\b.*|\s[A-Z]|\s\d{1,2})$", "", it).strip(" .;")
        lv = None
        m2 = re.search(r"\s*[\(\[]?\b(?:RBT|BL|L)\s*-?\s*([1-6])(?:\s*[,&/]\s*L?\s*([1-6]))?\b[\)\]]?", it)
        if m2 and (m2.end() >= len(it) - 1 or re.match(r"\s*[a-z]", it[m2.end():])):
            lv = int(m2.group(2) or m2.group(1)); it = (it[:m2.start()] + " " + it[m2.end():]).strip(" .;"); it = re.sub(r"\s+", " ", it)
        if len(it) > 12: out.append({"text": it, "explicit_level": lv})
    return out

def copo(block_lines):
    rows = {}
    for ln in block_lines:
        m = re.match(r"^\s*CO\s*-?\s*(\d)\s+((?:[0-3-]\s+){6,14}[0-3-])\s*$", ln)
        if m: rows[f"CO{m.group(1)}"] = m.group(2).split()
    return rows

results = {}
for f in sorted(glob.glob(str(TXT / "*.txt"))):
    lines = Path(f).read_text(errors="ignore").split("\n")
    src = Path(f).name.replace(".pdf.txt", "")
    heads = [i for i, ln in enumerate(lines) if HEAD.search(ln)]
    # first-year single-course PDFs may lack a "Course Code" line: fall back to file name
    if not heads:
        m = re.search(CODE + r"$", src.split("_")[-1])
        heads = [0] if m else []
    for k, h in enumerate(heads):
        end = heads[k + 1] if k + 1 < len(heads) else len(lines)
        # a block starts a few lines above its code line (title row)
        start = max(0, h - 3)
        block = lines[start:end]
        m = HEAD.search(lines[h]) if HEAD.search(lines[h]) else None
        code = m.group(1).upper() if m else src.split("_")[-1]
        title = ""
        for ln in lines[max(0, h - 4):h + 1]:
            t = re.sub(r"\s{2,}.*$", "", ln.strip())
            if t and not re.search(r"Course\s*Code|Semester|Annexure|^\d+$", t, re.I) and len(t) > 4:
                title = t
        # outcomes
        cos = []
        for i, ln in enumerate(block):
            if re.match(r"^\s*(Course\s*outcomes?|Laboratory\s*Outcomes?|Lab\s*Outcomes?|COs?\s*:)", ln, re.I) and not re.search(r"attain|achievement|accelerate|facilitate", ln, re.I):
                seg = []
                for ln2 in block[i + 1:i + 40]:
                    if OUT_END.match(ln2) or re.search(r"Assessment\s*Details|Suggested\s*Learning|Module\s*-?\s*1|Conduct\s*of\s*Practical|CIE\s*for|COs\s*and\s*POs|Note\s*:|Programming\s*(Assignments|Exercises)|Experiments|List\s*of\s*(Programs|Experiments)|PRACTICAL|Sl\.?\s*NO\.?\s+Experiments", ln2, re.I): break
                    seg.append(ln2)
                cand = split_items(seg)
                bad = sum(1 for o in cand if re.search(r"lecture|video|animation|collaborative|HOT|higher order|teaching method|PBL|chalk|group learning", o["text"], re.I))
                if cand and bad <= len(cand) // 3:
                    cos = cand; break
        hints = sorted(set(re.findall(r"CO\d\s*(?:,\s*CO\d)*\s*/\s*PO\d+(?:\s*,\s*PO\d+)*", " ".join(block))))
        entry = {"code": code, "title": title, "source": src, "cos": cos, "copo": copo(block), "rubric_links": hints[:10]}
        prev = results.get(code)
        if not prev or len(cos) > len(prev["cos"]):
            results[code] = entry

(OUT / "cos.json").write_text(json.dumps(results, indent=1, ensure_ascii=False))
print(len(results), "course blocks;", sum(1 for v in results.values() if v["cos"]), "with outcomes;",
      sum(1 for v in results.values() if v["copo"]), "with CO-PO tables")
