# CurriculumLens --- Design System

**Status:** Product-grounded design specification\
**Audience:** Product designers, frontend engineers, and Claude Code\
**Frontend:** React + Vite + Tailwind CSS\
**Backend:** Django\
**Scope:** Student, Faculty Mentor, and Placement Cell / Placement
Faculty interfaces

------------------------------------------------------------------------

## 1. Purpose and source of truth

This document translates the supplied *CurriculumLens UI, Architecture,
Systems Design & AI Pipeline* specification into a consistent frontend
design system.

It governs visual language, layout, components, interaction patterns,
accessibility, and presentation of product data. It does **not**
redefine product logic or backend architecture.

### 1.1 Product principles that the UI must preserve

1.  The institution's VTU syllabus data drives curriculum coverage.
2.  Visiting-company job descriptions contribute industry requirements.
3.  roadmap.sh provides career-roadmap structure/reference, not
    institutional answers.
4.  RAG extracts and organises course outcomes and career requirements.
5.  The rules engine compares year-wise requirements with the
    corresponding VTU course outcomes and identifies uncovered
    requirements.
6.  Curriculum coverage and an individual student's verified competency
    are different states.
7.  A student's competency becomes verified only after submitted
    evidence is accepted by an authorised reviewer.
8.  Changing preferred roles recalculates the displayed role-specific
    gaps but must retain existing verified student skills.
9.  Role-based access boundaries must be reflected in navigation, data
    visibility, and actions.

### 1.2 Requirement labels

-   **Specified:** Explicitly required by the supplied project document.
-   **Design recommendation:** A proposed visual or interaction
    treatment that does not change product logic.
-   **To be decided:** The source document leaves the product or
    implementation decision open. Do not invent a value or behaviour.

------------------------------------------------------------------------

## 2. Product-wide visual direction

CurriculumLens should feel like one coherent institutional product with
three distinct interface modes:

-   **Student:** immersive, futuristic, space-inspired, and gamified.
-   **Faculty Mentor:** dark, sleek, professional, information-dense,
    and highly scannable.
-   **Placement Cell:** dark and professional, with a high-impact
    interactive 3D Skill Evolution River.

The portals share foundational tokens, typography, spacing, navigation
principles, and component behaviour. They do not need identical levels
of decoration.

### 2.1 Visual principles

-   Use a near-black / deep-navy foundation rather than pure black
    everywhere.
-   Use luminous colour as a signal, not as decoration on every surface.
-   Maintain strong contrast between page background, panels, borders,
    and primary content.
-   Prefer restrained glows, fine borders, subtle gradients, and depth
    over excessive neon.
-   Keep tables and analytical content calm and legible.
-   Make the data and the next action more prominent than ornamental
    effects.
-   Use motion to communicate state, focus, navigation, or data
    relationships.
-   Never use colour alone to communicate a status.
-   Avoid generic SaaS-dashboard patterns where a more meaningful
    product-specific visualisation is required.

### 2.2 Shared visual foundation

The following are **initial design tokens**, not existing brand-approved
values. They should be reviewed against the supplied visual references
and adjusted during implementation.

  Token              Initial value   Use
  ------------------ --------------- -----------------------------------
  `canvas`           `#070B14`       Main application background
  `surface-1`        `#0D1422`       Primary panels
  `surface-2`        `#121D2E`       Raised panels and table headers
  `surface-3`        `#19263A`       Hover / selected surfaces
  `border-subtle`    `#26364B`       Dividers and panel outlines
  `text-primary`     `#F2F6FC`       Main text
  `text-secondary`   `#A9B8CA`       Supporting text
  `text-muted`       `#74869D`       Low-emphasis metadata
  `accent-cyan`      `#56D9F5`       Primary interactive accent
  `accent-blue`      `#648BFF`       Secondary accent
  `accent-violet`    `#A78BFA`       Career / domain differentiation
  `success`          `#55D6A5`       Verified / successful state
  `warning`          `#F4C66A`       Needs attention
  `danger`           `#FF737D`       Failed / blocked / critical state

Do not assume that these colours encode backend-defined readiness bands.
They are presentation tokens only.

### 2.3 Typography

**Recommendation:** Use a highly legible sans-serif family for the
application UI. A restrained technical/display face may be used for
selected student-portal labels and numerical highlights, but not for
long-form reading or dense tables.

Suggested hierarchy:

  Role                Recommendation
  ------------------- ---------------------
  Page title          28--36 px, semibold
  Section title       18--22 px, semibold
  Panel title         14--16 px, semibold
  Body                14--16 px, regular
  Table body          13--14 px, regular
  Labels / metadata   11--12 px, medium
  Key metrics         28--40 px, semibold

Use consistent line-height and avoid overly condensed fonts for data.

### 2.4 Spacing, shape, and depth

-   Use a consistent 4 px base spacing scale.
-   Recommended spacing steps: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64 px.
-   Use 8--12 px radii for standard panels and controls.
-   Use larger radii only for prominent immersive surfaces.
-   Use thin borders as the default separation method.
-   Reserve stronger shadows and glow for selected, active, or focal
    elements.
-   Avoid glowing every card, button, label, and border simultaneously.

------------------------------------------------------------------------

## 3. Shared application shell

### 3.1 Layout

**Recommendation:** - Persistent, compact navigation appropriate to each
role. - Clear page title and contextual description. - Main content
constrained to a readable maximum width on large screens. - Consistent
page gutters and vertical rhythm. - Avoid unnecessary nested cards. -
Use breadcrumbs or a clear back action for deep drill-down pages.

### 3.2 Shared components

Build reusable components for:

-   Application shell and role navigation
-   Page header
-   Section header
-   Buttons and icon buttons
-   Tabs
-   Search and filter controls
-   Select menus
-   Status badges
-   Tooltips
-   Data tables
-   Empty, loading, error, and restricted-access states
-   Confirmation dialogs
-   Toast / inline feedback
-   Pagination where needed

### 3.3 Status language

Use product terminology consistently:

-   **Curriculum covered:** The requirement is represented in relevant
    VTU course outcomes.
-   **Gap:** A career-path requirement not covered by the relevant
    curriculum outcomes.
-   **Evidence submitted:** The student has submitted a document or
    project/repository link.
-   **Awaiting review:** Evidence is pending review.
-   **Revision requested:** The reviewer has requested changes.
-   **Verified:** The submitted evidence has been accepted by an
    authorised reviewer.
-   **Student progression:** Updated after verified competency.

Do not label a submitted item as completed or verified before approval.
Do not imply that curriculum coverage proves an individual student's
mastery.

------------------------------------------------------------------------

## 4. Student portal --- immersive space experience

### 4.1 Overall direction

The student portal is the most expressive interface. It should feel like
navigating a personal career progression system through a premium,
futuristic space environment.

Use: - Deep-space backgrounds. - Subtle star fields and restrained
particle movement. - Glass / crystal material cues. - Cyan, blue, and
violet light accents. - Clear, readable text over all effects. - Focused
motion that reinforces progression and navigation.

The experience should be immersive without making the actual learning
requirements difficult to understand.

### 4.2 Student profile and preferred roles

**Specified behaviour:** - Students enter required personal details. -
Students choose up to three preferred job roles. - Students can change
those roles. - Only selected role roadmaps appear on the main roadmap
page. - Changing roles changes the roadmap / gap analysis while
retaining existing verified skills.

**Design recommendation:** - Present role selection as clear selectable
cards or a searchable selection interface. - Show the selected count and
communicate the maximum of three. - Make editing roles easy to find. -
Explain that role changes update the displayed career-path gaps; do not
imply that verified competencies are deleted.

### 4.3 Semester roadmap --- crystal cube timeline

**Specified behaviour:** - Display Semester 1 through Semester 7 as a
horizontal path. - Each semester is a dedicated interactive node. - Show
only four semesters at a time. - The student scrolls horizontally to
reveal the remaining semesters. - Hover / touch expands the cube
slightly and rotates it. - Clicking a cube opens the corresponding
semester-detail / gap-analysis screen. - Light streams appear on both
sides of the cube path, suggesting stars or comets. - Hover interaction
may use a subtle crystal-like sound. - Click transition may use an
energetic expansion / big-bang visual and whoosh sound.

#### Visual construction

**Design recommendation:** - Render each semester as a translucent,
three-dimensional glass/crystal cube. - Use layered faces, edge
highlights, subtle refraction-like gradients, and internal light. -
Connect the nodes with a fine luminous path. - Add flowing light trails
along both sides of the timeline, keeping them behind the semester
nodes. - Use perspective and depth carefully so all four visible nodes
remain legible. - Provide a clear semester label outside or beneath each
cube; do not rely on visual recognition alone.

#### Semester states

The source document does not define a complete semester-state taxonomy.
Do not invent progression or readiness states. The UI may distinguish
only states supplied by actual product data.

When data supports them, show clear text labels and accessible
non-colour indicators. Do not assume that every semester has a verified
competency or a gap.

#### Interaction

-   Desktop: horizontal wheel / trackpad scrolling and visible previous
    / next controls.
-   Touch: horizontal swipe.
-   Keyboard: focusable semester nodes; arrow-key navigation may be
    added if it does not conflict with expected page scrolling.
-   Hover: modest lift, slight rotation, and brighter edge illumination.
-   Focus: persistent visible focus ring; focus must not depend on
    hover.
-   Click: selected cube becomes the focal point, then transitions to
    the semester detail view.
-   The page must still work if sound is disabled or motion is reduced.

#### Motion and sound guidance

These timings are starting design recommendations, not product
requirements: - Hover lift / rotation: 180--280 ms. - Focus glow:
150--220 ms. - Click expansion: 450--750 ms, with a clear reduced-motion
alternative. - Light-stream movement: slow, low-contrast, and
non-distracting.

Sound: - Sound must be optional and off until the user has meaningfully
enabled it. - Provide a visible sound toggle. - Respect device mute and
browser autoplay restrictions. - Never make sound the only indication of
an interaction. - Provide a silent equivalent for all transitions.

#### Four-node viewport

At common desktop widths, show exactly four semester nodes in the
roadmap viewport. On narrower screens, preserve the four-at-a-time
interaction as the intended desktop composition but adapt node scale and
scrolling to avoid clipping or illegible labels. If four nodes cannot be
comfortably rendered on a narrow screen, use a compact horizontal
carousel with clear position feedback rather than shrinking the nodes
excessively.

### 4.4 Semester detail and gap analysis

**Specified content:** - Relevant course objectives / course outcomes. -
Career-path requirements for the corresponding level / year. -
Requirements covered by the VTU curriculum. - Requirements that remain
as gaps. - Gaps completed and verified by the particular student.

**Design recommendation:** Use a clear comparison layout: 1. Semester
and selected role context. 2. Curriculum outcomes. 3. Career-path
requirements. 4. Coverage / gap classification. 5. Student-specific
verification status.

Keep the distinction between curriculum coverage and student
verification explicit. A curriculum-covered requirement must not
automatically appear as a verified student skill.

For multiple selected roles, make the active role context unmistakable
and allow switching between the selected roles without losing the
current semester context.

### 4.5 Gap detail and evidence submission

**Specified behaviour:** - Student selects a specific gap. - Dedicated
page allows proof submission. - Proof may be a document or Git
repository / project link. - Mentor / authorised reviewer reviews the
proof. - Approval upgrades the student's skill to verified and updates
progression.

**Design recommendation:** - Explain what requirement is being
addressed. - Show the relevant career role and academic context. -
Provide distinct upload and repository-link submission paths if both are
supported by the implementation. - Show submission state, review state,
and reviewer feedback. - Keep the submit action and validation messages
explicit. - Never show a success / verified state merely because a file
or link was submitted.

### 4.6 Student statistics --- neon HUD direction

The supplied reference on pages 5--6 uses a dark HUD aesthetic with
restrained neon outlines, compact information panels, and technical
display details.

**Specified statistics:** - Semester-wise growth. - Year-wise growth. -
Progress towards completing requirements, per domain. - Subject-wise
progress. - Comparison of semesters with better and slower progress. -
Whether improvement rate is increasing or decreasing.

**Design recommendation:** - Use a compact HUD-inspired grid of
panels. - Use luminous outlines selectively, not around every element. -
Give key values visual prominence, with clear labels and context. - Use
charts only where they make a specified comparison easier to
understand. - Use concise labels and explanatory tooltips. - Do not add
new metrics, readiness scores, rankings, or percentages unless the
product team defines them.

------------------------------------------------------------------------

## 5. Faculty Mentor portal --- dark professional workspace

### 5.1 Overall direction

The mentor portal should be dark, sleek, professional, and efficient. It
is not a gamified interface.

Prioritise: - Readable tables. - Concise summaries. - Clear review
queues. - Minimal decoration. - Strong information hierarchy. - Fast
access to assigned mentees and their progress.

### 5.2 Dashboard

**Specified content:** - Dashboard shows the 15 students assigned to the
mentor. - Mentor can inspect each assigned student's progress. - Mentor
can review submitted proof and approve or request changes. - Mentor has
branch-wise student / subject tables containing VTU pass/fail
information, subject to institution permissions.

**Design recommendation:** - Start with a compact overview of assigned
students and items requiring review. - Display the 15 assigned students
in a searchable, sortable table or list. - Keep each row scannable:
student identity, permitted academic context, progress summary, and
available next action. - Do not expose students outside the mentor's
assigned scope. - Use concise bullet summaries for broader context
instead of long paragraphs.

### 5.3 Evidence review

Provide a focused review screen containing: - Student and
assigned-mentee context. - Gap / requirement being addressed. -
Submitted document or project / repository link. - Relevant review
history and feedback, where available. - Approve and request-changes
actions, according to the supported workflow.

Actions must be clearly labelled and require an explicit confirmation
where the action changes a student's verified status. Do not create
reviewer-routing assumptions beyond the confirmed access model.

### 5.4 Academic tables

-   Use proper semantic tables.
-   Keep student and subject identifiers visible.
-   Display VTU pass/fail information clearly.
-   Use text labels or icons in addition to colour.
-   Support horizontal overflow or responsive row details on smaller
    screens.
-   Respect the institution's permission boundaries; the exact scope of
    branch-wide mentor access remains to be decided.

------------------------------------------------------------------------

## 6. Placement Cell / Placement Faculty portal

### 6.1 Overall direction

The placement interface should be dark, streamlined, and professional.
The Skill Evolution River is the hero visualisation; supporting
analytics should remain compact and easy to scan.

### 6.2 Placement dashboard

**Specified content:** - Organise student data by graduation year /
batch and then branch. - Show student progress across the two semesters
of the current academic year. - Show common skill gaps among students,
organised by role. - Show insights into what students need to work on.

**Design recommendation:** - Place batch and branch context
prominently. - Use compact filters and concise data panels. - Keep
role-wise common gaps readable and actionable. - Avoid adding
unconfirmed readiness bands, ranking formulas, or predictive claims.

### 6.3 Academic performance

**Specified content:** - Branch-wise tables listing students and
subjects. - VTU pass/fail information.

Use accessible, sortable tables where useful. Keep filters and selected
branch / batch visible.

### 6.4 Domain-wise skill mapping

**Specified content:** - Tables mapping students to chosen domains. -
Required skills for each domain. - Whether each student has learned /
verified each skill.

Make the distinction between a skill being selected, learned, submitted,
and verified explicit wherever those states exist in the source data. Do
not infer verification from a submission.

### 6.5 Department-wide gap analysis

Show commonly lacking skills across a department, organised by domain.
Keep the visualisation and supporting table aligned to the same selected
batch / branch / role context.

### 6.6 Skill Evolution River --- hero visualisation

The latest product brief defines this as a flowing 3D river made of
multiple ribbons. Each ribbon represents a skill domain:

-   Backend development
-   Frontend development
-   Data science
-   AI/ML
-   Cloud and DevOps
-   Cybersecurity

The brief's intended dimensions are:

  Dimension                   Represents
  --------------------------- -----------------------------------------------------
  X-axis                      Semester progression, Semester 1 through Semester 7
  Y-axis                      Skill domain
  Z-axis / ribbon thickness   Verified student skill coverage

As the view moves from Semester 1 to Semester 7, the ribbons show how
verified coverage in each skill domain evolves across the selected
batch.

#### Required interactions from the latest brief

-   Hover over a ribbon to identify its domain.
-   Click a ribbon to isolate that domain.
-   Select a graduating batch.
-   Filter by branch.
-   Filter by target job role.
-   Compare two semesters.
-   See how many students have verified the relevant skills.
-   Click a portion of the visualisation to drill down into deeper data
    for that portion.

Example: selecting Backend Development can reveal how verified coverage
of SQL, REST APIs, Java, cloud, and system design evolves across
semesters.

#### Visual treatment

**Design recommendation:** - Use smooth, flowing 3D ribbons with clear
separation between domains. - Use restrained luminous gradients to
distinguish domains. - Keep the river against a quiet, dark stage so the
data remains the focus. - Provide labels, a legend, and a concise
explanation of the selected metric. - Add restrained depth, lighting,
and camera perspective; do not sacrifice the readability of semester
progression. - Keep filter controls outside the 3D interaction area so
they remain easy to use.

#### Data integrity

The latest brief explicitly defines ribbon thickness as verified student
skill coverage. Therefore: - The river must use verified student
competencies, not unverified submissions. - Display the selected batch /
branch / role context. - Display the verified-student count and the
denominator or population context when that information is available
from the data contract. - Do not invent the aggregation formula,
denominator, interpolation, missing-value treatment, or smoothing
method. - Do not fabricate or interpolate data in a way that could be
mistaken for measured coverage. - A click-through must preserve the
selected domain, semester, and filter context.

**Important specification reconciliation:** The consolidated project
document's earlier Section 6 leaves the Skill River metric, axes, and
filters open. The later, more specific Skill Evolution River brief
supplied by the user defines the intended axes, domains, filters, and
verified-coverage meaning. Treat that latest brief as the current UI
requirement, while keeping the exact aggregation formula and denominator
implementation to be confirmed with the data team.

------------------------------------------------------------------------

## 7. Data visualisation rules

-   Always label axes and units.
-   Include a legend where multiple domains or series appear.
-   Use tooltips for exact values, not as the only source of essential
    information.
-   Provide an accessible tabular or textual alternative for complex 3D
    visualisations.
-   Do not use visual smoothing that implies measurements between
    discrete semesters unless explicitly approved.
-   Clearly distinguish zero from missing / unavailable data.
-   Preserve selected filters when navigating into a drill-down view.
-   Never derive a metric in the frontend if the authoritative
    definition belongs to the backend.
-   Do not show invented sample data as live institutional data. If mock
    data is used during development, label it clearly as sample /
    synthetic.

------------------------------------------------------------------------

## 8. Responsive behaviour

### Desktop

-   Student roadmap: four-node horizontal viewport with interactive cube
    depth and light trails.
-   Mentor: full-width tables and focused review workspace.
-   Placement: large Skill River stage with filters and supporting
    analytics.

### Tablet

-   Reduce panel density and maintain clear reading order.
-   Allow table horizontal scrolling or row-detail layouts.
-   Keep the Skill River usable with touch and simplified camera
    controls.
-   Preserve access to filters without covering the visualisation.

### Mobile

-   Use a compact role navigation pattern.
-   Stack analytical panels.
-   Make tables horizontally scrollable or provide accessible record
    details.
-   Make semester navigation touch-friendly.
-   Reduce or disable complex background particles.
-   Ensure all critical actions remain visible and reachable.
-   Avoid requiring hover for any essential information or action.

------------------------------------------------------------------------

## 9. Accessibility and motion

Accessibility is a design requirement, not a final polish step.

-   Maintain WCAG-conscious text contrast.
-   Provide visible keyboard focus.
-   Ensure all interactive cubes, ribbons, filters, tables, and controls
    are keyboard accessible where practical.
-   Provide semantic labels for icon-only controls.
-   Do not encode status by colour alone.
-   Provide text / table alternatives to complex visualisations.
-   Respect `prefers-reduced-motion`.
-   Offer a reduced-motion version of cube expansion, ribbon movement,
    particles, and page transitions.
-   Sound must be optional and never required to understand a state.
-   Ensure touch targets are comfortably sized.
-   Do not use flashing or rapidly pulsing effects.

------------------------------------------------------------------------

## 10. Component and implementation guidance

The frontend stack is React + Vite + Tailwind CSS. Backend is Django.
Keep this design document focused on frontend presentation and
interaction.

Recommended component boundaries (names are illustrative, not
mandatory):

``` text
src/
  components/
    app-shell/
    navigation/
    ui/
    data-display/
    charts/
  features/
    student/
      profile/
      semester-roadmap/
      semester-detail/
      gap-analysis/
      evidence-submission/
      statistics/
    mentor/
      dashboard/
      mentee-progress/
      evidence-review/
      academic-tables/
    placement/
      dashboard/
      academic-performance/
      domain-mapping/
      department-gaps/
      skill-river/
  styles/
    tokens.css
```

Implementation principles: - Inspect the existing project structure
before creating or moving files. - Reuse existing components and
conventions where sensible. - Keep visual components separate from
data-fetching and domain logic. - Keep role-based visibility aligned
with backend permissions; frontend hiding is not security. - Do not
change Django APIs, data models, authentication, or RAG/rules-engine
behaviour as part of a visual task unless explicitly requested. - Do not
add a new charting, 3D, animation, sound, or UI library without checking
the current dependencies and agreeing that it is needed. - Use semantic
HTML and Tailwind tokens / CSS variables consistently. - Avoid
hard-coded one-off colours and spacing values when a design token
exists.

------------------------------------------------------------------------

## 11. Unresolved decisions --- keep visible

The source specification intentionally leaves several choices open. The
UI implementation must not silently decide them.

1.  Exact readiness formula and readiness labels.
2.  Exact mapping of seven semesters beyond the explicitly stated
    first-, second-, and third-year career-level mapping.
3.  Exact handling of partial curriculum coverage, duplicate outcomes,
    synonym matching, and ambiguous mappings.
4.  Exact mentor scope for branch-wise academic tables.
5.  Exact reviewer routing for evidence outside an assigned mentor's
    mentees.
6.  Exact Skill River aggregation formula and denominator.
7.  Missing-value treatment and any interpolation / smoothing rules for
    Skill River.
8.  Exact detail fields and destinations for each Skill River
    drill-down.
9.  Final typography / brand font selection.
10. Final approved colour palette and domain-to-colour mapping.
11. Exact animation timings and sound assets.
12. Mobile-specific treatment of the four-semester viewport and 3D Skill
    River.

Where a decision blocks implementation, surface it as a question. Do not
fill it with an arbitrary assumption.

------------------------------------------------------------------------

## 12. Definition of done for visual work

A page is not complete merely because it renders.

Before calling a page done: - Confirm the page matches the relevant
portal's visual direction. - Confirm all required information is present
and accurately labelled. - Confirm the UI does not imply unverified
skills are verified. - Confirm role visibility and access assumptions
are respected. - Test loading, empty, error, and populated states. -
Test keyboard focus and reduced-motion behaviour. - Test desktop,
tablet, and mobile layouts. - Inspect actual browser screenshots. - Fix
visible spacing, hierarchy, overflow, and alignment issues. - Confirm
buttons and interactive controls perform their stated actions. - Check
that no unconfirmed metrics or product behaviours were introduced.

The design goal is a coherent, premium CurriculumLens experience:
immersive where it helps students progress, precise where mentors review
evidence, and analytical where placement teams inspect institutional
skill development.
