/* A self-contained demo backend that runs in the browser.
   It mirrors the real API shapes so the demo is the same UI, with sample data.
   Nothing here is saved: reloading the page resets the pharmacy. */

const PHARMACIST = ['dashboard.view', 'pos.sell', 'sales.view_all', 'sales.view_own', 'sales.void', 'sales.return',
  'catalog.view', 'catalog.cost', 'catalog.manage', 'stock.adjust', 'purchases.manage',
  'suppliers.manage', 'customers.manage', 'reports.view', 'users.manage', 'settings.manage',
  'backup.manage', 'audit.view', 'shift.manage', 'shift.self']
const CASHIER = ['dashboard.view', 'pos.sell', 'sales.view_own', 'catalog.view', 'customers.manage', 'shift.self']

const USERS = [
  { id: 1, username: 'pharmacist', display_name: 'د. تامر علي', role: 'pharmacist', phone: '01000000001',
    is_active: true, permissions: PHARMACIST },
  { id: 2, username: 'cashier', display_name: 'أحمد سمير', role: 'cashier', phone: '01000000002',
    is_active: true, permissions: CASHIER },
]
let currentUser = USERS[localStorage.getItem('demo_role') === 'cashier' ? 1 : 0]

export function setDemoRole(role) {
  localStorage.setItem('demo_role', role)
  currentUser = role === 'cashier' ? USERS[1] : USERS[0]
  return { ...currentUser }
}

const today = new Date()
const iso = (d) => d.toISOString().slice(0, 10)
const addDays = (n) => { const d = new Date(today); d.setDate(d.getDate() + n); return d }
const money = (v) => Math.round(Number(v || 0) * 100) / 100

const SETTINGS = {
  name_ar: 'صيدلية النور', name_en: 'Al Nour Pharmacy', phone: '086-234 5678',
  address: 'شارع الجمهورية، أمام مستشفى المنيا العام، المنيا', tax_number: '512-345-678',
  currency: 'ج.م', receipt_footer_ar: 'شكراً لتعاملكم معنا — رجاءً احتفظ بالفاتورة',
  receipt_footer_en: 'Thank you', expiry_warn_days: 90, low_stock_default: 10,
  enforce_prescription: true, require_shift: false, vat_rate: '0', receipt_width_mm: 80,
  low_stock_alerts: true, expiry_alerts: true, updated_at: today.toISOString(),
}

const CATEGORIES = ['مسكنات وخوافض حرارة', 'مضادات حيوية', 'فيتامينات ومكملات', 'جهاز تنفسي',
  'جهاز هضمي', 'جلدية', 'عيون وأنف وأذن', 'سكري', 'ضغط وقلب', 'حساسية', 'أدوية أطفال',
  'مستلزمات طبية'].map((name, index) => ({ id: index + 1, name }))

const SUPPLIERS = [
  ['ابن سينا فارما', '02-23456789', 'م. هشام فؤاد', 'المعادي، القاهرة'],
  ['شركة النيل للأدوية', '086-2345678', 'أ. سامي عبد الله', 'المنيا'],
  ['المتحدة للأدوية أمكو', '02-24567890', 'د. نهى سمير', 'مدينة نصر، القاهرة'],
  ['فارما أوفرسيز', '02-25678901', 'م. كريم منصور', 'الجيزة'],
].map(([name, phone, contact_person, address], i) => ({ id: i + 1, name, phone, contact_person,
  address, notes: '', is_active: true, purchases_total: 0, paid_total: 0, balance: 0 }))

const SEED = [
  ['بنادول إكسترا', 'باراسيتامول + كافيين', 1, 'أقراص', '500 مجم', 27, 18, 10],
  ['بنادول أدفانس', 'باراسيتامول', 1, 'أقراص', '665 مجم', 30, 20, 9],
  ['كتافلام 50', 'ديكلوفيناك بوتاسيوم', 1, 'أقراص', '50 مجم', 33, 22, 7],
  ['بروفين 400', 'إيبوبروفين', 1, 'أقراص', '400 مجم', 28, 19, 6],
  ['فولتارين إيمولجيل', 'ديكلوفيناك', 1, 'كريم', '1%', 88, 62, 5],
  ['أوجمنتين 1 جم', 'أموكسيسيلين + كلافولانيك', 2, 'أقراص', '1 جم', 132, 95, 8],
  ['أوجمنتين 457', 'أموكسيسيلين + كلافولانيك', 2, 'شراب', '457 مجم', 95, 68, 6],
  ['زيثروماكس 500', 'أزيثرومايسين', 2, 'أقراص', '500 مجم', 102, 72, 4],
  ['فلاجيل 500', 'ميترونيدازول', 2, 'أقراص', '500 مجم', 38, 26, 3],
  ['فيتامين سي 1000', 'فيتامين سي', 3, 'أقراص', '1000 مجم', 65, 45, 6],
  ['فيتامين د 50000', 'كوليكالسيفيرول', 3, 'كبسولات', '50000', 55, 38, 5],
  ['سنتروم', 'فيتامينات متعددة', 3, 'أقراص', '30 قرص', 210, 150, 4],
  ['أوميجا 3 بلس', 'أوميجا 3', 3, 'كبسولات', '1000 مجم', 170, 120, 3],
  ['كونجستال', 'باراسيتامول مركب', 4, 'أقراص', '20 قرص', 33, 22, 8],
  ['توسكان شراب', 'أوكسوميلامين', 4, 'شراب', '100 مل', 42, 28, 5],
  ['كلاريتين', 'لوراتادين', 10, 'أقراص', '10 مجم', 52, 35, 5],
  ['زيرتك', 'سيتريزين', 10, 'أقراص', '10 مجم', 38, 25, 4],
  ['نيكسيوم 40', 'إيزوميبرازول', 5, 'أقراص', '40 مجم', 155, 110, 5],
  ['كونترولوك 20', 'أوميبرازول', 5, 'كبسولات', '20 مجم', 65, 45, 5],
  ['موتيليوم', 'دومبيريدون', 5, 'أقراص', '10 مجم', 58, 40, 4],
  ['بيتادين مطهر', 'بوفيدون أيودين', 6, 'كريم', '10%', 52, 35, 4],
  ['فيوسيدين كريم', 'حمض فيوسيديك', 6, 'كريم', '2%', 56, 38, 3],
  ['توتي فرينش قطرة', 'تتراهيدروزولين', 7, 'قطرة', '0.05%', 28, 18, 4],
  ['ريفريش تيرز', 'دموع صناعية', 7, 'قطرة', '10 مل', 45, 30, 3],
  ['جلوكوفاج 500', 'ميتفورمين', 8, 'أقراص', '500 مجم', 44, 30, 5],
  ['جلوكوفاج 850', 'ميتفورمين', 8, 'أقراص', '850 مجم', 55, 38, 3],
  ['كونكور 5', 'بيسوبرولول', 9, 'أقراص', '5 مجم', 42, 28, 4],
  ['كريستور 10', 'أتورفاستاتين', 9, 'أقراص', '10 مجم', 95, 65, 3],
  ['باراسيتامول شراب', 'باراسيتامول', 11, 'شراب', '120 مجم', 24, 16, 6],
  ['فيتامين د نقط أطفال', 'كوليكالسيفيرول', 11, 'قطرة', '400 وحدة', 45, 30, 4],
  ['سرنجة 5 مل', 'مستلزمات', 12, 'أخرى', '5 مل', 70, 45, 4],
  ['شاش طبي', 'مستلزمات', 12, 'أخرى', '10 سم', 14, 8, 4],
]

let nextId = 1000
const uid = () => nextId++

const medicines = SEED.map(([name, generic, cat, form, strength, sell, cost, reorder], i) => ({
  id: i + 1, name, name_en: '', generic_name: generic, barcode: `6221${String(i + 1).padStart(4, '0')}${100 + i}`,
  category: cat, category_name: CATEGORIES.find((c) => c.id === cat)?.name || '',
  default_supplier: (i % 4) + 1, supplier_name: SUPPLIERS[i % 4].name, form, strength,
  pack_size: '', unit: 'علبة', cost_price: String(cost), sell_price: String(sell),
  reorder_level: reorder, requires_prescription: [6, 7, 8, 9, 18, 19, 25, 26, 27, 28].includes(i + 1),
  is_active: true, notes: '', stock: 0, nearest_expiry: null, expired_quantity: 0, stock_status: 'ok',
}))

const batches = []
medicines.forEach((medicine, index) => {
  const lots = index % 5 === 0 ? 2 : 1
  for (let i = 0; i < lots; i += 1) {
    const quantity = index % 11 === 0 ? 0 : index % 7 === 0 ? 3 : 40 + ((index * 13) % 90)
    const days = index % 9 === 0 ? 14 + (index % 40) : index % 13 === 0 ? -6 : 180 + (index * 17) % 400
    batches.push({ id: uid(), medicine: medicine.id, batch_no: `B${2600 + index}${i}`,
      expiry_date: iso(addDays(days)), quantity, cost_price: medicine.cost_price,
      supplier: medicine.default_supplier, received_at: today.toISOString() })
  }
})

const customers = ['أحمد محمد علي|01001234567', 'مريم سعيد|01112345678', 'مصطفى كامل|01223456789',
  'هدى عبد الرحمن|01034567890', 'يوسف إبراهيم|01145678901', 'سارة فتحي|01256789012',
  'محمد الشريف|01067890123', 'نورهان عادل|01178901234', 'عمرو حسن|01289012345',
  'فاطمة الزهراء|01090123456', 'كريم طارق|01101234567', 'أمنية جمال|01212345678']
  .map((row, i) => { const [name, phone] = row.split('|')
    return { id: i + 1, name, phone, address: '', notes: '', visits: 0, spent: '0', last_visit: null } })

const sales = []
const purchases = []
const movements = []
const returns = []
const shifts = []
const audit = []

function stockOf(medicine) {
  return batches.filter((b) => b.medicine === medicine.id).reduce((sum, b) => sum + b.quantity, 0)
}
function sellableBatches(medicine) {
  return batches.filter((b) => b.medicine === medicine.id && b.quantity > 0
    && (!b.expiry_date || b.expiry_date >= iso(today)))
    .sort((a, b) => (a.expiry_date || '9999').localeCompare(b.expiry_date || '9999'))
}
function refreshMedicine(medicine) {
  medicine.stock = stockOf(medicine)
  const live = batches.filter((b) => b.medicine === medicine.id && b.quantity > 0 && b.expiry_date)
    .sort((a, b) => a.expiry_date.localeCompare(b.expiry_date))
  medicine.nearest_expiry = live[0]?.expiry_date || null
  medicine.expired_quantity = batches.filter((b) => b.medicine === medicine.id && b.quantity > 0
    && b.expiry_date && b.expiry_date < iso(today)).reduce((s, b) => s + b.quantity, 0)
  const days = medicine.nearest_expiry
    ? Math.round((new Date(medicine.nearest_expiry) - new Date(iso(today))) / 86400000) : null
  medicine.stock_status = medicine.stock <= 0 ? 'out'
    : medicine.stock <= medicine.reorder_level ? 'low'
      : days !== null && days < 0 ? 'expired'
        : days !== null && days <= SETTINGS.expiry_warn_days ? 'expiring' : 'ok'
}
medicines.forEach(refreshMedicine)

/* ---------- sample sales history ---------- */
let saleSeq = 1
function makeSale(date, items, customer, cashier, payment, discount = 0, discountType = 'amount') {
  const subtotal = items.reduce((sum, item) => sum + Number(item.unit_price) * item.quantity, 0)
  const discountValue = discountType === 'percent' ? (subtotal * discount) / 100 : discount
  const total = money(subtotal - discountValue)
  const sale = {
    id: uid(), number: `INV-${new Date(date).getFullYear()}-${String(saleSeq++).padStart(5, '0')}`,
    created_at: new Date(date).toISOString(), cashier: cashier.id, cashier_name: cashier.display_name,
    shift: null, customer: customer?.id || null, customer_name: customer?.name || '',
    subtotal: String(money(subtotal)), discount_type: discountType, discount_value: String(discount),
    discount: String(money(discountValue)), tax_rate: '0', tax: '0', total: String(total),
    paid: String(total), change: '0', payment_method: payment, payment_display:
      { cash: 'نقدي', card: 'فيزا / كارت', wallet: 'محفظة إلكترونية', insurance: 'تأمين' }[payment],
    status: 'completed', status_display: 'مكتملة', has_prescription: false, prescription_doctor: '',
    prescription_patient: '', prescription_no: '', notes: '', returned_total: '0', net_total: String(total),
    items_count: items.reduce((s, i) => s + i.quantity, 0), items: [], returns: [],
  }
  items.forEach((item) => {
    const medicine = medicines.find((m) => m.id === item.medicine)
    const line = {
      id: uid(), medicine: item.medicine, name: medicine.name, barcode: medicine.barcode,
      quantity: item.quantity, unit_price: item.unit_price, unit_cost: medicine.cost_price,
      discount: '0', line_total: String(money(Number(item.unit_price) * item.quantity)),
      returned_quantity: 0, remaining_quantity: item.quantity,
      requires_prescription: medicine.requires_prescription, allocations: [],
    }
    sale.items.push(line)
  })
  sales.unshift(sale)
  return sale
}

const cashier = USERS[1]
const pharmacist = USERS[0]
for (let dayOffset = 29; dayOffset >= 0; dayOffset -= 1) {
  const date = addDays(-dayOffset)
  const orders = date.getDay() === 5 ? 4 : 7 + (dayOffset % 5)
  for (let i = 0; i < orders; i += 1) {
    const when = new Date(date)
    when.setHours(9 + ((i * 3) % 13), (i * 17) % 60, 0, 0)
    const picks = [medicines[(dayOffset * 7 + i * 3) % medicines.length],
      medicines[(dayOffset * 5 + i * 11 + 4) % medicines.length]]
    const items = picks.filter((m, index) => picks.indexOf(m) === index && sellableBatches(m).length)
      .map((m) => ({ medicine: m.id, quantity: 1 + (i % 3), unit_price: m.sell_price }))
    if (!items.length) continue
    const customer = i % 3 === 0 ? customers[(dayOffset + i) % customers.length] : null
    const sale = makeSale(when, items, customer, i % 2 ? pharmacist : cashier,
      ['cash', 'cash', 'card', 'wallet'][i % 4], i % 9 === 0 ? 10 : 0, i % 9 === 0 ? 'percent' : 'amount')
    if (i % 4 === 0) {
      sale.has_prescription = true
      sale.prescription_doctor = 'د. محمد فتحي'
      sale.prescription_patient = customer?.name || 'عميل نقدي'
      sale.prescription_no = `RX-${1000 + i}`
    }
    sale.items.forEach((item) => {
      let remaining = item.quantity
      sellableBatches(medicines.find((m) => m.id === item.medicine)).forEach((batch) => {
        if (remaining <= 0) return
        const take = Math.min(batch.quantity, remaining)
        batch.quantity -= take
        remaining -= take
        item.allocations.push({ id: uid(), batch: batch.id, batch_no: batch.batch_no,
          expiry_date: batch.expiry_date, quantity: take, returned_quantity: 0, unit_cost: batch.cost_price })
      })
    })
  }
}
medicines.forEach(refreshMedicine)

/* one partial return and one voided sale so those screens have content */
if (sales.length > 3) {
  const target = sales[2]
  const item = target.items[0]
  if (item && item.quantity > 1) {
    const quantity = 1
    item.returned_quantity = quantity
    item.remaining_quantity = item.quantity - quantity
    const amount = money((Number(item.line_total) / item.quantity) * quantity)
    target.returned_total = String(amount)
    target.net_total = String(money(Number(target.total) - amount))
    returns.push({ id: uid(), number: `RET-2026-00001`, sale: target.id, reason: 'العميل أعاد عبوة بالخطأ',
      refund_method: 'cash', total: String(amount), user_name: pharmacist.display_name,
      created_at: new Date().toISOString(),
      items: [{ name: item.name, quantity, amount: String(amount) }] })
    target.returns = returns
  }
  const voided = sales[4]
  if (voided) {
    voided.status = 'voided'
    voided.status_display = 'ملغاة'
    voided.void_reason = 'فاتورة تجريبية ملغاة'
    voided.voided_at = new Date().toISOString()
  }
}

/* purchases history */
SUPPLIERS.forEach((supplier, index) => {
  const items = medicines.filter((m, i) => i % 4 === index).slice(0, 6).map((m) => ({
    id: uid(), medicine: m.id, name: m.name, batch_no: `B${2600 + m.id}0`,
    expiry_date: iso(addDays(200 + m.id * 5)), quantity: 60 + m.id, unit_cost: m.cost_price,
    line_total: String(money((60 + m.id) * Number(m.cost_price))),
  }))
  const total = items.reduce((sum, item) => sum + Number(item.line_total), 0)
  const paid = index === 0 ? money(total * 0.6) : total
  const purchase = {
    id: uid(), number: `PUR-2026-${String(index + 1).padStart(5, '0')}`, supplier: supplier.id,
    supplier_name: supplier.name, invoice_no: `INV-${index + 1}`,
    purchase_date: iso(addDays(-20 - index * 6)), subtotal: String(money(total)), discount: '0',
    total: String(money(total)), paid: String(paid), balance: String(money(total - paid)),
    notes: '', created_by: pharmacist.id, created_by_name: pharmacist.display_name,
    created_at: addDays(-20 - index * 6).toISOString(), items, items_count: items.length,
  }
  purchases.push(purchase)
  supplier.purchases_total = money(total)
  supplier.paid_total = paid
  supplier.balance = money(total - paid)
})

shifts.push({ id: uid(), number: 'SH-2026-0001', user: cashier.id, user_name: cashier.display_name,
  opened_at: new Date(today.getTime() - 3 * 3600000).toISOString(), opening_float: '200',
  closed_at: null, counted_cash: null, expected_cash: null, difference: null, status: 'open',
  notes: '', sales_count: 0, sales_total: '0', refunds_total: '0', is_open: true })

const minutesAgo = (n) => new Date(today.getTime() - n * 60000).toISOString()
;[0, 6, 14, 26, 41, 58, 96, 140, 190, 240, 320, 410].forEach((offset, index) => {
  const trail = [
    ['auth.login', 'user', pharmacist.id, pharmacist.display_name, { username: 'pharmacist' }],
    ['sale.created', 'sale', 227, cashier.display_name, { number: 'INV-2026-00227', total: '160' }],
    ['stock.adjusted', 'medicine', 4, pharmacist.display_name, { name: 'أوجمنتين 1 جم', from: 80, to: 186 }],
    ['sale.returned', 'sale', 219, pharmacist.display_name, { number: 'INV-2026-00219', amount: '55' }],
    ['sale.created', 'sale', 226, cashier.display_name, { number: 'INV-2026-00226', total: '441' }],
    ['shift.opened', 'shift', 1, cashier.display_name, { float: '200' }],
    ['sale.voided', 'sale', 223, pharmacist.display_name, { number: 'INV-2026-00223', reason: 'خطأ في الصنف' }],
    ['purchase.created', 'purchase', 4, pharmacist.display_name, { number: 'PUR-2026-00004', total: '25292' }],
    ['medicine.updated', 'medicine', 12, pharmacist.display_name, { name: 'بانادول أدفانس 665 مجم' }],
    ['backup.created', 'backup', 'pharmacy-auto.zip', pharmacist.display_name, { medicines: medicines.length, sales: sales.length }],
    ['user.created', 'user', cashier.id, pharmacist.display_name, { username: 'cashier', role: 'cashier' }],
    ['demo.seeded', 'database', 1, pharmacist.display_name, { medicines: medicines.length, sales: sales.length }],
  ][index]
  audit.push({ id: uid(), at: minutesAgo(offset), user: trail[3], action: trail[0],
    entity: trail[1], entity_id: String(trail[2]), detail: trail[4] })
})

/* ---------- helpers for reports ---------- */
const inRange = (dateValue, from, to) => {
  const day = String(dateValue).slice(0, 10)
  return (!from || day >= from) && (!to || day <= to)
}
const profitOf = (sale) => {
  const revenue = Number(sale.total) - Number(sale.returned_total)
  const cost = sale.items.reduce((sum, item) =>
    sum + Number(item.unit_cost) * (item.quantity - item.returned_quantity), 0)
  return { revenue, cost, profit: revenue - cost }
}
const liveSales = () => sales.filter((s) => s.status !== 'voided')
const withCustomerStats = () => customers.map((customer) => {
  const own = liveSales().filter((s) => s.customer === customer.id)
  return { ...customer, visits: own.length,
    spent: String(money(own.reduce((sum, s) => sum + Number(s.total), 0))),
    last_visit: own[0]?.created_at || null }
})

function paginate(rows, params = {}) {
  const page = Number(params.page || 1)
  const size = Number(params.page_size || 25)
  return { count: rows.length, next: null, previous: null,
    results: rows.slice((page - 1) * size, page * size) }
}

/* ---------- request router ---------- */
export async function demoRequest(path, { method = 'GET', body, params } = {}) {
  const [route, query] = path.split('?')
  const search = params || {}
  const parts = route.split('/').filter(Boolean)

  if (route === '/auth/login/') return { token: 'demo-token', user: { ...currentUser } }
  if (route === '/auth/me/') return { ...currentUser }
  if (route === '/auth/logout/') return { ok: true }
  if (route === '/settings/') {
    if (method === 'PATCH') Object.assign(SETTINGS, body)
    return { ...SETTINGS }
  }
  if (route === '/categories/') return CATEGORIES
  if (route === '/users/') return paginate(USERS, search)
  if (route.startsWith('/users/')) return { ok: true }

  if (route === '/medicines/lookup/') {
    const code = (search.code || '').trim()
    const exact = medicines.find((m) => m.barcode === code)
    if (exact) return { results: [{ ...exact, batches: sellableBatches(exact) }], exact: true }
    const rows = medicines.filter((m) => m.is_active && (!code
      || m.name.includes(code) || m.generic_name.includes(code) || m.barcode.includes(code)))
    return { results: rows.slice(0, 12).map((m) => ({ ...m, batches: sellableBatches(m) })), exact: false }
  }

  if (route === '/medicines/') {
    if (method === 'POST') {
      const created = { ...body, id: uid(), category_name: CATEGORIES.find((c) => c.id === Number(body.category))?.name || '',
        stock: 0, stock_status: 'out', nearest_expiry: null, expired_quantity: 0 }
      medicines.push(created)
      audit.unshift({ id: uid(), at: new Date().toISOString(), user: currentUser.display_name,
        action: 'medicine.created', entity: 'medicine', entity_id: String(created.id), detail: { name: created.name } })
      return created
    }
    let rows = [...medicines]
    if (search.q) rows = rows.filter((m) => m.name.includes(search.q) || m.generic_name.includes(search.q)
      || (m.barcode || '').includes(search.q))
    if (search.status === 'low') rows = rows.filter((m) => m.stock > 0 && m.stock <= m.reorder_level)
    if (search.status === 'out') rows = rows.filter((m) => m.stock <= 0)
    if (search.status === 'expiring') rows = rows.filter((m) => m.stock_status === 'expiring')
    if (search.status === 'expired') rows = rows.filter((m) => m.expired_quantity > 0)
    if (search.status === 'rx') rows = rows.filter((m) => m.requires_prescription)
    rows.sort((a, b) => a.name.localeCompare(b.name, 'ar'))
    return paginate(rows, search)
  }

  if (parts[0] === 'medicines' && parts[1]) {
    const medicine = medicines.find((m) => m.id === Number(parts[1]))
    if (!medicine) throw new Error('غير موجود')
    if (parts[2] === 'batches') return batches.filter((b) => b.medicine === medicine.id)
    if (parts[2] === 'adjust-stock') {
      const delta = Number(body.quantity)
      if (delta > 0) {
        batches.push({ id: uid(), medicine: medicine.id, batch_no: body.batch_no || 'تسوية',
          expiry_date: body.expiry_date || null, quantity: delta, cost_price: medicine.cost_price,
          supplier: null, received_at: new Date().toISOString() })
      } else {
        let remaining = Math.abs(delta)
        batches.filter((b) => b.medicine === medicine.id && b.quantity > 0).forEach((batch) => {
          if (remaining <= 0) return
          const take = Math.min(batch.quantity, remaining)
          batch.quantity -= take
          remaining -= take
        })
      }
      refreshMedicine(medicine)
      audit.unshift({ id: uid(), at: new Date().toISOString(), user: currentUser.display_name,
        action: 'stock.adjusted', entity: 'medicine', entity_id: String(medicine.id),
        detail: { delta, reason: body.reason } })
      return { ...medicine }
    }
    if (parts[2] === 'write-off-batch') {
      const batch = batches.find((b) => b.id === Number(body.batch))
      if (batch) batch.quantity = 0
      refreshMedicine(medicine)
      return { ok: true, quantity: batch?.quantity || 0 }
    }
    if (method === 'PATCH') { Object.assign(medicine, body); refreshMedicine(medicine); return { ...medicine } }
    if (method === 'DELETE') { medicine.is_active = false; return { ok: true } }
    return { ...medicine }
  }

  if (route === '/customers/' || route === '/suppliers/') {
    const source = route === '/customers/' ? withCustomerStats() : SUPPLIERS
    if (method === 'POST') {
      const created = { id: uid(), ...body }
      if (route === '/customers/') customers.push(created)
      else SUPPLIERS.push(created)
      return created
    }
    let rows = source
    if (search.q) rows = rows.filter((row) => (row.name || '').includes(search.q)
      || (row.phone || '').includes(search.q))
    return paginate(rows, search)
  }
  if (parts[0] === 'customers' && parts[1] && method === 'PATCH') {
    const customer = customers.find((c) => c.id === Number(parts[1]))
    Object.assign(customer, body)
    return customer
  }
  if (parts[0] === 'suppliers' && parts[1] && method === 'PATCH') {
    const supplier = SUPPLIERS.find((c) => c.id === Number(parts[1]))
    Object.assign(supplier, body)
    return supplier
  }

  if (route === '/sales/') {
    if (method === 'POST') {
      const items = body.items.map((item) => {
        const medicine = medicines.find((m) => m.id === Number(item.medicine))
        return { ...item, unit_price: String(item.unit_price ?? medicine.sell_price) }
      })
      const requiresRx = items.some((item) =>
        medicines.find((m) => m.id === Number(item.medicine))?.requires_prescription)
      if (requiresRx && SETTINGS.enforce_prescription && !body.prescription) {
        const error = new Error('أدوية روشتة في السلة. سجّل بيانات الروشتة أولاً.')
        error.errors = { code: 'prescription_required' }
        throw error
      }
      const customer = customers.find((c) => c.id === Number(body.customer)) || null
      const sale = makeSale(new Date(), items, customer, currentUser, body.payment_method || 'cash',
        Number(body.discount_value || 0), body.discount_type || 'amount')
      sale.paid = String(money(body.paid || sale.total))
      sale.change = String(money(Math.max(0, Number(sale.paid) - Number(sale.total))))
      if (body.prescription) {
        sale.has_prescription = true
        sale.prescription_doctor = body.prescription.doctor || ''
        sale.prescription_patient = body.prescription.patient || ''
        sale.prescription_no = body.prescription.no || ''
      }
      sale.items.forEach((item) => {
        let remaining = item.quantity
        sellableBatches(medicines.find((m) => m.id === item.medicine)).forEach((batch) => {
          if (remaining <= 0) return
          const take = Math.min(batch.quantity, remaining)
          batch.quantity -= take
          remaining -= take
          item.allocations.push({ id: uid(), batch: batch.id, batch_no: batch.batch_no,
            expiry_date: batch.expiry_date, quantity: take, returned_quantity: 0,
            unit_cost: batch.cost_price })
        })
        if (remaining > 0) {
          const error = new Error(`الكمية المتاحة من «${item.name}» غير كافية.`)
          throw error
        }
      })
      medicines.forEach(refreshMedicine)
      audit.unshift({ id: uid(), at: new Date().toISOString(), user: currentUser.display_name,
        action: 'sale.created', entity: 'sale', entity_id: String(sale.id),
        detail: { number: sale.number, total: sale.total } })
      return sale
    }
    let rows = currentUser.permissions.includes('sales.view_all')
      ? [...sales] : sales.filter((s) => s.cashier === currentUser.id)
    if (search.status) rows = rows.filter((s) => s.status === search.status)
    if (search.q) rows = rows.filter((s) => s.number.includes(search.q)
      || (s.customer_name || '').includes(search.q)
      || s.items.some((item) => item.name.includes(search.q)))
    if (search.from) rows = rows.filter((s) => inRange(s.created_at, search.from, null))
    if (search.to) rows = rows.filter((s) => inRange(s.created_at, null, search.to))
    return paginate(rows, search)
  }

  if (parts[0] === 'sales' && parts[1]) {
    const sale = sales.find((s) => s.id === Number(parts[1]))
    if (!sale) throw new Error('غير موجود')
    if (parts[2] === 'void') {
      sale.status = 'voided'
      sale.status_display = 'ملغاة'
      sale.void_reason = body.reason
      sale.items.forEach((item) => {
        item.allocations.forEach((allocation) => {
          const batch = batches.find((b) => b.id === allocation.batch)
          if (batch) batch.quantity += allocation.quantity - allocation.returned_quantity
        })
      })
      medicines.forEach(refreshMedicine)
      return sale
    }
    if (parts[2] === 'return') {
      let refund = 0
      body.items.forEach((row) => {
        const item = sale.items.find((i) => i.id === Number(row.item))
        if (!item) return
        item.returned_quantity += Number(row.quantity)
        item.remaining_quantity = item.quantity - item.returned_quantity
        refund += (Number(item.line_total) / item.quantity) * Number(row.quantity)
      })
      sale.returned_total = String(money(Number(sale.returned_total) + refund))
      sale.net_total = String(money(Number(sale.total) - Number(sale.returned_total)))
      sale.returns = [...(sale.returns || []), { id: uid(), number: `RET-2026-${uid()}`,
        reason: body.reason, refund_method: 'cash', total: String(money(refund)),
        user_name: currentUser.display_name, created_at: new Date().toISOString(), items: [] }]
      if (sale.items.every((item) => item.remaining_quantity === 0)) {
        sale.status = 'returned'
        sale.status_display = 'مرتجعة'
      }
      return sale
    }
    return sale
  }

  if (route === '/purchases/') {
    if (method === 'POST') {
      const supplier = SUPPLIERS.find((s) => s.id === Number(body.supplier))
      const items = body.items.map((row) => {
        const medicine = medicines.find((m) => m.id === Number(row.medicine))
        const batch = batches.find((b) => b.medicine === medicine.id && b.batch_no === row.batch_no)
        if (batch) batch.quantity += Number(row.quantity)
        else batches.push({ id: uid(), medicine: medicine.id, batch_no: row.batch_no,
          expiry_date: row.expiry_date || null, quantity: Number(row.quantity),
          cost_price: row.unit_cost, supplier: supplier?.id || null, received_at: new Date().toISOString() })
        medicine.cost_price = String(row.unit_cost)
        refreshMedicine(medicine)
        return { id: uid(), medicine: medicine.id, name: medicine.name, batch_no: row.batch_no,
          expiry_date: row.expiry_date || null, quantity: Number(row.quantity),
          unit_cost: row.unit_cost, line_total: String(money(Number(row.quantity) * Number(row.unit_cost))) }
      })
      const total = items.reduce((sum, item) => sum + Number(item.line_total), 0) - Number(body.discount || 0)
      const purchase = { id: uid(), number: `PUR-2026-${String(purchases.length + 1).padStart(5, '0')}`,
        supplier: supplier?.id || null, supplier_name: supplier?.name || '', invoice_no: body.invoice_no,
        purchase_date: iso(today), subtotal: String(money(total + Number(body.discount || 0))),
        discount: String(body.discount || 0), total: String(money(total)),
        paid: String(body.paid || 0), balance: String(money(total - Number(body.paid || 0))),
        notes: body.notes || '', created_by: currentUser.id, created_by_name: currentUser.display_name,
        created_at: new Date().toISOString(), items, items_count: items.length }
      purchases.unshift(purchase)
      return purchase
    }
    let rows = [...purchases]
    if (search.q) rows = rows.filter((p) => p.number.includes(search.q)
      || (p.supplier_name || '').includes(search.q))
    return paginate(rows, search)
  }

  if (route === '/shifts/current/') {
    const open = shifts.find((s) => s.status === 'open')
    if (!open) return { open: false, shift: null }
    const own = liveSales().filter((s) => s.shift === open.id || true)
    open.sales_count = own.length
    open.sales_total = String(money(own.reduce((sum, s) => sum + Number(s.total), 0)))
    return { open: true, shift: open }
  }
  if (route === '/shifts/open/') {
    const shift = { id: uid(), number: `SH-2026-${String(shifts.length + 1).padStart(4, '0')}`,
      user: currentUser.id, user_name: currentUser.display_name, opened_at: new Date().toISOString(),
      opening_float: String(body.opening_float || 0), closed_at: null, counted_cash: null,
      expected_cash: null, difference: null, status: 'open', notes: '', sales_count: 0,
      sales_total: '0', refunds_total: '0', is_open: true }
    shifts.unshift(shift)
    return shift
  }
  if (parts[0] === 'shifts' && parts[2] === 'close') {
    const shift = shifts.find((s) => s.id === Number(parts[1]))
    const total = liveSales().reduce((sum, s) => sum + Number(s.total), 0)
    shift.counted_cash = String(body.counted_cash)
    shift.expected_cash = String(money(Number(shift.opening_float) + total))
    shift.difference = String(money(Number(body.counted_cash) - Number(shift.expected_cash)))
    shift.status = 'closed'
    shift.closed_at = new Date().toISOString()
    return shift
  }
  if (route === '/shifts/') return paginate(shifts, search)

  if (route === '/backup/info/') {
    return { backups: [{ name: 'pharmacy-auto-demo.zip', size: 284000, created_at: new Date().toISOString(),
      counts: { users: 2, medicines: medicines.length, sales: sales.length, purchases: purchases.length } }],
    backup_dir: 'backend/backups', keep: 14, app_version: '2.0.0',
    counts: { users: 2, medicines: medicines.length, sales: sales.length, purchases: purchases.length } }
  }
  if (route.startsWith('/backup/')) return { ok: true, detail: 'نسخة تجريبية — لا تُحفظ الملفات.' }
  if (route.startsWith('/export/')) return new Blob(['demo'])

  if (route === '/reports/dashboard/') {
    const wide = currentUser.permissions.includes('reports.view')
    const scopeSales = wide ? liveSales() : liveSales().filter((s) => s.cashier === currentUser.id)
    const day = iso(today)
    const yesterday = iso(addDays(-1))
    const todaySales = scopeSales.filter((s) => inRange(s.created_at, day, day))
    const yestSales = scopeSales.filter((s) => inRange(s.created_at, yesterday, yesterday))
    const sum = (rows) => rows.reduce((acc, sale) => {
      const { revenue, cost, profit } = profitOf(sale)
      acc.revenue += revenue; acc.cost += cost; acc.profit += profit
      acc.items += sale.items.reduce((n, item) => n + item.quantity - item.returned_quantity, 0)
      acc.discounts += Number(sale.discount)
      acc.returns += Number(sale.returned_total)
      return acc
    }, { revenue: 0, cost: 0, profit: 0, items: 0, discounts: 0, returns: 0 })
    const now = sum(todaySales)
    const before = sum(yestSales)
    const series = []
    for (let i = 13; i >= 0; i -= 1) {
      const dateKey = iso(addDays(-i))
      const rows = scopeSales.filter((s) => inRange(s.created_at, dateKey, dateKey))
      series.push({ date: dateKey, revenue: money(rows.reduce((s, r) => s + Number(r.total), 0)),
        orders: rows.length })
    }
    const alerts = {
      low_stock: medicines.filter((m) => m.stock > 0 && m.stock <= m.reorder_level).slice(0, 6)
        .map((m) => ({ id: m.id, name: m.name, stock: m.stock, reorder_level: m.reorder_level })),
      out_of_stock: medicines.filter((m) => m.stock <= 0).slice(0, 6).map((m) => ({ id: m.id, name: m.name })),
      expiring: medicines.filter((m) => m.stock_status === 'expiring').slice(0, 6)
        .map((m) => ({ id: m.id, name: m.name, expiry: m.nearest_expiry })),
      expired: medicines.filter((m) => m.expired_quantity > 0).slice(0, 6)
        .map((m) => ({ id: m.id, name: m.name, quantity: m.expired_quantity })),
      counts: {
        low_stock: medicines.filter((m) => m.stock > 0 && m.stock <= m.reorder_level).length,
        out_of_stock: medicines.filter((m) => m.stock <= 0).length,
        expiring: medicines.filter((m) => m.stock_status === 'expiring').length,
        expired: medicines.filter((m) => m.expired_quantity > 0).length,
      },
    }
    const topMap = {}
    todaySales.forEach((sale) => sale.items.forEach((item) => {
      const key = item.name
      topMap[key] = topMap[key] || { name: key, quantity: 0, revenue: 0 }
      topMap[key].quantity += item.quantity
      topMap[key].revenue += Number(item.line_total)
    }))
    const payload = {
      scope: wide ? 'pharmacy' : 'mine',
      today: { orders: todaySales.length, revenue: String(money(now.revenue)),
        profit: String(money(now.profit)), avg_basket: String(money(todaySales.length ? now.revenue / todaySales.length : 0)),
        items_sold: now.items, discounts: String(money(now.discounts)), returns: String(money(now.returns)),
        revenue_change: before.revenue ? Math.round(((now.revenue - before.revenue) / before.revenue) * 1000) / 10 : null,
        orders_change: before.revenue ? Math.round(((todaySales.length - yestSales.length) / yestSales.length) * 1000) / 10 : null,
        profit_change: before.profit ? Math.round(((now.profit - before.profit) / before.profit) * 1000) / 10 : null },
      series, hourly: [], shift: shifts.find((s) => s.status === 'open') || null,
    }
    if (!wide) {
      payload.my_products = Object.values(topMap).sort((a, b) => b.quantity - a.quantity).slice(0, 5)
      return payload
    }
    const stockCost = batches.reduce((sum, b) => sum + b.quantity * Number(medicines.find((m) => m.id === b.medicine)?.cost_price || 0), 0)
    const stockRetail = batches.reduce((sum, b) => sum + b.quantity * Number(medicines.find((m) => m.id === b.medicine)?.sell_price || 0), 0)
    return {
      ...payload, alerts,
      top_products: Object.values(topMap).sort((a, b) => b.revenue - a.revenue).slice(0, 5),
      recent_sales: liveSales().slice(0, 6).map((s) => ({ id: s.id, number: s.number, total: s.total,
        created_at: s.created_at, cashier: s.cashier_name, payment_method: s.payment_method })),
      stock_value: { cost: String(money(stockCost)), retail: String(money(stockRetail)),
        medicines: medicines.filter((m) => m.is_active).length },
      supplier_balance: String(money(SUPPLIERS.reduce((sum, s) => sum + Number(s.balance || 0), 0))),
    }
  }

  if (route === '/reports/sales/') {
    const from = search.from || iso(addDays(-6))
    const to = search.to || iso(today)
    const rows = liveSales().filter((s) => inRange(s.created_at, from, to))
    const byDay = {}
    rows.forEach((sale) => {
      const key = String(sale.created_at).slice(0, 10)
      const { revenue, cost, profit } = profitOf(sale)
      byDay[key] = byDay[key] || { date: key, orders: 0, revenue: 0, returns: 0, discounts: 0, cost: 0, profit: 0 }
      byDay[key].orders += 1
      byDay[key].revenue += revenue
      byDay[key].cost += cost
      byDay[key].profit += profit
      byDay[key].returns += Number(sale.returned_total)
      byDay[key].discounts += Number(sale.discount)
    })
    const totals = Object.values(byDay).reduce((acc, row) => ({
      revenue: acc.revenue + row.revenue, cost: acc.cost + row.cost, profit: acc.profit + row.profit,
      discounts: acc.discounts + row.discounts, returns: acc.returns + row.returns, orders: acc.orders + row.orders,
    }), { revenue: 0, cost: 0, profit: 0, discounts: 0, returns: 0, orders: 0 })
    const payments = {}
    rows.forEach((sale) => {
      payments[sale.payment_method] = payments[sale.payment_method] || { count: 0, total: 0 }
      payments[sale.payment_method].count += 1
      payments[sale.payment_method].total += Number(sale.total)
    })
    return {
      from, to,
      totals: { orders: totals.orders, voided: sales.filter((s) => s.status === 'voided').length,
        revenue: String(money(totals.revenue)), cost: String(money(totals.cost)),
        profit: String(money(totals.profit)),
        margin: totals.revenue ? Math.round((totals.profit / totals.revenue) * 1000) / 10 : 0,
        discounts: String(money(totals.discounts)), returns: String(money(totals.returns)),
        avg_basket: String(money(totals.orders ? totals.revenue / totals.orders : 0)),
        items_sold: rows.reduce((sum, s) => sum + s.items.reduce((n, i) => n + i.quantity - i.returned_quantity, 0), 0) },
      rows: Object.values(byDay).sort((a, b) => a.date.localeCompare(b.date))
        .map((row) => ({ ...row, revenue: String(money(row.revenue)), cost: String(money(row.cost)),
          profit: String(money(row.profit)), returns: String(money(row.returns)),
          discounts: String(money(row.discounts)) })),
      payments: Object.fromEntries(Object.entries(payments).map(([key, value]) =>
        [key, { count: value.count, total: String(money(value.total)) }])),
    }
  }

  if (route === '/reports/products/') {
    const from = search.from || iso(addDays(-29))
    const to = search.to || iso(today)
    const agg = {}
    liveSales().filter((s) => inRange(s.created_at, from, to)).forEach((sale) => {
      sale.items.forEach((item) => {
        const net = item.quantity - item.returned_quantity
        if (net <= 0) return
        agg[item.name] = agg[item.name] || { name: item.name, medicine: item.medicine,
          quantity: 0, revenue: 0, cost: 0 }
        agg[item.name].quantity += net
        agg[item.name].revenue += (Number(item.line_total) / item.quantity) * net
        agg[item.name].cost += Number(item.unit_cost) * net
      })
    })
    const rows = Object.values(agg).map((row) => ({ ...row,
      revenue: String(money(row.revenue)), cost: String(money(row.cost)),
      profit: String(money(row.revenue - row.cost)),
      margin: row.revenue ? Math.round(((row.revenue - row.cost) / row.revenue) * 1000) / 10 : 0 }))
      .sort((a, b) => Number(b.revenue) - Number(a.revenue)).slice(0, 25)
    return { from, to, rows }
  }

  if (route === '/reports/expiry/') {
    const days = Number(search.days || SETTINGS.expiry_warn_days)
    const rows = batches.filter((batch) => batch.quantity > 0 && batch.expiry_date
      && (new Date(batch.expiry_date) - today) / 86400000 <= days)
      .map((batch) => {
        const medicine = medicines.find((m) => m.id === batch.medicine)
        const left = Math.round((new Date(batch.expiry_date) - new Date(iso(today))) / 86400000)
        return { id: batch.id, medicine: batch.medicine, name: medicine.name, batch_no: batch.batch_no,
          expiry_date: batch.expiry_date, days_left: left, quantity: batch.quantity,
          cost_value: String(money(batch.quantity * Number(batch.cost_price))),
          retail_value: String(money(batch.quantity * Number(medicine.sell_price))),
          supplier: SUPPLIERS.find((s) => s.id === batch.supplier)?.name || '',
          state: left < 0 ? 'expired' : left <= 30 ? 'critical' : 'warning' }
      }).sort((a, b) => a.days_left - b.days_left)
    return { today: iso(today), days, rows,
      expired_value: String(money(rows.filter((r) => r.days_left < 0)
        .reduce((sum, r) => sum + Number(r.cost_value), 0))),
      at_risk_value: String(money(rows.filter((r) => r.days_left >= 0)
        .reduce((sum, r) => sum + Number(r.cost_value), 0))) }
  }

  if (route === '/reports/stock/') {
    const rows = medicines.map((medicine) => ({
      id: medicine.id, name: medicine.name, category: medicine.category_name,
      stock: medicine.stock, reorder_level: medicine.reorder_level,
      cost_value: String(money(medicine.stock * Number(medicine.cost_price))),
      retail_value: String(money(medicine.stock * Number(medicine.sell_price))),
      nearest_expiry: medicine.nearest_expiry,
      state: medicine.stock <= 0 ? 'out' : medicine.stock <= medicine.reorder_level ? 'low'
        : medicine.stock_status === 'expired' ? 'expired' : 'ok',
    }))
    const categories = CATEGORIES.map((category) => {
      const own = rows.filter((row) => row.category === category.name)
      return { name: category.name, units: own.reduce((s, r) => s + r.stock, 0),
        cost_value: String(money(own.reduce((s, r) => s + Number(r.cost_value), 0))),
        retail_value: String(money(own.reduce((s, r) => s + Number(r.retail_value), 0))) }
    })
    return { totals: { medicines: rows.length, units: rows.reduce((s, r) => s + r.stock, 0),
      cost_value: String(money(rows.reduce((s, r) => s + Number(r.cost_value), 0))),
      retail_value: String(money(rows.reduce((s, r) => s + Number(r.retail_value), 0))),
      low: rows.filter((r) => r.state === 'low').length,
      out: rows.filter((r) => r.state === 'out').length,
      expired: rows.filter((r) => r.state === 'expired').length }, categories, rows }
  }

  if (route === '/reports/suppliers/') {
    return { from: search.from || '', to: search.to || '', rows: SUPPLIERS.map((supplier) => ({
      id: supplier.id, name: supplier.name, phone: supplier.phone,
      purchases: String(supplier.purchases_total || 0), paid: String(supplier.paid_total || 0),
      period_balance: String(money((supplier.purchases_total || 0) - (supplier.paid_total || 0))),
      balance: String(supplier.balance || 0),
      invoices: purchases.filter((p) => p.supplier === supplier.id).length })) }
  }

  if (route === '/reports/cashiers/') {
    const from = search.from || iso(addDays(-6))
    const to = search.to || iso(today)
    const byUser = {}
    liveSales().filter((s) => inRange(s.created_at, from, to)).forEach((sale) => {
      const key = sale.cashier
      byUser[key] = byUser[key] || { id: key, name: sale.cashier_name, orders: 0, revenue: 0,
        profit: 0, discounts: 0, returns: 0 }
      const { revenue, profit } = profitOf(sale)
      byUser[key].orders += 1
      byUser[key].revenue += revenue
      byUser[key].profit += profit
      byUser[key].discounts += Number(sale.discount)
      byUser[key].returns += Number(sale.returned_total)
    })
    return { from, to, rows: Object.values(byUser).map((row) => ({ ...row,
      revenue: String(money(row.revenue)), profit: String(money(row.profit)),
      discounts: String(money(row.discounts)), returns: String(money(row.returns)),
      avg_basket: String(money(row.orders ? row.revenue / row.orders : 0)) })) }
  }

  if (route === '/reports/audit/') return paginate(audit, search)
  if (route === '/stock/movements/') return { count: 0, results: [] }
  if (route === '/health/') return { ok: true }
  throw new Error(`demo route not implemented: ${route}`)
}
