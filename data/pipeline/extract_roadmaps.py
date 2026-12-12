"""Roadmap ingestion: split the merged roadmap.sh PDF into individual roadmaps and extract
nodes (boxes + labels), node kinds (topic / subtopic), legend markers, and explicit connectors.
Uses the PDF's own vector text and shapes (no OCR needed: the text layer is present).
Output: data/kb/roadmap_nodes.json  (every record carries source file + page)."""
import pdfplumber, json, re, collections, sys
from pathlib import Path

SRC = Path(__file__).resolve().parents[1] / "sources/roadmaps/roadmap_sh_merged.pdf"
OUT = Path(__file__).resolve().parents[1] / "kb/roadmap_nodes.json"

def rgb(c):
    if c is None: return None
    if isinstance(c, (int, float)): c = (c, c, c)
    c = tuple(round(float(x), 2) for x in c[:3])
    return c
YELLOW, CREAM, WHITE = (0.99, 1.0, 0.0), (1.0, 0.9, 0.6), (1.0, 1.0, 1.0)
BLUE = (0.17, 0.47, 0.89)
LEGEND_RX = re.compile(r"(Personal Recommendation|Alternative Option|Order (?:in Roadmap )?not Strict|Beginner Topics|Intermediate Topics|Advanced Topics|Optional)", re.I)

def near(a, b, tol):
    return not (a["x1"] < b["x0"] - tol or b["x1"] < a["x0"] - tol or a["bottom"] < b["top"] - tol or b["bottom"] < a["top"] - tol)

def run():
    pdf = pdfplumber.open(SRC)
    roadmaps = []
    for pi, p in enumerate(pdf.pages):
        page_no = pi + 1
        words = p.extract_words(extra_attrs=["size"], keep_blank_chars=False)
        title_w = max(words, key=lambda w: w["size"])
        title = " ".join(w["text"] for w in words if abs(w["size"] - title_w["size"]) < 0.5 and abs(w["top"] - title_w["top"]) < 3)
        curves = p.curves + p.rects
        boxes = []
        for c in curves:
            f = rgb(c.get("non_stroking_color")) if c.get("fill") else None
            if f and c["width"] > 25 and c["height"] > 14 and c["height"] < 80:
                kind = {YELLOW: "topic", CREAM: "subtopic"}.get(f, "box")
                boxes.append({"x0": c["x0"], "x1": c["x1"], "top": c["top"], "bottom": c["bottom"], "kind": kind, "fill": f})
        # attach words to the smallest box containing their centre
        boxes.sort(key=lambda b: (b["x1"] - b["x0"]) * (b["bottom"] - b["top"]))
        used = set(); nodes = []
        for b in boxes:
            ws = [w for i, w in enumerate(words) if i not in used and b["x0"] - 1 <= (w["x0"] + w["x1"]) / 2 <= b["x1"] + 1 and b["top"] - 1 <= (w["top"] + w["bottom"]) / 2 <= b["bottom"] + 1]
            if not ws: continue
            for i, w in enumerate(words):
                if any(w is x for x in ws): used.add(i)
            ws.sort(key=lambda w: (round(w["top"]), w["x0"]))
            label = re.sub(r"\s+", " ", " ".join(w["text"] for w in ws)).strip()
            nodes.append({**b, "label": label})
        # free-standing text (section headings, group labels): kept as kind "label" so they can be cited
        free = collections.defaultdict(list)
        for i, w in enumerate(words):
            if i in used or w["size"] < 9.5 or w is title_w: continue
            free[(round(w["top"] / 2), round(w["x0"] / 400))].append(w)
        for key, ws in free.items():
            ws.sort(key=lambda w: w["x0"])
            # split a line where the horizontal gap is large (two separate labels on one row)
            seg = [ws[0]]
            for w in ws[1:]:
                if w["x0"] - seg[-1]["x1"] > 25:
                    nodes.append({"x0": seg[0]["x0"], "x1": seg[-1]["x1"], "top": seg[0]["top"], "bottom": seg[0]["bottom"], "kind": "label", "fill": None, "label": " ".join(x["text"] for x in seg)})
                    seg = [w]
                else: seg.append(w)
            nodes.append({"x0": seg[0]["x0"], "x1": seg[-1]["x1"], "top": seg[0]["top"], "bottom": seg[0]["bottom"], "kind": "label", "fill": None, "label": " ".join(x["text"] for x in seg)})
        # legend: marker colour -> meaning, from legend texts and the nearest small filled shape
        markers = [c for c in p.curves if c.get("fill") and c["width"] < 16 and c["height"] < 16 and rgb(c.get("non_stroking_color")) not in (BLUE, WHITE, None)]
        legend = {}
        lines = collections.defaultdict(list)
        for w in words: lines[round(w["top"] / 3)].append(w)
        for k, ws in lines.items():
            txt = " ".join(w["text"] for w in sorted(ws, key=lambda w: w["x0"]))
            m = LEGEND_RX.search(txt)
            if m:
                w0 = min(ws, key=lambda w: w["x0"])
                cand = [c for c in markers if abs((c["top"] + c["bottom"]) / 2 - (w0["top"] + w0["bottom"]) / 2) < 8 and 0 < w0["x0"] - c["x1"] < 30]
                if cand: legend[rgb(cand[0]["non_stroking_color"])] = m.group(1)
        for n in nodes:
            tags = sorted({legend.get(rgb(c["non_stroking_color"]), "") for c in markers if near(n, c, 2)} - {""})
            n["tags"] = tags
        # connectors: blue pieces clustered into connector paths, then matched to the nodes they touch
        pieces = [c for c in p.curves + p.lines if rgb(c.get("non_stroking_color") if c.get("fill") else c.get("stroking_color")) == BLUE]
        parent = list(range(len(pieces)))
        def find(i):
            while parent[i] != i: parent[i] = parent[parent[i]]; i = parent[i]
            return i
        order = sorted(range(len(pieces)), key=lambda i: pieces[i]["x0"])
        for a in range(len(order)):
            i = order[a]
            for b in range(a + 1, len(order)):
                j = order[b]
                if pieces[j]["x0"] > pieces[i]["x1"] + 4: break
                if near(pieces[i], pieces[j], 4): parent[find(i)] = find(j)
        groups = collections.defaultdict(list)
        for i in range(len(pieces)): groups[find(i)].append(pieces[i])
        edges = set()
        for g in groups.values():
            touched = []
            for ni, n in enumerate(nodes):
                if any(near(n, pc, 5) for pc in g): touched.append(ni)
            solid = any(pc.get("stroke") and (pc.get("linewidth") or 0) >= 2.5 for pc in g)
            if 2 <= len(touched) <= 3:
                for a in touched:
                    for b in touched:
                        if a < b: edges.add((a, b, "main path" if solid else "dashed link"))
        for i, n in enumerate(nodes): n["id"] = f"p{page_no}-n{i}"
        rels = []
        for a, b, kind in edges:
            na, nb = nodes[a], nodes[b]
            # direction: topic -> subtopic; topic -> topic follows reading order (top to bottom)
            if na["kind"] == "subtopic" and nb["kind"] == "topic": na, nb = nb, na
            elif na["kind"] == nb["kind"] and na["top"] > nb["top"]: na, nb = nb, na
            rels.append({"from": na["id"], "to": nb["id"], "type": kind})
        roadmaps.append({"roadmap": title.strip(), "source": "roadmap.sh (merged PDF supplied by the team)", "source_file": SRC.name,
                         "page": page_no, "legend": {str(k): v for k, v in legend.items()},
                         "nodes": [{"id": n["id"], "label": n["label"], "kind": n["kind"], "tags": n["tags"],
                                    "bbox": [round(n["x0"]), round(n["top"]), round(n["x1"]), round(n["bottom"])]} for n in nodes],
                         "relations": rels})
        print(f"p{page_no:2d} {title[:28]:28s} nodes={len(nodes):3d} topics={sum(n['kind']=='topic' for n in nodes):3d} edges={len(rels):3d} legend={list(legend.values())}")
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(json.dumps({"generated_by": "data/pipeline/extract_roadmaps.py", "roadmaps": roadmaps}, indent=1, ensure_ascii=False))

if __name__ == "__main__":
    run()
