from django.contrib import admin
from django.urls import path
from accounts import views as A
from careers import views as C
from students import views as S, mentor_views as M
from analytics import views as P
from pipeline import views as PL

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/auth/csrf", A.csrf), path("api/auth/login", A.login_view), path("api/auth/logout", A.logout_view), path("api/auth/me", A.me),
    path("api/roles", C.roles), path("api/roles/<str:rid>", C.role_detail),
    path("api/student/profile", S.profile), path("api/student/roles", S.preferred_roles),
    path("api/student/roadmap", S.roadmap), path("api/student/semester/<int:n>", S.semester),
    path("api/student/requirement/<str:rid>", S.requirement_detail), path("api/student/requirement/<str:rid>/evidence", S.submit_evidence),
    path("api/student/stats", S.stats), path("api/student/evidence", S.my_evidence),
    path("api/evidence/<int:eid>", M.evidence_detail), path("api/evidence/<int:eid>/file", S.evidence_file),
    path("api/mentor/dashboard", M.dashboard), path("api/mentor/reviews", M.review_queue),
    path("api/mentor/evidence/<int:eid>/review", M.review), path("api/mentor/academics", M.academics),
    path("api/placement/filters", P.filters), path("api/placement/overview", P.overview), path("api/placement/academics", P.academics),
    path("api/placement/domain-mapping", P.domain_mapping), path("api/placement/department-gaps", P.department_gaps),
    path("api/placement/students", P.students),
    path("api/admin/pipeline", PL.overview), path("api/admin/trace", PL.trace), path("api/admin/screen-jd", PL.screen_jd),
]
