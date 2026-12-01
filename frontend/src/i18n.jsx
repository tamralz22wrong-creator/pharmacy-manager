import React, { createContext, useContext, useEffect, useState } from "react";

const ar = {
  "Pharmacy Manager": "مدير الصيدلية", "Pharmacy": "الصيدلية", "Username": "اسم المستخدم", "Password": "كلمة المرور",
  "Sign in": "تسجيل الدخول", "Sign out": "تسجيل الخروج", "Dashboard": "لوحة التحكم", "Point of sale": "نقطة البيع",
  "Medicines": "الأدوية", "Purchases": "المشتريات", "Sales history": "سجل المبيعات", "Suppliers": "الموردون",
  "Customers": "العملاء", "Reports": "التقارير", "Users": "المستخدمون", "Backup": "النسخ الاحتياطي",
  "Pharmacist": "صيدلي", "Cashier": "كاشير", "Loading...": "جاري التحميل...",
  "Today's sales": "مبيعات اليوم", "Today's revenue": "إيراد اليوم", "Today's profit": "ربح اليوم",
  "Low stock": "نواقص", "Expiring (90 d)": "تنتهي خلال 90 يوم", "Expired": "منتهية الصلاحية",
  "Stock value (retail)": "قيمة المخزون (بيع)", "Revenue, last 7 days": "الإيراد آخر 7 أيام",
  "Top sellers (30 days)": "الأكثر مبيعاً (30 يوم)", "Top sellers": "الأكثر مبيعاً", "No sales yet.": "لا توجد مبيعات بعد.",
  "Search name, generic, barcode, category": "ابحث بالاسم أو الاسم العلمي أو الباركود أو التصنيف",
  "All": "الكل", "Expiring / expired": "قاربت / انتهت الصلاحية", "+ Add medicine": "+ إضافة دواء",
  "Name": "الاسم", "Category": "التصنيف", "Barcode": "الباركود", "Supplier": "المورد", "Cost": "التكلفة", "Price": "السعر",
  "Qty": "الكمية", "Expiry": "الصلاحية", "Edit": "تعديل", "Delete": "حذف", "Add": "إضافة", "Cancel": "إلغاء", "Save": "حفظ",
  "No medicines found.": "لا توجد أدوية.", "Edit medicine": "تعديل دواء", "Add medicine": "إضافة دواء",
  "Generic name": "الاسم العلمي", "None": "بدون", "Cost price": "سعر التكلفة", "Sell price": "سعر البيع", "Quantity": "الكمية",
  "Low-stock alert at": "تنبيه النواقص عند", "Expiry date": "تاريخ الصلاحية", "Requires prescription": "يحتاج روشتة",
  "Delete {0}?": "حذف {0}؟",
  "Scan barcode or search name, then Enter": "امسح الباركود أو ابحث بالاسم ثم Enter", "Stock": "المخزون",
  "Current sale": "عملية البيع الحالية", "Item": "الصنف", "Line": "الإجمالي", "Cart is empty.": "السلة فارغة.",
  "Customer": "العميل", "Walk-in": "زبون عادي", "Payment": "الدفع", "Cash": "كاش", "Card": "كارت", "cash": "كاش", "card": "كارت",
  "Discount": "الخصم", "Discounts": "الخصومات", "Total": "الإجمالي", "Complete sale": "إتمام البيع",
  "Not enough stock.": "المخزون غير كافٍ.", "{0} is expired and cannot be sold.": "{0} منتهي الصلاحية ولا يمكن بيعه.",
  "{0} is out of stock.": "{0} غير متوفر في المخزون.",
  "Not enough stock for {0} (available {1}).": "المخزون غير كافٍ للصنف {0} (المتاح {1}).",
  "Purchases (receive stock)": "المشتريات (استلام بضاعة)", "Invoice no.": "رقم الفاتورة", "Unit cost": "تكلفة الوحدة",
  "New expiry": "صلاحية جديدة", "Select...": "اختر...", "+ Add line": "+ إضافة صنف", "Receive stock": "استلام البضاعة",
  "History": "السجل", "Date": "التاريخ", "Invoice": "الفاتورة", "Items": "الأصناف",
  "Time": "الوقت", "Receipt": "الإيصال", "No sales in this period.": "لا توجد مبيعات في هذه الفترة.", "From": "من", "To": "إلى",
  "Print": "طباعة", "Close": "إغلاق", "Pharmacy receipt": "إيصال الصيدلية", "Sales": "المبيعات", "Revenue": "الإيراد", "Profit": "الربح",
  "Medicine": "الدواء", "phone": "الهاتف", "address": "العنوان", "notes": "ملاحظات", "name": "الاسم",
  "Phone": "الهاتف", "Address": "العنوان", "Notes": "ملاحظات", "Thank you": "شكراً لزيارتكم، مع تمنياتنا بالشفاء العاجل",
  "Wrong username or password.": "اسم المستخدم أو كلمة المرور غير صحيحة.",
  "Role": "الصلاحية", "+ Add user": "+ إضافة مستخدم", "New password": "كلمة مرور جديدة", "Change password": "تغيير كلمة المرور",
  "Leave empty to keep": "اتركه فارغاً بدون تغيير", "Delete user": "حذف المستخدم", "You": "أنت",
  "Cashier: sell, view medicines and customers. Pharmacist: everything.": "الكاشير: يبيع ويعرض الأدوية والعملاء. الصيدلي: كل الصلاحيات.",
  "Download backup": "تنزيل نسخة احتياطية", "Backups are also saved automatically each time the app starts.": "تُحفظ نسخة تلقائياً أيضاً عند كل تشغيل للبرنامج.",
  "Backup includes all medicines, sales, purchases and users. Keep the file on a USB drive or another PC.": "النسخة تشمل كل الأدوية والمبيعات والمشتريات والمستخدمين. احتفظ بالملف على فلاشة أو جهاز آخر.",
  "Export medicines (CSV)": "تصدير الأدوية (CSV)", "Export sales (CSV)": "تصدير المبيعات (CSV)",
  "Saved automatically": "النسخ التلقائية", "Restore": "الاستعادة",
  "To restore: close the app, replace backend/db.sqlite3 with the backup file, and start again.": "للاستعادة: أغلق البرنامج، واستبدل الملف backend/db.sqlite3 بملف النسخة، ثم شغّل البرنامج.",
  "Language": "اللغة", "Cashier name": "الكاشير", "Request failed": "فشل الطلب", "Not allowed": "غير مسموح لك بهذا الإجراء",
  "Username already exists.": "اسم المستخدم موجود بالفعل.", "Current password": "كلمة المرور الحالية",
};

const Ctx = createContext(null);
let current = localStorage.getItem("lang") || "ar";
export const getLang = () => current;
export const tr = (s, ...a) => { let o = current === "ar" && ar[s] ? ar[s] : s; a.forEach((v, i) => { o = o.replace("{" + i + "}", v); }); return o; };

export function LangProvider({ children }) {
  const [lang, setLang] = useState(current);
  useEffect(() => { current = lang; localStorage.setItem("lang", lang);
    document.documentElement.lang = lang; document.documentElement.dir = lang === "ar" ? "rtl" : "ltr"; }, [lang]);
  current = lang;
  return <Ctx.Provider value={{ lang, setLang, t: tr }}>{children}</Ctx.Provider>;
}
export const useT = () => useContext(Ctx);

export const errMap = (msg) => {
  let m;
  if ((m = /^Not enough stock for (.+) \(available (\d+)\)\.$/.exec(msg))) return tr("Not enough stock for {0} (available {1}).", m[1], m[2]);
  return tr(msg);
};
