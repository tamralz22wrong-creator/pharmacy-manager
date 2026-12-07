"""Fill an empty database with a realistic Egyptian pharmacy so the app can be shown.

Deterministic: the same run always produces the same numbers. Sales are created
through the real sale service, so stock, batches and the ledger stay consistent.
"""
import datetime
import random
from decimal import Decimal

from django.core.management.base import BaseCommand
from django.db import models, transaction
from django.utils import timezone

from accounts.models import User
from catalog.models import (Batch, Category, Customer, Medicine, PharmacySettings,
                            Supplier, money)
from catalog.services import receive_purchase
from sales.models import Sale
from sales.services import create_sale

CATEGORIES = ["مسكنات وخوافض حرارة", "مضادات حيوية", "فيتامينات ومكملات", "جهاز تنفسي",
              "جهاز هضمي", "جلدية", "عيون وأنف وأذن", "سكري", "ضغط وقلب", "حساسية",
              "أدوية أطفال", "مستلزمات طبية"]

MEDICINES = [
    # name, generic, category, form, strength, pack, cost, sell, rx, popularity
    ("بنادول إكسترا", "باراسيتامول + كافيين", "مسكنات وخوافض حرارة", "tablet", "500 مجم", "24 قرص", 18, 27, False, 10),
    ("بنادول أدفانس", "باراسيتامول", "مسكنات وخوافض حرارة", "tablet", "665 مجم", "20 قرص", 20, 30, False, 9),
    ("كتافلام 50", "ديكلوفيناك بوتاسيوم", "مسكنات وخوافض حرارة", "tablet", "50 مجم", "20 قرص", 22, 33, False, 7),
    ("بروفين 400", "إيبوبروفين", "مسكنات وخوافض حرارة", "tablet", "400 مجم", "30 قرص", 19, 28, False, 6),
    ("فولتارين إيمولجيل", "ديكلوفيناك ديثيل أمين", "مسكنات وخوافض حرارة", "cream", "1%", "50 جم", 62, 88, False, 5),
    ("أسبوسيد 75", "أسبرين", "ضغط وقلب", "tablet", "75 مجم", "30 قرص", 12, 18, False, 4),
    ("أوجمنتين 1 جم", "أموكسيسيلين + كلافولانيك", "مضادات حيوية", "tablet", "1 جم", "14 قرص", 95, 132, True, 8),
    ("أوجمنتين 457", "أموكسيسيلين + كلافولانيك", "مضادات حيوية", "syrup", "457 مجم/5 مل", "70 مل", 68, 95, True, 6),
    ("زيثروماكس 500", "أزيثرومايسين", "مضادات حيوية", "tablet", "500 مجم", "3 أقراص", 72, 102, True, 4),
    ("سيبروفلوكساسين 500", "سيبروفلوكساسين", "مضادات حيوية", "tablet", "500 مجم", "10 أقراص", 30, 45, True, 3),
    ("فلاجيل 500", "ميترونيدازول", "مضادات حيوية", "tablet", "500 مجم", "20 قرص", 26, 38, True, 3),
    ("هاي بيوتك 1 جم", "أموكسيسيلين + كلافولانيك", "مضادات حيوية", "tablet", "1 جم", "10 أقراص", 58, 82, True, 4),
    ("دوكسيسيكلين 100", "دوكسيسيكلين", "مضادات حيوية", "capsule", "100 مجم", "20 كبسولة", 34, 50, True, 2),
    ("فيتامين سي 1000", "فيتامين سي", "فيتامينات ومكملات", "tablet", "1000 مجم", "20 قرص فوار", 45, 65, False, 6),
    ("فيتامين د 50000", "كوليكالسيفيرول", "فيتامينات ومكملات", "capsule", "50000 وحدة", "8 كبسولات", 38, 55, False, 5),
    ("سنتروم", "فيتامينات متعددة", "فيتامينات ومكملات", "tablet", "—", "30 قرص", 150, 210, False, 4),
    ("أوميجا 3 بلس", "أوميجا 3", "فيتامينات ومكملات", "capsule", "1000 مجم", "30 كبسولة", 120, 170, False, 3),
    ("حديد فيروجلوبين", "حديد + فوليك", "فيتامينات ومكملات", "capsule", "—", "30 كبسولة", 85, 120, False, 4),
    ("كالسيوم دي 3", "كالسيوم + فيتامين د", "فيتامينات ومكملات", "tablet", "—", "30 قرص", 55, 80, False, 3),
    ("زنك 50", "زنك", "فيتامينات ومكملات", "tablet", "50 مجم", "30 قرص", 40, 60, False, 2),
    ("كونجستال", "باراسيتامول مركب", "جهاز تنفسي", "tablet", "—", "20 قرص", 22, 33, False, 8),
    ("توسكان شراب", "أوكسوميلامين", "جهاز تنفسي", "syrup", "—", "100 مل", 28, 42, False, 5),
    ("كلاريتين", "لوراتادين", "حساسية", "tablet", "10 مجم", "20 قرص", 35, 52, False, 5),
    ("زيرتك", "سيتريزين", "حساسية", "tablet", "10 مجم", "20 قرص", 25, 38, False, 4),
    ("أفيل شراب", "كلورفينيرامين", "حساسية", "syrup", "—", "120 مل", 20, 30, False, 2),
    ("فنتولين بخاخ", "سالبوتامول", "جهاز تنفسي", "drops", "100 ميكروجرام", "200 جرعة", 75, 105, True, 3),
    ("ميوكوسولفان", "أمبروكسول", "جهاز تنفسي", "syrup", "—", "120 مل", 26, 39, False, 3),
    ("نيكسيوم 40", "إيزوميبرازول", "جهاز هضمي", "tablet", "40 مجم", "14 قرص", 110, 155, True, 5),
    ("كونترولوك 20", "أوميبرازول", "جهاز هضمي", "capsule", "20 مجم", "14 كبسولة", 45, 65, True, 5),
    ("موتيليوم", "دومبيريدون", "جهاز هضمي", "tablet", "10 مجم", "30 قرص", 40, 58, False, 4),
    ("دومبيريدون", "دومبيريدون", "جهاز هضمي", "tablet", "10 مجم", "30 قرص", 22, 34, False, 3),
    ("سبازموفين", "بينافيريوم", "جهاز هضمي", "tablet", "100 مجم", "20 قرص", 30, 45, False, 3),
    ("بيزاكول", "بيساكوديل", "جهاز هضمي", "tablet", "5 مجم", "20 قرص", 15, 23, False, 2),
    ("أنتينا", "سيميثيكون", "جهاز هضمي", "drops", "—", "30 مل", 18, 28, False, 3),
    ("ديكلوفيناك لبوس", "ديكلوفيناك صوديوم", "مسكنات وخوافض حرارة", "suppository", "100 مجم", "10 لبوس", 20, 30, False, 2),
    ("بيتادين مطهر", "بوفيدون أيودين", "جلدية", "cream", "10%", "60 مل", 35, 52, False, 4),
    ("فيوسيدين كريم", "حمض فيوسيديك", "جلدية", "cream", "2%", "15 جم", 38, 56, False, 3),
    ("كلوتريمازول كريم", "كلوتريمازول", "جلدية", "cream", "1%", "20 جم", 16, 25, False, 3),
    ("أكني فري", "حمض الساليسيليك", "جلدية", "cream", "2%", "30 جم", 42, 62, False, 2),
    ("هايدروكورتيزون كريم", "هايدروكورتيزون", "جلدية", "cream", "1%", "15 جم", 22, 33, False, 2),
    ("توتي فرينش قطرة", "تتراهيدروزولين", "عيون وأنف وأذن", "drops", "0.05%", "15 مل", 18, 28, False, 4),
    ("ريفريش تيرز", "دموع صناعية", "عيون وأنف وأذن", "drops", "—", "10 مل", 30, 45, False, 3),
    ("أوتو رينو قطرة", "زيت زيتون", "عيون وأنف وأذن", "drops", "—", "20 مل", 12, 19, False, 2),
    ("أوكسيفين قطرة", "أوكسي ميتازولين", "عيون وأنف وأذن", "drops", "0.05%", "10 مل", 20, 30, False, 2),
    ("توبتيكس", "توبراميسين + ديكساميثازون", "عيون وأنف وأذن", "drops", "—", "5 مل", 55, 80, True, 2),
    ("جلوكوفاج 500", "ميتفورمين", "سكري", "tablet", "500 مجم", "30 قرص", 30, 44, True, 5),
    ("جلوكوفاج 850", "ميتفورمين", "سكري", "tablet", "850 مجم", "30 قرص", 38, 55, True, 3),
    ("دياميكرون 60", "جليكلازيد", "سكري", "tablet", "60 مجم", "30 قرص", 55, 80, True, 2),
    ("لانتوس سولوستار", "إنسولين جلارجين", "سكري", "injection", "100 وحدة/مل", "قلم 3 مل", 180, 245, True, 2),
    ("أكوابين", "ميتفورمين + سيتاجليبتين", "سكري", "tablet", "50/1000", "30 قرص", 165, 230, True, 2),
    ("كونكور 5", "بيسوبرولول", "ضغط وقلب", "tablet", "5 مجم", "30 قرص", 28, 42, True, 4),
    ("كابوتن 25", "كابتوبريل", "ضغط وقلب", "tablet", "25 مجم", "30 قرص", 18, 27, True, 3),
    ("ألداكتون 25", "سبيرونولاكتون", "ضغط وقلب", "tablet", "25 مجم", "30 قرص", 35, 52, True, 2),
    ("كريستور 10", "أتورفاستاتين", "ضغط وقلب", "tablet", "10 مجم", "30 قرص", 65, 95, True, 3),
    ("لوسيك 40", "فوروسيميد", "ضغط وقلب", "tablet", "40 مجم", "20 قرص", 20, 30, True, 2),
    ("نيتروديرم", "نيتروجليسرين", "ضغط وقلب", "cream", "—", "30 جم", 48, 70, True, 1),
    ("أموكسيل شراب أطفال", "أموكسيسيلين", "أدوية أطفال", "syrup", "250 مجم/5 مل", "100 مل", 32, 47, True, 5),
    ("باراسيتامول شراب", "باراسيتامول", "أدوية أطفال", "syrup", "120 مجم/5 مل", "100 مل", 16, 24, False, 6),
    ("فيتامين د نقط أطفال", "كوليكالسيفيرول", "أدوية أطفال", "drops", "400 وحدة/مل", "10 مل", 30, 45, False, 4),
    ("زينكوفيت شراب", "زنك + فيتامينات", "أدوية أطفال", "syrup", "—", "100 مل", 35, 52, False, 3),
    ("كلاريتين شراب", "لوراتادين", "أدوية أطفال", "syrup", "5 مجم/5 مل", "100 مل", 30, 45, False, 3),
    ("مضاد حيوي أطفال 250", "أموكسيسيلين", "أدوية أطفال", "capsule", "250 مجم", "20 كبسولة", 28, 42, True, 3),
    ("سرنجة 5 مل", "مستلزمات", "مستلزمات طبية", "other", "5 مل", "علبة 100", 45, 70, False, 4),
    ("قفازات طبية", "مستلزمات", "مستلزمات طبية", "other", "مقاس M", "علبة 100", 90, 130, False, 3),
    ("كمامة طبية", "مستلزمات", "مستلزمات طبية", "other", "3 طبقات", "علبة 50", 40, 65, False, 3),
    ("شاش طبي", "مستلزمات", "مستلزمات طبية", "other", "10 سم", "لفة", 8, 14, False, 4),
    ("لاصق جروح", "مستلزمات", "مستلزمات طبية", "other", "—", "علبة 20", 15, 25, False, 3),
    ("جهاز قياس سكر", "مستلزمات", "مستلزمات طبية", "other", "—", "جهاز + 25 شريط", 320, 450, False, 1),
    ("شرائط قياس سكر", "مستلزمات", "مستلزمات طبية", "other", "—", "50 شريط", 150, 210, False, 2),
    ("ميزان حرارة رقمي", "مستلزمات", "مستلزمات طبية", "other", "—", "قطعة", 65, 95, False, 2),
    ("محلول ملح 0.9%", "كلوريد صوديوم", "مستلزمات طبية", "injection", "500 مل", "كيس", 12, 20, False, 2),
]

SUPPLIERS = [
    ("ابن سينا فارما", "02-23456789", "م. هشام فؤاد", "المعادي، القاهرة"),
    ("شركة النيل للأدوية", "086-2345678", "أ. سامي عبد الله", "المنيا"),
    ("المتحدة للأدوية أمكو", "02-24567890", "د. نهى سمير", "مدينة نصر، القاهرة"),
    ("فارما أوفرسيز", "02-25678901", "م. كريم منصور", "الجيزة"),
    ("الأهرام للأدوية", "02-26789012", "أ. وليد رمضان", "شبرا الخيمة"),
    ("الشفاء للمستلزمات الطبية", "086-2456789", "أ. مصطفى علي", "المنيا"),
]

CUSTOMERS = [
    ("أحمد محمد علي", "01001234567"), ("مريم سعيد", "01112345678"), ("مصطفى كامل", "01223456789"),
    ("هدى عبد الرحمن", "01034567890"), ("يوسف إبراهيم", "01145678901"), ("سارة فتحي", "01256789012"),
    ("محمد الشريف", "01067890123"), ("نورهان عادل", "01178901234"), ("عمرو حسن", "01289012345"),
    ("فاطمة الزهراء", "01090123456"), ("كريم طارق", "01101234567"), ("أمنية جمال", "01212345678"),
    ("عبد الله رضا", "01023456789"), ("إيمان صلاح", "01134567890"), ("حسام الدين", "01245678901"),
    ("دعاء محمود", "01056789012"), ("أيمن عبد العزيز", "01167890123"), ("شيماء رمضان", "01278901234"),
    ("طارق عبد الحميد", "01089012345"), ("منى سليمان", "01190123456"),
]


class Command(BaseCommand):
    help = "Create demo data (users, medicines, purchases, 45 days of sales)."

    def add_arguments(self, parser):
        parser.add_argument("--reset", action="store_true", help="Delete existing data first.")
        parser.add_argument("--days", type=int, default=45)

    @transaction.atomic
    def handle(self, *args, **options):
        if options["reset"]:
            Sale.objects.all().delete()
            Medicine.objects.all().delete()
            Customer.objects.all().delete()
            Supplier.objects.all().delete()
            Category.objects.all().delete()
            self.stdout.write("Cleared existing catalog and sales.")

        if Medicine.objects.exists() and not options["reset"]:
            self.stdout.write(self.style.WARNING("Data already exists — nothing done. Use --reset to rebuild."))
            return

        rng = random.Random(20261207)
        today = timezone.localdate()

        settings_row = PharmacySettings.load()
        settings_row.name_ar = "صيدلية النور"
        settings_row.name_en = "Al Nour Pharmacy"
        settings_row.phone = "086-234 5678"
        settings_row.address = "شارع الجمهورية، أمام مستشفى المنيا العام، المنيا"
        settings_row.tax_number = "512-345-678"
        settings_row.receipt_footer_ar = "شكراً لتعاملكم معنا — رجاءً احتفظ بالفاتورة"
        settings_row.save()

        pharmacist, created = User.objects.get_or_create(
            username="admin", defaults={"first_name": "أحمد", "last_name": "فتحي",
                                        "role": User.Role.PHARMACIST, "phone": "01000000001",
                                        "is_staff": True, "is_superuser": True})
        if created:
            pharmacist.set_password("admin123")
            pharmacist.save()
        cashier, created = User.objects.get_or_create(
            username="cashier", defaults={"first_name": "أحمد", "last_name": "سمير",
                                          "role": User.Role.CASHIER, "phone": "01000000002"})
        if created:
            cashier.set_password("cashier123")
            cashier.save()

        categories = {name: Category.objects.create(name=name) for name in CATEGORIES}
        suppliers = [Supplier.objects.create(name=n, phone=p, contact_person=c, address=a)
                     for n, p, c, a in SUPPLIERS]

        medicines = []
        for index, row in enumerate(MEDICINES):
            name, generic, category, form, strength, pack, cost, sell, rx, popularity = row
            medicine = Medicine.objects.create(
                name=name, generic_name=generic, category=categories[category], form=form,
                strength=strength, pack_size=pack, cost_price=Decimal(cost),
                sell_price=Decimal(sell), requires_prescription=rx,
                reorder_level=rng.choice([5, 8, 10, 12, 15]),
                default_supplier=suppliers[index % len(suppliers)],
                barcode=f"6221{index:04d}{rng.randint(100, 999)}",
            )
            medicines.append((medicine, popularity))

        customers = [Customer.objects.create(name=n, phone=p) for n, p in CUSTOMERS]

        # ---- opening stock: a purchase per supplier, expiries spread out ----
        for supplier_index, supplier in enumerate(suppliers):
            items = []
            for medicine, popularity in medicines[supplier_index::len(suppliers)]:
                months = rng.choice([10, 12, 14, 18, 20, 24])
                expiry = today + datetime.timedelta(days=months * 30 + rng.randint(0, 25))
                items.append({"medicine": medicine.id, "quantity": rng.randint(40, 160),
                              "unit_cost": medicine.cost_price,
                              "batch_no": f"B{2600 + supplier_index}{medicine.id:03d}",
                              "expiry_date": expiry})
            receive_purchase(supplier=supplier, items=items, invoice_no=f"INV-{supplier_index + 1}",
                             purchase_date=today - datetime.timedelta(days=rng.randint(20, 55)),
                             discount=rng.choice([0, 0, 0, 50, 100]),
                             paid=0, user=pharmacist)

        # ---- deliberately make a few lots short-dated and a few items low ----
        for medicine, _ in medicines[::9]:
            batch = medicine.batches.order_by("expiry_date").first()
            if batch:
                batch.expiry_date = today + datetime.timedelta(days=rng.randint(9, 60))
                batch.save(update_fields=["expiry_date"])
        for medicine, _ in medicines[3::13]:
            for batch in medicine.batches.all():
                batch.quantity = rng.randint(0, 4)
                batch.save(update_fields=["quantity"])
        for medicine, _ in medicines[5::17]:
            for batch in medicine.batches.all():
                batch.quantity = 0
                batch.save(update_fields=["quantity"])

        # ---- 45 days of sales through the real service ----
        weights = [m[1] for m in medicines]
        sale_count = 0
        stock_map = {}
        for day_offset in range(options["days"], -1, -1):
            day = today - datetime.timedelta(days=day_offset)
            stock_map = {row["medicine_id"]: row["qty"] for row in Batch.objects
                         .filter(quantity__gt=0)
                         .filter(models.Q(expiry_date__isnull=True) | models.Q(expiry_date__gte=day))
                         .values("medicine_id").annotate(qty=models.Sum("quantity"))}
            if day.weekday() == 4:  # Friday is quieter in Egypt
                orders = rng.randint(3, 7)
            else:
                orders = rng.randint(6, 13)
            for _ in range(orders):
                hour = rng.choices([9, 10, 11, 12, 13, 16, 17, 18, 19, 20, 21, 22],
                                   weights=[3, 5, 7, 8, 6, 5, 6, 8, 10, 9, 7, 4])[0]
                minute = rng.randint(0, 59)
                when = timezone.make_aware(datetime.datetime.combine(
                    day, datetime.time(hour, minute)))
                picked = rng.choices(medicines, weights=weights, k=rng.randint(1, 4))
                items = []
                seen = set()
                for medicine, _ in picked:
                    if medicine.id in seen or stock_map.get(medicine.id, 0) <= 0:
                        continue
                    seen.add(medicine.id)
                    quantity = min(rng.randint(1, 3), stock_map[medicine.id])
                    stock_map[medicine.id] -= quantity
                    items.append({"medicine": medicine.id, "quantity": quantity,
                                  "unit_price": medicine.sell_price})
                if not items:
                    continue
                customer = rng.choice(customers) if rng.random() < 0.35 else None
                payment = rng.choices(["cash", "card", "wallet"], weights=[7, 2, 1])[0]
                payload = {
                    "items": items,
                    "customer": customer.id if customer else None,
                    "payment_method": payment,
                    "paid": 0,
                }
                total_hint = sum(Decimal(str(i["unit_price"])) * i["quantity"] for i in items)
                payload["paid"] = total_hint * 2 if payment == "cash" else total_hint
                if rng.random() < 0.12:
                    payload["discount_type"] = "percent"
                    payload["discount_value"] = rng.choice([5, 10])
                if any(next(m for m in medicines if m[0].id == i["medicine"])[0].requires_prescription
                       for i in items):
                    payload["prescription"] = {"doctor": "د. " + rng.choice(
                        ["محمد فتحي", "سميرة عادل", "خالد يوسف", "هبة منير"]),
                        "patient": customer.name if customer else "عميل نقدي",
                        "no": f"RX-{rng.randint(1000, 9999)}"}
                sale, _ = create_sale(payload, cashier if rng.random() < 0.6 else pharmacist)
                Sale.objects.filter(pk=sale.pk).update(created_at=when)
                sale_count += 1

        # one voided sale and one partial return, so the screens show those states
        sample = Sale.objects.filter(status="completed").order_by("-created_at").first()
        if sample:
            from sales.services import create_return, void_sale
            item = sample.items.first()
            if item and item.quantity > 1:
                create_return(sample, {"items": [{"item": item.id, "quantity": 1}],
                                       "reason": "العميل أعاد عبوة بالخطأ",
                                       "refund_method": "cash"}, pharmacist)
        older = Sale.objects.filter(status="completed").order_by("created_at").first()
        if older:
            from sales.services import void_sale
            void_sale(older, pharmacist, "فاتورة تجريبية ملغاة")

        self.stdout.write(self.style.SUCCESS(
            f"Demo data ready: {len(medicines)} medicines, {len(customers)} customers, "
            f"{sale_count} sales, users admin/admin123 and cashier/cashier123."))
