from django.contrib.auth import authenticate
from django.db.models import Q
from rest_framework import status, viewsets
from rest_framework.authtoken.models import Token
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from .models import User, log
from .permissions import HasPermission, permissions_for
from .serializers import (LoginSerializer, PasswordChangeSerializer, UserSerializer,
                          UserWriteSerializer)


def auth_payload(user, token):
    return {
        "token": token.key,
        "user": UserSerializer(user).data,
    }


@api_view(["POST"])
@permission_classes([AllowAny])
def login(request):
    serializer = LoginSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    username = serializer.validated_data["username"].strip()
    known = User.objects.filter(username=username).first()
    if known and not known.is_active:
        return Response({"detail": "هذا الحساب موقوف. راجع الصيدلي المسؤول."},
                        status=status.HTTP_403_FORBIDDEN)
    user = authenticate(username=username, password=serializer.validated_data["password"])
    if not user:
        return Response({"detail": "اسم المستخدم أو كلمة المرور غير صحيحة."},
                        status=status.HTTP_400_BAD_REQUEST)
    token, _ = Token.objects.get_or_create(user=user)
    log(user, "auth.login", "user", user.id, {"username": user.username}, request.META.get("REMOTE_ADDR"))
    return Response(auth_payload(user, token))


@api_view(["POST"])
def logout(request):
    Token.objects.filter(user=request.user).delete()
    return Response({"ok": True})


@api_view(["GET"])
def me(request):
    return Response(UserSerializer(request.user).data)


@api_view(["POST"])
def change_password(request):
    serializer = PasswordChangeSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    if not request.user.check_password(serializer.validated_data["current_password"]):
        return Response({"detail": "كلمة المرور الحالية غير صحيحة."}, status=status.HTTP_400_BAD_REQUEST)
    request.user.set_password(serializer.validated_data["new_password"])
    request.user.save()
    Token.objects.filter(user=request.user).delete()
    token = Token.objects.create(user=request.user)
    log(request.user, "auth.password_changed", "user", request.user.id)
    return Response(auth_payload(request.user, token))


class UserViewSet(viewsets.ModelViewSet):
    queryset = User.objects.all().order_by("username")
    permission_classes = [HasPermission.of("users.manage")]
    serializer_class = UserSerializer

    def get_serializer_class(self):
        if self.action in {"create", "update", "partial_update"}:
            return UserWriteSerializer
        return UserSerializer

    def get_queryset(self):
        qs = super().get_queryset()
        q = self.request.query_params.get("q")
        if q:
            qs = qs.filter(Q(username__icontains=q) | Q(first_name__icontains=q) |
                           Q(last_name__icontains=q) | Q(phone__icontains=q))
        return qs

    def perform_create(self, serializer):
        user = serializer.save()
        log(self.request.user, "user.created", "user", user.id,
            {"username": user.username, "role": user.role})

    def perform_update(self, serializer):
        user = serializer.save()
        log(self.request.user, "user.updated", "user", user.id,
            {"username": user.username, "role": user.role, "active": user.is_active})

    def perform_destroy(self, instance):
        if instance.pk == self.request.user.pk:
            from rest_framework.exceptions import ValidationError
            raise ValidationError({"detail": "لا يمكنك حذف حسابك الحالي."})
        log(self.request.user, "user.deleted", "user", instance.id, {"username": instance.username})
        instance.delete()

    @action(detail=True, methods=["post"], url_path="set-password")
    def set_password(self, request, pk=None):
        user = self.get_object()
        password = request.data.get("password") or ""
        from django.contrib.auth.password_validation import validate_password
        from django.core.exceptions import ValidationError as DjangoValidationError
        try:
            validate_password(password)
        except DjangoValidationError as exc:
            return Response({"detail": " ".join(exc.messages)}, status=status.HTTP_400_BAD_REQUEST)
        user.set_password(password)
        user.save()
        Token.objects.filter(user=user).delete()
        log(request.user, "user.password_reset", "user", user.id, {"username": user.username})
        return Response({"ok": True})

    @action(detail=True, methods=["post"], url_path="toggle-active")
    def toggle_active(self, request, pk=None):
        user = self.get_object()
        if user.pk == request.user.pk:
            return Response({"detail": "لا يمكنك إيقاف حسابك الحالي."}, status=status.HTTP_400_BAD_REQUEST)
        user.is_active = not user.is_active
        user.save(update_fields=["is_active"])
        if not user.is_active:
            Token.objects.filter(user=user).delete()
        log(request.user, "user.toggled", "user", user.id,
            {"username": user.username, "active": user.is_active})
        return Response(UserSerializer(user).data)
