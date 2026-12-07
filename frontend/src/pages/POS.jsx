import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { api } from '../api.js'
import { useMoney, useT } from '../i18n.jsx'
import { Badge, Button, Field, Icon, Modal, Select, useToast } from '../components/ui.jsx'
import Receipt from '../components/Receipt.jsx'

const PAYMENTS = [['cash', 'نقدي'], ['card', 'فيزا'], ['wallet', 'محفظة'], ['insurance', 'تأمين']]

export default function POS() {
  const { t } = useT()
  const money = useMoney()
  const toast = useToast()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [cart, setCart] = useState([])
  const [cartOpen, setCartOpen] = useState(false)
  const [customer, setCustomer] = useState('')
  const [customers, setCustomers] = useState([])
  const [payment, setPayment] = useState('cash')
  const [discountType, setDiscountType] = useState('amount')
  const [discountValue, setDiscountValue] = useState('')
  const [paid, setPaid] = useState('')
  const [notes, setNotes] = useState('')
  const [settings, setSettings] = useState(null)
  const [rxOpen, setRxOpen] = useState(false)
  const [rx, setRx] = useState({ doctor: '', patient: '', no: '' })
  const [receipt, setReceipt] = useState(null)
  const [busy, setBusy] = useState(false)
  const [clientUuid, setClientUuid] = useState(() => crypto.randomUUID())
  const searchRef = useRef(null)

  useEffect(() => {
    api('/settings/').then(setSettings).catch(() => {})
    api('/customers/', { params: { page_size: 200 } })
      .then((data) => setCustomers(data.results || [])).catch(() => {})
  }, [])

  const search = useCallback(async (value) => {
    if (!value.trim()) {
      try {
        const data = await api('/medicines/lookup/', { params: { limit: 18 } })
        setResults(data.results || [])
      } catch { setResults([]) }
      return
    }
    try {
      const data = await api('/medicines/lookup/', { params: { code: value.trim() } })
      setResults(data.results || [])
      if (data.exact && data.results?.length) addToCart(data.results[0])
    } catch { setResults([]) }
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => search(query), 220)
    return () => clearTimeout(timer)
  }, [query, search])

  useEffect(() => { search('') }, [search])

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'F2') { event.preventDefault(); searchRef.current?.focus() }
      if (event.key === 'F4') { event.preventDefault(); document.getElementById('pay-btn')?.click() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const addToCart = (medicine) => {
    const stock = Number(medicine.stock || 0)
    if (stock <= 0) { toast(`${medicine.name}: ${t('pos.out_of_stock')}`, 'error'); return }
    setCart((lines) => {
      const existing = lines.find((line) => line.medicine === medicine.id)
      if (existing) {
        if (existing.quantity + 1 > stock) { toast(`${medicine.name}: ${t('pos.low')}`, 'error'); return lines }
        return lines.map((line) => line.medicine === medicine.id
          ? { ...line, quantity: line.quantity + 1 } : line)
      }
      return [...lines, {
        medicine: medicine.id, name: medicine.name, price: Number(medicine.sell_price),
        quantity: 1, stock, rx: medicine.requires_prescription,
      }]
    })
    const wasEmpty = !query.trim()
    setQuery('')
    if (wasEmpty) search('')   // keep the quick-pick grid populated and stock counts fresh
    searchRef.current?.focus()
  }

  const changeQty = (id, delta) => setCart((lines) => lines.flatMap((line) => {
    if (line.medicine !== id) return [line]
    const next = line.quantity + delta
    if (next > line.stock) { toast(`${line.name}: ${t('pos.low')}`, 'error'); return [line] }
    return next <= 0 ? [] : [{ ...line, quantity: next }]
  }))

  const subtotal = useMemo(() => cart.reduce((sum, line) => sum + line.price * line.quantity, 0), [cart])
  const discount = useMemo(() => {
    const value = Number(discountValue || 0)
    if (!value) return 0
    return discountType === 'percent' ? (subtotal * Math.min(value, 100)) / 100 : Math.min(value, subtotal)
  }, [discountValue, discountType, subtotal])
  const vatRate = Number(settings?.vat_rate || 0)
  const tax = useMemo(() => ((subtotal - discount) * vatRate) / 100, [subtotal, discount, vatRate])
  const total = Math.max(0, subtotal - discount + tax)
  const paidValue = payment === 'cash' ? Number(paid || 0) : total
  const change = Math.max(0, paidValue - total)

  const resetSale = () => {
    setCart([]); setCustomer(''); setDiscountValue(''); setPaid(''); setNotes(''); setCartOpen(false)
    setClientUuid(crypto.randomUUID()); setReceipt(null)
    setTimeout(() => searchRef.current?.focus(), 50)
  }

  const submit = async (prescription) => {
    if (!cart.length) return
    setBusy(true)
    try {
      const sale = await api('/sales/', {
        method: 'POST',
        body: {
          client_uuid: clientUuid,
          items: cart.map((line) => ({ medicine: line.medicine, quantity: line.quantity,
            unit_price: line.price })),
          customer: customer || null,
          payment_method: payment,
          discount_type: discountType,
          discount_value: discountValue || 0,
          paid: payment === 'cash' ? paidValue : total,
          notes,
          prescription,
        },
      })
      setReceipt(sale)
      setRxOpen(false)
      toast(`${t('pos.receipt')} ${sale.number}`)
    } catch (error) {
      if (error.errors?.code === 'prescription_required' || error.message?.includes('روشتة')) {
        setRxOpen(true)
      } else {
        toast(error.message || t('common.error'), 'error')
      }
    } finally {
      setBusy(false)
    }
  }

  const needsRx = cart.some((line) => line.rx)

  return (
    <div className="content wide">
      <button className="cart-bar" onClick={() => setCartOpen(true)}>
        <Icon name="cart" size={18} />
        <span>{cart.length} {t('common.items')}</span>
        <span className="cart-bar-total money">{money(total)}</span>
      </button>
      <div className="pos-layout">
        <div>
          <div className="pos-search">
            <div className="input-wrap">
              <span className="s-icon"><Icon name="barcode" size={20} /></span>
              <input ref={searchRef} className="input" value={query} autoFocus
                placeholder={t('pos.search_placeholder')}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && results.length) { e.preventDefault(); addToCart(results[0]) }
                }} />
            </div>
            <Button variant="secondary" icon="users" onClick={() => document.getElementById('customer-pick')?.focus()}>
              {t('pos.select_customer')}
            </Button>
          </div>

          <div className="pos-grid">
            {results.map((medicine) => {
              const stock = Number(medicine.stock || 0)
              return (
                <button className="product-card" key={medicine.id} onClick={() => addToCart(medicine)}
                  disabled={stock <= 0}>
                  <div className="p-name">{medicine.name}</div>
                  <div className="p-generic">{medicine.generic_name} {medicine.strength}</div>
                  <div className="p-foot">
                    <span className="p-price money">{money(medicine.sell_price)}</span>
                    {medicine.requires_prescription && <Badge tone="violet">Rx</Badge>}
                    <span className="p-stock">
                      {stock <= 0 ? t('pos.out_of_stock') : `${t('common.stock')} ${stock}`}
                    </span>
                  </div>
                </button>
              )
            })}
          </div>
          {!results.length && (
            <div className="pos-hint">{query ? t('pos.no_results') : `${t('common.search')} · F2`}</div>
          )}
        </div>

        <div className={`card cart ${cartOpen ? 'open' : ''}`}>
          <div className="cart-head">
            <Icon name="cart" size={18} />
            <h3>{t('pos.cart')}</h3>
            <Badge tone="gray">{cart.length} {t('common.items')}</Badge>
            {cart.length > 0 && (
              <Button size="sm" variant="ghost" style={{ marginInlineStart: 'auto' }}
                onClick={resetSale}>مسح</Button>
            )}
            <button className="icon-btn cart-close" onClick={() => setCartOpen(false)} aria-label={t('common.close')}>
              <Icon name="x" size={18} />
            </button>
          </div>
          <div className="cart-lines">
            {!cart.length && (
              <div className="empty" style={{ padding: '34px 10px' }}>
                <div className="icon"><Icon name="cart" size={20} /></div>
                <strong>{t('pos.empty_cart')}</strong>
              </div>
            )}
            {cart.map((line) => (
              <div className="cart-line" key={line.medicine}>
                <div>
                  <div className="c-name">{line.name}</div>
                  <div className="c-meta money">{money(line.price)} × {line.quantity}
                    {line.rx && <span className="badge badge-violet" style={{ marginInlineStart: 6 }}>Rx</span>}
                  </div>
                </div>
                <div className="c-right">
                  <div className="qty">
                    <button onClick={() => changeQty(line.medicine, -1)}><Icon name="minus" size={12} /></button>
                    <span>{line.quantity}</span>
                    <button onClick={() => changeQty(line.medicine, 1)}><Icon name="plus" size={12} /></button>
                  </div>
                  <span className="line-total money">{money(line.price * line.quantity)}</span>
                </div>
              </div>
            ))}
          </div>
          <div className="cart-totals">
            <div className="tot-row"><span>{t('pos.subtotal')}</span><span className="money">{money(subtotal)}</span></div>
            <div className="tot-row">
              <span>{t('common.discount')}</span>
              <span className="money">− {money(discount)}</span>
            </div>
            {vatRate > 0 && <div className="tot-row"><span>{t('receipt.tax')} {vatRate}%</span>
              <span className="money">{money(tax)}</span></div>}
            <div className="tot-row grand"><span>{t('common.total')}</span>
              <span className="money">{money(total)}</span></div>
          </div>
          <div className="cart-actions">
            <div className="pay-methods">
              {PAYMENTS.map(([value, label]) => (
                <button key={value} className={payment === value ? 'active' : ''}
                  onClick={() => setPayment(value)}>{label}</button>
              ))}
            </div>
            <div className="paid-row">
              <Field label={t('pos.paid')}>
                <input className="input ltr" type="number" inputMode="decimal" value={paid}
                  placeholder={String(total.toFixed(2))}
                  onChange={(e) => setPaid(e.target.value)} disabled={payment !== 'cash'} />
              </Field>
              <div className="change-pill"><span>{t('pos.change')}</span><span className="money">{money(change)}</span></div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <Field label={t('common.discount')}>
                <div style={{ display: 'flex', gap: 6 }}>
                  <Select value={discountType} onChange={(e) => setDiscountType(e.target.value)}
                    style={{ width: 78 }}>
                    <option value="amount">ج.م</option>
                    <option value="percent">%</option>
                  </Select>
                  <input className="input ltr" type="number" value={discountValue}
                    onChange={(e) => setDiscountValue(e.target.value)} placeholder="0" />
                </div>
              </Field>
              <Field label={t('common.customer')}>
                <Select id="customer-pick" value={customer} onChange={(e) => setCustomer(e.target.value)}>
                  <option value="">{t('pos.walk_in')}</option>
                  {customers.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
                </Select>
              </Field>
            </div>
            <Button id="pay-btn" variant="primary" size="lg" disabled={!cart.length || busy}
              onClick={() => (needsRx && settings?.enforce_prescription ? setRxOpen(true) : submit(null))}>
              <Icon name="check" size={18} />
              {t('pos.pay')} · {money(total)}
            </Button>
          </div>
        </div>
      </div>

      {rxOpen && (
        <Modal title={t('pos.prescription_title')} onClose={() => setRxOpen(false)}
          footer={<>
            <Button variant="ghost" onClick={() => setRxOpen(false)}>{t('common.cancel')}</Button>
            <Button variant="primary" disabled={busy} onClick={() => submit(rx)}>{t('pos.pay')}</Button>
          </>}>
          <div className="notice info" style={{ marginBottom: 14 }}>
            <Icon name="alert" size={16} />
            <span>في السلة أدوية روشتة. سجّل بيانات الروشتة لتحفظ حقك وتلتزم بالقواعد.</span>
          </div>
          <div className="form-grid">
            <Field label={t('pos.doctor')}>
              <input className="input" value={rx.doctor}
                onChange={(e) => setRx({ ...rx, doctor: e.target.value })} />
            </Field>
            <Field label={t('pos.patient')}>
              <input className="input" value={rx.patient}
                onChange={(e) => setRx({ ...rx, patient: e.target.value })} />
            </Field>
            <Field label={t('pos.rx_no')} className="span-2">
              <input className="input ltr" value={rx.no}
                onChange={(e) => setRx({ ...rx, no: e.target.value })} />
            </Field>
          </div>
        </Modal>
      )}

      {receipt && (
        <Modal title={`${t('pos.receipt')} ${receipt.number}`} onClose={resetSale}
          footer={<>
            <Button variant="secondary" icon="printer" onClick={() => window.print()}>{t('common.print')}</Button>
            <Button variant="primary" icon="plus" onClick={resetSale}>{t('pos.new_sale')}</Button>
          </>}>
          <Receipt sale={receipt} settings={settings} />
        </Modal>
      )}
    </div>
  )
}
