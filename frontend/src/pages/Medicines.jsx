import React, { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api } from '../api.js'
import { useAuth } from '../App.jsx'
import { useMoney, useT } from '../i18n.jsx'
import { Badge, Button, Drawer, Empty, Field, Icon, Modal, Pagination, Select,
  STATUS_TONE, useDebounced, useToast } from '../components/ui.jsx'

const FORMS = [['tablet', 'أقراص'], ['capsule', 'كبسولات'], ['syrup', 'شراب'], ['injection', 'حقن'],
  ['drops', 'قطرة'], ['cream', 'كريم'], ['sachet', 'أكياس'], ['suppository', 'لبوس'], ['other', 'أخرى']]
const EMPTY = { name: '', generic_name: '', barcode: '', form: 'tablet', strength: '', pack_size: '',
  unit: 'علبة', sell_price: '', cost_price: '', reorder_level: 10, requires_prescription: false,
  is_active: true, notes: '', category: '', default_supplier: '' }

export default function Medicines() {
  const { t, date } = useT()
  const money = useMoney()
  const toast = useToast()
  const { can } = useAuth()
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState(params.get('q') || '')
  const debounced = useDebounced(query)
  const [status, setStatus] = useState(params.get('status') || '')
  const [page, setPage] = useState(1)
  const [rows, setRows] = useState([])
  const [count, setCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [categories, setCategories] = useState([])
  const [suppliers, setSuppliers] = useState([])
  const [editing, setEditing] = useState(null)
  const [detail, setDetail] = useState(null)
  const [batches, setBatches] = useState([])
  const [adjust, setAdjust] = useState({ quantity: '', reason: '', expiry_date: '' })

  const load = () => {
    setLoading(true)
    api('/medicines/', { params: { q: debounced, status, page, page_size: 25 } })
      .then((data) => { setRows(data.results || []); setCount(data.count || 0) })
      .finally(() => setLoading(false))
  }

  useEffect(load, [debounced, status, page])
  useEffect(() => {
    api('/categories/').then((data) => setCategories(data || [])).catch(() => {})
    if (can('suppliers.manage')) api('/suppliers/', { params: { page_size: 100 } })
      .then((data) => setSuppliers(data.results || [])).catch(() => {})
  }, [])

  useEffect(() => {
    const q = params.get('q')
    if (q !== null && q !== query) setQuery(q)
    const s = params.get('status')
    if (s !== null && s !== status) setStatus(s)
  }, [params])

  const openDetail = async (row) => {
    setDetail(row)
    setBatches([])
    const data = await api(`/medicines/${row.id}/batches/`)
    setBatches(data || [])
  }

  const save = async (form) => {
    try {
      if (form.id) await api(`/medicines/${form.id}/`, { method: 'PATCH', body: form })
      else await api('/medicines/', { method: 'POST', body: form })
      toast(t('common.saved'))
      setEditing(null)
      load()
    } catch (error) {
      toast(error.message || t('common.error'), 'error')
    }
  }

  const submitAdjust = async () => {
    try {
      const updated = await api(`/medicines/${detail.id}/adjust-stock/`, {
        method: 'POST', body: { quantity: adjust.quantity, reason: adjust.reason,
          expiry_date: adjust.expiry_date || null },
      })
      toast(t('common.saved'))
      setAdjust({ quantity: '', reason: '', expiry_date: '' })
      await openDetail(updated)
      load()
    } catch (error) {
      toast(error.message || t('common.error'), 'error')
    }
  }

  const filters = [['', 'filter.all'], ['low', 'filter.low'], ['out', 'filter.out'],
    ['expiring', 'filter.expiring'], ['expired', 'filter.expired'], ['rx', 'filter.rx']]

  return (
    <div className="content">
      <div className="page-head">
        <div><h1>{t('med.title')}</h1><div className="sub">{count} {t('common.items')}</div></div>
        <div className="actions">
          {can('catalog.manage') && (
            <Button variant="primary" icon="plus" onClick={() => setEditing({ ...EMPTY })}>{t('med.add')}</Button>
          )}
        </div>
      </div>

      <div className="toolbar">
        <div className="search">
          <span className="search-icon"><Icon name="search" size={16} /></span>
          <input className="input" value={query} onChange={(e) => { setQuery(e.target.value); setPage(1) }}
            placeholder={`${t('common.search')} — اسم / باركود / اسم علمي`} />
        </div>
        <div className="seg">
          {filters.map(([value, key]) => (
            <button key={value} className={status === value ? 'active' : ''}
              onClick={() => { setStatus(value); setPage(1); setParams(value ? { status: value } : {}) }}>
              {t(key)}
            </button>
          ))}
        </div>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>{t('med.name')}</th><th className="hide-sm">{t('common.category')}</th>
                <th className="end">{t('common.stock')}</th>
                <th>{t('common.expiry')}</th>
                {can('catalog.cost') && <th className="end hide-sm">{t('med.cost_price')}</th>}
                <th className="end">{t('med.sell_price')}</th><th>{t('common.status')}</th><th />
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="clickable" onClick={() => openDetail(row)}>
                  <td className="cell-name">
                    <div className="strong">{row.name} {row.requires_prescription && <Badge tone="violet">Rx</Badge>}</div>
                    <div className="muted">{row.generic_name} {row.strength}</div>
                  </td>
                  <td className="muted hide-sm">{row.category_name || '—'}</td>
                  <td className="end num strong">{row.stock}</td>
                  <td className="muted">{row.nearest_expiry ? date(row.nearest_expiry) : '—'}</td>
                  {can('catalog.cost') && <td className="end money hide-sm">{money(row.cost_price)}</td>}
                  <td className="end money strong">{money(row.sell_price)}</td>
                  <td><Badge tone={STATUS_TONE[row.stock_status] || 'gray'}>{t(`status.${row.stock_status}`)}</Badge></td>
                  <td className="end" onClick={(e) => e.stopPropagation()}>
                    {can('catalog.manage') && (
                      <Button size="sm" variant="ghost" icon="edit" onClick={() => setEditing({ ...row })} />
                    )}
                  </td>
                </tr>
              ))}
              {!rows.length && !loading && <tr><td colSpan={8}><Empty title={t('common.empty')} /></td></tr>}
              {loading && <tr><td colSpan={8}><div className="skeleton" style={{ height: 20 }} /></td></tr>}
            </tbody>
          </table>
        </div>
        <Pagination page={page} pageSize={25} count={count} onPage={setPage} />
      </div>

      {editing && <MedicineForm initial={editing} categories={categories} suppliers={suppliers}
        onClose={() => setEditing(null)} onSave={save} can={can} />}

      {detail && (
        <Drawer title={detail.name} subtitle={`${detail.generic_name || ''} ${detail.strength || ''}`}
          onClose={() => setDetail(null)}>
          <div className="stat-row" style={{ marginBottom: 16 }}>
            <div className="stat"><div className="l">{t('common.stock')}</div>
              <div className="v num">{detail.stock}</div></div>
            <div className="stat"><div className="l">{t('med.sell_price')}</div>
              <div className="v money">{money(detail.sell_price)}</div></div>
            {can('catalog.cost') && <div className="stat"><div className="l">{t('med.cost_price')}</div>
              <div className="v money">{money(detail.cost_price)}</div></div>}
          </div>
          <div className="section-title">{t('med.batches')}</div>
          <div className="card" style={{ boxShadow: 'none' }}>
            <table className="tbl">
              <thead><tr><th>{t('pur.batch_no')}</th><th>{t('common.expiry')}</th>
                <th className="end">{t('common.quantity')}</th><th /></tr></thead>
              <tbody>
                {batches.map((batch) => (
                  <tr key={batch.id}>
                    <td>{batch.batch_no || '—'}</td>
                    <td>{batch.expiry_date ? date(batch.expiry_date) : '—'}
                      {batch.is_expired && <Badge tone="red">{t('status.expired')}</Badge>}</td>
                    <td className="end num">{batch.quantity}</td>
                    <td className="end">
                      {can('stock.adjust') && batch.quantity > 0 && batch.is_expired && (
                        <Button size="sm" variant="danger" onClick={async () => {
                          await api(`/medicines/${detail.id}/write-off-batch/`, { method: 'POST', body: { batch: batch.id } })
                          toast(t('common.saved')); await openDetail(detail); load()
                        }}>{t('med.write_off')}</Button>
                      )}
                    </td>
                  </tr>
                ))}
                {!batches.length && <tr><td colSpan={4}><Empty title={t('med.no_batches')} /></td></tr>}
              </tbody>
            </table>
          </div>

          {can('stock.adjust') && (
            <>
              <div className="section-title">{t('med.adjust')}</div>
              <div className="form-grid">
                <Field label={t('med.adjust_qty')}>
                  <input className="input ltr" type="number" value={adjust.quantity}
                    onChange={(e) => setAdjust({ ...adjust, quantity: e.target.value })} />
                </Field>
                <Field label={t('common.expiry')}>
                  <input className="input ltr" type="date" value={adjust.expiry_date}
                    onChange={(e) => setAdjust({ ...adjust, expiry_date: e.target.value })} />
                </Field>
                <Field label={t('med.adjust_reason')} className="span-2">
                  <input className="input" value={adjust.reason}
                    onChange={(e) => setAdjust({ ...adjust, reason: e.target.value })} />
                </Field>
              </div>
              <Button variant="soft" icon="save" style={{ marginTop: 10 }} onClick={submitAdjust}>
                {t('common.save')}
              </Button>
            </>
          )}
        </Drawer>
      )}
    </div>
  )
}

function MedicineForm({ initial, categories, suppliers, onClose, onSave, can }) {
  const { t } = useT()
  const [form, setForm] = useState({ ...initial })
  const set = (key) => (event) => setForm({ ...form, [key]: event.target.value })
  return (
    <Modal title={form.id ? t('med.edit') : t('med.add')} onClose={onClose} width="wide"
      footer={<>
        <Button variant="ghost" onClick={onClose}>{t('common.cancel')}</Button>
        <Button variant="primary" onClick={() => onSave(form)}>{t('common.save')}</Button>
      </>}>
      <div className="form-grid">
        <Field label={t('med.name')}><input className="input" value={form.name} onChange={set('name')} /></Field>
        <Field label={t('med.generic')}><input className="input" value={form.generic_name}
          onChange={set('generic_name')} /></Field>
        <Field label={t('common.barcode')}><input className="input ltr" value={form.barcode || ''}
          onChange={set('barcode')} /></Field>
        <Field label={t('common.category')}>
          <Select value={form.category || ''} onChange={set('category')}>
            <option value="">—</option>
            {categories.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
          </Select>
        </Field>
        <Field label={t('med.form')}>
          <Select value={form.form} onChange={set('form')}>
            {FORMS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </Select>
        </Field>
        <Field label={t('med.strength')}><input className="input" value={form.strength}
          onChange={set('strength')} /></Field>
        <Field label={t('med.pack')}><input className="input" value={form.pack_size}
          onChange={set('pack_size')} /></Field>
        <Field label={t('med.reorder')}><input className="input ltr" type="number"
          value={form.reorder_level} onChange={set('reorder_level')} /></Field>
        {can('catalog.cost') && (
          <Field label={t('med.cost_price')}><input className="input ltr" type="number"
            value={form.cost_price} onChange={set('cost_price')} /></Field>
        )}
        <Field label={t('med.sell_price')}><input className="input ltr" type="number"
          value={form.sell_price} onChange={set('sell_price')} /></Field>
        <Field label={t('common.supplier')}>
          <Select value={form.default_supplier || ''} onChange={set('default_supplier')}>
            <option value="">—</option>
            {suppliers.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
          </Select>
        </Field>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, paddingTop: 20 }}>
          <label className="checkbox"><input type="checkbox" checked={!!form.requires_prescription}
            onChange={(e) => setForm({ ...form, requires_prescription: e.target.checked })} />
            {t('med.rx')}</label>
          <label className="checkbox"><input type="checkbox" checked={!!form.is_active}
            onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
            {t('med.active')}</label>
        </div>
      </div>
    </Modal>
  )
}
