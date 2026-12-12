from .models import AccessLog
from .permissions import role_of


class PlacementAccessLogMiddleware:
    """Logs every API request made by Placement Cell users (architecture: 'access logged')."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)
        user = getattr(request, "user", None)
        if user and user.is_authenticated and request.path.startswith("/api/") and role_of(user) == "placement":
            AccessLog.objects.create(user=user, role="placement", method=request.method, path=request.path[:300],
                                     query=request.META.get("QUERY_STRING", "")[:500])
        return response
