from django.contrib.auth import authenticate, login, logout
from django.middleware.csrf import get_token
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from .permissions import role_of


def me_json(user):
    d = {"username": user.username, "role": role_of(user), "name": user.get_full_name() or user.username,
         "is_sample": getattr(getattr(user, "profile", None), "is_sample", False)}
    if d["role"] == "student" and hasattr(user, "student"):
        s = user.student
        d["student"] = {"id": s.id, "usn": s.usn, "profile_complete": s.profile_complete}
        d["name"] = s.full_name
    return d


@api_view(["GET"])
@permission_classes([AllowAny])
def csrf(request):
    return Response({"csrfToken": get_token(request)})


@api_view(["POST"])
@permission_classes([AllowAny])
def login_view(request):
    user = authenticate(request, username=request.data.get("username", "").strip().lower(), password=request.data.get("password", ""))
    if not user or not role_of(user):
        return Response({"detail": "Incorrect username or password."}, status=400)
    login(request, user)
    return Response(me_json(user))


@api_view(["POST"])
def logout_view(request):
    logout(request)
    return Response({"ok": True})


@api_view(["GET"])
@permission_classes([AllowAny])
def me(request):
    if not request.user.is_authenticated:
        return Response({"authenticated": False})
    return Response({"authenticated": True, **me_json(request.user)})
