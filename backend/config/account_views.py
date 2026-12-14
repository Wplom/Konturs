import json

from django.contrib.auth import login as auth_login
from django.contrib.auth import logout as auth_logout
from django.contrib.auth.forms import AuthenticationForm, UserCreationForm
from django.db import IntegrityError, transaction
from django.http import JsonResponse
from django.middleware.csrf import get_token
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_GET, require_POST

from training.catalog_permissions import ADD_REGION, CHANGE_REGION, DELETE_REGION, IMPORT_LOCAL_MAP


def read_form_data(request, fields):
    try:
        data = json.loads(request.body)
    except (UnicodeDecodeError, json.JSONDecodeError):
        return None

    if not isinstance(data, dict):
        return None
    if any(field in data and not isinstance(data[field], str) for field in fields):
        return None

    return {field: data[field] for field in fields if field in data}


def session_response(request, status=200):
    user = request.user
    return JsonResponse(
        {
            "user": (
                {"id": user.pk, "username": user.get_username()}
                if user.is_authenticated
                else None
            ),
            "csrfToken": get_token(request),
            "permissions": {
                "addRegion": user.has_perm(ADD_REGION),
                "changeRegion": user.has_perm(CHANGE_REGION),
                "deleteRegion": user.has_perm(DELETE_REGION),
                "importLocalMap": user.has_perm(IMPORT_LOCAL_MAP),
            },
        },
        status=status,
    )


@never_cache
@require_GET
def session(request):
    return session_response(request)


@never_cache
@require_POST
def register(request):
    data = read_form_data(request, ("username", "password1", "password2"))
    if data is None:
        return JsonResponse({"error": "Отправь данные регистрации в формате JSON."}, status=400)

    form = UserCreationForm(data=data)
    if not form.is_valid():
        return JsonResponse(
            {"error": "Проверь данные регистрации.", "fields": form.errors.get_json_data()},
            status=400,
        )

    try:
        with transaction.atomic():
            user = form.save()
    except IntegrityError:
        return JsonResponse({"error": "Это имя пользователя уже занято."}, status=409)

    auth_login(request, user)
    return session_response(request, status=201)


@never_cache
@require_POST
def login(request):
    data = read_form_data(request, ("username", "password"))
    if data is None:
        return JsonResponse({"error": "Отправь данные входа в формате JSON."}, status=400)

    form = AuthenticationForm(request, data=data)
    if not form.is_valid():
        return JsonResponse({"error": "Неверное имя пользователя или пароль."}, status=401)

    auth_login(request, form.get_user())
    return session_response(request)


@never_cache
@require_POST
def logout(request):
    auth_logout(request)
    return session_response(request)
