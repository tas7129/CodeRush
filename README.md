# CurriculumLens

CurriculumLens compares an institution's VTU curriculum with career-path requirements taken from job descriptions and roadmap.sh roadmaps. It shows students where the syllabus leaves gaps for their chosen roles, lets them submit proof, and counts a skill as verified only after their mentor approves that proof. Mentors review evidence for their mentees. The Placement Cell sees verified-skill analytics and VTU results across the institution. A separate admin login shows a visual walk-through of the AI pipeline for demos.

Read `AGENTS.md` (rules and decisions) and `DESIGN.md` (visual system) before changing anything.

## Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite, Tailwind CSS 4, React Router, three.js via @react-three/fiber and drei (3D semester timeline) |
| Backend | Django 5 with Django REST Framework, session authentication, SQLite in development |
| AI | Anthropic Claude through the official SDK (live only when `ANTHROPIC_API_KEY` is set), local TF-IDF retrieval (scikit-learn), pydantic-validated outputs |

## Run it locally

You need Python 3.11+ and Node 20+.

```bash
# 1. Backend
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py load_knowledge      # curriculum, career requirements, job descriptions
python manage.py build_coverage      # retrieval + rules engine (+ Claude when a key is set)
python manage.py seed_sample --reset # synthetic sample students, mentors, placement user
python manage.py runserver           # http://127.0.0.1:8000

# 2. Frontend (second terminal)
cd frontend
npm install
npm run dev                          # http://localhost:5173 (proxies /api to Django)
```

Or run `./scripts/setup.sh` once, then `./scripts/dev.sh`.

### Updating an existing setup

After pulling new code, re-run the data steps (the knowledge base and database schema change between versions):

```bash
cd backend && source .venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py load_knowledge
python manage.py build_coverage
python manage.py seed_sample --reset
```

### Sample accounts (synthetic data only)

Every sample account uses the password `curriculumlens`. The UI labels sample data as "Sample data".

| Role | Username |
|---|---|
| Student, Sem 7 CSE | `1cr23cs001` |
| New student (first-login flow) | `1cr26cs001` |
| Faculty mentors | `mentor.cse`, `mentor.ise`, `mentor.ece` (15 mentees each) |
| Placement Cell | `placement` |
| AI pipeline demo (admin) | `admin` (or `pipeline.admin` if an `admin` account already exists) |

### Turning on the LLM

```bash
export ANTHROPIC_API_KEY=sk-ant-...        # optional: ANTHROPIC_MODEL (default claude-sonnet-5-5)
python manage.py build_coverage            # re-runs coverage; uncertain and gap cases get a Claude review
```

Without a key, coverage comes from the rules engine and the build-time extraction already in `data/kb/`. The admin pipeline page says whether the LLM step is on.

## How the pipeline works

```
data/sources/            raw inputs, kept for traceability
  syllabus_text/         pdftotext output of the VTU syllabus PDFs (2022 and 2025 schemes)
  curriculum_extraction/ team's course selection, course outcomes with Bloom's levels, objectives, borrowed CO-PO
  roadmaps/              roadmap.sh roadmaps (merged PDF supplied by the team, 29 roadmaps)
  job_descriptions.json  47 job descriptions (LinkedIn and company career pages, Dec 2026)

data/pipeline/           build scripts
  assemble_curriculum.py → kb/curriculum.json          Knowledge Base A (292 courses, 1,174 outcomes)
  extract_roadmaps.py    → kb/roadmap_nodes.json       nodes, legend tags, connector links, page numbers
  (roadmap.sh GitHub)    → kb/roadmap_github_nodes.json Cyber Security and QA (not in the PDF)
  career_spec.py + guidance.py + build_careers.py → kb/career_requirements.json   Knowledge Base B (9 roles, 168 requirements,
                         each with study topics, a practice task and links to its roadmap.sh roadmap)

backend/pipeline/        runtime
  rag.py      TF-IDF retrieval over each programme's course outcomes
  rules.py    GAP = requirement − curriculum coverage, per programme, scheme and academic year
  llm.py      Claude: judges uncertain mappings, maps pasted job descriptions; schema-validated
```

- **No invented roadmap nodes.** Every requirement points at roadmap nodes by label. `build_careers.py` checks each pointer against the extracted PDF nodes and stops if one doesn't exist. Each requirement keeps its source page.
- **Levels.** Fundamentals → Year 1, Intermediate → Year 2, Advanced → Year 3, plus a Sem 7 specialisation tier (team decision, see `AGENTS.md`). Levels are AI-inferred and marked `ai_inferred_pending_validation`, unless the roadmap's own legend states them.
- **Coverage statuses:**
  - `covered`: a core course outcome matches.
  - `elective_only`: only elective or choice courses match.
  - `partial`: a course title or weak term matches.
  - `gap`: nothing matches.
  - `not_published`: VTU hasn't published that syllabus (2025 scheme Sem 5 onwards, 2025 ECE Sem 4).
- **Coverage is not mastery.** A student's skill is verified only through `VerifiedSkill`, which is created only when the assigned mentor approves evidence.

### Raw sources

The built knowledge bases in `data/kb/` and the job descriptions in `data/sources/` are all the app needs. The raw inputs used to build them (VTU syllabus text, the team's extraction files and the roadmap.sh PDF) are kept out of this repository. roadmap.sh content may not be redistributed, and the syllabus files are large. To re-run `data/pipeline/` from scratch, place them under `data/sources/syllabus_text/`, `data/sources/curriculum_extraction/` and `data/sources/roadmaps/roadmap_sh_merged.pdf`.

## Tests

```bash
cd backend && python manage.py test        # workflow, permissions, retention, logging
cd frontend && npm run lint && npm run build
```

## Project layout

```
backend/   Django project (config/) and apps: accounts, curriculum, careers, pipeline, students, analytics
frontend/  React app: src/components (shell, UI kit), src/features/{auth,student,mentor,placement}
data/      knowledge bases, sources and build scripts
scripts/   setup.sh, dev.sh
```

## roadmap.sh content

roadmap.sh's licence allows linking to the site but not republishing its text. CurriculumLens therefore stores only roadmap topic names (as study topics and provenance pointers) and links to roadmap pages. The skill descriptions and practice tasks were written by the team (`data/pipeline/guidance.py`).
