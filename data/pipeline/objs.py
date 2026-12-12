"""Extract course objectives (CLOs) per course block, same block splitting as cos.py."""
import json, re, glob
from pathlib import Path
TXT = Path(__file__).resolve().parents[1] / 'sources/syllabus_text'      # pdftotext output of the VTU syllabus PDFs
OUT = Path(__file__).resolve().parents[1] / 'sources/curriculum_extraction'
import importlib.util
spec = importlib.util.spec_from_file_location("c", str(Path(__file__).parent / "cos.py"))
src = (Path(__file__).parent / "cos.py").read_text()
src = src.split("results = {}")[0]
ns = {'__file__': str(Path(__file__).parent / 'cos.py')}; exec(src, ns)
HEAD, split_items = ns["HEAD"], ns["split_items"]
CODE = ns["CODE"]
END = re.compile(r"Teaching-?\s*Learning|Module\s*-?\s*1|MODULE\s*-?\s*1|Course\s*outcomes?|Suggested\s*Learning|Experiments|Sl\.?\s*No", re.I)
res = {}
for f in sorted(glob.glob(str(TXT / "*.txt"))):
    lines = Path(f).read_text(errors="ignore").split("\n")
    srcn = Path(f).name.replace(".pdf.txt", "")
    heads = [i for i, ln in enumerate(lines) if HEAD.search(ln)]
    if not heads and re.search(CODE + r"$", srcn.split("_")[-1]): heads = [0]
    for k, h in enumerate(heads):
        end = heads[k + 1] if k + 1 < len(heads) else len(lines)
        block = lines[max(0, h - 3):end]
        m = HEAD.search(lines[h])
        code = m.group(1).upper() if m else srcn.split("_")[-1]
        objs = []
        for i, ln in enumerate(block):
            if re.match(r"^\s*(Course\s*(Learning\s*)?objectives?|Course\s*Objectives?|CLOs?\b)", ln, re.I):
                seg = []
                rest = re.sub(r"^\s*(Course\s*(Learning\s*)?objectives?|CLOs?)\s*[:.]?", "", ln, flags=re.I).strip()
                if rest: seg.append(rest)
                for ln2 in block[i + 1:i + 30]:
                    if END.search(ln2): break
                    seg.append(ln2)
                objs = [o["text"] for o in split_items(seg) if not re.search(r"lecture|video|chalk|teaching", o["text"], re.I)][:8]
                if objs: break
        if objs and len(objs) > len(res.get(code, [])): res[code] = objs
(OUT / "course_objectives.json").write_text(json.dumps(res, indent=1, ensure_ascii=False))
print(len(res), "courses with objectives")
import itertools; print(json.dumps(dict(itertools.islice(res.items(), 3)), indent=1)[:1500])
