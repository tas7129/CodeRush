from rest_framework.permissions import BasePermission
from rest_framework.exceptions import PermissionDenied, NotFound


def role_of(user):
    return getattr(getattr(user, "profile", None), "role", None)


class IsRole(BasePermission):
    role = None

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and role_of(request.user) == self.role)


class IsStudent(IsRole):
    role = "student"


class IsMentor(IsRole):
    role = "mentor"


class IsPlacement(IsRole):
    role = "placement"


class IsAdminDemo(IsRole):
    role = "admin"


def student_in_scope(user, student):
    """Backend scope rule used by every student-level read: student → self; mentor → assigned mentees;
    placement → all (logged by middleware)."""
    r = role_of(user)
    if r == "student":
        ok = student.user_id == user.id
    elif r == "mentor":
        ok = student.mentor_id == user.id
    elif r == "placement":
        ok = True
    else:
        ok = False
    if not ok:
        raise NotFound("Student not found in your access scope.")
    return student
