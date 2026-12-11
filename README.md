# CurriculumLens

Course outcomes, checked against the jobs students will apply for, across all seven semesters.
CodeRush 2.0, Education track. Team 3MUSKETEERS.

## Round 1 prototype

- **Faculty view:** paste a job description and see which skills the Semester 1 to 7 curriculum covers by the Semester 3 checkpoint, which are under-levelled, upcoming, taught late (after recruitment starts in Semester 5) or not covered. Click a skill for the evidence: the job-description line, the course outcomes and the rule that decided.
- **Student view:** one simulated student's checkpoint status, role readiness band and next steps. Bands are measured against the role's baseline only, never against other students. Self-reported skills are shown but not counted.

All data is sample data: a syllabus modelled on a typical B.E. CSE programme, two sample job descriptions and one simulated student.

## Stack

| Part | Round 1 | Build phase |
|---|---|---|
| Front end | React, Vite, Tailwind CSS | Placement Cell and Mentor dashboards |
| Back end | FastAPI with the rules engine (`backend/app/engine.py`) | Sign-in and role checks on every endpoint |
| Data | JSON files in `backend/app/data/` | Supabase Postgres with row-level security |
| Skill extraction | Skill dictionary plus action-verb rules for Bloom's level | LLM with schema-checked output; faculty approve each mapping |

## Run it

Needs Python 3.10+ and Node 18+.

```bash
./start.sh
```

Or by hand, in two terminals:

```bash
cd backend && python3 -m venv .venv && .venv/bin/pip install -r requirements.txt && .venv/bin/uvicorn app.main:app --port 8000
cd frontend && npm install && npm run dev
```

Then open http://localhost:5173.

## API

- `GET /api/curriculum`, `GET /api/sample-jds`
- `POST /api/analyse` with `{"text": "<job description>"}`: required skills, Bloom's levels, status per skill
- `POST /api/student` with `{"text": "<job description>"}`: the simulated student's checkpoint status, band and next steps
