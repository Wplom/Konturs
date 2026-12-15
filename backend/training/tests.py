from secrets import token_urlsafe

from django.contrib.auth import get_user_model
from django.test import Client, TestCase
from django.urls import reverse

from .models import Region, RegionAssociations


class CatalogTests(TestCase):
    def test_catalog_includes_region_associations(self):
        region = Region.objects.create(
            id="ru-ark",
            name="Архангельская область",
            capital="Архангельск",
        )
        RegionAssociations.objects.create(region=region, contour="Берег Белого моря")

        response = self.client.get(reverse("regions-list"), {"include": "associations"})

        self.assertEqual(response.status_code, 200)
        items = {item["id"]: item for item in response.json()}
        self.assertEqual(items[region.pk]["associations"]["name"], "Берег Белого моря")

    def test_player_without_permission_cannot_create_region(self):
        player = get_user_model().objects.create_user(username="regular-player")
        self.client.force_login(player)

        response = self.client.post(
            reverse("regions-list"),
            {"id": "test-region", "name": "Проверка прав", "capital": "Тестовый город"},
        )

        self.assertEqual(response.status_code, 403)
        self.assertFalse(Region.objects.filter(pk="test-region").exists())


class AccountTests(TestCase):
    def test_registration_creates_authenticated_session(self):
        client = Client(enforce_csrf_checks=True)
        session_url = reverse("auth-session")
        csrf_token = client.get(session_url).json()["csrfToken"]
        password = token_urlsafe(24)

        response = client.post(
            reverse("auth-register"),
            {"username": "new-player", "password1": password, "password2": password},
            content_type="application/json",
            HTTP_X_CSRFTOKEN=csrf_token,
        )

        self.assertEqual(response.status_code, 201)
        session = client.get(session_url).json()
        self.assertEqual(session["user"]["username"], "new-player")