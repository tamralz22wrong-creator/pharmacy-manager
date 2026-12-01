import datetime
from django.contrib.auth.models import User
from django.core.management.base import BaseCommand
from inventory.models import Medicine, Supplier, Customer

class Command(BaseCommand):
    help = "Load sample suppliers, medicines, customers and a cashier account"
    def handle(self, *a, **k):
        s1, _ = Supplier.objects.get_or_create(name="إيفا فارما", defaults={"phone": "0100000001"})
        s2, _ = Supplier.objects.get_or_create(name="القاهرة للتوزيع", defaults={"phone": "0100000002"})
        t = datetime.date.today()
        data = [("بانادول 500 مجم", "باراسيتامول", "6221000000011", "مسكن", s1, 20, 28, 80, 20, 500, False),
                ("أوجمنتين 1 جم", "أموكسيسيلين/كلافيولانيك", "6221000000028", "مضاد حيوي", s2, 90, 120, 25, 10, 300, True),
                ("بروفين 400 مجم", "إيبوبروفين", "6221000000035", "مسكن", s1, 25, 35, 3, 10, 40, False),
                ("كتافلام 50 مجم", "ديكلوفيناك", "6221000000042", "مسكن", s2, 30, 42, 40, 10, 20, False),
                ("فيتامين سي 1000", "حمض الأسكوربيك", "6221000000059", "فيتامينات", s1, 35, 55, 60, 10, 700, False)]
        for n, g, b, c, s, cost, price, q, mq, d, rx in data:
            Medicine.objects.get_or_create(barcode=b, defaults=dict(name=n, generic_name=g, category=c, supplier=s, cost_price=cost,
                sell_price=price, quantity=q, min_quantity=mq, expiry_date=t + datetime.timedelta(days=d), requires_prescription=rx))
        Customer.objects.get_or_create(phone="0100000099", defaults={"name": "عميل دائم"})
        if not User.objects.filter(username="cashier").exists():
            User.objects.create_user("cashier", password="cashier123")
        self.stdout.write("Demo data loaded.")
