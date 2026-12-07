import datetime
from decimal import Decimal

from django.utils import timezone

from catalog.models import Batch, Medicine, StockMovement
from tests.helpers import BaseApiTest


class MedicineTests(BaseApiTest):
    def test_create_medicine(self):
        client = self.as_pharmacist()
        response = client.post("/api/medicines/", {
            "name": "كونجستال", "generic_name": "باراسيتامول مركب", "barcode": "6221000000031",
            "sell_price": "35.00", "cost_price": "22.00", "category": self.category.id,
        }, format="json")
        self.assertEqual(response.status_code, 201, response.data)
        self.assertTrue(Medicine.objects.filter(name="كونجستال").exists())

    def test_barcode_must_be_unique(self):
        client = self.as_pharmacist()
        response = client.post("/api/medicines/", {
            "name": "مكرر", "barcode": "6221000000017", "sell_price": "10.00"}, format="json")
        self.assertEqual(response.status_code, 400)

    def test_stock_is_the_sum_of_batches(self):
        self.make_batch(quantity=7, batch_no="A")
        self.make_batch(quantity=5, batch_no="B", days=400)
        response = self.as_pharmacist().get("/api/medicines/")
        row = next(r for r in response.data["results"] if r["id"] == self.medicine.id)
        self.assertEqual(row["stock"], 12)
        self.assertEqual(row["stock_status"], "ok")

    def test_low_and_out_filters(self):
        self.make_batch(quantity=2)
        self.as_pharmacist()
        response = self.client.get("/api/medicines/?status=low")
        self.assertEqual([r["id"] for r in response.data["results"]], [self.medicine.id])
        response = self.client.get("/api/medicines/?status=out")
        self.assertEqual([r["id"] for r in response.data["results"]], [self.other.id])

    def test_lookup_by_barcode_is_exact(self):
        self.make_batch(quantity=4)
        response = self.as_cashier().get("/api/medicines/lookup/?code=6221000000017")
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.data["exact"])
        self.assertEqual(response.data["results"][0]["name"], "بنادول")
        self.assertEqual(response.data["results"][0]["batches"][0]["quantity"], 4)

    def test_lookup_by_name(self):
        response = self.as_cashier().get("/api/medicines/lookup/?code=بنادول")
        self.assertEqual(len(response.data["results"]), 1)

    def test_adjust_stock_adds_and_logs(self):
        client = self.as_pharmacist()
        response = client.post(f"/api/medicines/{self.medicine.id}/adjust-stock/",
                               {"quantity": 6, "reason": "جرد افتتاحي"}, format="json")
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data["stock"], 6)
        movement = StockMovement.objects.get(medicine=self.medicine)
        self.assertEqual(movement.kind, "adjustment")
        self.assertEqual(movement.quantity, 6)

    def test_adjust_stock_requires_reason(self):
        client = self.as_pharmacist()
        response = client.post(f"/api/medicines/{self.medicine.id}/adjust-stock/",
                               {"quantity": 3, "reason": ""}, format="json")
        self.assertEqual(response.status_code, 400)

    def test_cashier_cannot_adjust_stock(self):
        response = self.as_cashier().post(f"/api/medicines/{self.medicine.id}/adjust-stock/",
                                          {"quantity": 3, "reason": "x"}, format="json")
        self.assertEqual(response.status_code, 403)

    def test_write_off_expired_batch(self):
        batch = self.make_batch(quantity=9, days=-5)
        client = self.as_pharmacist()
        response = client.post(f"/api/medicines/{self.medicine.id}/write-off-batch/",
                               {"batch": batch.id}, format="json")
        self.assertEqual(response.status_code, 200, response.data)
        batch.refresh_from_db()
        self.assertEqual(batch.quantity, 0)
        self.assertTrue(StockMovement.objects.filter(kind="expiry_writeoff", quantity=-9).exists())

    def test_soft_delete_keeps_history(self):
        self.make_batch(quantity=5)
        self.sell([self.sale_item(quantity=1)])
        self.make_batch(quantity=5)
        client = self.as_pharmacist()
        response = client.delete(f"/api/medicines/{self.medicine.id}/")
        self.assertEqual(response.status_code, 204)
        self.medicine.refresh_from_db()
        self.assertFalse(self.medicine.is_active)


class PurchaseTests(BaseApiTest):
    def test_receive_purchase_creates_batch_and_movement(self):
        client = self.as_pharmacist()
        expiry = (timezone.localdate() + datetime.timedelta(days=365)).isoformat()
        response = client.post("/api/purchases/", {
            "supplier": self.supplier.id, "invoice_no": "A-991", "paid": "100.00",
            "items": [{"medicine": self.medicine.id, "quantity": 40, "unit_cost": "17.50",
                       "batch_no": "LOT-1", "expiry_date": expiry}],
        }, format="json")
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(Decimal(response.data["total"]), Decimal("700.00"))
        self.assertEqual(Decimal(response.data["balance"]), Decimal("600.00"))
        batch = Batch.objects.get(medicine=self.medicine, batch_no="LOT-1")
        self.assertEqual(batch.quantity, 40)
        self.medicine.refresh_from_db()
        self.assertEqual(self.medicine.cost_price, Decimal("17.50"))
        self.assertTrue(StockMovement.objects.filter(kind="purchase", quantity=40).exists())

    def test_purchase_to_same_lot_adds_up(self):
        client = self.as_pharmacist()
        expiry = (timezone.localdate() + datetime.timedelta(days=300)).isoformat()
        payload = {"supplier": self.supplier.id, "items": [
            {"medicine": self.medicine.id, "quantity": 10, "unit_cost": "18",
             "batch_no": "LOT-9", "expiry_date": expiry}]}
        client.post("/api/purchases/", payload, format="json")
        client.post("/api/purchases/", payload, format="json")
        self.assertEqual(Batch.objects.get(batch_no="LOT-9").quantity, 20)

    def test_cashier_cannot_receive_purchases(self):
        response = self.as_cashier().post("/api/purchases/", {"items": []}, format="json")
        self.assertEqual(response.status_code, 403)
