import datetime
from decimal import Decimal

from django.test import TestCase
from django.utils import timezone
from rest_framework.authtoken.models import Token
from rest_framework.test import APIClient

from accounts.models import User
from catalog.models import Batch, Category, Customer, Medicine, PharmacySettings, Supplier


class BaseApiTest(TestCase):
    def setUp(self):
        self.pharmacist = User.objects.create_user(
            username="pharma", password="StrongPass123", role=User.Role.PHARMACIST,
            first_name="سارة")
        self.cashier = User.objects.create_user(
            username="cash", password="StrongPass123", role=User.Role.CASHIER,
            first_name="أحمد")
        self.client = APIClient()
        self.category = Category.objects.create(name="مسكنات")
        self.supplier = Supplier.objects.create(name="ابن سينا", phone="0100")
        self.customer = Customer.objects.create(name="مريم", phone="0111")
        self.medicine = self.make_medicine("بنادول", "باراسيتامول", "6221000000017",
                                           sell="30.00", cost="18.00")
        self.other = self.make_medicine("أوجمنتين", "أموكسيسيلين", "6221000000024",
                                        sell="120.00", cost="90.00", rx=True)

    def make_medicine(self, name, generic="", barcode=None, sell="10.00", cost="5.00",
                      rx=False, reorder=5):
        return Medicine.objects.create(
            name=name, generic_name=generic, barcode=barcode, category=self.category,
            default_supplier=self.supplier, sell_price=Decimal(sell), cost_price=Decimal(cost),
            requires_prescription=rx, reorder_level=reorder)

    def make_batch(self, medicine=None, quantity=10, days=200, cost="18.00", batch_no="B1"):
        medicine = medicine or self.medicine
        return Batch.objects.create(
            medicine=medicine, batch_no=batch_no, quantity=quantity,
            cost_price=Decimal(cost),
            expiry_date=timezone.localdate() + datetime.timedelta(days=days),
            supplier=self.supplier)

    def auth(self, user):
        token, _ = Token.objects.get_or_create(user=user)
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {token.key}")
        return self.client

    def as_pharmacist(self):
        return self.auth(self.pharmacist)

    def as_cashier(self):
        return self.auth(self.cashier)

    def sell(self, items, **kwargs):
        payload = {"items": items, "payment_method": "cash", "paid": 1000}
        payload.update(kwargs)
        return self.as_cashier().post("/api/sales/", payload, format="json")

    def sale_item(self, medicine=None, quantity=1, price=None):
        medicine = medicine or self.medicine
        return {"medicine": medicine.id, "quantity": quantity,
                "unit_price": str(price if price is not None else medicine.sell_price)}
