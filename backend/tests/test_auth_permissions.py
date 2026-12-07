from django.urls import reverse

from accounts.models import User
from rest_framework.authtoken.models import Token
from tests.helpers import BaseApiTest


class AuthTests(BaseApiTest):
    def test_login_returns_token_and_permissions(self):
        response = self.client.post("/api/auth/login/",
                                    {"username": "pharma", "password": "StrongPass123"},
                                    format="json")
        self.assertEqual(response.status_code, 200)
        self.assertIn("token", response.data)
        self.assertEqual(response.data["user"]["role"], "pharmacist")
        self.assertIn("reports.view", response.data["user"]["permissions"])
        self.assertNotIn("reports.view", [])

    def test_cashier_permissions_are_narrow(self):
        response = self.client.post("/api/auth/login/",
                                    {"username": "cash", "password": "StrongPass123"},
                                    format="json")
        permissions = response.data["user"]["permissions"]
        self.assertIn("pos.sell", permissions)
        self.assertIn("sales.view_own", permissions)
        for blocked in ("reports.view", "users.manage", "backup.manage", "catalog.cost",
                        "purchases.manage", "sales.void", "settings.manage"):
            self.assertNotIn(blocked, permissions)

    def test_wrong_password_is_rejected(self):
        response = self.client.post("/api/auth/login/",
                                    {"username": "pharma", "password": "nope"}, format="json")
        self.assertEqual(response.status_code, 400)
        self.assertIn("detail", response.data)

    def test_inactive_user_cannot_sign_in(self):
        self.cashier.is_active = False
        self.cashier.save()
        response = self.client.post("/api/auth/login/",
                                    {"username": "cash", "password": "StrongPass123"}, format="json")
        self.assertEqual(response.status_code, 403)

    def test_anonymous_is_blocked_everywhere(self):
        for url in ["/api/medicines/", "/api/sales/", "/api/reports/dashboard/",
                    "/api/users/", "/api/settings/"]:
            self.assertEqual(self.client.get(url).status_code, 401, url)

    def test_change_password_issues_a_new_token(self):
        client = self.as_cashier()
        old_token = Token.objects.get(user=self.cashier).key
        response = client.post("/api/auth/password/",
                               {"current_password": "StrongPass123",
                                "new_password": "AnotherPass456"}, format="json")
        self.assertEqual(response.status_code, 200, response.data)
        self.assertNotEqual(response.data["token"], old_token)
        self.cashier.refresh_from_db()
        self.assertTrue(self.cashier.check_password("AnotherPass456"))

    def test_change_password_needs_the_current_one(self):
        client = self.as_cashier()
        response = client.post("/api/auth/password/",
                               {"current_password": "wrong", "new_password": "AnotherPass456"},
                               format="json")
        self.assertEqual(response.status_code, 400)


class RoleScreensTests(BaseApiTest):
    def test_cashier_blocked_from_pharmacist_areas(self):
        client = self.as_cashier()
        for url in ["/api/users/", "/api/purchases/", "/api/suppliers/", "/api/reports/sales/",
                    "/api/reports/stock/", "/api/backup/info/", "/api/reports/audit/"]:
            self.assertEqual(client.get(url).status_code, 403, url)

    def test_cashier_cannot_change_medicines_or_settings(self):
        client = self.as_cashier()
        response = client.post("/api/medicines/", {"name": "جديد", "sell_price": "10"}, format="json")
        self.assertEqual(response.status_code, 403)
        response = client.patch("/api/settings/", {"name_ar": "اسم"}, format="json")
        self.assertEqual(response.status_code, 403)

    def test_cashier_does_not_see_cost_price(self):
        self.make_batch()
        client = self.as_cashier()
        response = client.get("/api/medicines/")
        self.assertEqual(response.status_code, 200)
        row = response.data["results"][0]
        self.assertNotIn("cost_price", row)
        self.assertIn("sell_price", row)

    def test_pharmacist_sees_cost_price(self):
        self.make_batch()
        response = self.as_pharmacist().get("/api/medicines/")
        self.assertIn("cost_price", response.data["results"][0])

    def test_pharmacist_can_manage_users(self):
        client = self.as_pharmacist()
        response = client.post("/api/users/", {"username": "newcash", "password": "StrongPass123",
                                               "role": "cashier", "first_name": "منى"}, format="json")
        self.assertEqual(response.status_code, 201)
        user = User.objects.get(username="newcash")
        self.assertTrue(user.check_password("StrongPass123"))
        self.assertEqual(user.role, "cashier")

    def test_cannot_deactivate_self(self):
        client = self.as_pharmacist()
        response = client.post(f"/api/users/{self.pharmacist.id}/toggle-active/", format="json")
        self.assertEqual(response.status_code, 400)
