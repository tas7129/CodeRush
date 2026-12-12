from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework.generics import get_object_or_404
from .models import CareerRole, JobDescription


def role_json(r, full=False):
    d = {"id": r.id, "name": r.name, "domain": r.domain, "source_roadmaps": r.source_roadmaps,
         "roadmap_source_note": r.roadmap_source_note or None, "requirement_count": r.requirements.count(),
         "job_descriptions": r.job_descriptions.count()}
    if full:
        d["requirements"] = [{"id": q.id, "name": q.name, "description": q.description, "level": q.level, "semester_band": q.semester_band,
                              "level_basis": q.level_basis, "validation_status": q.validation_status, "roadmap_nodes": q.roadmap_nodes,
                              "jd_support": q.jd_support, "prerequisites": q.prerequisites, "extraction_confidence": q.extraction_confidence}
                             for q in r.requirements.all()]
        d["jds"] = [{"company": j.company, "title": j.title, "location": j.location, "experience": j.experience, "link": j.link,
                     "source": j.source} for j in r.job_descriptions.all()]
    return d


@api_view(["GET"])
def roles(request):
    return Response([role_json(r) for r in CareerRole.objects.all()])


@api_view(["GET"])
def role_detail(request, rid):
    return Response(role_json(get_object_or_404(CareerRole, id=rid), full=True))
