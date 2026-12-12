# AGENTS.md --- CurriculumLens

## Project context

CurriculumLens connects an institution's VTU curriculum with career-path
requirements derived from visiting-company job descriptions and
roadmap.sh career-roadmap references. It identifies curriculum gaps,
lets students submit evidence, and updates student progression after
authorised mentor verification.

Read `DESIGN.md` before making UI changes. Treat it as the frontend
visual and interaction source of truth.

## Confirmed stack

-   Frontend: React
-   Frontend tooling: Vite
-   Styling: Tailwind CSS
-   Backend: Django
-   AI: LLM + RAG pipeline is part of the current implementation

Do not introduce FastAPI or Supabase. They are explicitly excluded from
the selected stack.

Team decisions (Dec 2026), now part of the stack:

-   Database: SQLite in development; models stay portable to PostgreSQL.
-   API: Django REST Framework. The endpoint catalogue is the code in
    `backend/config/urls.py`.
-   Authentication: Django session auth with CSRF. There are three roles
    (student, mentor, placement) on `accounts.Profile`.
-   LLM: Anthropic Claude through the official SDK. The model is set by
    `ANTHROPIC_MODEL` (default `claude-sonnet-5-5`), and Claude runs only
    when `ANTHROPIC_API_KEY` is set. Without a key, the rules engine and
    the build-time extraction in `data/kb/` are used.
-   Retrieval: a local TF-IDF index (scikit-learn) over course outcomes.
    There is no hosted vector store.
-   File storage: Django `MEDIA_ROOT` on local disk (10 MB limit, allowed
    extensions only).
-   Still not confirmed, so do not invent them: background-job
    technology, deployment topology, and production file storage.

## Product rules that must not be broken

1.  The institution's VTU syllabus is the source for institutional
    curriculum outcomes.
2.  Visiting-company JDs contribute industry requirements.
3.  roadmap.sh provides career-roadmap structure/reference, not
    institutional answers.
4.  RAG extracts and organises curriculum course outcomes and
    career-path requirements.
5.  The rules engine compares requirements against the relevant stream's
    VTU course outcomes by the specified academic-year mapping and
    identifies uncovered requirements.
6.  Career-path levels explicitly map as follows: Fundamentals /
    Beginner → first year; Intermediate → second year; Advanced → third
    year. Team decision (Dec 2026): Semester 7 is a specialisation tier
    for role-specific specialist topics. Do not add any other
    fourth-year mapping.
7.  A curriculum-covered requirement is not proof that an individual
    student has mastered the skill.
8.  A student skill becomes verified only after evidence is accepted by
    an authorised reviewer.
9.  A submission alone must never mark a skill as verified or completed.
10. Students may select up to three preferred job roles.
11. Changing preferred roles changes the displayed role-specific roadmap
    / gap analysis but must retain existing verified student skills.
12. Student access is limited to the student's own profile and roadmap.
13. Faculty Mentor access is limited to assigned mentees. The dashboard
    is specified to show 15 assigned students.
14. Placement Cell access covers all students' readiness and gaps, and
    access is logged.
15. Respect institutional permissions for academic records and mentor
    branch-wise tables.

## Portal design requirements

### Student

-   Dark, futuristic, space-inspired, premium, gamified visual language.
-   Semester 1--7 horizontal crystal / glass cube roadmap.
-   Show four semesters at a time; horizontal interaction reveals the
    remaining semesters.
-   Hover / touch: modest expansion and rotation.
-   Click: expansion transition into the semester detail / gap-analysis
    screen.
-   Light streams / comet-like particles flank the path.
-   Optional crystal-like hover sound and whoosh transition sound; sound
    must never be required.
-   Student statistics use the supplied dark neon HUD direction.
-   Statistics are limited to specified semester-wise, year-wise,
    domain-wise, and subject-wise progress, semester comparisons, and
    improvement-rate direction.

### Faculty Mentor

-   Dark, sleek, professional interface.
-   Prioritise proper, readable tables and concise bullet summaries.
-   Show the 15 assigned students.
-   Support individual progress inspection and evidence approval /
    request-changes workflow.
-   Show specified VTU pass/fail information only within permitted
    access.

### Placement Cell / Placement Faculty

-   Dark, streamlined, professional interface.
-   Organise students by graduation batch and branch.
-   Include the specified progress, common role-wise gaps, academic
    tables, domain-wise skill mapping, and department-wide gaps.
-   Skill Evolution River is the hero visualisation.

### Skill Evolution River

The latest product brief defines: - Ribbons for Backend development,
Frontend development, Data science, AI/ML, Cloud and DevOps, and
Cybersecurity. Team decision (Dec 2026): QA and testing, VLSI, and
Embedded systems are added, making 9 ribbons, so that ECE roles are
represented. - X-axis: Semester 1--7 progression. - Y-axis: skill
domain. - Z-axis / ribbon thickness: verified student skill coverage. -
Filters: graduating batch, branch, target job role. - Interactions:
hover identifies domain; click isolates a domain; compare two semesters;
show count of students with verified skills; click a portion to drill
down. - Example Backend drill-down skills: SQL, REST APIs, Java, cloud,
and system design.

Use verified competencies only. Do not count unverified submissions as
verified coverage.

The consolidated document's earlier Skill River section marked
metric/axes as open; the user's later, more specific Skill Evolution
River brief provides the current intended visual/data direction above.
The aggregation formula, denominator, missing-value handling, smoothing,
and exact drill-down contract remain to be confirmed. Do not invent
them.

Provisional implementation, which the API and UI label as provisional:

-   Ribbon thickness is the cumulative count of verified student-skill
    pairs per domain, up to each semester, for the filtered population.
-   Students with at least one verified skill, and students who have
    reached each semester, are shown alongside.
-   Thickness between semesters is a straight line. No smoothing is
    presented as data.
-   Replace this once the team confirms the formula.

## Other team decisions (Dec 2026)

-   Roles: 9 selectable roles (Backend, Frontend, Data Analyst / Data
    Scientist, ML / AI, Cloud / DevOps, Cybersecurity, QA, VLSI,
    Embedded). VLSI and Embedded requirements are authored, because
    roadmap.sh has no roadmap for them.
-   Gap placement: each gap sits in the semester of its nearest related
    course. If there is none, it goes in the second semester of its
    level's year.
-   Requirement levels are AI-inferred, and marked
    `ai_inferred_pending_validation` unless the roadmap legend states
    them.
-   Bloom's levels and CO-PO are shown as add-ons wherever they exist.
    Borrowed ATME CO-PO is labelled as borrowed.
-   Mentor academic tables are limited to the mentor's own mentees.
    Branch-wide mentor tables are still undecided.
-   Sample students are synthetic and labelled "Sample data" in the UI.
    Real student data will be entered later.

-   Student portal (Dec 2026, after user testing):
    -   The first page is only the full-screen 3D crystal semester
        timeline. Wheel, trackpad, swipe and arrow keys move along it;
        horizontal swipes are captured so they don't trigger the
        browser's back/forward.
    -   Clicking a semester opens that semester's roadmap: a
        roadmap.sh-style map of that semester's skills for the chosen
        role, plus a "What to do this semester" list.
    -   Each skill opens a side panel with what to learn, whether the
        syllabus teaches it, a practice task and proof submission.
    -   CO–PO is a core feature. Every semester page has a prominent
        section listing each course with its outcomes, Bloom's levels
        and a CO × PO matrix. The skill panel links to it with a large
        button.
    -   Level labels (Fundamentals, Intermediate and so on) are not
        shown to students.
-   roadmap.sh content may be linked to but not republished. Store only
    topic names and links. Skill descriptions and practice tasks are
    team-written (`data/pipeline/guidance.py`).
-   Placement Cell pages:
    -   Dashboard: batch → branch tables of skills proven so far, plus
        common gaps by role with what to do. The monthly heatmap was
        removed as redundant.
    -   Academic records: one students × subjects pass/fail table per
        branch and batch.
    -   Domain mapping: one students × skills table per domain.
    -   Department gaps: per department, gaps by domain, each with an
        action.
-   The Skill Evolution River and the placement "AI pipeline" page were
    removed at the user's request (Dec 2026). The Skill River section
    above is historical; don't rebuild it unless asked.
-   An admin login (role `admin`) has a single page that visualises the
    AI pipeline for demos. It covers the stages, a live trace of one
    requirement through retrieval and the rules engine, and job
    description screening. It is not part of the product and can't see
    student data.

## Working method

Before changing code: 1. Inspect the repository structure and current
implementation. 2. Identify the relevant route, page, components,
styles, and dependencies. 3. Read `DESIGN.md`. 4. Determine which
requirements are specified and which remain open. 5. Make a short
implementation plan. 6. Preserve existing working functionality and
established project conventions.

During implementation: - Make focused, incremental changes. - Reuse
existing components and dependencies where appropriate. - Do not rewrite
the app or change the stack unnecessarily. - Keep visual components
separate from business logic and data access. - Do not change backend
APIs, data models, authentication, RAG, or rules-engine behaviour during
a UI-only task unless explicitly requested. - Do not fabricate
production data. Clearly label mock data as synthetic / sample. - Do not
add new dependencies without checking the existing package manifest and
explaining why the dependency is needed. - Keep role-based access
enforced by the backend. Frontend route guards and hidden navigation are
not security boundaries. - Do not expose private student evidence or
records outside the user's permitted role scope.

## Visual quality requirements

-   Follow `DESIGN.md` tokens and portal-specific direction.
-   Use consistent spacing, typography, border, surface, and status
    treatments.
-   Keep mentor and placement data tables highly legible.
-   Keep the student portal immersive but readable.
-   Use motion intentionally and respect reduced-motion preferences.
-   Sound is optional and off until user interaction enables it.
-   Never rely on hover alone; support touch and keyboard.
-   Do not use colour as the only status indicator.
-   Provide accessible text or tabular alternatives to complex 3D
    visualisations.
-   Ensure all interactive controls have visible focus states and
    meaningful labels.

## Validation before completion

After implementation: 1. Run the project's existing lint, type-check,
and test scripts when available. 2. Run the application using its
existing development workflow. 3. Inspect the actual rendered page, not
just the source code. 4. Check desktop, tablet, and mobile layouts. 5.
Check keyboard navigation and reduced-motion behaviour. 6. Check
loading, empty, error, and populated states. 7. Check that buttons and
controls perform the actions their labels promise. 8. Check that student
verification states reflect reviewer approval, not mere submission. 9.
Check that role-specific data is not exposed outside the permitted
scope. 10. Report what was changed, what was tested, and any unresolved
decisions or blockers.

Do not claim a visual or functional check passed unless it was actually
performed.

## When information is missing

Ask a focused clarification when an unresolved decision materially
affects the implementation. Otherwise, implement only the confirmed
portion and clearly flag the remaining choice. Never turn an unspecified
detail into an assumed product requirement.
