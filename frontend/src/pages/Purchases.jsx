import React, { useEffect, useState } from 'react'
import { api } from '../api.js'
import { useMoney, useT } from '../i18n.jsx'
import { Badge, Button, Empty, Field, Icon, Modal, Pagination, Select, useToast } from '../components/ui.jsx'

export default function Purchases() {
  const { t, date } = useT()
  const money = useMoney()
  const toast = useToast()
  const [rows, setRows] = useState([])
  const [count, setCount] = useState(0)
  const [page, setPage] = useState(1)
  const [creating, setCreating] = useState(false)
  const [detail, setDetail] = useState(null)

  const load = () => api('/purchases/', { params: { page, page_size: 20 } })
    .then((data) => { setRows(data.results || []); setCount(data.count || 0) })
  useEffect(load, [page])

  return (
    <div className="content">
      <div className="page-head">
        <div><h1>{t('pur.title')}</h1><div className="sub">{count}</div></div>
        <div className="actions">
          <Button variant="primary" icon="plus" onClick={() => setCreating(true)}>{t('pur.new')}</Button>
        </div>
      </div>
      <div className="card">
        <div className="table-wrap">
          <table className="tbl">
            <thead><tr><th>{t('common.invoice')}</th><th>{t('common.date')}</th><th>{t('common.supplier')}</th>
              <th>{t('pur.supplier_invoice')}</th><th className="end">{t('common.total')}</th>
              <th className="end">{t('common.paid')}</th><th className="end">{t('common.balance')}</th></tr></thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="clickable" onClick={() => setDetail(row)}>
                  <td className="strong">{row.number}</td>
                  <td className="muted">{date(row.purchase_date)}</td>
                  <td>{row.supplier_name || '—'}</td>
                  <td className="muted">{row.invoice_no || '—'}</td>
                  <td className="end money strong">{money(row.total)}</td>
                  <td className="end money">{money(row.paid)}</td>
                  <td className="end">{Number(row.balance) > 0
                    ? <span className="money strong" style={{ color: 'var(--amber)' }}>{money(row.balance)}</span>
                    : <Badge tone="green">{t('pur.paid_full')}</Badge>}</td>
                </tr>
              ))}
              {!rows.length && <tr><td colSpan={7}><Empty title={t('common.empty')} /></td></tr>}
            </tbody>
          </table>
        </div>
        <Pagination page={page} pageSize={20} count={count} onPage={setPage} />
      </div>

      {creating && <NewPurchase onClose={() => setCreating(false)} onDone={() => {
        setCreating(false); load(); toast(t('common.saved'))
      }} />}

      {detail && (
        <Modal title={`${detail.number} · ${detail.supplier_name || ''}`} onClose={() => setDetail(null)} width="wide"
          footer={<Button variant="secondary" onClick={() => setDetail(null)}>{t('common.close')}</Button>}>
          <div className="stat-row" style={{ marginBottom: 14 }}>
            <div className="stat"><div className="l">{t('common.total')}</div><div className="v money">{money(detail.total)}</div></div>
            <div className="stat"><div className="l">{t('common.paid')}</div><div className="v money">{money(detail.paid)}</div></div>
            <div className="stat"><div className="l">{t('common.balance')}</div><div className="v money">{money(detail.balance)}</div></div>
          </div>
          <table className="tbl">
            <thead><tr><th>{t('pur.medicine')}</th><th>{t('pur.batch_no')}</th><th>{t('common.expiry')}</th>
              <th className="end">{t('common.quantity')}</th><th className="end">{t('common.cost')}</th>
              <th className="end">{t('common.total')}</th></tr></thead>
            <tbody>
              {detail.items.map((item) => (
                <tr key={item.id}><td>{item.name}</td><td className="muted">{item.batch_no || '—'}</td>
                  <td className="muted">{item.expiry_date ? date(item.expiry_date) : '—'}</td>
                  <td className="end num">{item.quantity}</td><td className="end money">{money(item.unit_cost)}</td>
                  <td className="end money">{money(item.line_total)}</td></tr>
              ))}
            </tbody>
          </table>
        </Modal>
      )}
    </div>
  )
}

function NewPurchase({ onClose, onDone }) {
  const { t } = useT()
  const money = useMoney()
  const toast = useToast()
  const [suppliers, setSuppliers] = useState([])
  const [medicines, setMedicines] = useState([])
  const [form, setForm] = useState({ supplier: '', invoice_no: '', discount: '', paid: '', notes: '' })
  const [lines, setLines] = useState([])

  useEffect(() => {
    api('/suppliers/', { params: { page_size: 100 } }).then((d) => setSuppliers(d.results || []))
    api('/medicines/', { params: { page_size: 200 } }).then((d) => setMedicines(d.results || []))
  }, [])

  const total = lines.reduce((sum, line) =>
    sum + Number(line.unit_cost || 0) * Number(line.quantity || 0), 0) - Number(form.discount || 0)

  const submit = async () => {
    try {
      await api('/purchases/', { method: 'POST', body: {
        supplier: form.supplier || null, invoice_no: form.invoice_no, discount: form.discount || 0,
        paid: form.paid || 0, notes: form.notes,
        items: lines.map((line) => ({ medicine: line.medicine, quantity: line.quantity,
          unit_cost: line.unit_cost, batch_no: line.batch_no, expiry_date: line.expiry_date || null })),
      } })
      onDone()
    } catch (error) { toast(error.message, 'error') }
  }

  return (
    <Modal title={t('pur.new')} onClose={onClose} width="wide"
      footer={<>
        <div className="left" style={{ fontWeight: 600 }}>{t('common.total')}: {money(total)}</div>
        <Button variant="ghost" onClick={onClose}>{t('common.cancel')}</Button>
        <Button variant="primary" disabled={!lines.length} onClick={submit}>{t('pur.receive')}</Button>
      </>}>
      <div className="form-grid">
        <Field label={t('common.supplier')}>
          <Select value={form.supplier} onChange={(e) => setForm({ ...form, supplier: e.target.value })}>
            <option value="">—</option>
            {suppliers.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
          </Select>
        </Field>
        <Field label={t('pur.supplier_invoice')}>
          <input className="input ltr" value={form.invoice_no}
            onChange={(e) => setForm({ ...form, invoice_no: e.target.value })} />
        </Field>
        <Field label={t('common.discount')}>
          <input className="input ltr" type="number" value={form.discount}
            onChange={(e) => setForm({ ...form, discount: e.target.value })} />
        </Field>
        <Field label={t('common.paid')}>
          <input className="input ltr" type="number" value={form.paid}
            onChange={(e) => setForm({ ...form, paid: e.target.value })} />
        </Field>
      </div>

      <div className="section-title">{t('sales.items')}</div>
      <table className="tbl">
        <thead><tr><th>{t('pur.medicine')}</th><th style={{ width: 80 }}>{t('common.quantity')}</th>
          <th style={{ width: 100 }}>{t('common.cost')}</th><th style={{ width: 110 }}>{t('pur.batch_no')}</th>
          <th style={{ width: 140 }}>{t('common.expiry')}</th><th /></tr></thead>
        <tbody>
          {lines.map((line, index) => (
            <tr key={index}>
              <td>
                <Select value={line.medicine} onChange={(e) => {
                  const medicine = medicines.find((m) => String(m.id) === e.target.value)
                  setLines(lines.map((row, i) => i === index
                    ? { ...row, medicine: e.target.value, unit_cost: medicine?.cost_price || row.unit_cost }
                    : row))
                }}>
                  <option value="">—</option>
                  {medicines.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                </Select>
              </td>
              {['quantity', 'unit_cost', 'batch_no', 'expiry_date'].map((key) => (
                <td key={key}>
                  <input className={`input ${key === 'batch_no' || key === 'expiry_date' ? 'ltr' : 'ltr'}`}
                    type={key === 'expiry_date' ? 'date' : key === 'batch_no' ? 'text' : 'number'}
                    value={line[key] || ''}
                    onChange={(e) => setLines(lines.map((row, i) => i === index ? { ...row, [key]: e.target.value } : row))} />
                </td>
              ))}
              <td><Button size="sm" variant="ghost" icon="trash"
                onClick={() => setLines(lines.filter((_, i) => i !== index))} /></td>
            </tr>
          ))}
        </tbody>
      </table>
      <Button variant="soft" icon="plus" style={{ marginTop: 10 }}
        onClick={() => setLines([...lines, { medicine: '', quantity: 10, unit_cost: '', batch_no: '', expiry_date: '' }])}>
        {t('pur.add_line')}
      </Button>
    </Modal>
  )
}
