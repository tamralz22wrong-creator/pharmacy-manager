import datetime
from django.core.management.base import BaseCommand
from inventory.models import Medicine, Supplier, Customer

class Command(BaseCommand):
    help = "Load sample suppliers, medicines and customers"
    def handle(self, *a, **k):
        s1, _ = Supplier.objects.get_or_create(name="Eva Pharma", defaults={"phone": "0100000001"})
        s2, _ = Supplier.objects.get_or_create(name="Cairo Distribution", defaults={"phone": "0100000002"})
        t = datetime.date.today()
        data = [("Panadol 500mg", "Paracetamol", "6221000000011", "Painkiller", s1, 20, 28, 80, 20, 500, False),
                ("Augmentin 1g", "Amoxicillin/Clav.", "6221000000028", "Antibiotic", s2, 90, 120, 25, 10, 300, True),
                ("Brufen 400mg", "Ibuprofen", "6221000000035", "Painkiller", s1, 25, 35, 3, 10, 40, False),
                ("Cataflam 50mg", "Diclofenac", "6221000000042", "Painkiller", s2, 30, 42, 40, 10, 20, False),
                ("Vitamin C 1000", "Ascorbic acid", "6221000000059", "Vitamins", s1, 35, 55, 60, 10, 700, False)]
        for n, g, b, c, s, cost, price, q, mq, d, rx in data:
            Medicine.objects.get_or_create(name=n, defaults=dict(generic_name=g, barcode=b, category=c, supplier=s, cost_price=cost,
                sell_price=price, quantity=q, min_quantity=mq, expiry_date=t + datetime.timedelta(days=d), requires_prescription=rx))
        Customer.objects.get_or_create(name="Walk-in regular", defaults={"phone": "0100000099"})
        self.stdout.write("Demo data loaded.")
