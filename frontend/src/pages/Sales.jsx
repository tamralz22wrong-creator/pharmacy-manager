import React, { useEffect, useState } from 'react'
import { api } from '../api.js'
import { useAuth } from '../App.jsx'
import { useMoney, useT } from '../i18n.jsx'
import { Badge, Button, Drawer, Empty, Field, Icon, Modal, Pagination, Select,
  useDebounced, useToast } from '../components/ui.jsx'

const TONE = { completed: 'green', voided: 'red', returned: 'amber' }

export default function Sales() {
  const { t, date, dateTime } = useT()
  const money = useMoney()
  const toast = useToast()
  const { can, user } = useAuth()
  const [query, setQuery] = useState('')
  const debounced = useDebounced(query)
  const [status, setStatus] = useState('')
  const [range, setRange] = useState({ from: '', to: '' })
  const [page, setPage] = useState(1)
  const [rows, setRows] = useState([])
  const [count, setCount] = useState(0)
  const [detail, setDetail] = useState(null)
  const [modal, setModal] = useState(null)

  const load = () => {
    api('/sales/', { params: { q: debounced, status, from: range.from, to: range.to, page, page_size: 20 } })
      .then((data) => { setRows(data.results || []); setCount(data.count || 0) })
  }
  useEffect(load, [debounced, status, range, page])

  const openSale = async (row) => {
    const fresh = await api(`/sales/${row.id}/`)
    setDetail(fresh)
  }

  return (
    <div className="content">
      <div className="page-head">
        <div><h1>{t('sales.title')}</h1>
          <div className="sub">{count} {t('common.orders')} · {can('sales.view_all') ? 'كل الكاشيرين' : user.display_name}</div></div>
      </div>
      <div className="toolbar">
        <div className="search">
          <span className="search-icon"><Icon name="search" size={16} /></span>
          <input className="input" value={query} placeholder={`${t('common.search')} — رقم / عميل / صنف`}
            onChange={(e) => { setQuery(e.target.value); setPage(1) }} />
        </div>
        <input className="input ltr" type="date" style={{ width: 150 }} value={range.from}
          onChange={(e) => { setRange({ ...range, from: e.target.value }); setPage(1) }} />
        <input className="input ltr" type="date" style={{ width: 150 }} value={range.to}
          onChange={(e) => { setRange({ ...range, to: e.target.value }); setPage(1) }} />
        <div className="seg">
          {[['', 'filter.all'], ['completed', 'sales.status.completed'], ['voided', 'sales.status.voided'],
            ['returned', 'sales.status.returned']].map(([value, key]) => (
            <button key={value} className={status === value ? 'active' : ''}
              onClick={() => { setStatus(value); setPage(1) }}>{t(key)}</button>
          ))}
        </div>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table className="tbl">
            <thead><tr><th>{t('sales.number')}</th><th>{t('common.date')}</th><th className="hide-xs">{t('common.cashier')}</th>
              <th className="hide-sm">{t('common.customer')}</th><th className="end">{t('common.total')}</th>
              <th className="hide-sm">{t('common.payment')}</th><th className="hide-xs">{t('common.status')}</th></tr></thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="clickable" onClick={() => openSale(row)}>
                  <td className="strong">{row.number}
                    <span className="show-xs badge-inline"><Badge tone={TONE[row.status]}>{row.status_display}</Badge></span>
                  </td>
                  <td className="muted">
                    <span className="hide-xs">{dateTime(row.created_at)}</span>
                    <span className="show-xs">{date(row.created_at)}</span>
                  </td>
                  <td className="hide-xs">{row.cashier_name}</td>
                  <td className="muted hide-sm">{row.customer_name || t('pos.walk_in')}</td>
                  <td className="end money strong">{money(row.total)}</td>
                  <td className="hide-sm"><Badge tone="gray">{row.payment_display}</Badge></td>
                  <td className="hide-xs"><Badge tone={TONE[row.status]}>{row.status_display}</Badge></td>
                </tr>
              ))}
              {!rows.length && <tr><td colSpan={7}><Empty title={t('common.empty')} /></td></tr>}
            </tbody>
          </table>
        </div>
        <Pagination page={page} pageSize={20} count={count} onPage={setPage} />
      </div>

      {detail && (
        <Drawer title={detail.number} subtitle={`${dateTime(detail.created_at)} · ${detail.cashier_name}`}
          onClose={() => setDetail(null)}
          footer={can('sales.void') && detail.status !== 'voided' ? (
            <>
              <Button variant="danger" icon="x" onClick={() => setModal({ kind: 'void' })}>{t('sales.void')}</Button>
              <Button variant="secondary" icon="receipt" onClick={() => setModal({ kind: 'return' })}>{t('sales.return')}</Button>
            </>
          ) : null}>
          <div className="stat-row" style={{ marginBottom: 14 }}>
            <div className="stat"><div className="l">{t('common.total')}</div>
              <div className="v money">{money(detail.total)}</div></div>
            <div className="stat"><div className="l">{t('common.paid')}</div>
              <div className="v money">{money(detail.paid)}</div></div>
            <div className="stat"><div className="l">{t('common.status')}</div>
              <div className="v" style={{ fontSize: 14 }}>{detail.status_display}</div></div>
          </div>
          <div className="card" style={{ boxShadow: 'none' }}>
            <table className="tbl">
              <thead><tr><th>{t('common.name')}</th><th className="end">{t('common.quantity')}</th>
                <th className="end">{t('common.price')}</th><th className="end">{t('common.total')}</th></tr></thead>
              <tbody>
                {detail.items.map((item) => (
                  <tr key={item.id}>
                    <td><div className="strong">{item.name}</div>
                      <div className="muted">
                        {(item.allocations || []).map((a) => `${a.batch_no || '—'} (${a.quantity})`).join(' · ')}
                        {item.returned_quantity > 0 && ` · مرتجع ${item.returned_quantity}`}
                      </div></td>
                    <td className="end num">{item.quantity}</td>
                    <td className="end money">{money(item.unit_price)}</td>
                    <td className="end money">{money(item.line_total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {detail.has_prescription && (
            <div className="notice info" style={{ marginTop: 12 }}>
              <Icon name="pill" size={16} />
              <span>روشتة: {detail.prescription_doctor || '—'} · {detail.prescription_patient || '—'} · {detail.prescription_no || '—'}</span>
            </div>
          )}
          {detail.returns?.length > 0 && (
            <div className="notice warn" style={{ marginTop: 12 }}>
              <Icon name="receipt" size={16} />
              <span>مرتجعات: {detail.returns.map((r) => `${r.number} (${money(r.total)})`).join(' · ')}</span>
            </div>
          )}
        </Drawer>
      )}

      {modal?.kind === 'void' && (
        <VoidModal sale={detail} onClose={() => setModal(null)} onDone={async () => {
          setModal(null); setDetail(null); load(); toast(t('common.saved'))
        }} />
      )}
      {modal?.kind === 'return' && (
        <ReturnModal sale={detail} onClose={() => setModal(null)} onDone={async () => {
          setModal(null); setDetail(null); load(); toast(t('common.saved'))
        }} />
      )}
    </div>
  )
}

function VoidModal({ sale, onClose, onDone }) {
  const { t } = useT()
  const [reason, setReason] = useState('')
  return (
    <Modal title={`${t('sales.void')} · ${sale.number}`} onClose={onClose} width="narrow"
      footer={<>
        <Button variant="ghost" onClick={onClose}>{t('common.cancel')}</Button>
        <Button variant="danger" onClick={async () => {
          await api(`/sales/${sale.id}/void/`, { method: 'POST', body: { reason } })
          onDone()
        }}>{t('sales.void')}</Button>
      </>}>
      <Field label={t('sales.void_reason')}>
        <input className="input" value={reason} onChange={(e) => setReason(e.target.value)} />
      </Field>
      <p style={{ fontSize: 12, color: 'var(--muted)', marginTop: 10 }}>
        سترجع الكميات للمخزون تلقائياً وتُسجَّل العملية في سجل التدقيق.
      </p>
    </Modal>
  )
}

function ReturnModal({ sale, onClose, onDone }) {
  const { t } = useT()
  const money = useMoney()
  const [quantities, setQuantities] = useState({})
  const [reason, setReason] = useState('')
  return (
    <Modal title={`${t('sales.return')} · ${sale.number}`} onClose={onClose}
      footer={<>
        <Button variant="ghost" onClick={onClose}>{t('common.cancel')}</Button>
        <Button variant="primary" onClick={async () => {
          const items = Object.entries(quantities)
            .filter(([, qty]) => Number(qty) > 0)
            .map(([item, qty]) => ({ item: Number(item), quantity: Number(qty) }))
          await api(`/sales/${sale.id}/return/`, { method: 'POST', body: { items, reason } })
          onDone()
        }}>{t('sales.return')}</Button>
      </>}>
      <table className="tbl">
        <thead><tr><th>{t('common.name')}</th><th className="end">{t('common.quantity')}</th>
          <th style={{ width: 110 }}>{t('sales.return_qty')}</th></tr></thead>
        <tbody>
          {sale.items.map((item) => (
            <tr key={item.id}>
              <td>{item.name} <span className="muted">({money(item.unit_price)})</span></td>
              <td className="end num">{item.remaining_quantity}</td>
              <td><input className="input ltr" type="number" min="0" max={item.remaining_quantity}
                value={quantities[item.id] || ''}
                onChange={(e) => setQuantities({ ...quantities, [item.id]: e.target.value })} /></td>
            </tr>
          ))}
        </tbody>
      </table>
      <Field label={t('sales.return_reason')} className="span-2">
        <input className="input" value={reason} onChange={(e) => setReason(e.target.value)}
          style={{ marginTop: 8 }} />
      </Field>
    </Modal>
  )
}
